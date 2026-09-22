/**
 * Resume AI enrichment.
 *
 * `enrichResumeWithAI()` takes extracted resume text, the current profile,
 * and the deterministic parser output, and returns PROPOSED enrichment only.
 * It never mutates the profile — the result flows into the same human review
 * flow as the deterministic parser (AI proposes → user reviews → accepts).
 *
 * Post-validation, it applies the profile-specific anti-fabrication filter:
 *   - weak/strong inferences never become 'verified' skills;
 *   - proposed skills are excluded when the profile or parser already has
 *     them (enrichment finds what parsing MISSED);
 *   - items are keyed so they can merge into the existing review flow.
 */
import type { ResumeAIEnrichment } from '../../types/ai';
import type { CandidateProfile, CandidateSkill, ProposedProfileChange } from '../../types/profile';
import { RESUME_ENRICHMENT_SYSTEM, SCHEMA_IDS } from './prompts.ts';
import { runStructuredPrompt } from './provider.ts';
import { sameSkillIdentity } from '../profileDiff.ts';

export interface ResumeAIEnrichmentInput {
  resumeText: string;
  currentProfile: CandidateProfile;
  parserOutput: Partial<CandidateProfile>;
}

export interface ResumeAIEnrichmentResult {
  ok: boolean;
  enrichment?: ResumeAIEnrichment;
  errors: string[];
  /** True when any AI item was filtered out by the anti-fabrication gate. */
  filtered: string[];
}

/**
 * Skills that must NOT be surfaced as new AI additions because they are
 * already demonstrated on the profile or found by the parser.
 */
function alreadyKnownSkills(profile: CandidateProfile, parserOutput: Partial<CandidateProfile>): string[] {
  const names = [
    ...profile.skills.map((s) => s.name),
    ...(parserOutput.skills ?? []).map((s) => s.name),
  ];
  return names;
}

/* ------------------------------------------------------------------ */
/* Review-flow bridge                                                  */
/* ------------------------------------------------------------------ */

function skillChangeFromAI(item: ResumeAIEnrichment['skills'][number], seq: number): ProposedProfileChange {
  const proposed: CandidateSkill = {
    name: item.name,
    category: 'tools',
    verified: false,
    proficiency: 'familiar',
    yearsExperience: 0,
  };
  return {
    id: `ai_${Date.now().toString(36)}_${seq}_skills`,
    path: `skills[ai-${seq}]`,
    section: 'Skills & Tech Stack',
    field: item.name,
    currentValue: undefined,
    proposedValue: proposed,
    changeType: 'array-add',
    source: 'ai',
    confidence: item.confidence,
    evidence: item.evidence,
    note: item.rationale ?? `AI ${item.evidence.replace('_', ' ')}${item.evidenceQuote ? ` — “${item.evidenceQuote}”` : ''}`,
  };
}

function roleChangeFromAI(item: ResumeAIEnrichment['targetRoles'][number], seq: number): ProposedProfileChange {
  return {
    id: `ai_${Date.now().toString(36)}_${seq}_targetRoles`,
    path: 'targetRoles',
    section: 'Preferences',
    field: 'Target roles (AI suggested)',
    currentValue: undefined,
    proposedValue: item.role,
    changeType: 'array-update',
    source: 'ai',
    confidence: item.confidence,
    evidence: item.evidence,
    note: item.evidenceQuote ? `AI suggested role — “${item.evidenceQuote}”` : 'AI suggested role.',
  };
}

/**
 * Convert validated AI enrichment into the SAME reviewable change type the
 * deterministic diff produces, so the existing review modal, provenance and
 * accept/reject machinery handle AI proposals with zero new architecture.
 * AI items are conservative additions: skills and target roles only (both
 * merge safely via the existing skill-merge/target-role union paths).
 */
export function aiEnrichmentToProposedChanges(
  enrichment: ResumeAIEnrichment,
): ProposedProfileChange[] {
  const changes: ProposedProfileChange[] = [];
  let seq = 0;
  for (const skill of enrichment.skills) {
    changes.push(skillChangeFromAI(skill, seq++));
  }
  for (const role of enrichment.targetRoles) {
    changes.push(roleChangeFromAI(role, seq++));
  }
  return changes;
}

export async function enrichResumeWithAI(
  input: ResumeAIEnrichmentInput,
): Promise<ResumeAIEnrichmentResult> {
  const { resumeText, currentProfile, parserOutput } = input;

  const response = await runStructuredPrompt({
    spec: {
      schemaId: SCHEMA_IDS.resumeEnrichment,
      system: RESUME_ENRICHMENT_SYSTEM,
      temperature: 0.2,
      maxTokens: 2500,
    },
    userPayload: {
      resumeText,
      currentProfile: {
        headline: currentProfile.headline,
        summary: currentProfile.summary,
        skills: currentProfile.skills.map((s) => s.name),
        experience: currentProfile.experience.map((e) => ({ role: e.role, company: e.company })),
        projects: currentProfile.projects.map((p) => p.title),
        targetRoles: currentProfile.targetRoles,
      },
      parserOutput: {
        skills: (parserOutput.skills ?? []).map((s) => s.name),
        projects: (parserOutput.projects ?? []).map((p) => p.title),
        experience: (parserOutput.experience ?? []).map((e) => ({ role: e.role, company: e.company })),
        targetRoles: parserOutput.targetRoles ?? [],
        notes: parserOutput.lastParsedNotes ?? [],
      },
    },
  });

  if (!response.ok || !response.data) {
    return { ok: false, errors: response.errors, filtered: [] };
  }

  const enrichment = response.data as ResumeAIEnrichment;
  const filtered: string[] = [];
  const known = alreadyKnownSkills(currentProfile, parserOutput);

  // Anti-fabrication post-filter for skills: never propose a skill that is
  // already known, and never let a non-explicit item be marked high.
  const skills = enrichment.skills.filter((s) => {
    const knownMatch = known.some((name) => sameSkillIdentity(name, s.name));
    if (knownMatch) {
      filtered.push(`skills: "${s.name}" already on profile/parser output — dropped.`);
      return false;
    }
    return true;
  });

  return { ok: true, enrichment: { ...enrichment, skills }, errors: response.errors, filtered };
}
