/**
 * Job-specific resume tailoring pipeline.
 *
 * Deterministic pipeline (AI is one optional step inside it):
 *
 *   CandidateProfile + Job
 *     → existing match / ATS / improvement engines (deterministic)
 *     → AI tailoring pass (proposes edits; may be unavailable/failed)
 *     → schema validation + truth filters
 *     → proposal with before/after Estimated ATS Compatibility
 *     → human accept/reject per change
 *     → final tailored resume built ONLY from accepted changes
 *
 * Scores are ALWAYS recomputed by the existing deterministic ATS engine
 * (estimateAtsCompatibility) — the AI never calculates scores.
 */
import type { CandidateProfile } from '../types/profile';
import type { Job, JobMatchResult } from '../types/jobIntel';
import type {
  TailoredResume,
  TailoringReviewState,
  ProposedTailoringChange,
  PreservedGap,
  TailoringAIStatus,
} from '../types/resumeTailoring';
import { analyzeJobMatch } from './jobMatch.ts';
import { estimateAtsCompatibility } from './atsEstimate.ts';
import { buildJobImprovementPlan } from './jobImprovement.ts';
import { normalizeSkill, skillDisplayName, type CanonicalSkill } from './skillNormalization.ts';
import { tailorResumeWithAI } from './ai/resumeTailoringAI.ts';
import { isAIEnrichmentAvailable } from './ai/provider.ts';

export type { TailoredResume };

/* ------------------------------------------------------------------ */
/* Base resume: the factual, unmodified representation                 */
/* ------------------------------------------------------------------ */

export interface TailoringEvidenceInput {
  base: TailoredResume;
}

/**
 * Build the factual base resume from the accepted profile. Nothing here is
 * generated — every value is copied verbatim from CandidateProfile. This base
 * is the "Original resume" version, and the ground every change lands on.
 */
export function buildTailoredResumeBase(profile: CandidateProfile): TailoredResume {
  return {
    header: {
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      links: {
        github: profile.github || undefined,
        linkedin: profile.linkedin || undefined,
        portfolio: profile.portfolio || undefined,
      },
    },
    summary: profile.summary,
    education: profile.education.map((e) => ({
      sourceId: e.id,
      degree: e.degree,
      institution: e.institution,
      graduationYear: e.graduationYear,
      gpa: e.gpa,
    })),
    skills: profile.skills.map((s) => s.name),
    experience: profile.experience.map((e) => ({
      sourceId: e.id,
      role: e.role,
      company: e.company,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      description: [...e.description],
      technologies: [...e.technologies],
    })),
    projects: profile.projects.map((p) => ({
      sourceId: p.id,
      title: p.title,
      summary: p.summary,
      skills: [...p.skills],
      metrics: p.metrics,
      repoUrl: p.repoUrl,
      liveUrl: p.liveUrl,
    })),
    certifications: [],
    achievements: [],
  };
}

/* ------------------------------------------------------------------ */
/* Change application (deterministic)                                  */
/* ------------------------------------------------------------------ */

/**
 * Apply accepted tailoring changes onto a resume copy. Pure — never mutates
 * the input resume, the profile, or the proposal. Unknown apply kinds are
 * ignored (fail-safe: content stays factual).
 */
export function applyTailoringChanges(
  resume: TailoredResume,
  changes: ProposedTailoringChange[],
): TailoredResume {
  let next: TailoredResume = {
    ...resume,
    skills: [...resume.skills],
    experience: resume.experience.map((e) => ({ ...e, description: [...e.description], technologies: [...e.technologies] })),
    projects: resume.projects.map((p) => ({ ...p, skills: [...p.skills] })),
    education: resume.education.map((e) => ({ ...e })),
  };

  for (const change of changes) {
    if (change.status !== 'accepted') continue;
    switch (change.apply) {
      case 'replace-summary':
        next = { ...next, summary: change.proposedContent };
        break;

      case 'replace-project-summary': {
        const idx = next.projects.findIndex((p) => p.title === change.target);
        if (idx >= 0) {
          const projects = [...next.projects];
          projects[idx] = { ...projects[idx], summary: change.proposedContent };
          next = { ...next, projects };
        }
        break;
      }

      case 'replace-experience-bullet': {
        const payload = change.payload as { bulletIndex?: number } | undefined;
        const idx = next.experience.findIndex((e) => e.role === change.target || `${e.role} @ ${e.company}` === change.target);
        if (idx >= 0 && typeof payload?.bulletIndex === 'number') {
          const experience = [...next.experience];
          const entry = { ...experience[idx], description: [...experience[idx].description] };
          if (payload.bulletIndex >= 0 && payload.bulletIndex < entry.description.length) {
            entry.description[payload.bulletIndex] = change.proposedContent;
            experience[idx] = entry;
            next = { ...next, experience };
          }
        }
        break;
      }

      case 'reorder-skills': {
        const order = (change.payload as { order?: string[] } | undefined)?.order ?? [];
        if (order.length >= 2) {
          const known = order.filter((name) => next.skills.some((s) => s.toLowerCase() === name.toLowerCase()));
          const rest = next.skills.filter((s) => !known.some((k) => k.toLowerCase() === s.toLowerCase()));
          next = { ...next, skills: [...known, ...rest] };
        }
        break;
      }

      case 'promote-project': {
        const title = (change.payload as { title?: string } | undefined)?.title ?? change.target;
        const idx = next.projects.findIndex((p) => p.title === title);
        if (idx > 0) {
          const projects = [...next.projects];
          const [proj] = projects.splice(idx, 1);
          next = { ...next, projects: [proj, ...projects] };
        }
        break;
      }

      case 'surface-project-skill': {
        const payload = change.payload as { projectTitle?: string; skill?: string } | undefined;
        const skill = payload?.skill;
        // Only a skill the candidate ALREADY demonstrates (present on the
        // original project) may be surfaced into the skills section.
        const originalProject = resume.projects.find((p) => p.title === payload?.projectTitle);
        const alreadyDemonstrated = originalProject?.skills.some(
          (s) => skill !== undefined && s.toLowerCase() === skill.toLowerCase()
        );
        if (skill && alreadyDemonstrated) {
          // Primary effect: add the skill to the top-level skills list.
          if (!next.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
            next = { ...next, skills: [...next.skills, skill] };
          }
          // Keep the project's skill line consistent too.
          const idx = next.projects.findIndex((p) => p.title === payload?.projectTitle);
          if (idx >= 0 && !next.projects[idx].skills.some((s) => s.toLowerCase() === skill.toLowerCase())) {
            const projects = [...next.projects];
            projects[idx] = { ...projects[idx], skills: [...projects[idx].skills, skill] };
            next = { ...next, projects };
          }
        }
        break;
      }

      default:
        break; // unknown apply kind: fail safe, content stays factual
    }
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* Gaps from deterministic analysis                                    */
/* ------------------------------------------------------------------ */

/** Build the preserved-gaps list from the deterministic match + ATS output. */
export function buildPreservedGaps(
  job: Job,
  match: JobMatchResult,
  aiGaps: { requirement: string; tier: PreservedGap['tier']; detail: string }[],
): PreservedGap[] {
  const gaps: PreservedGap[] = [];
  const seen = new Set<string>();

  const push = (requirement: string, tier: PreservedGap['tier'], detail: string) => {
    const key = requirement.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    gaps.push({ requirement, tier, detail });
  };

  for (const skill of match.missingRequiredSkills) {
    push(skill, 'required', 'Stated as a mandatory requirement; your profile provides no evidence for it, so it was NOT added to the tailored resume.');
  }
  for (const skill of match.missingPreferredSkills) {
    push(skill, 'preferred', 'A stated nice-to-have with no evidence on your profile — not added to the resume.');
  }
  if (!match.experienceMatch.met) {
    push(
      `${job.minimumExperience ?? '?'}+ years experience`,
      'experience',
      `The role asks for ${job.minimumExperience ?? 'more'}+ years; your profile shows less. Never inflate dates or invent roles.`
    );
  }
  if (!match.educationMatch.met && job.requiredEducation) {
    push(job.requiredEducation, 'education', 'The posting states this education requirement; your profile does not demonstrate it.');
  }

  // AI-declared gaps (validated shape) extend the deterministic list.
  for (const g of aiGaps) {
    push(g.requirement, g.tier, g.detail);
  }
  return gaps;
}

/* ------------------------------------------------------------------ */
/* Proposal construction                                               */
/* ------------------------------------------------------------------ */

function profileFingerprint(profile: CandidateProfile): string {
  return `${profile.id}|${profile.skills.length}|${profile.experience.length}|${profile.projects.length}|${profile.summary.length}`;
}

/**
 * Convert a validated AI change into a reviewable ProposedTailoringChange.
 * Confidence/verified semantics follow the existing ladder:
 *   explicit + high → verified: true; otherwise verified stays false.
 */
function changeFromAI(
  change: import('../types/ai').AITailoringChange,
  index: number,
  profile: CandidateProfile,
): ProposedTailoringChange | null {
  const verified = change.evidence === 'explicit' && change.confidence === 'high';
  const id = `tail_${index}_${change.section}_${change.target.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;

  const common = {
    id,
    section: change.section,
    target: change.target,
    originalContent: change.originalContent,
    proposedContent: change.proposedContent,
    reason: change.reason,
    evidenceSource: change.evidenceSource,
    confidence: change.confidence,
    verified,
    allowedAction: 'tailor' as const,
    status: 'pending' as const,
  };

  switch (change.section) {
    case 'summary':
      return {
        ...common,
        apply: 'replace-summary',
      };

    case 'skills': {
      if (!change.newOrder || change.newOrder.length < 2) return null;
      return {
        ...common,
        apply: 'reorder-skills',
        payload: { order: change.newOrder },
      };
    }

    case 'projects': {
      // Promotion change: moves an existing project to the top.
      if (change.promoteProject) {
        return {
          ...common,
          apply: 'promote-project',
          payload: { title: change.promoteProject },
        };
      }
      // Summary rewrite must target an EXISTING project.
      const project = profile.projects.find((p) => p.title === change.target);
      if (!project) return null;
      return {
        ...common,
        apply: 'replace-project-summary',
        payload: { projectTitle: project.title },
      };
    }

    case 'experience': {
      if (typeof change.bulletIndex !== 'number') return null;
      return {
        ...common,
        apply: 'replace-experience-bullet',
        payload: { bulletIndex: change.bulletIndex },
      };
    }

    default:
      return null;
  }
}

/**
 * Surface a demonstrated-but-buried skill from an existing project's skill
 * list into the top-level resume skills list — deterministic, evidence-safe:
 * only skills the profile already demonstrates may be surfaced.
 */
function changesForSkillSurfacing(base: TailoredResume): ProposedTailoringChange[] {
  const changes: ProposedTailoringChange[] = [];
  const topSkills = new Set(base.skills.map((s) => s.toLowerCase()));
  const demonstrated = demonstratedSkillSet(base);

  for (const project of base.projects) {
    for (const skill of project.skills) {
      const id = normalizeSkill(skill);
      if (!id || !demonstrated.has(id)) continue;
      const name = skillDisplayName(id);
      if (topSkills.has(name.toLowerCase())) continue;
      changes.push({
        id: `tail_surface_${project.sourceId}_${id}`,
        section: 'skills',
        target: name,
        originalContent: '(not listed in skills section)',
        proposedContent: name,
        reason: `"${name}" is demonstrated by your project "${project.title}" but missing from the skills section — surfacing it helps keyword scans.`,
        evidenceSource: `existing project: ${project.title}`,
        confidence: 'high',
        verified: true,
        allowedAction: 'tailor',
        apply: 'surface-project-skill',
        payload: { projectTitle: project.title, skill: name },
        status: 'pending',
      });
      break; // one surfacing suggestion per project, keep the list tight
    }
  }
  return changes;
}

/* ------------------------------------------------------------------ */
/* Main entry                                                          */
/* ------------------------------------------------------------------ */

export interface TailoringProposalResult {
  ok: boolean;
  state?: TailoringReviewState;
  error?: string;
}

/**
 * Run the full tailoring pipeline for (profile, job). Never throws — all
 * failure modes resolve into a usable proposal state with warnings, or a
 * `{ ok: false }` result the UI renders.
 */
export async function createTailoringProposal(
  profile: CandidateProfile,
  job: Job,
): Promise<TailoringProposalResult> {
  // 1-4. Deterministic engines (existing, untouched).
  const match = analyzeJobMatch(profile, job);
  const ats = estimateAtsCompatibility(profile, job);
  const plan = buildJobImprovementPlan(profile, job, match, ats);
  const base = buildTailoredResumeBase(profile);

  // No candidate material at all → nothing to tailor.
  if (base.skills.length === 0 && base.experience.length === 0 && base.projects.length === 0) {
    return { ok: false, error: 'No resume material on your profile yet — add skills, experience or projects first.' };
  }

  // 5. AI pass (optional; every failure degrades gracefully).
  let aiStatus: TailoringAIStatus = 'skipped';
  let aiChanges: ProposedTailoringChange[] = [];
  let aiGaps: { requirement: string; tier: PreservedGap['tier']; detail: string }[] = [];
  const validationNotes: string[] = [];
  const warnings: string[] = [];

  if (isAIEnrichmentAvailable()) {
    aiStatus = 'pending';
    try {
      const result = await tailorResumeWithAI(profile, job, match, ats, plan);
      if (result.ok && result.output) {
        aiStatus = 'ran';
        validationNotes.push(...result.validationNotes);
        for (const [i, change] of result.output.changes.entries()) {
          const mapped = changeFromAI(change, i, profile);
          if (mapped) {
            aiChanges.push(mapped);
          } else {
            validationNotes.push(`changes[${i}] "${change.target}": could not be mapped onto existing resume entries — dropped.`);
          }
        }
        aiGaps = result.output.preservedGaps;
        warnings.push(...result.output.warnings);
      } else {
        aiStatus = 'failed';
        validationNotes.push(...result.errors);
      }
    } catch (err) {
      aiStatus = 'failed';
      validationNotes.push(err instanceof Error ? err.message : String(err));
    }
  } else {
    aiStatus = 'unavailable';
  }

  // Deterministic surfacing suggestions exist even without AI.
  const changes = [...aiChanges, ...changesForSkillSurfacing(base)];

  // 8-9. Proposal with all changes pending.
  const tailoredResume = applyTailoringChanges(base, changes);
  const estimatedTailoredATSScore = estimateAtsCompatibility(resumeToProfileShape(tailoredResume, profile), job).score;

  const proposal: import('../types/resumeTailoring').ResumeTailoringProposal = {
    targetJobId: job.id,
    jobTitle: job.title,
    company: job.company,
    candidateProfileVersion: profileFingerprint(profile),
    generatedAt: new Date().toISOString(),
    baseResume: base,
    originalATSScore: ats.score,
    estimatedTailoredATSScore,
    summary:
      aiStatus === 'ran'
        ? (changes.find((c) => c.apply === 'replace-summary')?.proposedContent ?? base.summary)
        : base.summary,
    changes,
    tailoredResume,
    preservedGaps: buildPreservedGaps(job, match, aiGaps),
    warnings,
    aiProviderStatus: aiStatus,
    validationNotes,
  };

  const state: TailoringReviewState = {
    proposal,
    acceptedResume: base,
    acceptedATSScore: ats.score,
    originalATSScore: ats.score,
    job,
    originalProfile: profile,
  };

  return { ok: true, state };
}

/* ------------------------------------------------------------------ */
/* Accept / reject (state transitions)                                 */
/* ------------------------------------------------------------------ */

/** Set one change's decision and recompute the accepted resume + ATS score. */
export function setChangeDecision(
  state: TailoringReviewState,
  changeId: string,
  decision: 'accepted' | 'rejected',
): TailoringReviewState {
  const changes = state.proposal.changes.map((c) =>
    c.id === changeId ? { ...c, status: decision } : c
  );
  return rebuildWithChanges(state, changes);
}

/** Set every change to the same decision and recompute. */
export function setAllChangesDecision(
  state: TailoringReviewState,
  decision: 'accepted' | 'rejected',
): TailoringReviewState {
  const changes = state.proposal.changes.map((c) => ({ ...c, status: decision }));
  return rebuildWithChanges(state, changes);
}

function rebuildWithChanges(
  state: TailoringReviewState,
  changes: ProposedTailoringChange[],
): TailoringReviewState {
  const proposal = { ...state.proposal, changes };
  const accepted = changes.filter((c) => c.status === 'accepted');
  const acceptedResume = applyTailoringChanges(state.proposal.baseResume, accepted);
  // Score with the SAME deterministic engine and the ORIGINAL profile as the
  // template (profile metadata like completeness/targetRoles stays factual).
  const profileShape = resumeToProfileShape(acceptedResume, state.originalProfile);
  const acceptedATSScore = estimateAtsCompatibility(profileShape, state.job).score;
  return { ...state, proposal, acceptedResume, acceptedATSScore };
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Map a TailoredResume back into a CandidateProfile-shaped object so the
 * EXISTING deterministic ATS engine can score it unchanged. The AI never
 * computes scores — this adapter + estimateAtsCompatibility is the only
 * scoring path.
 */
export function resumeToProfileShape(resume: TailoredResume, originalProfile: CandidateProfile): CandidateProfile {
  return {
    ...originalProfile,
    summary: resume.summary,
    skills: resume.skills.map((name) => {
      const existing = originalProfile.skills.find((s) => s.name.toLowerCase() === name.toLowerCase());
      return existing ?? { name, category: 'tools' as const, proficiency: 'familiar' as const, verified: false, yearsExperience: 0 };
    }),
    experience: resume.experience.map((e) => ({
      id: e.sourceId,
      role: e.role,
      company: e.company,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      description: e.description,
      technologies: e.technologies,
    })),
    projects: resume.projects.map((p) => ({
      id: p.sourceId,
      title: p.title,
      role: originalProfile.projects.find((op) => op.id === p.sourceId)?.role ?? 'Contributor',
      summary: p.summary,
      skills: p.skills,
      metrics: p.metrics,
      repoUrl: p.repoUrl,
      liveUrl: p.liveUrl,
    })),
    education: resume.education.map((e) => ({
      id: e.sourceId,
      degree: e.degree,
      institution: e.institution,
      graduationYear: e.graduationYear,
      gpa: e.gpa,
      coursework: originalProfile.education.find((oe) => oe.id === e.sourceId)?.coursework ?? [],
    })),
  };
}

/** Canonical skill set demonstrated anywhere on the base resume. */
function demonstratedSkillSet(base: TailoredResume): Set<CanonicalSkill> {
  const set = new Set<CanonicalSkill>();
  for (const s of base.skills) {
    const id = normalizeSkill(s);
    if (id) set.add(id);
  }
  for (const e of base.experience) {
    for (const t of e.technologies) {
      const id = normalizeSkill(t);
      if (id) set.add(id);
    }
  }
  for (const p of base.projects) {
    for (const s of p.skills) {
      const id = normalizeSkill(s);
      if (id) set.add(id);
    }
  }
  return set;
}
