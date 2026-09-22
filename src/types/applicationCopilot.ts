/**
 * Application Copilot model.
 *
 * The copilot PREPARES application materials from verified candidate evidence
 * for one target job. It never submits anything, and every generated artifact
 * carries provenance: which evidence it was drawn from, how direct that
 * evidence is, and whether a human has reviewed it.
 *
 * Anti-fabrication is structural: artifacts cite `evidenceSources` and are
 * validated against the candidate corpus before review; when evidence is
 * missing the copilot says so instead of inventing.
 */
import type { ProfileFieldConfidence, ProfileFieldSource } from './profile';
import type { TailoringAIStatus } from './resumeTailoring';

/** The two resume versions a user can apply with. */
export type ResumeVersionKind = 'original' | 'tailored';

export type CopilotArtifactKind = 'coverLetter' | 'recruiterMessage' | 'answer';

/**
 * Provenance + confidence for one generated artifact. Mirrors the AI
 * provenance model: only verified artifacts are "evidence-verified".
 */
export interface ArtifactProvenance {
  source: ProfileFieldSource;
  evidence: 'explicit' | 'strong_inference' | 'weak_inference';
  confidence: ProfileFieldConfidence;
  /** Candidate-evidence items the artifact was drawn from. */
  evidenceSources: string[];
  verified: boolean;
}

/**
 * One editable, copyable generated material. The text is AI-proposed but
 * human-owned: edits stay user edits, regeneration replaces the AI text.
 */
export interface ApplicationArtifact {
  id: string;
  kind: CopilotArtifactKind;
  /** Question text for kind === 'answer', otherwise a short label. */
  label: string;
  text: string;
  provenance: ArtifactProvenance;
  /** Why evidence was insufficient (empty when fully evidenced). */
  withheldReason: string;
  status: 'pending' | 'accepted' | 'rejected';
}

export type CopilotStatus = 'idle' | 'running' | 'ready' | 'error';

/** Full copilot state for the current prepared application. */
export interface ApplicationCopilotState {
  jobId: string;
  jobTitle: string;
  company: string;
  generatedAt: string;
  /** Which resume version materials were built from. */
  resumeVersion: ResumeVersionKind;
  /** The materials, one artifact each; regenerate/edit operate on these. */
  coverLetter: ApplicationArtifact;
  recruiterMessage: ApplicationArtifact;
  answers: ApplicationArtifact[];
  warnings: string[];
  /** Validation drops / honesty surface from the AI pass. */
  validationNotes: string[];
  aiStatus: TailoringAIStatus;
  /** Validation-result provenance for the deterministic (no-AI) fallback. */
  fallbackProvenance: ArtifactProvenance;
}

/** Record of a tailored resume kept for one application. */
export interface PreparedApplicationRecord {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  preparedAt: string;
  resumeVersion: ResumeVersionKind;
  /** The tailored resume snapshot, when the tailored version was selected. */
  tailoredResume?: import('./resumeTailoring').TailoredResume;
  matchScore: number;
  atsEstimate: number;
}
