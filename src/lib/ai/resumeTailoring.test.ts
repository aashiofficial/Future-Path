/**
 * Tests for job-specific AI resume tailoring.
 *
 * Layers under test:
 *  - schemas.ts: validateResumeTailoring (shape, evidence grounding, calibration)
 *  - resumeTailoringAI.ts: filterTailoringChanges (profile-level truth filters)
 *  - resumeTailoring.ts: base resume, change application, gaps, ATS recompute,
 *    state transitions, profile immutability
 *
 * The AI is mocked via the deterministic mock provider — no network, no keys.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CandidateProfile } from '../../types/profile.ts';
import type { Job } from '../../types/jobIntel.ts';
import type { TailoredResume } from '../../types/resumeTailoring.ts';
import { validateResumeTailoring } from './schemas.ts';
import { filterTailoringChanges, inventedMetricIn } from './resumeTailoringAI.ts';
import {
  buildTailoredResumeBase,
  applyTailoringChanges,
  buildPreservedGaps,
  resumeToProfileShape,
} from '../resumeTailoring.ts';
import { analyzeJobMatch } from '../jobMatch.ts';
import { estimateAtsCompatibility } from '../atsEstimate.ts';
import { setAIRuntimeConfigOverride } from './provider.ts';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

/** Fully synthetic candidate — no real-person data anywhere in this suite. */
const SYNTHETIC_PROFILE: CandidateProfile = {
  id: 'cand_test_synthetic',
  fullName: 'Jordan Rivers',
  email: 'jordan.rivers@example.com',
  phone: '+1 (555) 010-2020',
  location: 'Austin, TX',
  preferredWorkType: 'Remote',
  expectedSalaryRange: '',
  github: 'https://github.com/jordanrivers',
  linkedin: 'https://linkedin.com/in/jordanrivers',
  portfolio: '',
  headline: 'AI Application Engineer',
  summary:
    'Early-career engineer building AI-powered web applications with Python, React, and LLM APIs.',
  targetRoles: ['AI Application Engineer', 'Software Engineer'],
  skills: [
    { name: 'Python', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'HTML', category: 'frontend', proficiency: 'proficient', verified: true, yearsExperience: 1 },
    { name: 'JavaScript', category: 'frontend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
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
      summary:
        'Circular-intelligence platform that routes delivery requests with LLM-planned stops and a React dashboard.',
      skills: ['Python', 'React', 'LLM APIs'],
      metrics: '120 active demo users',
    },
  ],
  profileCompleteness: 74,
};

const JOB: Job = {
  id: 'job_test_1',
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

/** Factual base resume for the synthetic candidate. */
function base(): TailoredResume {
  return buildTailoredResumeBase(SYNTHETIC_PROFILE);
}

const OK_CHANGE = {
  section: 'projects' as const,
  target: 'ReRoute',
  originalContent: 'Circular-intelligence platform that routes delivery requests.',
  proposedContent:
    'ReRoute — circular-intelligence platform with a React dashboard and LLM-planned routing for delivery requests.',
  reason: 'Front-loads the React and LLM evidence the role asks about.',
  evidenceSource: 'existing project: ReRoute',
  evidence: 'explicit' as const,
  confidence: 'high' as const,
  evidenceQuote: 'React dashboard',
};

function tailoringOutput(overrides: Record<string, unknown> = {}, changes: unknown[] = [OK_CHANGE]) {
  return {
    overallConfidence: 'high',
    notes: [],
    couldNotDetermine: [],
    tailoredSummary: 'Tailored summary.',
    changes,
    preservedGaps: [],
    warnings: [],
    ...overrides,
  } as unknown as import('../../types/ai.ts').AIResumeTailoringOutput;
}

/* ------------------------------------------------------------------ */
/* 1. Schema validator — truthfulness gates                            */
/* ------------------------------------------------------------------ */

test('schema: explicit+high change grounded in candidate corpus passes', () => {
  const result = validateResumeTailoring(tailoringOutput(), base());
  assert.equal(result.ok, true);
  assert.equal(result.data?.changes.length, 1);
});

test('schema: grounded content passes even when it needs the profile filter to catch JD skills', () => {
  // The schema gate checks EVIDENCE GROUNDING, not JD-skill injection — a
  // rewrite quoting real candidate material survives the schema and is
  // dropped later by the profile-level filter (see filter tests below).
  const changes = [
    {
      ...OK_CHANGE,
      proposedContent: 'ReRoute — RAG pipeline with React dashboard and LLM routing.',
      evidenceQuote: 'React dashboard',
    },
  ];
  const result = validateResumeTailoring(tailoringOutput({}, changes), base());
  assert.equal(result.ok, true);
  assert.equal(result.data?.changes.length, 1, 'schema gate passes grounded content through');
});

test('schema: ungrounded quote (evidenceQuote not in candidate material) is dropped', () => {
  const changes = [
    { ...OK_CHANGE, evidenceQuote: 'led a team of twelve engineers across three continents' },
  ];
  const result = validateResumeTailoring(tailoringOutput({}, changes), base());
  assert.equal(result.data?.changes.length, 0);
});

test('schema: missing evidenceQuote drops the change entirely', () => {
  const changes = [{ ...OK_CHANGE, evidenceQuote: undefined }];
  const result = validateResumeTailoring(tailoringOutput({}, changes), base());
  assert.equal(result.data?.changes.length, 0);
});

test('schema: unknown evidence class drops the change', () => {
  const changes = [{ ...OK_CHANGE, evidence: 'certified_fact' }];
  const result = validateResumeTailoring(tailoringOutput({}, changes), base());
  assert.equal(result.data?.changes.length, 0);
});

test('schema: weak_inference forced to low confidence', () => {
  const changes = [
    { ...OK_CHANGE, evidence: 'weak_inference', confidence: 'high', evidenceQuote: 'React dashboard' },
  ];
  const result = validateResumeTailoring(tailoringOutput({}, changes), base());
  assert.equal(result.data?.changes[0]?.confidence, 'low');
});

test('schema: strong_inference capped at medium confidence', () => {
  const changes = [
    { ...OK_CHANGE, evidence: 'strong_inference', confidence: 'high', evidenceQuote: 'React dashboard' },
  ];
  const result = validateResumeTailoring(tailoringOutput({}, changes), base());
  assert.equal(result.data?.changes[0]?.confidence, 'medium');
});

test('schema: education rewrites are rejected outright', () => {
  const changes = [
    {
      ...OK_CHANGE,
      section: 'education',
      target: 'B.S. in Computer Science',
      evidenceQuote: 'Computer Science',
    },
  ];
  const result = validateResumeTailoring(tailoringOutput({}, changes), base());
  assert.equal(result.data?.changes.length, 0);
});

test('schema: preservedGaps pass through with valid tiers', () => {
  const result = validateResumeTailoring(
    tailoringOutput({
      preservedGaps: [
        { requirement: 'Docker', tier: 'required', detail: 'no evidence' },
        { requirement: '3+ years', tier: 'experience', detail: '' },
      ],
    }),
    base()
  );
  assert.equal(result.data?.preservedGaps.length, 2);
  assert.equal(result.data?.preservedGaps[1]?.tier, 'experience');
});

test('schema: invalid gap tier dropped', () => {
  const result = validateResumeTailoring(
    tailoringOutput({
      preservedGaps: [{ requirement: 'Docker', tier: 'mandatory', detail: '' }],
    }),
    base()
  );
  assert.equal(result.data?.preservedGaps.length, 0);
});

test('schema: malformed JSON in prose fences is repaired', () => {
  const fenced = '```json\n' + JSON.stringify({
    tailoredSummary: 's',
    changes: [],
    preservedGaps: [],
    warnings: [],
    model: { overallConfidence: 'low', notes: [], couldNotDetermine: [] },
  }) + '\n```';
  const result = validateResumeTailoring(fenced, base());
  assert.equal(result.ok, true);
  assert.equal(result.repaired, true);
});

/* ------------------------------------------------------------------ */
/* 2. Profile-level truth filters (filterTailoringChanges)             */
/* ------------------------------------------------------------------ */

test('filter: unsupported JD skill named in content (Dockerized) is dropped', () => {
  const changes = [
    {
      ...OK_CHANGE,
      proposedContent: 'ReRoute — Dockerized React dashboard with LLM routing.',
      evidenceQuote: 'React dashboard',
    },
  ];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 0);
  assert.ok(result.notes.some((n) => n.includes('without candidate evidence')));
});

test('filter: unsupported JD skill via alias (containers) is dropped', () => {
  const changes = [
    {
      ...OK_CHANGE,
      proposedContent: 'ReRoute — shipping containers orchestration with a React dashboard.',
      evidenceQuote: 'React dashboard',
    },
  ];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 0);
});

test('filter: skill reorder with unknown skills is pruned to known ones', () => {
  const changes = [
    {
      section: 'skills' as const,
      target: 'skills',
      originalContent: 'Python, HTML, JavaScript, React, LLM APIs',
      proposedContent: 'reorder',
      reason: 'Lead with AI skills.',
      evidenceSource: 'existing skills',
      evidence: 'explicit' as const,
      confidence: 'high' as const,
      evidenceQuote: 'Python',
      newOrder: ['Python', 'LLM APIs', 'React', 'Docker', 'Kubernetes'],
    },
  ];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 1);
  assert.deepEqual(result.output.changes[0]?.newOrder, ['Python', 'LLM APIs', 'React']);
});

test('filter: reorder reduced below 2 known skills is rejected', () => {
  const changes = [
    {
      section: 'skills' as const,
      target: 'skills',
      originalContent: '',
      proposedContent: 'reorder',
      reason: '',
      evidenceSource: '',
      evidence: 'explicit',
      confidence: 'high',
      evidenceQuote: 'Python',
      newOrder: ['Docker', 'Kubernetes', 'Rust'],
    },
  ];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 0);
});

test('filter: weak-inference content changes are dropped', () => {
  const changes = [
    { ...OK_CHANGE, evidence: 'weak_inference', confidence: 'low', evidenceQuote: 'React dashboard' },
  ];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 0);
  assert.ok(result.notes.some((n) => n.includes('weak inference dropped')));
});

test('filter: invented metric in proposed content is rejected', () => {
  const changes = [
    {
      ...OK_CHANGE,
      proposedContent: 'ReRoute grew to 470% weekly growth with a React dashboard.',
      evidenceQuote: 'React dashboard',
    },
  ];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 0);
  assert.ok(result.notes.some((n) => n.includes('invented metrics')));
});

test('filter: unanchored content (no candidate skill tokens) is dropped', () => {
  const changes = [
    {
      ...OK_CHANGE,
      proposedContent: 'Passionate storyteller and culture-fit champion for collaborative teams.',
      evidenceQuote: 'React dashboard',
    },
  ];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 0);
  assert.ok(result.notes.some((n) => n.includes('not anchored')));
});

test('filter: existing evidence rewrite passes (uses existing evidence)', () => {
  const changes = [OK_CHANGE];
  const result = filterTailoringChanges(tailoringOutput({}, changes), base(), JOB);
  assert.equal(result.output.changes.length, 1);
});

test('inventedMetricIn: unchanged real metrics pass, new numbers fail', () => {
  const original = 'cutting API costs by 42% for repetitive queries';
  assert.equal(inventedMetricIn('cut API costs by 42% with React dashboard', original), null);
  assert.equal(inventedMetricIn('cut API costs by 91% with React dashboard', original), '91%');
});

/* ------------------------------------------------------------------ */
/* 3. Base resume + application (tailoring pipeline)                   */
/* ------------------------------------------------------------------ */

test('base resume: header, skills, education and project copied verbatim from the profile', () => {
  const b = base();
  assert.equal(b.header.fullName, 'Jordan Rivers');
  assert.equal(b.header.email, 'jordan.rivers@example.com');
  assert.deepEqual(b.skills, ['Python', 'HTML', 'JavaScript', 'React', 'LLM APIs']);
  assert.equal(b.projects[0]?.title, 'ReRoute');
  assert.equal(b.education[0]?.degree, 'B.S. in Computer Science');
  assert.deepEqual(b.certifications, []);
});

function makeChange(partial: Partial<import('../../types/resumeTailoring.ts').ProposedTailoringChange>): import('../../types/resumeTailoring.ts').ProposedTailoringChange {
  return {
    id: 't1',
    section: 'projects',
    target: 'ReRoute',
    originalContent: '',
    proposedContent: '',
    reason: '',
    evidenceSource: '',
    confidence: 'high',
    verified: true,
    allowedAction: 'tailor',
    apply: 'replace-project-summary',
    status: 'pending',
    ...partial,
  };
}

test('apply: accepted project-summary rewrite lands; pending does not', () => {
  const b = base();
  const accepted = applyTailoringChanges(b, [
    makeChange({ id: 'a', status: 'accepted', proposedContent: 'NEW SUMMARY' }),
  ]);
  assert.equal(accepted.projects[0]?.summary, 'NEW SUMMARY');

  const untouched = applyTailoringChanges(b, [
    makeChange({ id: 'b', status: 'pending', proposedContent: 'NEW SUMMARY' }),
  ]);
  assert.equal(untouched.projects[0]?.summary, b.projects[0]?.summary, 'pending changes never apply');
});

test('apply: replace-summary rewrites the summary', () => {
  const out = applyTailoringChanges(base(), [
    makeChange({ id: 's', status: 'accepted', section: 'summary', apply: 'replace-summary', proposedContent: 'AI-focused summary.' }),
  ]);
  assert.equal(out.summary, 'AI-focused summary.');
});

test('apply: skill reorder applies and preserves every original skill (none dropped, none added)', () => {
  const out = applyTailoringChanges(base(), [
    makeChange({
      id: 'r',
      status: 'accepted',
      section: 'skills',
      apply: 'reorder-skills',
      payload: { order: ['LLM APIs', 'React', 'Python'] },
    }),
  ]);
  assert.deepEqual(out.skills, ['LLM APIs', 'React', 'Python', 'HTML', 'JavaScript']);
});

test('apply: promote-project moves an existing project to the top without duplication', () => {
  const profileWithTwo = {
    ...SYNTHETIC_PROFILE,
    projects: [
      ...SYNTHETIC_PROFILE.projects,
      {
        id: 'proj_2',
        title: 'SideWiki',
        role: 'Creator',
        summary: 'Markdown wiki generator.',
        skills: ['Python'],
      },
    ],
  } as CandidateProfile;
  const b2 = buildTailoredResumeBase(profileWithTwo);
  assert.equal(b2.projects[0]?.title, 'ReRoute');
  const out = applyTailoringChanges(b2, [
    makeChange({ id: 'p', status: 'accepted', apply: 'promote-project', payload: { title: 'SideWiki' } }),
  ]);
  assert.equal(out.projects[0]?.title, 'SideWiki');
  assert.equal(out.projects.length, 2, 'no duplication');
});

test('apply: surface-project-skill only surfaces skills the project already demonstrates', () => {
  const out = applyTailoringChanges(base(), [
    makeChange({
      id: 'surf1',
      status: 'accepted',
      section: 'skills',
      apply: 'surface-project-skill',
      payload: { projectTitle: 'ReRoute', skill: 'Python' },
    }),
  ]);
  assert.ok(out.skills.includes('Python'));

  // 'Docker' is not in ReRoute's skills — must NOT be added.
  const out2 = applyTailoringChanges(base(), [
    makeChange({
      id: 'surf2',
      status: 'accepted',
      section: 'skills',
      apply: 'surface-project-skill',
      payload: { projectTitle: 'ReRoute', skill: 'Docker' },
    }),
  ]);
  assert.ok(!out2.skills.includes('Docker'), 'unsupported skill must never be surfaced');
});

test('apply: input resume is never mutated (pure function)', () => {
  const b = base();
  const snapshot = JSON.stringify(b);
  applyTailoringChanges(b, [
    makeChange({ id: 'm', status: 'accepted', section: 'summary', apply: 'replace-summary', proposedContent: 'CHANGED' }),
  ]);
  assert.equal(JSON.stringify(b), snapshot, 'input resume must stay identical');
});

test('apply: unknown apply kind is ignored (fail-safe)', () => {
  const out = applyTailoringChanges(base(), [
    makeChange({ id: 'x', status: 'accepted', apply: 'delete-education' as never, proposedContent: 'nope' }),
  ]);
  assert.equal(out.education.length, base().education.length);
});

/* ------------------------------------------------------------------ */
/* 4. Gaps + deterministic ATS recomputation                           */
/* ------------------------------------------------------------------ */

test('gaps: missing required skills, experience and education become preserved gaps', () => {
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const gaps = buildPreservedGaps(JOB, match, []);
  const names = gaps.map((g) => g.requirement);
  // The synthetic profile demonstrates Python, LLM APIs (LLMs), React — but NOT RAG / FastAPI / Docker.
  assert.ok(names.includes('RAG'));
  assert.ok(names.includes('FastAPI'));
  assert.ok(names.includes('Docker'));
  assert.ok(!gaps.some((g) => g.requirement === 'React'), 'demonstrated skills are not gaps');
});

test('gaps: AI-declared gaps merge without duplicates', () => {
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const gaps = buildPreservedGaps(JOB, match, [
    { requirement: 'Docker', tier: 'required', detail: 'AI declared' },
    { requirement: 'Prometheus', tier: 'preferred', detail: 'AI found another gap' },
  ]);
  const dockerEntries = gaps.filter((g) => g.requirement === 'Docker');
  assert.equal(dockerEntries.length, 1, 'no duplicate gap entries');
  assert.ok(gaps.some((g) => g.requirement === 'Prometheus'));
});

test('ATS: AI cannot modify scores — recomputation is deterministic engine only', () => {
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const atsOriginal = estimateAtsCompatibility(SYNTHETIC_PROFILE, JOB);
  void match;

  // Same resume in → same score out, regardless of any "AI score" claims.
  const a = estimateAtsCompatibility(resumeToProfileShape(base(), SYNTHETIC_PROFILE), JOB);
  const b = estimateAtsCompatibility(resumeToProfileShape(base(), SYNTHETIC_PROFILE), JOB);
  assert.equal(a.score, b.score);
  assert.equal(a.score, atsOriginal.score, 'unmodified resume scores identically to the profile');
  assert.equal(typeof atsOriginal.score, 'number');
});

test('ATS: tailored resume with improved evidence scores >= original (never fabricated)', () => {
  const profileWithRag = {
    ...SYNTHETIC_PROFILE,
    projects: [
      {
        ...SYNTHETIC_PROFILE.projects[0]!,
        skills: [...SYNTHETIC_PROFILE.projects[0]!.skills, 'RAG', 'FastAPI'],
      },
    ],
  } as CandidateProfile;
  const profileWithRagResume = buildTailoredResumeBase(profileWithRag);
  const scoreWithMoreEvidence = estimateAtsCompatibility(
    resumeToProfileShape(profileWithRagResume, profileWithRag),
    JOB
  ).score;
  const scoreOriginal = estimateAtsCompatibility(resumeToProfileShape(base(), SYNTHETIC_PROFILE), JOB).score;
  assert.ok(scoreWithMoreEvidence > scoreOriginal, 'more REAL evidence raises the deterministic score');
});

test('resumeToProfileShape preserves verified skill metadata from the original profile', () => {
  const shape = resumeToProfileShape(base(), SYNTHETIC_PROFILE);
  const python = shape.skills.find((s) => s.name === 'Python');
  assert.equal(python?.verified, true);
  assert.equal(python?.yearsExperience, 2);
});

/* ------------------------------------------------------------------ */
/* 5. Profile immutability                                             */
/* ------------------------------------------------------------------ */

test('tailoring never mutates the original CandidateProfile', () => {
  const snapshot = JSON.stringify(SYNTHETIC_PROFILE);
  const b = buildTailoredResumeBase(SYNTHETIC_PROFILE);
  const rewritten = applyTailoringChanges(b, [
    makeChange({ id: 'z', status: 'accepted', section: 'summary', apply: 'replace-summary', proposedContent: 'Totally new summary' }),
  ]);
  const shape = resumeToProfileShape(rewritten, SYNTHETIC_PROFILE);
  void shape;
  assert.equal(JSON.stringify(SYNTHETIC_PROFILE), snapshot, 'profile untouched by the whole pipeline');
});

/* ------------------------------------------------------------------ */
/* 6. Provider-level fallback (deterministic flow survives AI failure)  */
/* ------------------------------------------------------------------ */

test('provider: malformed tailoring JSON resolves to ok:false without throwing', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  const { tailorResumeWithAI } = await import('./resumeTailoringAI.ts');
  // Mock provider not installed → the transport throws → result is ok:false.
  const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
  const ats = estimateAtsCompatibility(SYNTHETIC_PROFILE, JOB);
  const plan = (await import('../jobImprovement.ts')).buildJobImprovementPlan(SYNTHETIC_PROFILE, JOB, match, ats);
  const result = await tailorResumeWithAI(SYNTHETIC_PROFILE, JOB, match, ats, plan);
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
});

test('provider: schema-invalid mock response (missing evidenceQuote) yields zero usable changes', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  const { setMockAIResponder } = await import('./provider.ts');
  const { tailorResumeWithAI } = await import('./resumeTailoringAI.ts');
  setMockAIResponder(() => ({
    tailoredSummary: 'fabricated summary',
    changes: [
      {
        section: 'projects',
        target: 'ReRoute',
        proposedContent: 'Invented Docker RAG pipeline with 300% growth.',
        reason: 'fabrication',
        evidenceSource: 'job description',
        evidence: 'explicit',
        confidence: 'high',
        // no evidenceQuote → dropped by the grounding gate
      },
    ],
    preservedGaps: [],
    warnings: [],
    model: { overallConfidence: 'high', notes: [], couldNotDetermine: [] },
  }));
  try {
    const match = analyzeJobMatch(SYNTHETIC_PROFILE, JOB);
    const ats = estimateAtsCompatibility(SYNTHETIC_PROFILE, JOB);
    const plan = (await import('../jobImprovement.ts')).buildJobImprovementPlan(SYNTHETIC_PROFILE, JOB, match, ats);
    const result = await tailorResumeWithAI(SYNTHETIC_PROFILE, JOB, match, ats, plan);
    assert.equal(result.ok, true, 'transport + validation succeed');
    assert.equal(result.output?.changes.length, 0, 'the fabricated change is dropped');
  } finally {
    setMockAIResponder(null);
    setAIRuntimeConfigOverride(null);
  }
});

/* ------------------------------------------------------------------ */
/* 7. Full deterministic pipeline (no AI)                              */
/* ------------------------------------------------------------------ */

test('pipeline: proposal builds without AI; review state starts with zero accepted changes', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' }); // no responder → AI unavailable-ish path
  const { createTailoringProposal } = await import('../resumeTailoring.ts');
  const { isAIEnrichmentAvailable } = await import('./provider.ts');
  // With kind 'mock' but no responder installed, isAIEnrichmentAvailable() is false.
  if (isAIEnrichmentAvailable()) {
    setAIRuntimeConfigOverride(null); // backend kind in node = unavailable → deterministic path
  }
  const result = await createTailoringProposal(SYNTHETIC_PROFILE, JOB);
  assert.equal(result.ok, true);
  const state = result.state!;
  assert.equal(state.acceptedATSScore, state.originalATSScore, 'nothing accepted yet → no score change');
  assert.equal(state.proposal.changes.filter((c) => c.status === 'accepted').length, 0);
  assert.ok(state.proposal.preservedGaps.some((g) => ['RAG', 'FastAPI', 'Docker'].includes(g.requirement)));
  assert.ok(['unavailable', 'failed', 'skipped'].includes(state.proposal.aiProviderStatus));
});
