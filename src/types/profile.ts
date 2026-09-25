export interface CandidateSkill {
  name: string;
  category: 'frontend' | 'backend' | 'ai_ml' | 'database' | 'devops' | 'marketing' | 'business' | 'design' | 'tools';
  proficiency: 'familiar' | 'proficient' | 'expert';
  verified: boolean;
  yearsExperience: number;
}

export interface CandidateExperience {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string; // or 'Present'
  description: string[];
  technologies: string[];
}

export interface CandidateEducation {
  id: string;
  degree: string;
  institution: string;
  graduationYear: string;
  gpa?: string;
  coursework: string[];
}

export interface CandidateProject {
  id: string;
  title: string;
  role: string;
  summary: string;
  skills: string[];
  metrics?: string;
  repoUrl?: string;
  liveUrl?: string;
}

export interface CandidateProfile {
  id: string;
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  preferredWorkType: 'Remote' | 'Hybrid' | 'Onsite' | 'Any';
  github: string;
  linkedin: string;
  portfolio: string;
  summary: string;
  skills: CandidateSkill[];
  experience: CandidateExperience[];
  education: CandidateEducation[];
  projects: CandidateProject[];
  targetRoles: string[];
  expectedSalaryRange: string;
  resumeFileName?: string;
  resumeUploadedAt?: string;
  profileCompleteness: number; // 0 - 100

  /** Notes from the last resume parse operation. */
  lastParsedNotes?: string[];

  /** Roadmap task completion map (taskId -> completed), synced to the cloud. */
  roadmapProgress?: Record<string, boolean>;
}

/* ------------------------- Field provenance ------------------------- */

/**
 * Where a profile field's current value came from.
 * - 'resume': parsed from an uploaded resume (possibly then accepted by the user)
 * - 'user':   manually edited/confirmed by the user in the UI
 * - 'ai':     reserved for a future AI enrichment pass (not used yet)
 */
export type ProfileFieldSource = 'resume' | 'user' | 'ai';

/** Confidence attached to a parsed field value. */
export type ProfileFieldConfidence = 'high' | 'medium' | 'low';

/**
 * Provenance map keyed by profile field path. Top-level scalar fields use the
 * plain field name (e.g. 'email'); array entries use a path like
 * 'skills[0].name' or 'experience[1].company'. Fields absent from the map
 * default to 'resume' when they came from a parse, and provenance is best
 * effort — it never blocks a profile update.
 */
export type ProfileProvenanceMap = Record<string, ProfileFieldSource>;

/** Confidence map keyed the same way as the provenance map. */
export type ProfileConfidenceMap = Record<string, ProfileFieldConfidence>;

/** Metadata about the resume a pending review was generated from. */
export interface ResumeSourceMeta {
  fileName: string;
  size: number;
  uploadedAt: string;
  notes: string[];
  reliable: boolean;
}

/**
 * A single proposed field change produced by the resume diff. Rendered in the
 * review UI and individually acceptable/rejectable.
 */
export interface ProposedProfileChange {
  /** Stable id for accept/reject handling. */
  id: string;
  /** Field path of the change, e.g. 'email', 'skills[3]', 'experience[0].role'. */
  path: string;
  /** Human-facing section label, e.g. 'Contact', 'Skills & Tech Stack'. */
  section: string;
  /** Human-facing field label, e.g. 'Email'. */
  field: string;
  /** Current value on the profile (undefined when the field does not exist yet). */
  currentValue?: unknown;
  /** Value proposed by the parser. */
  proposedValue: unknown;
  /** What kind of change this is. */
  changeType: 'add' | 'update' | 'array-add' | 'array-update';
  source: ProfileFieldSource;
  confidence: ProfileFieldConfidence;
  /** For AI-sourced changes: how directly the source text supports the claim. */
  evidence?: 'explicit' | 'strong_inference' | 'weak_inference';
  /** Short parser/AI note explaining this change, when available. */
  note?: string;
}
