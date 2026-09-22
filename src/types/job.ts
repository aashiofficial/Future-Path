import { MatchResult } from './match';

export type JobCategory = 'APPLY_NOW' | 'TAKE_A_CHANCE' | 'WATCHLIST';

export interface TailoredKit {
  headlineAdjustment: string;
  tailoredSummary: string;
  highlightBullets: string[];
  outreachMessageHook: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  logo: string;
  location: string;
  workplaceType: 'Remote' | 'Hybrid' | 'Onsite';
  experienceLevel: 'Entry Level (0-2 yrs)' | 'Early Career (1-3 yrs)' | 'Mid Level (2-4 yrs)';
  /** Max years of experience this level expects (used by the match engine) */
  experienceRequirementYears: number;
  /** Human-readable education requirement (used by the match engine) */
  educationRequirement: string;
  /** Structured hard requirements — the match engine scores against these */
  requiredSkills: string[];
  /** Structured nice-to-haves — the match engine scores against these */
  preferredSkills: string[];
  salaryRange: string;
  postedTimeAgo: string;
  tags: string[];
  description: string;
  requirements: string[];
  responsibilities: string[];
  /** Hand-written application materials (kept static; not generated) */
  tailoredKit: TailoredKit;
  /** Computed by the match engine from the candidate profile */
  atsMatch: MatchResult;
}

/** A job as stored in mock data — the engine computes `atsMatch` at runtime. */
export type RawJobListing = Omit<JobListing, 'atsMatch'>;