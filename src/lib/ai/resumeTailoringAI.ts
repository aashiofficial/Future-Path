/**
 * Resume tailoring AI bridge.
 *
 * `tailorResumeWithAI()` sends ONLY relevant, size-capped candidate evidence
 * plus the deterministic analysis to the model and returns the validated
 * structured output. It never computes scores and never mutates the profile —
 * the caller builds the proposal and recomputes ATS deterministically.
 *
 * Validation happens in two layers:
 *  1. provider schema gate (`validateResumeTailoring`): shape, evidence class,
 *     calibration ladder, and EVIDENCE GROUNDING — every content change must
 *     quote the candidate's own material verbatim.
 *  2. `filterTailoringChanges()` (here): profile-level truth rules — skill
 *     reorders limited to existing skills, no JD-skill names introduced into
 *     content without candidate evidence, weak inferences dropped.
 */
import type { AIResumeTailoringOutput, AITailoringChange } from '../../types/ai';
import type { CandidateProfile } from '../../types/profile';
import type { Job, JobMatchResult } from '../../types/jobIntel';
import type { AtsEstimate } from '../atsEstimate.ts';
import type { JobImprovementPlan } from '../jobImprovement.ts';
import { normalizeSkill, SKILL_ALIASES, type CanonicalSkill } from '../skillNormalization.ts';
import { RESUME_TAILORING_SYSTEM, SCHEMA_IDS } from './prompts.ts';
import { runStructuredPrompt } from './provider.ts';
import { buildTailoredResumeBase, type TailoredResume as BaseTailoredResume } from '../resumeTailoring.ts';

export interface ResumeTailoringAIResult {
  ok: boolean;
  output?: AIResumeTailoringOutput;
  errors: string[];
  /** Drops reported by the schema validator + post-filters. */
  validationNotes: string[];
}

/**
 * Build a compact AI payload. Only fields the model can reason about are
 * sent — never raw PDFs, never the full profile object graph. Sizes are
 * capped: descriptions and the JD excerpt are truncated defensively.
 */
function buildUserPayload(
  base: BaseTailoredResume,
  job: Job,
  match: JobMatchResult,
  ats: AtsEstimate,
  plan: JobImprovementPlan,
): Record<string, unknown> {
  return {
    candidateEvidence: {
      summary: base.summary,
      skills: base.skills,
      experience: base.experience.map((e) => ({
        role: e.role,
        company: e.company,
        description: e.description.slice(0, 4),
        technologies: e.technologies,
      })),
      projects: base.projects.map((p) => ({
        title: p.title,
        summary: p.summary,
        skills: p.skills,
        metrics: p.metrics,
      })),
      education: base.education.map((e) => ({ degree: e.degree, institution: e.institution })),
      certifications: base.certifications,
      achievements: base.achievements.slice(0, 6),
    },
    jobEvidence: {
      title: job.title,
      company: job.company,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      requiredEducation: job.requiredEducation,
      minimumExperience: job.minimumExperience,
      responsibilities: job.responsibilities.slice(0, 8),
      descriptionExcerpt: job.description.slice(0, 4000),
    },
    deterministicAnalysis: {
      matchScore: match.overallMatchScore,
      matchedRequiredSkills: match.matchedRequiredSkills,
      missingRequiredSkills: match.missingRequiredSkills,
      missingPreferredSkills: match.missingPreferredSkills,
      atsEstimate: ats.score,
      atsMissingKeywords: ats.missingKeywords.slice(0, 12),
      topImprovementActions: plan.suggestions.slice(0, 5).map((s) => s.title),
    },
  };
}

/**
 * Run the tailoring pass end-to-end: payload → provider → schema validation
 * (with candidate-corpus grounding) → profile-level truth filters.
 */
export async function tailorResumeWithAI(
  profile: CandidateProfile,
  job: Job,
  match: JobMatchResult,
  ats: AtsEstimate,
  plan: JobImprovementPlan,
): Promise<ResumeTailoringAIResult> {
  const base = buildTailoredResumeBase(profile);
  const response = await runStructuredPrompt({
    spec: {
      schemaId: SCHEMA_IDS.resumeTailoring,
      system: RESUME_TAILORING_SYSTEM,
      temperature: 0.2,
      maxTokens: 3000,
    },
    userPayload: buildUserPayload(base, job, match, ats, plan),
    validationContext: base,
  });

  if (!response.ok || !response.data) {
    return { ok: false, errors: response.errors, validationNotes: response.errors };
  }

  const cleaned = filterTailoringChanges(response.data as AIResumeTailoringOutput, base, job);
  return {
    ok: true,
    output: cleaned.output,
    errors: response.errors,
    validationNotes: cleaned.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Profile-level truth filters                                         */
/* ------------------------------------------------------------------ */

function canonicalIds(names: string[]): Set<CanonicalSkill> {
  return new Set(names.map((n) => normalizeSkill(n)).filter((x): x is CanonicalSkill => x !== null));
}

/**
 * Filter validated changes against the PROFILE + JOB evidence:
 *  1. weak-inference content rewrites are dropped (a resume bullet is a
 *     factual claim; a suspicion is not one);
 *  2. skill reorders may only reference skills that already exist — unknown
 *     names are pruned, and the change is dropped when nothing meaningful
 *     remains;
 *  3. content rewrites may not NAME a job-required skill that the candidate
 *     has no evidence for — the number-one way tailoring tools fabricate.
 */
export function filterTailoringChanges(
  output: AIResumeTailoringOutput,
  base: BaseTailoredResume,
  job: Job,
): { output: AIResumeTailoringOutput; notes: string[] } {
  const notes: string[] = [...output.warnings.map((w) => `model warning: ${w}`)];
  const demonstrated = canonicalIds(base.skills);
  const existingSkillNames = new Set(base.skills.map((s) => s.toLowerCase()));
  const corpusLower = [
    base.summary,
    ...base.skills,
    ...base.experience.flatMap((e) => [e.role, e.company, ...e.description, ...e.technologies]),
    ...base.projects.flatMap((p) => [p.title, p.summary, ...p.skills]),
    ...base.certifications,
    ...base.achievements,
  ]
    .join('\n')
    .toLowerCase();

  // Job skill names the candidate does NOT demonstrate — these may never be
  // introduced into resume content. Each unsupported skill expands to its
  // canonical alias set so "Dockerized"/"containers" style mentions are caught.
  const unsupportedJobSkillPatterns: RegExp[] = [];
  for (const skill of [...job.requiredSkills, ...job.preferredSkills]) {
    const id = normalizeSkill(skill);
    if (id === null || demonstrated.has(id)) continue;
    const entry = SKILL_ALIASES.find((e) => e.canonical === id);
    const names = [skill, ...(entry?.aliases ?? [])];
    for (const name of names) {
      // Start-word-boundary only, no trailing boundary — matching "Dockerized"
      // for "Docker" is the conservative (safe) direction.
      unsupportedJobSkillPatterns.push(new RegExp(`\\b${escapeRegExp(name)}`, 'i'));
    }
  }

  const changes: AITailoringChange[] = [];
  for (const [i, change] of output.changes.entries()) {
    if (change.evidence === 'weak_inference') {
      notes.push(`changes[${i}] "${change.target}": weak inference dropped — resume content must be factual.`);
      continue;
    }

    if (change.section === 'skills' && change.newOrder) {
      const known = change.newOrder.filter((name) => existingSkillNames.has(name.toLowerCase()));
      const unknown = change.newOrder.filter((name) => !existingSkillNames.has(name.toLowerCase()));
      if (unknown.length > 0) {
        notes.push(`changes[${i}]: skill reorder pruned unknown skills: ${unknown.join(', ')}.`);
      }
      if (known.length < 2) {
        notes.push(`changes[${i}]: reorder rejected — fewer than 2 known skills remain.`);
        continue;
      }
      changes.push({ ...change, newOrder: known });
      continue;
    }

    // Structural changes (promote/surface) alter ordering only — the content
    // gates below do not apply to them.
    const isStructural = change.section === 'projects' && Boolean(change.promoteProject);

    // Content gate 1: reject proposed text that introduces an unsupported JD
    // skill name (name or alias, start-word-boundary matching).
    if (!isStructural) {
      const violatedPattern = unsupportedJobSkillPatterns.find((p) => p.test(change.proposedContent));
      const violated = violatedPattern ? violatedPattern.source.replace(/^\\b/, '') : undefined;
      if (violated) {
        notes.push(
          `changes[${i}] "${change.target}": proposed content names "${violated}" without candidate evidence — dropped. Returned as a gap instead.`
        );
        continue;
      }
    }

    // Content gate 2 (invented-metric gate): reject quantified claims in
    // proposed text that the candidate's original material does not contain.
    if (!isStructural) {
      const invented = inventedMetricIn(change.proposedContent, change.originalContent);
      if (invented) {
        notes.push(
          `changes[${i}] "${change.target}": proposed metric "${invented}" is not present in the candidate's material — invented metrics are rejected.`
        );
        continue;
      }
    }

    // Content gate 3: proposed content must stay anchored to the candidate
    // corpus — reject when it references none of the candidate's own material.
    if (!isStructural && change.section !== 'summary') {
      const baseSkillTokens = base.skills
        .flatMap((s) => s.toLowerCase().split(/[^a-z0-9+#.]+/))
        .filter((t) => t.length > 2);
      const touchesEvidence = baseSkillTokens.some(
        (t) => corpusLower.includes(t) && new RegExp(`\\b${escapeRegExp(t)}\\b`, 'i').test(change.proposedContent)
      );
      if (!touchesEvidence) {
        notes.push(`changes[${i}] "${change.target}": proposed content is not anchored to candidate evidence — dropped.`);
        continue;
      }
    }

    changes.push(change);
  }

  return { output: { ...output, changes }, notes };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const NUMBER_PATTERN = /\b\d+(?:[.,]\d+)?(?:%|k\b|\+|x\b|\busers\b|\bms\b)/gi;

/**
 * Return the first metric present in `proposed` but absent from `original`
 * (the candidate's own material) — i.e. an invented number. Case-insensitive;
 * unchanged numbers pass, which keeps honest rewrites of real metrics safe.
 */
export function inventedMetricIn(proposed: string, original: string): string | null {
  const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ');
  const orig = normalize(original);
  const matches = proposed.match(NUMBER_PATTERN) ?? [];
  for (const m of matches) {
    if (!orig.includes(m.toLowerCase())) return m;
  }
  return null;
}
