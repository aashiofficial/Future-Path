/**
 * Job-specific AI resume tailoring model.
 *
 * A tailoring proposal is a SEPARATE version of the candidate's resume for one
 * target job. The original CandidateProfile is never mutated by tailoring —
 * the proposal carries its own full resume representation plus the list of
 * AI-proposed changes for human review.
 *
 * Anti-fabrication is structural: every change cites the evidence it was drawn
 * from, and unsupported requirements land in `preservedGaps`, never in the
 * resume content.
 */
import type { ProfileFieldConfidence } from './profile';

/* ------------------------------------------------------------------ */
/* Tailored resume representation                                      */
/* ------------------------------------------------------------------ */

/** Header block — purely factual contact data carried over from the profile. */
export interface ResumeHeader {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  links: { github?: string; linkedin?: string; portfolio?: string };
}

export interface TailoredResumeProject {
  /** Stable reference to the source CandidateProject id. */
  sourceId: string;
  title: string;
  summary: string;
  skills: string[];
  metrics?: string;
  repoUrl?: string;
  liveUrl?: string;
}

export interface TailoredResumeExperience {
  /** Stable reference to the source CandidateExperience id. */
  sourceId: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  description: string[];
  technologies: string[];
}

export interface TailoredResumeEducation {
  /** Stable reference to the source CandidateEducation id. */
  sourceId: string;
  degree: string;
  institution: string;
  graduationYear: string;
  gpa?: string;
}

/**
 * Full tailored resume. Sections are optional — the system never requires a
 * section to exist, and certifications/achievements preserve profile facts
 * verbatim (the AI never generates them).
 */
export interface TailoredResume {
  header: ResumeHeader;
  summary: string;
  education: TailoredResumeEducation[];
  /** Skills reordered/reprioritized for the job — never added. */
  skills: string[];
  experience: TailoredResumeExperience[];
  projects: TailoredResumeProject[];
  certifications: string[];
  achievements: string[];
}

/* ------------------------------------------------------------------ */
/* Proposed changes                                                    */
/* ------------------------------------------------------------------ */

export type TailoringSection =
  | 'summary'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'education';

export type TailoringAction = 'pending' | 'accepted' | 'rejected';

/**
 * One AI-proposed change to the resume. Every change is traceable to
 * candidate evidence — the evidenceSource names WHERE the original content
 * came from, so the reviewer can verify it.
 */
export interface ProposedTailoringChange {
  id: string;
  section: TailoringSection;
  /** Which entry this change targets (project title, skill name, 'summary'...). */
  target: string;
  originalContent: string;
  proposedContent: string;
  reason: string;
  /** Where the original content comes from — always candidate evidence. */
  evidenceSource: string;
  confidence: ProfileFieldConfidence;
  /** True only when the change is drawn directly from existing profile data. */
  verified: boolean;
  /** Whether tailoring may propose this at all (qualification gaps never can). */
  allowedAction: 'tailor' | 'gap_only';
  /** How the change is applied to the draft when accepted. */
  apply:
    | 'replace-summary'
    | 'replace-project-summary'
    | 'replace-experience-bullet'
    | 'reorder-skills'
    | 'promote-project'
    | 'surface-project-skill';
  /** Machine-usable payload for `apply` (new summary text, new order...). */
  payload?: Record<string, unknown>;
  status: TailoringAction;
}

/* ------------------------------------------------------------------ */
/* Gaps — JD requirements with NO candidate evidence                   */
/* ------------------------------------------------------------------ */

/** A JD requirement the candidate has no evidence for. Never enters the resume. */
export interface PreservedGap {
  requirement: string;
  tier: 'required' | 'preferred' | 'experience' | 'education';
  detail: string;
}

/* ------------------------------------------------------------------ */
/* Full proposal                                                       */
/* ------------------------------------------------------------------ */

export type TailoringAIStatus = 'ran' | 'unavailable' | 'failed' | 'skipped' | 'pending';

export interface ResumeTailoringProposal {
  targetJobId: string;
  jobTitle: string;
  company: string;
  /** Profile fingerprint the proposal was generated against. */
  candidateProfileVersion: string;
  generatedAt: string;
  /** The factual, unmodified resume built from the profile — the ground every
   * change is applied onto and the fallback the review preview shows. */
  baseResume: TailoredResume;
  /** Estimated ATS Compatibility against the ORIGINAL profile. Deterministic. */
  originalATSScore: number;
  /** Estimated ATS Compatibility of the draft with all proposed changes applied. */
  estimatedTailoredATSScore: number;
  summary: string;
  changes: ProposedTailoringChange[];
  /** The draft resume with ALL pending+accepted changes applied (preview). */
  tailoredResume: TailoredResume;
  preservedGaps: PreservedGap[];
  warnings: string[];
  aiProviderStatus: TailoringAIStatus;
  /** Validation drops / honesty surface from the AI pass. */
  validationNotes: string[];
}

/** Which changes are currently accepted, and the resulting resume + score. */
export interface TailoringReviewState {
  proposal: ResumeTailoringProposal;
  /** The resume built ONLY from accepted changes (grows as the user accepts). */
  acceptedResume: TailoredResume;
  /** Deterministic Estimated ATS Compatibility of acceptedResume. */
  acceptedATSScore: number;
  /** Deterministic Estimated ATS Compatibility of the original profile. */
  originalATSScore: number;
  /** The job the proposal targets (kept for deterministic re-scoring). */
  job: import('./jobIntel').Job;
  /** The profile snapshot the proposal was generated from. */
  originalProfile: import('./profile').CandidateProfile;
}
