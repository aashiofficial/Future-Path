/**
 * Application Copilot AI bridge.
 *
 * `prepareApplicationWithAI()` sends ONLY size-capped candidate evidence, job
 * evidence, and the deterministic analysis to the model, then passes the
 * validated structured output through profile-level truth filters. It never
 * computes scores and never mutates anything.
 *
 * Validation happens in two layers (same architecture as resume tailoring):
 *  1. provider schema gate (`validateApplicationCopilot`): shape, evidence
 *     class, calibration ladder, and EVIDENCE GROUNDING — every non-withheld
 *     answer must quote the candidate corpus verbatim.
 *  2. `filterApplicationCopilotOutput()` (here): profile-level truth rules —
 *     no unsupported JD skill names, no invented metrics, in ANY artifact.
 */
import type { AIApplicationCopilotOutput, AIApplicationAnswer } from '../../types/ai';
import type { CandidateProfile } from '../../types/profile';
import type { Job, JobMatchResult } from '../../types/jobIntel';
import type { AtsEstimate } from '../atsEstimate.ts';
import type { JobImprovementPlan } from '../jobImprovement.ts';
import type { TailoredResume } from '../../types/resumeTailoring';
import { normalizeSkill, SKILL_ALIASES, type CanonicalSkill } from '../skillNormalization.ts';
import { APPLICATION_COPILOT_SYSTEM, SCHEMA_IDS } from './prompts.ts';
import { runStructuredPrompt } from './provider.ts';
import { buildTailoredResumeBase } from '../resumeTailoring.ts';

export interface ApplicationCopilotAIResult {
  ok: boolean;
  output?: AIApplicationCopilotOutput;
  errors: string[];
  /** Drops reported by the schema validator + post-filters. */
  validationNotes: string[];
}

/** The likely application questions, prioritized per job. */
export interface CopilotQuestion {
  id: string;
  question: string;
  /** Why this question matters for THIS job (shown in the UI). */
  reason: string;
}

const BASE_QUESTIONS: CopilotQuestion[] = [
  { id: 'q_interest', question: 'Why are you interested in this role?', reason: 'Nearly always asked; needs role-specific motivation.' },
  { id: 'q_project', question: 'Tell me about a relevant project.', reason: 'Your strongest evidence is project work.' },
  { id: 'q_strength', question: 'Why should we hire you?', reason: 'Needs evidence-backed strengths, not claims.' },
  { id: 'q_authorized', question: 'Are you authorized to work?', reason: 'Common screen; answer from profile facts only.' },
  { id: 'q_salary', question: 'What are your salary expectations?', reason: 'Frequent early screen; profile states a range.' },
];

/**
 * Build the question list: the JD's top missing skill becomes the
 * "experience with X" question; company name (when parsed) adds
 * "Why this company?". Deterministic.
 */
export function buildCopilotQuestions(job: Job, match: JobMatchResult): CopilotQuestion[] {
  const questions = [...BASE_QUESTIONS];
  const company = job.company.trim();
  if (company) {
    questions.splice(1, 0, {
      id: 'q_company',
      question: `Why do you want to work at ${company}?`,
      reason: 'Company-specific motivation; only job-description facts may be used.',
    });
  }
  const gapSkill = match.missingRequiredSkills[0] ?? match.missingPreferredSkills[0];
  if (gapSkill) {
    questions.splice(3, 0, {
      id: 'q_experience_x',
      question: `What experience do you have with ${gapSkill}?`,
      reason: `"${gapSkill}" is a core requirement — expect this question directly.`,
    });
  }
  return questions;
}

/**
 * Compact AI payload: only fields the model can reason about, capped sizes.
 * When a tailored resume is in use, its (accepted-changes) content is the
 * evidence — it is itself built from profile facts.
 */
function buildUserPayload(
  evidenceResume: TailoredResume,
  profile: CandidateProfile,
  job: Job,
  match: JobMatchResult,
  ats: AtsEstimate,
  plan: JobImprovementPlan,
  questions: CopilotQuestion[],
): Record<string, unknown> {
  return {
    candidateEvidence: {
      fullName: evidenceResume.header.fullName,
      headline: profile.headline,
      summary: evidenceResume.summary,
      skills: evidenceResume.skills,
      experience: evidenceResume.experience.map((e) => ({
        role: e.role,
        company: e.company,
        description: e.description.slice(0, 4),
        technologies: e.technologies,
      })),
      projects: evidenceResume.projects.map((p) => ({
        title: p.title,
        summary: p.summary,
        skills: p.skills,
        metrics: p.metrics,
      })),
      education: evidenceResume.education.map((e) => ({ degree: e.degree, institution: e.institution })),
      certifications: evidenceResume.certifications,
      achievements: evidenceResume.achievements.slice(0, 6),
      targetRoles: profile.targetRoles.slice(0, 4),
      location: profile.location,
    },
    jobEvidence: {
      title: job.title,
      company: job.company,
      location: job.location,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      requiredEducation: job.requiredEducation,
      minimumExperience: job.minimumExperience,
      responsibilities: job.responsibilities.slice(0, 8),
      descriptionExcerpt: job.description.slice(0, 4000),
    },
    deterministicAnalysis: {
      matchScore: match.overallMatchScore,
      recommendation: match.recommendation,
      atsEstimate: ats.score,
      matchedSkills: match.matchedRequiredSkills,
      missingSkills: match.missingRequiredSkills.slice(0, 8),
      strengths: match.strengths.slice(0, 5),
      topImprovementActions: plan.suggestions.slice(0, 4).map((s) => s.title),
    },
    questions: questions.map((q) => q.question),
  };
}

/**
 * Run the copilot pass end-to-end: payload → provider → schema validation
 * (with candidate-corpus grounding) → profile-level truth filters.
 */
export async function prepareApplicationWithAI(
  profile: CandidateProfile,
  evidenceResume: TailoredResume,
  job: Job,
  match: JobMatchResult,
  ats: AtsEstimate,
  plan: JobImprovementPlan,
  questions: CopilotQuestion[],
): Promise<ApplicationCopilotAIResult> {
  const corpus = candidateCorpus(evidenceResume);
  const response = await runStructuredPrompt({
    spec: {
      schemaId: SCHEMA_IDS.applicationCopilot,
      system: APPLICATION_COPILOT_SYSTEM,
      temperature: 0.25,
      maxTokens: 3000,
    },
    userPayload: buildUserPayload(evidenceResume, profile, job, match, ats, plan, questions),
    validationContext: corpus,
  });

  if (!response.ok || !response.data) {
    return { ok: false, errors: response.errors, validationNotes: response.errors };
  }

  const cleaned = filterApplicationCopilotOutput(response.data as AIApplicationCopilotOutput, evidenceResume, job);
  return { ok: true, output: cleaned.output, errors: response.errors, validationNotes: cleaned.notes };
}

/* ------------------------------------------------------------------ */
/* Profile-level truth filters                                         */
/* ------------------------------------------------------------------ */

function canonicalIds(names: string[]): Set<CanonicalSkill> {
  return new Set(names.map((n) => normalizeSkill(n)).filter((x): x is CanonicalSkill => x !== null));
}

/** Flat lowercase corpus of every word of candidate evidence. */
export function candidateCorpus(resume: TailoredResume): string {
  return [
    resume.header.fullName,
    resume.summary,
    ...resume.skills,
    ...resume.education.map((e) => `${e.degree} ${e.institution}`),
    ...resume.experience.flatMap((e) => [e.role, e.company, ...e.description, ...e.technologies]),
    ...resume.projects.flatMap((p) => [p.title, p.summary, ...p.skills]),
    ...resume.certifications,
    ...resume.achievements,
  ].join('\n');
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const NUMBER_PATTERN = /\b\d+(?:[.,]\d+)?(?:%|k\b|\+|x\b|\busers\b|\bms\b)/gi;

/** First number in `text` absent from `corpus` — an invented metric. */
export function inventedMetricInText(text: string, corpus: string): string | null {
  const corpusNorm = corpus.toLowerCase().replace(/\s+/g, ' ');
  const matches = text.match(NUMBER_PATTERN) ?? [];
  for (const m of matches) {
    if (!corpusNorm.includes(m.toLowerCase())) return m;
  }
  return null;
}

/**
 * Profile-level truth filters on the validated output:
 *  1. any artifact naming an unsupported JD skill (or alias) is dropped or
 *     converted to a withheld answer;
 *  2. any artifact containing a number absent from the candidate corpus is
 *     dropped (invented metrics);
 *  3. empty cover letter / recruiter message fall back to a withheld state
 *     rather than fake content.
 */
export function filterApplicationCopilotOutput(
  output: AIApplicationCopilotOutput,
  evidenceResume: TailoredResume,
  job: Job,
): { output: AIApplicationCopilotOutput; notes: string[] } {
  const notes: string[] = [...output.warnings.map((w) => `model warning: ${w}`)];
  const corpus = candidateCorpus(evidenceResume);
  const demonstrated = canonicalIds(evidenceResume.skills);

  // Unsupported JD skill patterns (name + aliases, start-word boundary).
  const unsupportedPatterns: RegExp[] = [];
  for (const skill of [...job.requiredSkills, ...job.preferredSkills]) {
    const id = normalizeSkill(skill);
    if (id === null || demonstrated.has(id)) continue;
    const entry = SKILL_ALIASES.find((e) => e.canonical === id);
    for (const name of [skill, ...(entry?.aliases ?? [])]) {
      unsupportedPatterns.push(new RegExp(`\\b${escapeRegExp(name)}`, 'i'));
    }
  }

  const violatesUnsupported = (text: string): string | undefined => {
    const hit = unsupportedPatterns.find((p) => p.test(text));
    return hit ? hit.source.replace(/^\\b/, '') : undefined;
  };

  let coverLetter = output.coverLetter;
  let recruiterMessage = output.recruiterMessage;

  const violation = violatesUnsupported(`${coverLetter}\n${recruiterMessage}`);
  if (violation) {
    notes.push(
      `cover letter / recruiter message: names "${violation}" without candidate evidence — both artifacts withheld rather than shipped with a fabricated claim.`
    );
    coverLetter = '';
    recruiterMessage = '';
  }
  if (coverLetter) {
    const metric = inventedMetricInText(coverLetter, corpus);
    if (metric) {
      notes.push(`cover letter: metric "${metric}" not present in candidate material — cover letter withheld.`);
      coverLetter = '';
    }
  }
  if (recruiterMessage) {
    const metric = inventedMetricInText(recruiterMessage, corpus);
    if (metric) {
      notes.push(`recruiter message: metric "${metric}" not present in candidate material — recruiter message withheld.`);
      recruiterMessage = '';
    }
  }

  const answers: AIApplicationAnswer[] = [];
  for (const [i, answer] of output.answers.entries()) {
    if (answer.withheld) {
      answers.push(answer);
      continue;
    }
    const violation = violatesUnsupported(`${answer.question}\n${answer.answer}`);
    if (violation) {
      notes.push(`answers[${i}] "${answer.question}": names "${violation}" without evidence — converted to withheld.`);
      answers.push({
        ...answer,
        answer: '',
        withheld: true,
        withheldReason: `The profile has no evidence for "${violation}", so FuturePath cannot answer this confidently.`,
      });
      continue;
    }
    const metric = inventedMetricInText(answer.answer, corpus);
    if (metric) {
      notes.push(`answers[${i}] "${answer.question}": metric "${metric}" not present in candidate material — converted to withheld.`);
      answers.push({
        ...answer,
        answer: '',
        withheld: true,
        withheldReason: `The answer contained "${metric}", which your profile does not support — withheld rather than shipped.`,
      });
      continue;
    }
    answers.push(answer);
  }

  return {
    output: { ...output, coverLetter, recruiterMessage, answers },
    notes,
  };
}
