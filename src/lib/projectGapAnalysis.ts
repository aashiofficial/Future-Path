/**
 * Skill-gap project intelligence — "What should I build?".
 *
 * Deterministic: collects the missing skills for one job, clusters them into
 * coherent stacks, scores project templates by how many gaps they close, and
 * returns ranked recommendations. No LLM required — AI may later improve
 * descriptions, but the recommendation itself stays deterministic.
 *
 * Pure functions only: same profile + job in, same recommendations out.
 */
import type { CandidateProfile } from '../types/profile';
import type { Job, JobMatchResult } from '../types/jobIntel';
import { PROJECT_TEMPLATES, type ProjectTemplate } from '../data/projectTemplates.ts';
import {
  normalizeSkill,
  skillDisplayName,
  profileSkillSet,
  type CanonicalSkill,
} from './skillNormalization.ts';
import type { JobImprovementPlan } from './jobImprovement.ts';

/** One ranked "build this" recommendation. */
export interface ProjectRecommendation {
  template: ProjectTemplate;
  /** 0–100 fit: coverage of this job's missing skills + bonus for required-tier coverage. */
  score: number;
  /** Missing skills (display names) this project would demonstrate. */
  gapsClosed: string[];
  /** Missing REQUIRED skills (display names) this project would demonstrate. */
  requiredGapsClosed: string[];
  /** Canonical ids of the closed gaps (for joins with the improvement plan). */
  gapIds: CanonicalSkill[];
  /** Number of the job's required skills the candidate already has (tie-breaker). */
  existingRequiredOverlap: number;
}

export interface ProjectGapAnalysis {
  /** Ranked recommendations, best first. */
  recommendations: ProjectRecommendation[];
  /** Missing skills no template covers — honest "no shortcut" surface. */
  uncoveredGaps: string[];
  /** Canonical ids of missing required skills the analysis was run against. */
  analyzedGapIds: CanonicalSkill[];
  disclaimer: string;
}

export const PROJECT_GAP_DISCLAIMER =
  'Recommendations are deterministic matches between your missing skills and buildable project templates. Building a project is legitimate evidence only if you actually build and can explain every part of it.';

/** Cluster shapes: groups of canonical skills that one coherent project naturally covers. */
const CLUSTERS: { name: string; skills: CanonicalSkill[] }[] = [
  { name: 'RAG / GenAI backend', skills: ['rag', 'llm', 'vector-db', 'langchain', 'promptengineering'] },
  { name: 'AI agents', skills: ['agents', 'llm', 'rag', 'promptengineering'] },
  { name: 'Python API backend', skills: ['python', 'fastapi', 'django', 'flask', 'restapi'] },
  { name: 'Data & persistence', skills: ['postgresql', 'sql', 'redis', 'mongodb', 'sqlite'] },
  { name: 'Deployment & ops', skills: ['docker', 'kubernetes', 'cicd', 'aws', 'gcp', 'azure', 'terraform', 'linux'] },
  { name: 'ML core', skills: ['machinelearning', 'deeplearning', 'pytorch', 'tensorflow', 'scikitlearn'] },
  { name: 'Data engineering', skills: ['pandas', 'numpy', 'spark', 'airflow', 'dbt', 'data-analysis'] },
  { name: 'Frontend', skills: ['react', 'nextjs', 'vue', 'angular', 'tailwind', 'htmlcss', 'typescript'] },
  { name: 'Security & auth', skills: ['security', 'auth'] },
  { name: 'Event-driven systems', skills: ['streaming-data', 'microservices', 'system-design'] },
];

/** Weight of one closed required-skill gap vs one preferred-skill gap. */
const REQUIRED_GAP_WEIGHT = 1;
const PREFERRED_GAP_WEIGHT = 0.35;
/** Bonus per co-clustered skill pair inside one project (coherence signal). */
const CLUSTER_COHERENCE_BONUS = 0.15;
/** Score bonus for covering 3+ of the job's missing required skills. */
const MULTI_REQUIRED_BONUS = 8;

/**
 * The missing skills for this job: every missing required skill, plus missing
 * preferred skills (demoted). Qualification gaps (years/education) are NOT
 * project-shaped and are intentionally excluded.
 */
export function collectMissingSkills(job: Job, match: JobMatchResult): CanonicalSkill[] {
  const missing: CanonicalSkill[] = [];
  for (const skill of match.missingRequiredSkills) {
    const id = normalizeSkill(skill);
    if (id) missing.push(id);
  }
  for (const skill of match.missingPreferredSkills) {
    const id = normalizeSkill(skill);
    if (id) missing.push(id);
  }
  return [...new Set(missing)];
}

/**
 * Score one template against the missing-skill set. Deterministic and
 * explainable: coverage of missing skills dominates; coherence (several gaps
 * from the same cluster closed by one build) adds a bounded bonus.
 */
export function scoreTemplate(
  template: ProjectTemplate,
  missingRequired: Set<CanonicalSkill>,
  missingPreferred: Set<CanonicalSkill>,
): { score: number; gapIds: CanonicalSkill[] } {
  const gapIds: CanonicalSkill[] = template.skillsDemonstrated.filter(
    (s) => missingRequired.has(s) || missingPreferred.has(s)
  );

  if (gapIds.length === 0) {
    return { score: 0, gapIds };
  }

  let raw = 0;
  let coherence = 0;
  for (const id of gapIds) {
    const isRequired = missingRequired.has(id);
    raw += isRequired ? REQUIRED_GAP_WEIGHT : PREFERRED_GAP_WEIGHT;
    // Coherence: skill shares a cluster with another closed gap → one project
    // tells a coherent story instead of checking random boxes.
    const cluster = CLUSTERS.find((c) => c.skills.includes(id));
    if (cluster && cluster.skills.some((other) => other !== id && gapIds.includes(other))) {
      coherence += CLUSTER_COHERENCE_BONUS;
    }
  }

  const requiredCovered = gapIds.filter((id) => missingRequired.has(id)).length;
  if (requiredCovered >= 3) raw += MULTI_REQUIRED_BONUS;

  const maxRaw = missingRequired.size * REQUIRED_GAP_WEIGHT + missingPreferred.size * PREFERRED_GAP_WEIGHT;
  const score = Math.round(Math.min(100, (raw / Math.max(maxRaw, 1)) * 100));
  return { score, gapIds };
}

/**
 * Rank project templates for (profile, job) against the job's missing skills.
 * Templates that close zero gaps are excluded; uncovered gaps are reported.
 */
export function analyzeProjectGaps(
  profile: CandidateProfile,
  job: Job,
  match: JobMatchResult,
  plan?: JobImprovementPlan,
): ProjectGapAnalysis {
  void plan; // accepted for future joins; the analysis itself is match-driven
  const demonstrated = profileSkillSet(profile);

  const missingRequired = new Set<CanonicalSkill>();
  for (const skill of match.missingRequiredSkills) {
    const id = normalizeSkill(skill);
    if (id && !demonstrated.has(id)) missingRequired.add(id);
  }
  const missingPreferred = new Set<CanonicalSkill>();
  for (const skill of match.missingPreferredSkills) {
    const id = normalizeSkill(skill);
    if (id && !demonstrated.has(id)) missingPreferred.add(id);
  }

  // Existing overlap with required skills — a project reusing what you already
  // know is faster to ship, used as a bounded tie-breaker.
  const jobRequiredIds = job.requiredSkills
    .map(normalizeSkill)
    .filter((x): x is CanonicalSkill => x !== null);
  const existingRequiredOverlap = jobRequiredIds.filter((id) => demonstrated.has(id)).length;

  const recommendations: ProjectRecommendation[] = [];
  const covered = new Set<CanonicalSkill>();

  const scored = PROJECT_TEMPLATES.map((template) => {
    const { score, gapIds } = scoreTemplate(template, missingRequired, missingPreferred);
    return { template, score, gapIds };
  })
    .filter((r) => r.gapIds.length > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // Tie-breakers: required coverage first, then difficulty (easier first).
      const reqA = a.gapIds.filter((id) => missingRequired.has(id)).length;
      const reqB = b.gapIds.filter((id) => missingRequired.has(id)).length;
      if (reqB !== reqA) return reqB - reqA;
      const diffOrder = { Beginner: 0, Intermediate: 1, Advanced: 2 } as const;
      return diffOrder[a.template.difficulty] - diffOrder[b.template.difficulty];
    });

  for (const { template, score, gapIds } of scored.slice(0, 5)) {
    for (const id of gapIds) covered.add(id);
    recommendations.push({
      template,
      score,
      gapsClosed: gapIds.map((id) => skillDisplayName(id)),
      requiredGapsClosed: gapIds.filter((id) => missingRequired.has(id)).map((id) => skillDisplayName(id)),
      gapIds,
      existingRequiredOverlap,
    });
  }

  const uncovered = [...missingRequired, ...missingPreferred]
    .filter((id) => !covered.has(id))
    .map((id) => skillDisplayName(id));

  return {
    recommendations,
    uncoveredGaps: uncovered,
    analyzedGapIds: [...missingRequired, ...missingPreferred],
    disclaimer: PROJECT_GAP_DISCLAIMER,
  };
}
