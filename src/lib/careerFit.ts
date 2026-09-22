/**
 * Deterministic career-fit scoring engine.
 *
 * Scores a CandidateProfile against every career in the catalog and produces
 * explainable, ranked "Career Fit Estimate" results. The score is a heuristic
 * estimate of demonstrated-signal alignment — NOT an objective prediction of
 * hiring outcomes.
 *
 * Pure functions only: same profile in, same ranked list out. No AI, no I/O.
 */
import type { CandidateProfile } from '../types/profile';
import { CAREER_CATALOG } from '../data/careerFramework.ts';
import type { CareerDefinition } from '../data/careerFramework.ts';
import {
  normalizeSkill,
  normalizeSkillList,
  profileSkillSet,
  skillDisplayName,
  type CanonicalSkill,
} from './skillNormalization.ts';

export type FitConfidence = 'high' | 'medium' | 'low';

/** Weights: demonstrated evidence counts more than prose mentions. */
export const FIT_WEIGHTS = {
  required: 0.5,
  important: 0.35,
  optional: 0.15,
} as const;

/** A career's score is only "high confidence" when all required skills are covered. */
const FULL_REQUIRED_COVERAGE_SCORE = 100;

export interface CareerFit {
  career: CareerDefinition;
  /** Career Fit Estimate, 0–100. Deterministic; not an objective prediction. */
  score: number;
  /** Canonical ids demonstrated anywhere on the profile for this career. */
  matchedSkills: CanonicalSkill[];
  /** Important+required skills NOT demonstrated (display names). */
  missingSkills: string[];
  /** Required skills specifically not demonstrated (display names). */
  missingRequired: string[];
  /** Human-readable strengths derived from actual profile evidence. */
  strengths: string[];
  /** Why this career was recommended, referencing the profile. */
  explanation: string;
  /** The next 3–5 highest-value skills to learn, in order. */
  nextPriorities: string[];
  confidence: FitConfidence;
  /** Coverage ratios used to compute the score (for transparency UI). */
  breakdown: {
    requiredCovered: number;
    requiredTotal: number;
    importantCovered: number;
    importantTotal: number;
    optionalCovered: number;
    optionalTotal: number;
    evidenceBonus: number;
  };
}

function demonstratedEvidenceCount(
  profile: CandidateProfile,
  skillId: CanonicalSkill,
): number {
  let count = 0;
  for (const s of profile.skills) {
    if (normalizeSkill(s.name) === skillId) count++;
  }
  for (const e of profile.experience) {
    for (const t of e.technologies) {
      if (normalizeSkill(t) === skillId) count++;
    }
  }
  for (const p of profile.projects) {
    for (const t of p.skills) {
      if (normalizeSkill(t) === skillId) count++;
    }
  }
  return count;
}

/** Next 3–5 highest-value skills: required gaps first, then important, then optional. */
function computeNextPriorities(
  missingRequired: CanonicalSkill[],
  missingImportant: CanonicalSkill[],
  missingOptional: CanonicalSkill[],
): string[] {
  const ordered = [...missingRequired, ...missingImportant, ...missingOptional];
  const target = Math.min(5, Math.max(3, ordered.length));
  return ordered.slice(0, target).map(skillDisplayName);
}

export function computeCareerFit(
  profile: CandidateProfile,
  career: CareerDefinition,
  demonstrated: Set<CanonicalSkill>,
): CareerFit {
  const covered = <T extends CanonicalSkill>(list: T[]) => list.filter((id) => demonstrated.has(id));

  const reqCovered = covered(career.requiredSkills);
  const impCovered = covered(career.importantSkills);
  const optCovered = covered(career.optionalSkills);

  const reqRatio = career.requiredSkills.length > 0 ? reqCovered.length / career.requiredSkills.length : 1;
  const impRatio = career.importantSkills.length > 0 ? impCovered.length / career.importantSkills.length : 1;
  const optRatio = career.optionalSkills.length > 0 ? optCovered.length / career.optionalSkills.length : 1;

  // Evidence bonus: extra demonstrated skills beyond the first mention add a
  // small amount, rewarding depth (capped so it can't dominate coverage).
  let evidenceBonus = 0;
  for (const id of [...career.requiredSkills, ...career.importantSkills]) {
    const mentions = demonstratedEvidenceCount(profile, id);
    if (mentions > 1) evidenceBonus += Math.min(mentions - 1, 3) * 0.5;
  }
  evidenceBonus = Math.min(evidenceBonus, 6);

  const raw =
    reqRatio * FIT_WEIGHTS.required +
    impRatio * FIT_WEIGHTS.important +
    optRatio * FIT_WEIGHTS.optional;
  const score = Math.round(Math.min(100, raw * 100 + evidenceBonus));

  const matchedSkills = [...new Set([...reqCovered, ...impCovered, ...optCovered])];
  const missingReqIds = career.requiredSkills.filter((id) => !demonstrated.has(id));
  const missingImpIds = career.importantSkills.filter((id) => !demonstrated.has(id));
  const missingOptIds = career.optionalSkills.filter((id) => !demonstrated.has(id));

  const missingSkills = [
    ...missingReqIds.map(skillDisplayName),
    ...missingImpIds.map(skillDisplayName),
    ...missingOptIds.map(skillDisplayName),
  ];

  const strengths: string[] = [];
  if (reqCovered.length > 0) {
    strengths.push(
      `Core stack in place: ${reqCovered.map(skillDisplayName).join(', ')}.`
    );
  }
  const strongDifferentiators = impCovered.slice(0, 3);
  if (strongDifferentiators.length > 0) {
    strengths.push(
      `Beyond the basics: ${strongDifferentiators.map(skillDisplayName).join(', ')}.`
    );
  }
  const totalEvidence = profile.skills.length + profile.projects.length * 2 + profile.experience.length * 2;
  if (totalEvidence >= 8) {
    strengths.push(
      `${profile.projects.length} project${profile.projects.length === 1 ? '' : 's'} and ${profile.experience.length} experience entr${profile.experience.length === 1 ? 'y' : 'ies'} provide portfolio evidence.`
    );
  }

  const confidence: FitConfidence =
    score >= 75 && missingReqIds.length === 0
      ? 'high'
      : score >= 45
      ? 'medium'
      : 'low';

  const explanation = missingReqIds.length === 0
    ? `Your demonstrated skills cover all ${career.requiredSkills.length} core requirements for ${career.name}${impCovered.length > 0 ? `, plus ${impCovered.length} differentiator${impCovered.length === 1 ? '' : 's'}` : ''}.`
    : `You already demonstrate ${matchedSkills.length} of the skills ${career.name} hiring screens for; the main gaps are ${missingReqIds.slice(0, 3).map(skillDisplayName).join(', ')}${missingReqIds.length > 3 ? ', and others' : ''}.`;

  return {
    career,
    score,
    matchedSkills,
    missingSkills,
    missingRequired: missingReqIds.map(skillDisplayName),
    strengths,
    explanation,
    nextPriorities: computeNextPriorities(missingReqIds, missingImpIds, missingOptIds),
    confidence,
    breakdown: {
      requiredCovered: reqCovered.length,
      requiredTotal: career.requiredSkills.length,
      importantCovered: impCovered.length,
      importantTotal: career.importantSkills.length,
      optionalCovered: optCovered.length,
      optionalTotal: career.optionalSkills.length,
      evidenceBonus: Math.round(evidenceBonus * 10) / 10,
    },
  };
}

/** Score the profile against the whole catalog, ranked best-first. */
export function rankCareerFits(profile: CandidateProfile): CareerFit[] {
  const demonstrated = profileSkillSet(profile);
  const fits = CAREER_CATALOG.map((career) => computeCareerFit(profile, career, demonstrated));
  return fits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.career.name.localeCompare(b.career.name);
  });
}

/**
 * Gap analysis for one career: what you have, what's missing, what to learn next.
 */
export interface CareerGapAnalysis {
  youHave: string[];
  missing: string[];
  learnNext: string[];
}

export function analyzeCareerGaps(
  profile: CandidateProfile,
  career: CareerDefinition,
): CareerGapAnalysis {
  const demonstrated = profileSkillSet(profile);

  const allCareerSkills: CanonicalSkill[] = [
    ...career.requiredSkills,
    ...career.importantSkills,
    ...career.optionalSkills,
  ];
  const youHave = allCareerSkills
    .filter((id) => demonstrated.has(id))
    .map(skillDisplayName);
  const missing = allCareerSkills
    .filter((id) => !demonstrated.has(id))
    .map(skillDisplayName);

  const missingReqIds = career.requiredSkills.filter((id) => !demonstrated.has(id));
  const missingImpIds = career.importantSkills.filter((id) => !demonstrated.has(id));
  const missingOptIds = career.optionalSkills.filter((id) => !demonstrated.has(id));

  return {
    youHave,
    missing,
    learnNext: computeNextPriorities(missingReqIds, missingImpIds, missingOptIds),
  };
}

// Re-exports so feature code can share a single import surface.
export { normalizeSkillList, profileSkillSet, FULL_REQUIRED_COVERAGE_SCORE };
