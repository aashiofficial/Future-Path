/**
 * Structured Job model for the Job Intelligence Engine.
 *
 * Deliberately separate from CandidateProfile: a Job is the *demand* side,
 * produced either by the deterministic job-description parser or (later) by
 * structured importers. Nothing here is candidate-specific.
 */

export type EmploymentType = 'Full-time' | 'Part-time' | 'Contract' | 'Internship' | 'Unknown';

export type JobSource = 'pasted' | 'manual' | 'imported';

export interface RequiredKeyword {
  keyword: string;
  /** 'required' | 'preferred' — drives weighting and recommendation logic. */
  tier: 'required' | 'preferred';
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  employmentType: EmploymentType;
  description: string;
  /** Hard requirements — missing these is a serious signal. */
  requiredSkills: string[];
  /** Nice-to-haves — used as tie-breakers, never disqualifying alone. */
  preferredSkills: string[];
  requiredEducation: string;
  preferredEducation: string;
  /** Minimum years of experience explicitly demanded, or null when unstated. */
  minimumExperience: number | null;
  preferredExperience: number | null;
  /** Other ATS-relevant keywords scanned for in the candidate corpus. */
  requiredKeywords: string[];
  responsibilities: string[];
  source: JobSource;
  sourceUrl: string;
  /** Raw text the job was parsed from (empty for manual entry). */
  rawText?: string;
  /** Fields the parser could not confidently determine. */
  unparsedFields?: string[];
}

/**
 * What the user typed into the "Analyze a job" form — the parser's input.
 * `description` is required; metadata overrides are optional and win over
 * anything the parser extracts.
 */
export interface JobDescriptionInput {
  description: string;
  title?: string;
  company?: string;
  location?: string;
}

/** Per-category match breakdown. */
export interface JobMatchCategory {
  key: string;
  label: string;
  score: number; // 0-100
  weight: number; // 0-1
  matched: string[];
  missing: string[];
  note: string;
}

export type JobRecommendation = 'APPLY_NOW' | 'TAKE_A_CHANCE' | 'WATCHLIST';

export interface JobMatchResult {
  /** Overall candidate-job match, 0-100. Deterministic. */
  overallMatchScore: number;
  matchedRequiredSkills: string[];
  missingRequiredSkills: string[];
  matchedPreferredSkills: string[];
  missingPreferredSkills: string[];
  educationMatch: { score: number; note: string; met: boolean };
  experienceMatch: { score: number; note: string; met: boolean };
  titleAlignment: { score: number; note: string };
  projectEvidence: { score: number; note: string; bestProject: string | null };
  categories: JobMatchCategory[];
  strengths: string[];
  risks: { gap: string; impact: 'High' | 'Medium' | 'Low'; detail: string }[];
  recommendation: JobRecommendation;
  /** Why the recommendation was issued — shown in the UI. */
  recommendationReason: string;
}
