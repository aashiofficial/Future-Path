import { JobCategory } from './job';

export type MatchCategoryKey =
  | 'required_skills'
  | 'preferred_skills'
  | 'experience'
  | 'education'
  | 'title_alignment'
  | 'project_evidence'
  | 'resume_structure';

export interface MatchCategory {
  key: MatchCategoryKey;
  label: string;
  /** 0 - 100 */
  score: number;
  /** 0 - 1, sums to 1 across categories */
  weight: number;
  /** Keywords / criteria present in the candidate profile */
  matched: string[];
  /** Keywords / criteria absent from the candidate profile */
  missing: string[];
  /** Short deterministic explanation of how the score was derived */
  note: string;
}

export interface MatchSignal {
  point: string;
  evidence: string;
}

export interface MatchRisk {
  gap: string;
  impact: 'High' | 'Medium' | 'Low';
  suggestion: string;
}

export type MatchRating = 'Strong Match' | 'Competitive' | 'Stretch Role' | 'Low Match';

/**
 * Result of the deterministic match engine for one (profile, job) pair.
 *
 * IMPORTANT: `atsEstimate` is an *estimated* ATS compatibility derived from
 * keyword coverage and resume structure. It is NOT the employer's actual ATS
 * score — no external ATS can be observed from the outside.
 */
export interface MatchResult {
  /** Overall weighted match, 0 - 100 (strategy-adjusted) */
  score: number;
  rating: MatchRating;
  category: JobCategory;
  /** Estimated ATS compatibility, 0 - 100 (keyword + structure biased) */
  atsEstimate: number;
  /** Average keyword coverage across required + preferred skills, 0 - 100 */
  keywordMatchPercentage: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  /** Per-category diagnostic breakdown */
  categories: MatchCategory[];
  whyYouMatch: MatchSignal[];
  whyYouDoNotMatch: MatchRisk[];
  recommendedProjectIds: string[];
}