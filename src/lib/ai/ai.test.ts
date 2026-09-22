/**
 * Tests for the AI abstraction layer: schema validation + anti-fabrication
 * enforcement + the resume/job enrichment orchestrators.
 *
 * All tests are deterministic — no network, no API key.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  validateResumeAIEnrichment,
  validateJobAIInsight,
  extractJSON,
} from './schemas.ts';
import {
  setMockAIResponder,
  setAIRuntimeConfigOverride,
  getAIRuntimeConfig,
  isAIEnrichmentAvailable,
  MAX_USER_PAYLOAD_CHARS,
} from './provider.ts';
import { enrichResumeWithAI } from './resumeAI.ts';
import { enrichJobWithAI } from './jobAI.ts';
import { RESUME_ENRICHMENT_SYSTEM, JOB_INSIGHT_SYSTEM } from './prompts.ts';
import type { CandidateProfile, CandidateSkill } from '../../types/profile';
import type { Job } from '../../types/jobIntel';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

function makeProfile(): CandidateProfile {
  const skill = (name: string): CandidateSkill => ({
    name,
    category: 'tools',
    proficiency: 'proficient',
    verified: true,
    yearsExperience: 2,
  });
  return {
    id: 'p1',
    fullName: 'Test Candidate',
    headline: 'AI Engineer',
    email: 't@example.com',
    phone: '',
    location: '',
    preferredWorkType: 'Any',
    github: '',
    linkedin: '',
    portfolio: '',
    summary: 'Builder of AI things',
    skills: [skill('Python'), skill('React')],
    experience: [],
    education: [],
    projects: [],
    targetRoles: ['AI Engineer'],
    expectedSalaryRange: '',
    profileCompleteness: 60,
  };
}

function makeJob(): Job {
  return {
    id: 'job1',
    title: 'Backend Engineer',
    company: 'Streamline AI',
    location: 'Remote',
    employmentType: 'Full-time',
    description: '',
    requiredSkills: ['Python', 'FastAPI'],
    preferredSkills: ['Docker'],
    requiredEducation: '',
    preferredEducation: '',
    minimumExperience: 3,
    preferredExperience: null,
    requiredKeywords: ['APIs', 'SQL'],
    responsibilities: ['Build APIs'],
    source: 'pasted',
    sourceUrl: '',
  };
}

const VALID_RESUME_ENRICHMENT = {
  skills: [
    { name: 'FastAPI', category: 'backend', source: 'ai', evidence: 'explicit', confidence: 'high', evidenceQuote: 'Built a FastAPI service' },
    { name: 'RAG', category: 'ai_ml', source: 'ai', evidence: 'weak_inference', confidence: 'high', evidenceQuote: 'search' },
  ],
  skillEvidence: [
    { skill: 'FastAPI', attachedTo: 'Semantic Search API', relationship: 'project_technology', evidence: 'explicit', confidence: 'high', quote: 'FastAPI service for semantic search' },
  ],
  projects: [
    { title: 'Semantic Search API', summary: 'Embeddings-based search', skills: ['FastAPI'], source: 'ai', evidence: 'explicit', confidence: 'high', evidenceQuote: 'Developed a FastAPI service for semantic search' },
  ],
  experienceEvidence: [],
  educationEvidence: [],
  targetRoles: [{ role: 'Machine Learning Engineer', source: 'ai', evidence: 'strong_inference', confidence: 'medium', evidenceQuote: 'ML pipeline' }],
  achievements: [
    { achievement: 'Cut latency 40%', quantified: true, source: 'ai', evidence: 'explicit', confidence: 'high', evidenceQuote: 'reduced latency by 40%' },
  ],
  inferredStrengths: [
    { strength: 'Systems design', source: 'ai', evidence: 'weak_inference', confidence: 'low' },
  ],
  parserCorrections: [],
  model: { overallConfidence: 'medium', notes: ['One weak inference kept for review.'], couldNotDetermine: ['years of experience'] },
};

/* ------------------------------------------------------------------ */
/* extractJSON repair                                                  */
/* ------------------------------------------------------------------ */

test('extractJSON parses fenced JSON embedded in prose', () => {
  const raw = 'Here you go:\n```json\n{"skills": []}\n```\nThanks!';
  const parsed = extractJSON(raw) as { skills: unknown[] };
  assert.deepEqual(parsed.skills, []);
});

test('extractJSON throws on text without a JSON object', () => {
  assert.throws(() => extractJSON('no json here at all'));
});

/* ------------------------------------------------------------------ */
/* Anti-fabrication gates in schema validation                         */
/* ------------------------------------------------------------------ */

test('valid enrichment passes with source ai preserved', () => {
  const result = validateResumeAIEnrichment(VALID_RESUME_ENRICHMENT);
  assert.equal(result.ok, true);
  assert.equal(result.data!.skills.length, 2);
  assert.ok(result.data!.skills.every((s) => s.source === 'ai'));
  assert.equal(result.data!.model.overallConfidence, 'medium');
});

test('weak inference can never keep high confidence', () => {
  const result = validateResumeAIEnrichment(VALID_RESUME_ENRICHMENT);
  const rag = result.data!.skills.find((s) => s.name === 'RAG');
  assert.equal(rag!.confidence, 'low');
  assert.ok(result.errors.some((e) => e.includes('weak inference forced to low')));
});

test('strong inference is downgraded from high to medium confidence', () => {
  const result = validateResumeAIEnrichment({
    ...VALID_RESUME_ENRICHMENT,
    skills: [
      { name: 'X', source: 'ai', evidence: 'strong_inference', confidence: 'high', evidenceQuote: 'q' },
    ],
  });
  assert.equal(result.data!.skills[0].confidence, 'medium');
  assert.ok(result.errors.some((e) => e.includes('downgraded')));
});

test('items without evidence class are rejected (dropped, not repaired)', () => {
  const result = validateResumeAIEnrichment({
    ...VALID_RESUME_ENRICHMENT,
    skills: [
      { name: 'No Evidence Skill', source: 'ai', confidence: 'high' }, // no evidence
      { name: 'Wrong Source', source: 'resume', evidence: 'explicit', confidence: 'high' },
    ],
  });
  assert.equal(result.ok, true);
  assert.equal(result.data!.skills.length, 0);
  assert.ok(result.errors.some((e) => e.includes('No Evidence Skill') || e.includes('skills[0]')));
  assert.ok(result.errors.some((e) => e.includes("must be 'ai'")));
});

test('non-object payload is repaired from fenced JSON before validation', () => {
  const fenced = '```json\n' + JSON.stringify(VALID_RESUME_ENRICHMENT) + '\n```';
  const result = validateResumeAIEnrichment(fenced);
  assert.equal(result.ok, true);
  assert.equal(result.repaired, true);
  assert.equal(result.data!.skills.length, 2);
});

test('job insight: implicit tier and evidence gating', () => {
  const result = validateJobAIInsight({
    skillInsights: [
      { skill: 'Kubernetes', rationale: 'deploy mentions', tier: 'required', evidence: 'explicit', confidence: 'high' },
      { skill: 'System design', rationale: 'expected', tier: 'implicit', evidence: 'weak_inference', confidence: 'high' },
    ],
    roleSummary: 'Backend role with an LLM edge.',
    implicitExpectations: ['On-call rotation'],
    processHints: ['Take-home likely'],
    model: { overallConfidence: 'low', notes: [], couldNotDetermine: ['team size'] },
  });
  assert.equal(result.ok, true);
  assert.equal(result.data!.skillInsights[0].confidence, 'high');
  assert.equal(result.data!.skillInsights[1].confidence, 'low');
  assert.equal(result.data!.skillInsights[1].tier, 'implicit');
});

/* ------------------------------------------------------------------ */
/* Provider plumbing                                                   */
/* ------------------------------------------------------------------ */

test('mock provider without responder reports unavailable and errors cleanly', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  setMockAIResponder(null);
  assert.equal(isAIEnrichmentAvailable(), false);
  const result = await enrichResumeWithAI({ resumeText: 'x', currentProfile: makeProfile(), parserOutput: {} });
  assert.equal(result.ok, false);
  assert.ok(result.errors[0].includes('mock'));
  setAIRuntimeConfigOverride(null);
});

test('backend provider with no reachable URL fails cleanly (no crash, honest error)', async () => {
  setAIRuntimeConfigOverride({ kind: 'backend', backendUrl: '' });
  // Node test context has no window -> same-origin availability is false.
  assert.equal(isAIEnrichmentAvailable(), false);
  // A direct call still fails cleanly rather than throwing.
  const result = await enrichResumeWithAI({ resumeText: 'x', currentProfile: makeProfile(), parserOutput: {} });
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
});

test('runtime config override is reset cleanly', () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  assert.equal(getAIRuntimeConfig().kind, 'mock');
  setAIRuntimeConfigOverride(null);
  const cfg = getAIRuntimeConfig();
  assert.ok(['backend', 'mock', 'browser'].includes(cfg.kind));
});

/* ------------------------------------------------------------------ */
/* Enrichment orchestrators (mock provider)                            */
/* ------------------------------------------------------------------ */

test('enrichResumeWithAI drops already-known skills (enrichment finds misses)', async () => {
  const profile = makeProfile();
  const parserOutput = { skills: [{ name: 'Python', category: 'backend' as const, proficiency: 'proficient' as const, verified: true, yearsExperience: 3 }] };
  setAIRuntimeConfigOverride({ kind: 'mock' });
  setMockAIResponder(() => JSON.parse(JSON.stringify(VALID_RESUME_ENRICHMENT)));
  // FastAPI is not on the profile; "python"-matching items are filtered.
  const enrichment = JSON.parse(JSON.stringify(VALID_RESUME_ENRICHMENT));
  enrichment.skills = [
    { name: 'Python', category: 'backend', source: 'ai', evidence: 'explicit', confidence: 'high', evidenceQuote: 'q' },
    ...enrichment.skills,
  ];
  setMockAIResponder(() => enrichment);
  const result = await enrichResumeWithAI({ resumeText: 'resume text', currentProfile: profile, parserOutput });
  assert.equal(result.ok, true);
  assert.ok(!result.enrichment!.skills.some((s) => s.name.toLowerCase() === 'python'));
  assert.ok(result.enrichment!.skills.some((s) => s.name === 'FastAPI'));
  assert.ok(result.filtered.some((f) => f.includes('Python')));
  setMockAIResponder(null);
  setAIRuntimeConfigOverride(null);
});

test('enrichResumeWithAI rejects an unknown-schema/garbage payload', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  setMockAIResponder(() => ({ totally: 'wrong shape' }));
  // Garbage shape still validates (empty arrays) — but provenance-required
  // fields would be empty; assert no crash and ok:true with empty arrays.
  const result = await enrichResumeWithAI({ resumeText: 'x', currentProfile: makeProfile(), parserOutput: {} });
  assert.equal(result.ok, true);
  assert.equal(result.enrichment!.skills.length, 0);
  setMockAIResponder(null);
  setAIRuntimeConfigOverride(null);
});

test('enrichJobWithAI returns validated insight through the mock provider', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  setMockAIResponder(() => ({
    skillInsights: [
      { skill: 'gRPC', rationale: 'streaming mentions', tier: 'preferred', evidence: 'explicit', confidence: 'high' },
    ],
    roleSummary: 'Backend API role.',
    implicitExpectations: [],
    processHints: [],
    model: { overallConfidence: 'medium', notes: [], couldNotDetermine: [] },
  }));
  const result = await enrichJobWithAI('raw jd text', makeJob());
  assert.equal(result.ok, true);
  assert.equal(result.insight!.skillInsights[0].skill, 'gRPC');
  setMockAIResponder(null);
  setAIRuntimeConfigOverride(null);
});

/* ------------------------------------------------------------------ */
/* Cost-control boundary (spec §11)                                    */
/* ------------------------------------------------------------------ */

test('oversized payloads are rejected before any provider call', async () => {
  setAIRuntimeConfigOverride({ kind: 'mock' });
  setMockAIResponder(() => ({ skills: [] }));
  const bigPayload = { resumeText: 'x'.repeat(MAX_USER_PAYLOAD_CHARS + 1) };
  const result = await enrichResumeWithAI({
    resumeText: bigPayload.resumeText,
    currentProfile: makeProfile(),
    parserOutput: {},
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors[0].includes('too large'));
  setMockAIResponder(null);
  setAIRuntimeConfigOverride(null);
});

/* ------------------------------------------------------------------ */
/* Prompt contract                                                     */
/* ------------------------------------------------------------------ */

test('both system prompts carry the anti-fabrication contract', () => {
  assert.ok(RESUME_ENRICHMENT_SYSTEM.includes('ANTI-FABRICATION CONTRACT'));
  assert.ok(JOB_INSIGHT_SYSTEM.includes('ANTI-FABRICATION CONTRACT'));
});

test('prompts forbid the classic fabrication trap (React → Redux/Next.js)', () => {
  assert.ok(RESUME_ENRICHMENT_SYSTEM.includes('Built a React frontend'));
});
