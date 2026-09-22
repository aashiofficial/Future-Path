/**
 * Job improvement engine.
 *
 * For every important missing requirement, determines what the user can
 * LEGITIMATELY do — never fabricate experience, never claim unheld skills.
 * Also estimates the score delta each improvement would produce (estimate
 * only, clearly labeled).
 *
 * Pure and deterministic.
 */
import type { CandidateProfile } from '../types/profile';
import type { Job, JobMatchResult } from '../types/jobIntel';
import type { AtsEstimate } from './atsEstimate';
import { normalizeSkill, profileSkillSet, skillDisplayName } from './skillNormalization.ts';

export type ImprovementCategory =
  | 'already_demonstrated_rephrase'
  | 'strengthen_project_evidence'
  | 'build_project'
  | 'learn_skill'
  | 'qualification_gap';

export interface ImprovementSuggestion {
  id: string;
  /** The requirement this addresses (raw string from the job). */
  requirement: string;
  category: ImprovementCategory;
  title: string;
  detail: string;
  /** Estimated ATS point gain if completed (estimate only). */
  estimatedGain: number;
  /** Skill name after normalization, when applicable. */
  canonicalSkill?: string;
}

export interface JobImprovementPlan {
  suggestions: ImprovementSuggestion[];
  /** Estimated ATS Compatibility if every suggestion were completed. */
  projectedAts: number;
  currentAts: number;
  disclaimer: string;
}

export const IMPROVEMENT_DISCLAIMER =
  'Projected scores are estimates of the Estimated ATS Compatibility diagnostic only. They do not imply any employer\u2019s ATS would produce these numbers.';

/** Categories of requirements ordered by importance. */
const REQUIRED_BEFORE_PREFERRED = (a: ImprovementSuggestion, b: ImprovementSuggestion) => {
  return b.estimatedGain - a.estimatedGain;
};

/**
 * Weighted point value of a single required skill in the ATS composite.
 * Required skills are 30% of the score; one skill out of N is 30/N points.
 */
function perRequiredSkillPoints(job: Job): number {
  return job.requiredSkills.length === 0 ? 0 : (30 / job.requiredSkills.length);
}

function perPreferredSkillPoints(job: Job): number {
  return job.preferredSkills.length === 0 ? 0 : (15 / job.preferredSkills.length);
}

export function buildJobImprovementPlan(
  profile: CandidateProfile,
  job: Job,
  match: JobMatchResult,
  ats: AtsEstimate
): JobImprovementPlan {
  const demonstrated = profileSkillSet(profile);
  const suggestions: ImprovementSuggestion[] = [];
  let seq = 0;

  const pointsPerRequired = perRequiredSkillPoints(job);
  const pointsPerPreferred = perPreferredSkillPoints(job);

  /* 1. Rephrase opportunities: job says X, profile demonstrates an alias of X. */
  for (const requirement of [...job.requiredSkills, ...job.preferredSkills]) {
    const id = normalizeSkill(requirement);
    if (id && demonstrated.has(id)) {
      // Demonstrated under different terminology — suggest aligning wording.
      const rawProfileNames = profile.skills
        .filter((s) => normalizeSkill(s.name) === id)
        .map((s) => s.name);
      const needsRephrase = rawProfileNames.length > 0 && rawProfileNames.some((n) => n.toLowerCase() !== requirement.toLowerCase());
      if (needsRephrase) {
        suggestions.push({
          id: `imp_${seq++}`,
          requirement,
          category: 'already_demonstrated_rephrase',
          title: `Already demonstrated — align terminology`,
          detail: `Your profile shows "${rawProfileNames[0]}" which covers the job's "${requirement}". Consider using the job's terminology where it is accurate for your experience — never claim a variant you haven't used.`,
          estimatedGain: 0, // wording alignment is honest but gains little
          canonicalSkill: skillDisplayName(id),
        });
      }
    }
  }

  /* 2. Missing REQUIRED skills: strongest lever. */
  for (const requirement of match.missingRequiredSkills) {
    const id = normalizeSkill(requirement);
    const isToolLike = /docker|aws|gcp|azure|kubernetes|terraform|redis|kafka|airflow|tableau|powerbi/i.test(requirement);
    const isAiSystemSkill = id !== null && ['rag', 'llm', 'agents', 'vector-db', 'promptengineering', 'langchain', 'deeplearning'].includes(id);
    const isFramework = /react|fastapi|django|flask|pytorch|tensorflow|next\.?js|node/i.test(requirement);

    let category: ImprovementCategory;
    let title: string;
    let detail: string;
    let gain = pointsPerRequired;

    if (!id) {
      // Uncatalogued requirement — likely a qualification-type gap.
      category = 'qualification_gap';
      title = 'Unclassified requirement';
      detail = `"${requirement}" is stated as mandatory but isn't a recognized tool/skill. Determine whether it's a certification, domain knowledge, or experience claim — and only pursue it if legitimate.`;
      gain = pointsPerRequired;
    } else if (isAiSystemSkill) {
      category = 'build_project';
      title = `Build a ${skillDisplayName(id)} project`;
      detail = `Ship a small, real project demonstrating ${skillDisplayName(id)} — e.g. a working demo with measurable behavior — and feature it with a summary naming the skill explicitly.`;
    } else if (isToolLike) {
      category = 'learn_skill';
      title = `Learn ${skillDisplayName(id)} fundamentals`;
      detail = `Work through ${skillDisplayName(id)} fundamentals, then containerize/deploy one of your existing projects with it so the claim is backed by real use.`;
    } else if (isFramework) {
      category = 'build_project';
      title = `Build a small project with ${skillDisplayName(id)}`;
      detail = `Ship a focused project using ${skillDisplayName(id)} and feature it in your profile with a summary naming the technology explicitly.`;
    } else {
      category = 'strengthen_project_evidence';
      title = `Add ${skillDisplayName(id)} evidence to an existing project`;
      detail = `If any of your projects already touched ${skillDisplayName(id)}, name it in the project summary; otherwise extend a project to genuinely use it. Do not list it without real use.`;
    }

    suggestions.push({
      id: `imp_${seq++}`,
      requirement,
      category,
      title,
      detail,
      estimatedGain: +gain.toFixed(1),
      canonicalSkill: id ? skillDisplayName(id) : undefined,
    });
  }

  /* 3. Missing PREFERRED skills: smaller lever. */
  for (const requirement of match.missingPreferredSkills) {
    const id = normalizeSkill(requirement);
    if (!id) continue;
    suggestions.push({
      id: `imp_${seq++}`,
      requirement,
      category: 'learn_skill',
      title: `Familiarize with ${skillDisplayName(id)} (preferred)`,
      detail: `${skillDisplayName(id)} is a nice-to-have here. A tutorial-level pass plus one applied exercise gives you honest talking points for interviews.`,
      estimatedGain: +pointsPerPreferred.toFixed(1),
      canonicalSkill: skillDisplayName(id),
    });
  }

  /* 4. Experience / education qualification gaps. */
  if (!match.experienceMatch.met && job.minimumExperience !== null) {
    suggestions.push({
      id: `imp_${seq++}`,
      requirement: `${job.minimumExperience}+ years experience`,
      category: 'qualification_gap',
      title: 'Experience requirement gap',
      detail: `The role asks for ${job.minimumExperience}+ years; your profile shows ~${(profile.experience.length > 0 ? 'some' : 'no')} professional experience. Never inflate dates or invent roles. Instead: maximize the impact framing of internships/projects, and consider roles at your actual level.`,
      estimatedGain: +(15 * 0.6).toFixed(1),
    });
  }
  if (!match.educationMatch.met && job.requiredEducation) {
    suggestions.push({
      id: `imp_${seq++}`,
      requirement: job.requiredEducation,
      category: 'qualification_gap',
      title: 'Education requirement gap',
      detail: `The posting states "${job.requiredEducation}". If you have equivalent practical experience, say so explicitly in your summary; some employers accept it. Do not claim a degree you don't hold.`,
      estimatedGain: +(10 * 0.6).toFixed(1),
    });
  }

  /* 5. Project evidence booster when evidence is weak. */
  if (match.projectEvidence.score < 40 && profile.projects.length > 0 && job.requiredSkills.length > 0) {
    suggestions.push({
      id: `imp_${seq++}`,
      requirement: 'Project evidence',
      category: 'strengthen_project_evidence',
      title: 'Feature a project that uses this stack',
      detail: 'None of your current projects strongly overlap this role\u2019s parsed skill set. Extend one existing project toward the role\u2019s core technologies rather than starting from zero.',
      estimatedGain: +(10 * 0.5).toFixed(1),
    });
  }

  suggestions.sort(REQUIRED_BEFORE_PREFERRED);

  /* Projected score: capped so estimates never exceed 100 or the structural max. */
  const totalGain = suggestions.reduce((sum, s) => sum + s.estimatedGain, 0);
  const projectedAts = Math.min(100, Math.round(ats.score + totalGain));

  return {
    suggestions,
    projectedAts,
    currentAts: ats.score,
    disclaimer: IMPROVEMENT_DISCLAIMER,
  };
}
