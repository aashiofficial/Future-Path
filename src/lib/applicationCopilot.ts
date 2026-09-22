/**
 * Application Copilot pipeline.
 *
 * Deterministic flow: builds the question list, chooses the resume version,
 * runs the AI pass (optional — every failure degrades to an honest fallback),
 * and constructs reviewable artifacts. Scores and profile data are never
 * modified here; artifacts are human-owned text pending acceptance.
 *
 * When AI is unavailable/failed, materials are NOT faked: artifacts are
 * created in a withheld state with the reason surfaced.
 */
import type { CandidateProfile } from '../types/profile';
import type { Job, JobMatchResult } from '../types/jobIntel';
import type { AtsEstimate } from './atsEstimate.ts';
import type { JobImprovementPlan } from './jobImprovement.ts';
import type {
  ApplicationArtifact,
  ApplicationCopilotState,
  ArtifactProvenance,
  ResumeVersionKind,
} from '../types/applicationCopilot';
import type { TailoringReviewState, TailoredResume } from '../types/resumeTailoring';
import { buildTailoredResumeBase } from './resumeTailoring.ts';
import {
  buildCopilotQuestions,
  prepareApplicationWithAI,
  candidateCorpus,
  type CopilotQuestion,
} from './ai/applicationAI.ts';

export { buildCopilotQuestions };
import { isAIEnrichmentAvailable } from './ai/provider.ts';

export type { CopilotQuestion };

const FALLBACK_REASON =
  'FuturePath cannot answer this confidently from your current profile.';

/** Shown when the AI pass ran but the configured provider returned no draft. */
const PROVIDER_EMPTY_REASON =
  'The configured AI provider returned no draft for this material. FuturePath shows nothing rather than inventing one — the deterministic analysis is unaffected.';

/**
 * Choose the resume version the materials are built from. Default: the
 * tailored version when one exists and the job matches; otherwise original.
 */
export function chooseResumeVersion(
  profile: CandidateProfile,
  jobId: string,
  tailoringReview: TailoringReviewState | null,
): { version: ResumeVersionKind; resume: TailoredResume } {
  if (tailoringReview && tailoringReview.proposal.targetJobId === jobId) {
    return { version: 'tailored', resume: tailoringReview.acceptedResume };
  }
  return { version: 'original', resume: buildTailoredResumeBase(profile) };
}

/** Deterministic provenance for fallback (no-AI) artifacts. */
export function deterministicProvenance(): ArtifactProvenance {
  return {
    source: 'user',
    evidence: 'explicit',
    confidence: 'high',
    evidenceSources: ['candidate profile'],
    verified: true,
  };
}

function artifactId(kind: string, seq: number): string {
  return `mat_${kind}_${seq}_${Date.now().toString(36)}`;
}

/** Build artifacts from a validated AI output. */
function artifactsFromAI(
  output: import('../types/ai').AIApplicationCopilotOutput,
  questions: CopilotQuestion[],
): { coverLetter: ApplicationArtifact; recruiterMessage: ApplicationArtifact; answers: ApplicationArtifact[] } {
  const mk = (
    kind: ApplicationArtifact['kind'],
    label: string,
    text: string,
    provenance: ArtifactProvenance,
    withheldReason = '',
  ): ApplicationArtifact => ({
    id: artifactId(kind, Math.floor(Math.random() * 1e6)),
    kind,
    label,
    text,
    provenance,
    withheldReason,
    status: 'pending',
  });

  const overall = output.overallConfidence ?? 'low';
  const artifactProvenance: ArtifactProvenance = {
    source: 'ai',
    evidence: overall === 'high' ? 'explicit' : 'strong_inference',
    confidence: overall === 'low' ? 'low' : overall,
    evidenceSources: ['candidate evidence'],
    verified: overall === 'high',
  };

  const coverLetter = mk(
    'coverLetter',
    'Cover letter',
    output.coverLetter,
    artifactProvenance,
    output.coverLetter ? '' : PROVIDER_EMPTY_REASON,
  );

  const recruiterMessage = mk(
    'recruiterMessage',
    'Recruiter message',
    output.recruiterMessage,
    artifactProvenance,
    output.recruiterMessage ? '' : PROVIDER_EMPTY_REASON,
  );

  const answers = output.answers.map((a) =>
    mk(
      'answer',
      a.question,
      a.answer,
      {
        source: 'ai',
        evidence: a.evidence,
        confidence: a.confidence,
        evidenceSources: a.evidenceSources,
        verified: a.evidence === 'explicit' && a.confidence === 'high',
      },
      a.withheld ? a.withheldReason || FALLBACK_REASON : '',
    ),
  );

  // Ensure every planned question has an artifact (missing ones = withheld).
  const answered = new Set(answers.map((a) => a.label));
  for (const q of questions) {
    if (!answered.has(q.question)) {
      answers.push(
        mk('answer', q.question, '', deterministicProvenance(), PROVIDER_EMPTY_REASON),
      );
    }
  }

  return { coverLetter, recruiterMessage, answers };
}

export interface CopilotPipelineResult {
  ok: boolean;
  state?: ApplicationCopilotState;
  error?: string;
}

/**
 * Run the full copilot pipeline for one (profile, job, analysis). Never
 * throws. AI unavailable/failed produces honest withheld artifacts instead of
 * fabricated content.
 */
export async function createApplicationCopilotState(
  profile: CandidateProfile,
  job: Job,
  match: JobMatchResult,
  ats: AtsEstimate,
  plan: JobImprovementPlan,
  tailoringReview: TailoringReviewState | null,
  questions: CopilotQuestion[],
): Promise<CopilotPipelineResult> {
  const { version, resume: evidenceResume } = chooseResumeVersion(profile, job.id, tailoringReview);

  if (evidenceResume.skills.length === 0 && evidenceResume.experience.length === 0 && evidenceResume.projects.length === 0) {
    return { ok: false, error: 'No resume material on your profile yet — add skills, experience or projects first.' };
  }

  const aiAvailable = isAIEnrichmentAvailable();
  let aiStatus: ApplicationCopilotState['aiStatus'] = aiAvailable ? 'pending' : 'unavailable';
  let coverLetter: ApplicationArtifact;
  let recruiterMessage: ApplicationArtifact;
  let answers: ApplicationArtifact[];
  const validationNotes: string[] = [];
  const warnings: string[] = [];

  if (!aiAvailable) {
    // No AI: honest withheld placeholders — the deterministic analysis is
    // still fully available; the copilot simply says it cannot draft.
    const fallbackProv = deterministicProvenance();
    coverLetter = {
      id: artifactId('coverLetter', 0),
      kind: 'coverLetter',
      label: 'Cover letter',
      text: '',
      provenance: fallbackProv,
      withheldReason: FALLBACK_REASON,
      status: 'pending',
    };
    recruiterMessage = { ...coverLetter, id: artifactId('recruiterMessage', 0), kind: 'recruiterMessage', label: 'Recruiter message' };
    answers = questions.map((q) => ({
      id: artifactId('answer', 0),
      kind: 'answer',
      label: q.question,
      text: '',
      provenance: fallbackProv,
      withheldReason: FALLBACK_REASON,
      status: 'pending',
    }));
  } else {
    try {
      const result = await prepareApplicationWithAI(profile, evidenceResume, job, match, ats, plan, questions);
      if (result.ok && result.output) {
        aiStatus = 'ran';
        const artifacts = artifactsFromAI(result.output, questions);
        coverLetter = artifacts.coverLetter;
        recruiterMessage = artifacts.recruiterMessage;
        answers = artifacts.answers;
        validationNotes.push(...result.validationNotes);
        warnings.push(...result.output.warnings);
      } else {
        // AI ran but returned nothing usable — honest withheld state.
        aiStatus = 'failed';
        const fallbackProv = deterministicProvenance();
        const mkWithheld = (kind: ApplicationArtifact['kind'], label: string): ApplicationArtifact => ({
          id: artifactId(kind, 0),
          kind,
          label,
          text: '',
          provenance: fallbackProv,
          withheldReason: `AI enrichment failed — ${FALLBACK_REASON}`,
          status: 'pending',
        });
        coverLetter = mkWithheld('coverLetter', 'Cover letter');
        recruiterMessage = mkWithheld('recruiterMessage', 'Recruiter message');
        answers = questions.map((q) => mkWithheld('answer', q.question));
        validationNotes.push(...result.errors);
      }
    } catch (err) {
      aiStatus = 'failed';
      const fallbackProv = deterministicProvenance();
      const mkWithheld = (kind: ApplicationArtifact['kind'], label: string): ApplicationArtifact => ({
        id: artifactId(kind, 0),
        kind,
        label,
        text: '',
        provenance: fallbackProv,
        withheldReason: `AI enrichment failed — ${FALLBACK_REASON}`,
        status: 'pending',
      });
      coverLetter = mkWithheld('coverLetter', 'Cover letter');
      recruiterMessage = mkWithheld('recruiterMessage', 'Recruiter message');
      answers = questions.map((q) => mkWithheld('answer', q.question));
      validationNotes.push(err instanceof Error ? err.message : String(err));
    }
  }

  const state: ApplicationCopilotState = {
    jobId: job.id,
    jobTitle: job.title,
    company: job.company,
    generatedAt: new Date().toISOString(),
    resumeVersion: version,
    coverLetter,
    recruiterMessage,
    answers,
    warnings,
    validationNotes,
    aiStatus,
    fallbackProvenance: deterministicProvenance(),
  };

  return { ok: true, state };
}

/** Deterministic likely-questions runner for tests/tools: questions only. */
export function likelyQuestions(job: Job, match: JobMatchResult): CopilotQuestion[] {
  return buildCopilotQuestions(job, match);
}

export { candidateCorpus };
