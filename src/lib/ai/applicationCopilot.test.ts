/**
 * Tests for the Application Copilot.
 *
 * Layers under test:
 *  - schemas.ts: validateApplicationCopilot (grounding, calibration, withheld logic)
 *  - applicationAI.ts: filterApplicationCopilotOutput (truth filters), question building
 *  - applicationCopilot.ts: artifact construction, resume-version choice, fallbacks
 *
 * The AI is mocked via the deterministic mock provider — no network, no keys.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CandidateProfile } from '../../types/profile.ts';
import type { Job } from '../../types/jobIntel.ts';
import type { TailoredResume } from '../../types/resumeTailoring.ts';
import { validateApplicationCopilot } from './schemas.ts';
import {
  buildCopilotQuestions,
  filterApplicationCopilotOutput,
  candidateCorpus,
  inventedMetricInText,
} from './applicationAI.ts';
import {
  chooseResumeVersion,
  createApplicationCopilotState,
  deterministicProvenance,
  likelyQuestions,
} from '../applicationCopilot.ts';
import { buildTailoredResumeBase } from '../resumeTailoring.ts';
import { analyzeJobMatch } from '../jobMatch.ts';
import { estimateAtsCompatibility } from '../atsEstimate.ts';
import { buildJobImprovementPlan } from '../jobImprovement.ts';
import { setAIRuntimeConfigOverride, setMockAIResponder } from './provider.ts';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const SYNTHETIC_PROFILE: CandidateProfile = {
  id: 'cand_copilot_synthetic',
  fullName: 'Jordan Rivers',
  email: 'jordan.rivers@example.com',
  phone: '+1 (555) 010-2020',
  location: 'Austin, TX',
  preferredWorkType: 'Remote',
  expectedSalaryRange: '$100,000 - $130,000 USD',
  github: 'https://github.com/jordanrivers',
  linkedin: 'https://linkedin.com/in/jordanrivers',
  portfolio: '',
  headline: 'AI Application Engineer',
  summary: 'Early-career engineer building AI-powered web applications with Python, React, and LLM APIs.',
  targetRoles: ['AI Application Engineer', 'Software Engineer'],
  skills: [
    { name: 'Python', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'React', category: 'frontend', proficiency: 'proficient', verified: true, yearsExperience: 1.5 },
    { name: 'LLM APIs', category: 'ai_ml', proficiency: 'proficient', verified: true, yearsExperience: 1 },
  ],
  experience: [],
  education: [
    {
      id: 'edu_1',
      degree: 'B.S. in Computer Science',
      institution: 'GenAI Bootcamp & UT Austin',
      graduationYear: '2025',
      coursework: [],
    },
  ],
  projects: [
    {
      id: 'proj_1',
      title: 'ReRoute',
      role: 'Creator',
      summary: 'Circular-intelligence platform that routes delivery requests with LLM-planned stops and a React dashboard.',
      skills: ['Python', 'React', 'LLM APIs'],
      metrics: '120 active demo users',
    },
  ],
  profileCompleteness: 74,
};

const JOB: Job = {
  id: 'job_copilot_test',
  title: 'AI Engineer Intern',
  company: 'Nimbus Labs',
  location: 'Remote',
  employmentType: 'Internship',
  description: 'Join our AI platform team building LLM-powered products with RAG and FastAPI.',
  requiredSkills: ['Python', 'LLMs', 'RAG', 'FastAPI', 'Docker'],
  preferredSkills: ['React'],
  requiredEducation: 'B.S. in Computer Science or equivalent',
  preferredEducation: '',
  minimumExperience: null,
  preferredExperience: null,
  requiredKeywords: ['RAG', 'FastAPI'],
  responsibilities: ['Build LLM features', 'Ship RAG pipelines'],
  source: 'pasted',
  sourceUrl: '',
};

function baseResume(): TailoredResume {
  return buildTailoredResumeBase(SYNTHETIC_PROFILE);
}

const QUESTIONS = [
  { id: 'q_interest', question: 'Why are you interested in this role?', reason: 'r1' },
  { id: 'q_project', question: 'Tell me about a relevant project.', reason: 'r2' },
];

function copilotOutput(overrides: Record<string, unknown> = {}, answers: unknown[] = []) {
  return {
    overallConfidence: 'high',
    notes: [],
    couldNotDetermine: [],
    coverLetter: 'I am excited to apply for the AI Engineer Intern role.',
    recruiterMessage: 'Hi, I am Jordan — an AI application engineer. I would love to connect about the role.',
    answers,
    warnings: [],
    ...overrides,
  } as unknown as import('../../types/ai.ts').AIApplicationCopilotOutput;
}

const GOOD_ANSWER = {
  question: 'Tell me about a relevant project.',
  answer: 'ReRoute is my circular-intelligence platform that routes delivery requests with LLM-planned stops.',
  evidenceSources: ['existing project: ReRoute'],
  evidence: 'explicit',
  confidence: 'high',
  evidenceQuote: 'LLM-planned stops',
  withheld: false,
};

/* ------------------------------------------------------------------ */
/* 1. Schema validator — grounding + calibration + withheld            */
/* ------------------------------------------------------------------ */

test('schema: grounded answer with verbatim quote passes', () => {
  const corpus = candidateCorpus(baseResume());
  const result = validateApplicationCopilot(copilotOutput({}, [GOOD_ANSWER]), corpus);
  assert.equal(result.ok, true);
  assert.equal(result.data?.answers.length, 1);
  assert.equal(result.data?.answers[0]?.withheld, false);
});

test('schema: answer with ungrounded quote is dropped (never repaired)', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [{ ...GOOD_ANSWER, evidenceQuote: 'led a 40-person platform team across four continents' }];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers.length, 0);
});

test('schema: non-withheld answer with no evidenceQuote is dropped', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [{ ...GOOD_ANSWER, evidenceQuote: undefined }];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers.length, 0);
});

test('schema: withheld answer passes WITHOUT evidence (honesty surface)', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [
    {
      question: 'What experience do you have with RAG?',
      answer: '',
      evidenceSources: [],
      evidence: 'weak_inference',
      confidence: 'low',
      withheld: true,
      withheldReason: 'No RAG evidence found in the profile.',
    },
  ];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers.length, 1);
  assert.equal(result.data?.answers[0]?.withheld, true);
  assert.equal(result.data?.answers[0]?.answer, '');
});

test('schema: empty non-withheld answer is dropped', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [{ ...GOOD_ANSWER, answer: '   ' }];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers.length, 0);
});

test('schema: unknown evidence class drops the answer', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [{ ...GOOD_ANSWER, evidence: 'absolute_certainty' }];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers.length, 0);
});

test('schema: weak inference forced to low confidence', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [{ ...GOOD_ANSWER, evidence: 'weak_inference', confidence: 'high' }];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers[0]?.confidence, 'low');
});

test('schema: strong inference capped at medium confidence', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [{ ...GOOD_ANSWER, evidence: 'strong_inference', confidence: 'high' }];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers[0]?.confidence, 'medium');
});

test('schema: malformed JSON in prose fences is repaired', () => {
  const corpus = candidateCorpus(baseResume());
  const fenced = '```json\n' + JSON.stringify({
    coverLetter: 'x', recruiterMessage: 'y', answers: [], warnings: [],
    model: { overallConfidence: 'low', notes: [], couldNotDetermine: [] },
  }) + '\n```';
  const result = validateApplicationCopilot(fenced, corpus);
  assert.equal(result.ok, true);
  assert.equal(result.repaired, true);
});

test('schema: missing question drops the answer item', () => {
  const corpus = candidateCorpus(baseResume());
  const answers = [{ ...GOOD_ANSWER, question: '' }];
  const result = validateApplicationCopilot(copilotOutput({}, answers), corpus);
  assert.equal(result.data?.answers.length, 0);
});

/* ------------------------------------------------------------------ */
/* 2. Question building                                                */
/* ------------------------------------------------------------------ */

test('questions: base list covers interests, project, hire, authorization, salary', () => {
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const qs = buildCopilotQuestions(JOB, match);
  const labels = qs.map((q) => q.question);
  assert.ok(labels.some((l) => l.startsWith('Why are you interested')));
  assert.ok(labels.some((l) => l.includes('relevant project')));
  assert.ok(labels.some((l) => l.startsWith('Why should we hire you')));
  assert.ok(labels.some((l) => l.toLowerCase().includes('authorized')));
  assert.ok(labels.some((l) => l.toLowerCase().includes('salary')));
});

test('questions: company question uses the parsed company name only from job evidence', () => {
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const qs = buildCopilotQuestions(JOB, match);
  assert.ok(qs.some((q) => q.question.includes('Nimbus Labs')));
});

test('questions: top missing skill becomes the experience-with-X question', () => {
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const qs = buildCopilotQuestions(JOB, match);
  // RAG/FastAPI/Docker are missing — one of them must be asked about.
  assert.ok(qs.some((q) => q.id === 'q_experience_x' && /RAG|FastAPI|Docker/.test(q.question)));
});

/* ------------------------------------------------------------------ */
/* 3. Profile-level truth filters                                      */
/* ------------------------------------------------------------------ */

test('filter: artifact naming an unsupported JD skill (RAG) is withheld', () => {
  const output = copilotOutput({
    coverLetter: 'I built production RAG pipelines serving 5M requests.',
  });
  const result = filterApplicationCopilotOutput(output, baseResume(), JOB);
  assert.equal(result.output.coverLetter, '', 'unsupported-skill cover letter must be withheld');
  assert.ok(result.notes.some((n) => n.includes('RAG')));
});

test('filter: invented metric in a cover letter withholds it', () => {
  const output = copilotOutput({
    coverLetter: 'I grew ReRoute to 470% weekly growth with a React dashboard.',
  });
  const result = filterApplicationCopilotOutput(output, baseResume(), JOB);
  assert.equal(result.output.coverLetter, '');
  assert.ok(result.notes.some((n) => n.includes('470%')));
});

test('filter: honest cover letter using real evidence passes', () => {
  const output = copilotOutput({
    coverLetter: 'My ReRoute project routes delivery requests with LLM-planned stops and a React dashboard.',
  });
  const result = filterApplicationCopilotOutput(output, baseResume(), JOB);
  assert.ok(result.output.coverLetter.length > 0, 'evidence-grounded letter must survive');
});

test('filter: unsupported skill inside an answer converts it to withheld (not dropped)', () => {
  const output = copilotOutput({}, [
    {
      ...GOOD_ANSWER,
      answer: 'I have shipped Dockerized RAG services to production at scale.',
    },
  ]);
  const result = filterApplicationCopilotOutput(output, baseResume(), JOB);
  assert.equal(result.output.answers.length, 1, 'answer is kept as a withheld item');
  assert.equal(result.output.answers[0]?.withheld, true);
  assert.equal(result.output.answers[0]?.answer, '');
});

test('filter: recruiter message with invented numbers is withheld', () => {
  const output = copilotOutput({
    recruiterMessage: 'I led 12+ engineers and shipped 8 products.',
  });
  const result = filterApplicationCopilotOutput(output, baseResume(), JOB);
  assert.equal(result.output.recruiterMessage, '');
});

test('inventedMetricInText: unchanged real metrics pass, new numbers fail', () => {
  const corpus = candidateCorpus(baseResume());
  // The profile metric is "120 active demo users" — a percent metric is not
  // present anywhere, so any % claim is invented.
  assert.equal(inventedMetricInText('ReRoute improved routing by 120 users metrics', corpus), null);
  assert.equal(inventedMetricInText('ReRoute improved routing efficiency by 42%', corpus), '42%');
});

/* ------------------------------------------------------------------ */
/* 4. Resume version choice + artifact construction                    */
/* ------------------------------------------------------------------ */

test('chooseResumeVersion: defaults to original when no tailoring exists', () => {
  const { version } = chooseResumeVersion(SYNTHETIC_PROFILE, JOB.id, null);
  assert.equal(version, 'original');
});

test('chooseResumeVersion: tailored version used when it exists for the same job', () => {
  const base = buildTailoredResumeBase(SYNTHETIC_PROFILE);
  const review = {
    proposal: {
      targetJobId: JOB.id,
      baseResume: base,
      changes: [],
    },
    acceptedResume: { ...base, summary: 'Tailored summary for this exact job.' },
  } as unknown as Parameters<typeof chooseResumeVersion>[2];
  const { version, resume } = chooseResumeVersion(SYNTHETIC_PROFILE, JOB.id, review);
  assert.equal(version, 'tailored');
  assert.equal(resume.summary, 'Tailored summary for this exact job.');
});

test('chooseResumeVersion: tailored version for ANOTHER job does not leak into this one', () => {
  const base = buildTailoredResumeBase(SYNTHETIC_PROFILE);
  const review = {
    proposal: { targetJobId: 'some_other_job', baseResume: base },
    acceptedResume: base,
  } as unknown as Parameters<typeof chooseResumeVersion>[2];
  const { version } = chooseResumeVersion(SYNTHETIC_PROFILE, JOB.id, review);
  assert.equal(version, 'original');
});

test('deterministicProvenance: user-source, explicit, verified', () => {
  const prov = deterministicProvenance();
  assert.equal(prov.source, 'user');
  assert.equal(prov.verified, true);
});

/* ------------------------------------------------------------------ */
/* 5. Full pipeline — AI unavailable / failed fallbacks                */
/* ------------------------------------------------------------------ */

test('pipeline: AI unavailable → all artifacts honestly withheld, ok:true', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' }); // no responder → unavailable
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const ats = estimateAtsCompatibility(SYNTHETIC_PROFILE, JOB);
  const plan = buildJobImprovementPlan(SYNTHETIC_PROFILE, JOB, match, ats);
  const qs = likelyQuestions(JOB, match);
  const result = await createApplicationCopilotState(
    SYNTHETIC_PROFILE, JOB, match, ats, plan, null, qs
  );
  assert.equal(result.ok, true);
  const state = result.state!;
  assert.equal(state.aiStatus, 'unavailable');
  assert.equal(state.coverLetter.text, '');
  assert.ok(state.coverLetter.withheldReason.length > 0);
  assert.equal(state.recruiterMessage.text, '');
  assert.ok(state.answers.length === qs.length);
  assert.ok(state.answers.every((a) => a.text === '' && a.withheldReason.length > 0));
  setAIRuntimeConfigOverride(null);
});

test('pipeline: AI failure (no responder) → withheld state, deterministic analysis intact', async () => {
  setAIRuntimeConfigOverride({ kind: 'backend', backendUrl: '' });
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const ats = estimateAtsCompatibility(SYNTHETIC_PROFILE, JOB);
  const plan = buildJobImprovementPlan(SYNTHETIC_PROFILE, JOB, match, ats);
  const qs = likelyQuestions(JOB, match);
  const result = await createApplicationCopilotState(
    SYNTHETIC_PROFILE, JOB, match, ats, plan, null, qs
  );
  // Either unavailable (no window → backend unavailable in node) or failed —
  // both must be honest, never fabricated.
  assert.equal(result.ok, true);
  const state = result.state!;
  assert.ok(['unavailable', 'failed'].includes(state.aiStatus));
  assert.equal(state.coverLetter.text, '');
  setAIRuntimeConfigOverride(null);
});

test('pipeline: mock AI output with fabricated claims → truth filters withhold them', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  setMockAIResponder(() =>
    copilotOutput({
      coverLetter: 'I have 5 years of production RAG experience with Dockerized clusters at scale.',
      recruiterMessage: 'Hi — Jordan here, RAG expert with 12+ deployments.',
      answers: [
        {
          ...GOOD_ANSWER,
          answer: 'I built ReRoute, and separately I ran production Docker fleets for years.',
        },
      ],
    })
  );
  try {
    const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
    const ats = estimateAtsCompatibility(SYNTHETIC_PROFILE, JOB);
    const plan = buildJobImprovementPlan(SYNTHETIC_PROFILE, JOB, match, ats);
    const qs = likelyQuestions(JOB, match);
    const result = await createApplicationCopilotState(
      SYNTHETIC_PROFILE, JOB, match, ats, plan, null, qs
    );
    assert.equal(result.ok, true);
    const state = result.state!;
    assert.equal(state.aiStatus, 'ran');
    // Fabricated cover letter (unsupported RAG + 5 years) must be withheld.
    assert.equal(state.coverLetter.text, '');
    assert.ok(state.coverLetter.withheldReason.length > 0);
    // Fabricated recruiter message withheld.
    assert.equal(state.recruiterMessage.text, '');
    // The Docker claim inside the answer converts it to withheld.
    const dockerAnswer = state.answers.find((a) => a.label === GOOD_ANSWER.question);
    assert.ok(dockerAnswer);
    assert.equal(dockerAnswer!.text, '');
    assert.ok(dockerAnswer!.withheldReason.length > 0);
  } finally {
    setMockAIResponder(null);
    setAIRuntimeConfigOverride(null);
  }
});

test('pipeline: honest mock AI output produces usable artifacts', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  setMockAIResponder(() =>
    copilotOutput(
      {
        coverLetter:
          'Dear Nimbus Labs team — my ReRoute project routes delivery requests with LLM-planned stops and a React dashboard, and your role description of LLM-powered products is exactly the work I enjoy.',
        recruiterMessage: 'Hi, I am Jordan Rivers, an AI application engineer. I built ReRoute with Python, React, and LLM APIs. Could we connect about the AI Engineer Intern role?',
      },
      [
        GOOD_ANSWER,
        {
          question: 'What experience do you have with RAG?',
          answer: '',
          evidenceSources: [],
          evidence: 'weak_inference',
          confidence: 'low',
          withheld: true,
          withheldReason: 'No RAG evidence in the profile.',
        },
      ]
    )
  );
  try {
    const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
    const ats = estimateAtsCompatibility(SYNTHETIC_PROFILE, JOB);
    const plan = buildJobImprovementPlan(SYNTHETIC_PROFILE, JOB, match, ats);
    const qs = likelyQuestions(JOB, match);
    const result = await createApplicationCopilotState(
      SYNTHETIC_PROFILE, JOB, match, ats, plan, null, qs
    );
    assert.equal(result.ok, true);
    const state = result.state!;
    assert.equal(state.aiStatus, 'ran');
    assert.ok(state.coverLetter.text.length > 100, 'honest cover letter survives intact');
    assert.ok(state.recruiterMessage.text.length > 50);
    const projectAnswer = state.answers.find((a) => a.label === GOOD_ANSWER.question);
    assert.ok(projectAnswer!.text.includes('ReRoute'));
    const ragAnswer = state.answers.find((a) => a.label.startsWith('What experience do you have with RAG'));
    assert.equal(ragAnswer!.text, '', 'withheld answer stays withheld');
    // Every planned question has an artifact, even when the model skipped one.
    for (const q of qs) {
      assert.ok(state.answers.some((a) => a.label === q.question), `missing artifact for: ${q.question}`);
    }
  } finally {
    setMockAIResponder(null);
    setAIRuntimeConfigOverride(null);
  }
});
