/**
 * Tests for the skill-gap project intelligence engine ("What should I build?").
 *
 * Deterministic: same profile + job in, same recommendations out.
 * The catalog in data/projectTemplates.ts is the fixture source.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CandidateProfile } from '../types/profile.ts';
import type { Job } from '../types/jobIntel.ts';
import { PROJECT_TEMPLATES } from '../data/projectTemplates.ts';
import {
  collectMissingSkills,
  scoreTemplate,
  analyzeProjectGaps,
  PROJECT_GAP_DISCLAIMER,
} from './projectGapAnalysis.ts';
import { analyzeJobMatch } from './jobMatch.ts';
import type { CanonicalSkill } from './skillNormalization.ts';

/** Synthetic candidate: Python + LLMs + React only. */
const PROFILE: CandidateProfile = {
  id: 'cand_pg_test',
  fullName: 'Jordan Rivers',
  email: 'jordan.rivers@example.com',
  phone: '',
  location: 'Austin, TX',
  preferredWorkType: 'Remote',
  expectedSalaryRange: '',
  github: '',
  linkedin: '',
  portfolio: '',
  headline: 'AI Application Engineer',
  summary: 'Early-career engineer building AI-powered web applications with Python, React, and LLM APIs.',
  targetRoles: ['AI Application Engineer'],
  skills: [
    { name: 'Python', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'React', category: 'frontend', proficiency: 'proficient', verified: true, yearsExperience: 1 },
    { name: 'LLM APIs', category: 'ai_ml', proficiency: 'proficient', verified: true, yearsExperience: 1 },
  ],
  experience: [],
  education: [
    { id: 'edu_1', degree: 'B.S. in Computer Science', institution: 'Example University', graduationYear: '2025', coursework: [] },
  ],
  projects: [
    {
      id: 'proj_1',
      title: 'ReRoute',
      role: 'Creator',
      summary: 'Routing platform with an LLM and a React dashboard.',
      skills: ['Python', 'React', 'LLM APIs'],
    },
  ],
  profileCompleteness: 70,
};

/** Job requiring a stack the candidate mostly lacks. */
const JOB: Job = {
  id: 'job_pg_test',
  title: 'AI Engineer Intern',
  company: 'Nimbus Labs',
  location: 'Remote',
  employmentType: 'Internship',
  description: 'Build LLM-powered products with RAG and FastAPI.',
  requiredSkills: ['Python', 'LLMs', 'RAG', 'FastAPI', 'Docker'],
  preferredSkills: ['PostgreSQL', 'React'],
  requiredEducation: 'B.S. in Computer Science or equivalent',
  preferredEducation: '',
  minimumExperience: null,
  preferredExperience: null,
  requiredKeywords: ['RAG'],
  responsibilities: ['Build LLM features'],
  source: 'pasted',
  sourceUrl: '',
};

function makeJob(overrides: Partial<Job>): Job {
  return { ...JOB, ...overrides };
}

/* ------------------------------------------------------------------ */
/* Missing-skill collection                                            */
/* ------------------------------------------------------------------ */

test('collectMissingSkills: missing required + preferred skills, deduplicated, demonstrated excluded', () => {
  const match = analyzeJobMatch(PROFILE, JOB);
  const missing = collectMissingSkills(JOB, match);
  // Python + LLMs + React are demonstrated; RAG, FastAPI, Docker, PostgreSQL are not.
  assert.ok(missing.includes('rag'));
  assert.ok(missing.includes('fastapi'));
  assert.ok(missing.includes('docker'));
  assert.ok(missing.includes('postgresql'));
  assert.ok(!missing.includes('python'));
  assert.ok(!missing.includes('llm'));
  assert.ok(!missing.includes('react'));
  const unique = new Set(missing);
  assert.equal(unique.size, missing.length, 'no duplicates');
});

/* ------------------------------------------------------------------ */
/* Template scoring                                                    */
/* ------------------------------------------------------------------ */

test('scoreTemplate: the AI Research Assistant template closes the RAG+FastAPI+Docker+PostgreSQL cluster', () => {
  const template = PROJECT_TEMPLATES.find((t) => t.id === 'proj_ai_research_assistant')!;
  const missingRequired = new Set<CanonicalSkill>(['rag', 'fastapi', 'docker']);
  const missingPreferred = new Set<CanonicalSkill>(['postgresql']);
  const { score, gapIds } = scoreTemplate(template, missingRequired, missingPreferred);
  assert.equal(gapIds.length, 4);
  assert.ok(score > 0 && score <= 100);
  // Covers ALL missing required skills → should score very high.
  assert.ok(score >= 80, `expected a high score for full required coverage, got ${score}`);
});

test('scoreTemplate: zero gaps → zero score', () => {
  const template = PROJECT_TEMPLATES.find((t) => t.id === 'proj_auth_rbac_service')!;
  // RAG and Docker are NOT in the auth template's skill set.
  const { score, gapIds } = scoreTemplate(template, new Set(['rag', 'docker']), new Set());
  assert.equal(score, 0);
  assert.equal(gapIds.length, 0);
});

test('scoreTemplate: score is coverage of the missing set; tier mix reflected in requiredGapsClosed', () => {
  const template = PROJECT_TEMPLATES.find((t) => t.id === 'proj_rag_knowledge_base')!; // python, rag, llm, vector-db, fastapi
  // Missing: 3 required + 1 preferred; template closes all 3 preferred-tier vector-db + 2 required.
  const partial = scoreTemplate(template, new Set(['rag', 'fastapi', 'docker']), new Set(['vector-db']));
  assert.deepEqual(partial.gapIds.sort(), ['fastapi', 'rag', 'vector-db']);
  assert.ok(partial.score > 0 && partial.score < 100);
  // Same gaps but ALL required → higher raw weight via the multi-required bonus.
  const allRequired = scoreTemplate(template, new Set(['rag', 'fastapi', 'vector-db']), new Set());
  assert.ok(allRequired.score >= partial.score, 'required-heavy coverage scores at least as high');
});

test('scoreTemplate: deterministic — same inputs, same score', () => {
  const template = PROJECT_TEMPLATES.find((t) => t.id === 'proj_ai_research_assistant')!;
  const a = scoreTemplate(template, new Set(['rag', 'docker']), new Set(['postgresql']));
  const b = scoreTemplate(template, new Set(['rag', 'docker']), new Set(['postgresql']));
  assert.deepEqual(a, b);
});

test('catalog integrity: every template has unique id, non-empty fields, and valid canonical skills', () => {
  const ids = new Set<string>();
  for (const t of PROJECT_TEMPLATES) {
    assert.ok(!ids.has(t.id), `duplicate template id ${t.id}`);
    ids.add(t.id);
    assert.ok(t.title.length > 0);
    assert.ok(t.description.length > 0);
    assert.ok(t.skillsDemonstrated.length >= 3, `${t.id} should demonstrate several skills`);
    assert.equal(t.skillsDemonstrated.length, t.skillNames.length, `${t.id} names/ids mismatch`);
    assert.ok(t.whyItMatters.length > 0);
    assert.ok(t.portfolioEvidence.length > 0);
  }
});

/* ------------------------------------------------------------------ */
/* Full analysis                                                       */
/* ------------------------------------------------------------------ */

test('analyzeProjectGaps: ranks AI/LLM projects first for a RAG/FastAPI/Docker gap profile', () => {
  const match = analyzeJobMatch(PROFILE, JOB);
  const analysis = analyzeProjectGaps(PROFILE, JOB, match);
  assert.ok(analysis.recommendations.length > 0);
  const top = analysis.recommendations[0]!;
  // The top recommendation must close multiple REQUIRED gaps (RAG/FastAPI/Docker).
  assert.ok(
    top.requiredGapsClosed.includes('RAG') || top.requiredGapsClosed.includes('FastAPI') || top.requiredGapsClosed.includes('Docker'),
    `top recommendation should close required gaps, got: ${top.requiredGapsClosed.join(', ')}`
  );
  assert.ok(top.template.skillsDemonstrated.length >= 3);
  // Sorted by score descending.
  for (let i = 1; i < analysis.recommendations.length; i++) {
    assert.ok(analysis.recommendations[i - 1]!.score >= analysis.recommendations[i]!.score);
  }
});

test('analyzeProjectGaps: gapsClosed are display names of the job\u2019s actual missing skills', () => {
  const match = analyzeJobMatch(PROFILE, JOB);
  const analysis = analyzeProjectGaps(PROFILE, JOB, match);
  const allClosed = new Set(analysis.recommendations.flatMap((r) => r.gapsClosed));
  for (const gap of ['RAG', 'FastAPI', 'Docker']) {
    assert.ok(allClosed.has(gap), `"${gap}" must be covered by some template`);
  }
  // Demonstrated skills never appear as closed gaps.
  assert.ok(!allClosed.has('Python'));
  assert.ok(!allClosed.has('React'));
});

test('analyzeProjectGaps: uncoveredGaps lists canonical gaps no template closes', () => {
  // Kubernetes is a canonical skill NO template demonstrates — must be
  // honestly reported as uncovered rather than silently dropped.
  const job = makeJob({ requiredSkills: ['Python', 'Kubernetes'], preferredSkills: [] });
  const match = analyzeJobMatch(PROFILE, job);
  const analysis = analyzeProjectGaps(PROFILE, job, match);
  assert.ok(analysis.uncoveredGaps.includes('Kubernetes'), 'uncovered canonical skill must be reported');
});

test('analyzeProjectGaps: uncatalogued requirements are ignored here (jobImprovement owns them)', () => {
  const job = makeJob({ requiredSkills: ['Python', 'COBOL'], preferredSkills: [] });
  const match = analyzeJobMatch(PROFILE, job);
  const analysis = analyzeProjectGaps(PROFILE, job, match);
  assert.ok(!analysis.uncoveredGaps.includes('COBOL'), 'non-skill requirements are not project-shaped');
});

test('analyzeProjectGaps: fully-covered profile produces zero recommendations', () => {
  // Profile that demonstrates everything the job asks for.
  const expert: CandidateProfile = {
    ...PROFILE,
    skills: [
      { name: 'Python', category: 'backend', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'LLM APIs', category: 'ai_ml', proficiency: 'expert', verified: true, yearsExperience: 2 },
      { name: 'RAG', category: 'ai_ml', proficiency: 'expert', verified: true, yearsExperience: 2 },
      { name: 'FastAPI', category: 'backend', proficiency: 'expert', verified: true, yearsExperience: 2 },
      { name: 'Docker', category: 'devops', proficiency: 'expert', verified: true, yearsExperience: 2 },
      { name: 'PostgreSQL', category: 'database', proficiency: 'expert', verified: true, yearsExperience: 2 },
      { name: 'React', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2 },
    ],
    projects: [
      { id: 'p1', title: 'Full-stack RAG', role: 'Creator', summary: 'RAG service in FastAPI, Dockerized, on Postgres.', skills: ['Python', 'RAG', 'FastAPI', 'Docker', 'PostgreSQL', 'React'] },
    ],
  };
  const match = analyzeJobMatch(expert, JOB);
  const analysis = analyzeProjectGaps(expert, JOB, match);
  assert.equal(analysis.recommendations.length, 0);
  assert.equal(analysis.uncoveredGaps.length, 0);
});

test('analyzeProjectGaps: empty profile still ranks projects (gaps are job-driven)', () => {
  const empty: CandidateProfile = {
    ...PROFILE,
    skills: [],
    projects: [],
    experience: [],
  };
  const match = analyzeJobMatch(empty, JOB);
  const analysis = analyzeProjectGaps(empty, JOB, match);
  assert.ok(analysis.recommendations.length > 0, 'job gaps still map to buildable projects');
});

test('analyzeProjectGaps: deterministic output across runs (regression)', () => {
  const match = analyzeJobMatch(PROFILE, JOB);
  const a = analyzeProjectGaps(PROFILE, JOB, match);
  const b = analyzeProjectGaps(PROFILE, JOB, match);
  assert.deepEqual(
    a.recommendations.map((r) => ({ id: r.template.id, score: r.score, gaps: r.gapsClosed })),
    b.recommendations.map((r) => ({ id: r.template.id, score: r.score, gaps: r.gapsClosed }))
  );
  assert.deepEqual(a.uncoveredGaps, b.uncoveredGaps);
  assert.equal(a.disclaimer, PROJECT_GAP_DISCLAIMER);
});

test('analyzeProjectGaps: never recommends the candidate build something they already demonstrate', () => {
  // Job whose only missing skill is Python — but profile already has Python.
  const job = makeJob({ requiredSkills: ['Python'], preferredSkills: [] });
  const match = analyzeJobMatch(PROFILE, job);
  const analysis = analyzeProjectGaps(PROFILE, job, match);
  assert.equal(analysis.recommendations.length, 0, 'no gaps → no project recommendations');
});
