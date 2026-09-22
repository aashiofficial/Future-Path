/**
 * AI enrichment types.
 *
 * The AI layer is an ENRICHMENT layer on top of the deterministic engines —
 * never the source of truth. Every AI-derived item carries:
 *  - source: 'ai' (never silently becomes 'resume' or 'user')
 *  - evidenceClass: how directly the resume supports the claim
 *  - confidence: validated calibration of the model's claim
 *
 * Anti-fabrication contract: only EXPLICIT evidence may be high confidence.
 * Weak inferences never auto-apply and never become verified skills.
 */
import type { ProfileFieldConfidence, ProfileFieldSource } from './profile';

/** How directly the source text supports an AI-extracted item. */
export type EvidenceClass =
  | 'explicit'        // the text directly states it
  | 'strong_inference' // strongly implied by the text
  | 'weak_inference';  // the AI suspects it — review required, never auto-applied

/** Provenance + confidence attached to every AI-derived item. */
export interface AIProvenance {
  source: Extract<ProfileFieldSource, 'ai'>;
  evidence: EvidenceClass;
  confidence: ProfileFieldConfidence;
  /** Short quote/span from the source text backing the claim, when available. */
  evidenceQuote?: string;
}

/** A skill the AI proposes, with evidence classification. */
export interface AISkillItem extends AIProvenance {
  name: string;
  category: string;
  rationale?: string;
}

/** Evidence linking a skill to a specific project/experience entry. */
export interface AISkillEvidence {
  skill: string;
  attachedTo: string; // project title or experience role/company
  relationship: 'project_technology' | 'experience_technology' | 'mentioned_nearby';
  evidence: EvidenceClass;
  confidence: ProfileFieldConfidence;
  quote?: string;
}

export interface AIProjectItem extends AIProvenance {
  title: string;
  summary: string;
  skills: string[];
  metrics?: string;
}

export interface AIExperienceEvidenceItem extends AIProvenance {
  attachedTo: string; // role @ company of the experience entry
  bullet: string;
  skillsReferenced: string[];
}

export interface AIEducationEvidenceItem extends AIProvenance {
  institution: string;
  degree: string;
  graduationYear?: string;
}

export interface AITargetRoleItem extends AIProvenance {
  role: string;
}

export interface AIAchievementItem extends AIProvenance {
  achievement: string;
  quantified: boolean;
}

export interface AIInferredStrength extends AIProvenance {
  strength: string;
}

/** A correction the AI proposes to the deterministic parser's output. */
export interface AIParserCorrection extends AIProvenance {
  field: string;               // e.g. 'email', 'skills[2].name'
  currentValue: string;        // what the deterministic parser produced
  proposedValue: string;       // AI-proposed correction
  reason: string;
}

/** Calibration notes the model returns about its own output. */
export interface AIModelNotes {
  overallConfidence: ProfileFieldConfidence;
  notes: string[];
  /** Things the model explicitly could NOT determine — honesty surface. */
  couldNotDetermine: string[];
}

/* ------------------------------------------------------------------ */
/* Resume enrichment result                                           */
/* ------------------------------------------------------------------ */

export interface ResumeAIEnrichment {
  skills: AISkillItem[];
  skillEvidence: AISkillEvidence[];
  projects: AIProjectItem[];
  experienceEvidence: AIExperienceEvidenceItem[];
  educationEvidence: AIEducationEvidenceItem[];
  targetRoles: AITargetRoleItem[];
  achievements: AIAchievementItem[];
  inferredStrengths: AIInferredStrength[];
  parserCorrections: AIParserCorrection[];
  model: AIModelNotes;
}

/* ------------------------------------------------------------------ */
/* Job description enrichment result                                  */
/* ------------------------------------------------------------------ */

export interface AIJobSkillInsight {
  skill: string;
  /** Why the AI believes this matters for the role. */
  rationale: string;
  /** 'required' | 'preferred' | 'implicit' — implicit = expected but unstated. */
  tier: 'required' | 'preferred' | 'implicit';
  evidence: EvidenceClass;
  confidence: ProfileFieldConfidence;
}

export interface AIJobInsight {
  /** Skills the parser missed or mis-tiers, with rationale. */
  skillInsights: AIJobSkillInsight[];
  /** What the role actually emphasizes, in the AI's reading. */
  roleSummary: string;
  /** Unwritten expectations (on-call, portfolio review, etc.). */
  implicitExpectations: string[];
  /** Interview/process hints derivable from the text. */
  processHints: string[];
  model: AIModelNotes;
}

/** Alias: consumers refer to the job insight type as JobAIInsight. */
export type JobAIInsight = AIJobInsight;

/* ------------------------------------------------------------------ */
/* Resume tailoring result (resume_tailoring_v1)                       */
/* ------------------------------------------------------------------ */

/**
 * One proposed resume edit. `evidenceQuote` MUST quote the candidate's own
 * material the rewrite is grounded in — the validator uses it (plus the
 * evidence class) as the anti-fabrication gate for content changes.
 */
export interface AITailoringChange {
  section: 'summary' | 'skills' | 'experience' | 'projects' | 'education';
  target: string;
  originalContent: string;
  proposedContent: string;
  reason: string;
  evidenceSource: string;
  evidence: EvidenceClass;
  confidence: ProfileFieldConfidence;
  evidenceQuote?: string;
  /** For skill reorders: the full new order of EXISTING skill names. */
  newOrder?: string[];
  /** For project promotions: the project title to feature first. */
  promoteProject?: string;
  /** For experience rewrites: index of the bullet being rewritten. */
  bulletIndex?: number;
}

/** A JD requirement the model confirmed has no supporting candidate evidence. */
export interface AIPreservedGap {
  requirement: string;
  tier: 'required' | 'preferred' | 'experience' | 'education';
  detail: string;
}

/** Structured output of the resume_tailoring_v1 schema. */
export interface AIResumeTailoringOutput extends AIModelNotes {
  tailoredSummary: string;
  changes: AITailoringChange[];
  preservedGaps: AIPreservedGap[];
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/* Application copilot result (application_copilot_v1)                  */
/* ------------------------------------------------------------------ */

/** One suggested answer to a likely application question. */
export interface AIApplicationAnswer {
  question: string;
  answer: string;
  /** Candidate-evidence items the answer was drawn from. */
  evidenceSources: string[];
  evidence: EvidenceClass;
  confidence: ProfileFieldConfidence;
  /** Verbatim candidate-material quote backing the answer. */
  evidenceQuote?: string;
  /** True when the model judged the evidence insufficient to answer. */
  withheld?: boolean;
  withheldReason?: string;
}

/** Structured output of the application_copilot_v1 schema. */
export interface AIApplicationCopilotOutput extends AIModelNotes {
  coverLetter: string;
  recruiterMessage: string;
  answers: AIApplicationAnswer[];
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/* Validation                                                         */
/* ------------------------------------------------------------------ */

/** Result of validating an AI response against a schema. */
export interface AIValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: string[];
  /** True when the payload was repaired (e.g. JSON in prose fences). */
  repaired: boolean;
}
