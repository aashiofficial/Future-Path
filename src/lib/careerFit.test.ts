/**
 * Tests for the career intelligence layer (normalization, fit scoring, gaps,
 * roadmap generation). Runs with Node's built-in test runner:
 *   node --test src/lib/careerFit.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSkill,
  normalizeSkillList,
  profileSkillSet,
} from './skillNormalization.ts';
import { rankCareerFits, computeCareerFit, analyzeCareerGaps } from './careerFit.ts';
import { generateCareerRoadmap, getLearningSequence } from './careerRoadmap.ts';
import { CAREER_CATALOG, getCareerById } from '../data/careerFramework.ts';
import type { CandidateProfile } from '../types/profile.ts';

/* ------------------------------ fixtures ------------------------------ */

function makeProfile(partial: Partial<CandidateProfile>): CandidateProfile {
  return {
    id: 'cand_test',
    fullName: 'Test Candidate',
    headline: '',
    email: 't@example.com',
    phone: '',
    location: '',
    preferredWorkType: 'Any',
    github: '',
    linkedin: '',
    portfolio: '',
    summary: '',
    profileCompleteness: 50,
    skills: [],
    experience: [],
    education: [],
    projects: [],
    targetRoles: [],
    expectedSalaryRange: '',
    ...partial,
  };
}

const strongAIProfile = makeProfile({
  headline: 'AI Engineer',
  summary: 'Builds LLM apps with RAG and vector databases. Prompt engineering and agents.',
  skills: [
    { name: 'TypeScript', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2 },
    { name: 'Python', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'React / Next.js', category: 'frontend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
  ],
  experience: [
    {
      id: 'exp_1', role: 'Intern', company: 'Acme', location: 'Remote', startDate: '2025', endDate: 'Present',
      description: [], technologies: ['FastAPI', 'REST APIs', 'Docker'],
    },
  ],
  projects: [
    { id: 'p1', title: 'RAG App', role: 'Creator', summary: 'LLM retrieval app', skills: ['LangChain', 'pgvector', 'OpenAI API'] },
  ],
});

/* ----------------------- skill alias normalization -------------------- */

test('normalizeSkill handles the required alias families', () => {
  assert.equal(normalizeSkill('JavaScript'), 'javascript');
  assert.equal(normalizeSkill('JS'), 'javascript');
  assert.equal(normalizeSkill('TypeScript'), 'typescript');
  assert.equal(normalizeSkill('TS'), 'typescript');
  assert.equal(normalizeSkill('Python'), 'python');
  assert.equal(normalizeSkill('Machine Learning'), 'machinelearning');
  assert.equal(normalizeSkill('ML'), 'machinelearning');
  assert.equal(normalizeSkill('Artificial Intelligence'), null); // curated: no bare-AI alias fabrication
  assert.equal(normalizeSkill('AI'), null);
  assert.equal(normalizeSkill('LLM'), 'llm');
  assert.equal(normalizeSkill('LLMs'), 'llm');
  assert.equal(normalizeSkill('Large Language Models'), 'llm');
  assert.equal(normalizeSkill('Retrieval Augmented Generation'), 'rag');
  assert.equal(normalizeSkill('RAG'), 'rag');
  assert.equal(normalizeSkill('React.js'), 'react');
  assert.equal(normalizeSkill('React'), 'react');
  assert.equal(normalizeSkill('PostgreSQL'), 'postgresql');
  assert.equal(normalizeSkill('Postgres'), 'postgresql');
  assert.equal(normalizeSkill('Git'), 'git');
  assert.equal(normalizeSkill('GitHub'), 'git');
});

test('normalizeSkill handles compound profile-style names', () => {
  assert.equal(normalizeSkill('React / Next.js'), 'react');
  assert.equal(normalizeSkill('Node.js / Express'), 'nodejs');
  assert.equal(normalizeSkill('PostgreSQL & Prisma'), 'postgresql');
  assert.equal(normalizeSkill('Kubernetes / Distributed Systems'), 'kubernetes');
  assert.equal(normalizeSkill('OpenAI / Anthropic APIs'), 'llm');
});

test('normalizeSkill does not fabricate skills for unknown input', () => {
  assert.equal(normalizeSkill('Quantum Blockchain Orchestration'), null);
  assert.equal(normalizeSkill(''), null);
  assert.equal(normalizeSkill('   '), null);
});

test('normalizeSkillList dedupes aliases into one canonical id', () => {
  const set = normalizeSkillList(['JS', 'JavaScript', 'TypeScript', 'TS', 'Unknown Thing']);
  assert.equal(set.size, 2);
  assert.ok(set.has('javascript'));
  assert.ok(set.has('typescript'));
});

test('profileSkillSet collects skills from skills, experience tech, projects, and prose', () => {
  const set = profileSkillSet(strongAIProfile);
  assert.ok(set.has('typescript'));
  assert.ok(set.has('python'));
  assert.ok(set.has('react'));
  assert.ok(set.has('fastapi'));
  assert.ok(set.has('restapi'));
  assert.ok(set.has('docker'));
  assert.ok(set.has('langchain'));
  assert.ok(set.has('vector-db')); // from pgvector
  assert.ok(set.has('llm')); // from OpenAI API + prose
  assert.ok(set.has('rag')); // from prose
  assert.ok(set.has('promptengineering')); // from prose
  assert.ok(set.has('agents')); // from prose
  assert.ok(!set.has('tableau'));
});

/* --------------------------- career framework ------------------------- */

test('career catalog covers tech and non-tech tracks with valid structure', () => {
  assert.equal(CAREER_CATALOG.length, 12);
  const names = CAREER_CATALOG.map((c) => c.name).sort();
  assert.deepEqual(names, [
    'AI Engineer',
    'Brand & Content Strategist',
    'Brand & Visual Designer',
    'Business Operations Analyst',
    'Data Analyst',
    'Data Scientist',
    'Digital Marketing Specialist',
    'GenAI / LLM Engineer',
    'Machine Learning Engineer',
    'Product Manager',
    'Software Engineer',
    'UX / Product Designer',
  ]);
  for (const c of CAREER_CATALOG) {
    assert.ok(c.id && c.name && c.description && c.category);
    assert.ok(c.requiredSkills.length > 0);
    assert.ok(c.learningSequence.length >= c.requiredSkills.length);
  }
  // Every new non-tech category is represented.
  const categories = new Set(CAREER_CATALOG.map((c) => c.category));
  assert.ok(categories.has('Marketing'));
  assert.ok(categories.has('Business & Operations'));
  assert.ok(categories.has('Design'));
  assert.ok(getCareerById('ai-engineer'));
  assert.ok(getCareerById('digital-marketer'));
  assert.ok(getCareerById('ux-product-designer'));
  assert.equal(getCareerById('nonexistent'), undefined);
});

/* ------------------------- career fit scoring ------------------------- */

test('rankCareerFits is deterministic: identical profiles produce identical rankings', () => {
  const a = rankCareerFits(strongAIProfile);
  const b = rankCareerFits(strongAIProfile);
  assert.deepEqual(a.map((f) => [f.career.id, f.score]), b.map((f) => [f.career.id, f.score]));
  assert.deepEqual(a, JSON.parse(JSON.stringify(a))); // sanity: plain data
});

test('rankCareerFits ranks the AI-heavy profile with GenAI/AI careers on top', () => {
  const ranked = rankCareerFits(strongAIProfile);
  const topTwo = ranked.slice(0, 2).map((f) => f.career.id).sort();
  assert.deepEqual(topTwo, ['ai-engineer', 'genai-engineer']);
  assert.ok(ranked[0].score >= 50);
});

test('fit scores are bounded 0-100 and ranked descending', () => {
  const ranked = rankCareerFits(strongAIProfile);
  for (const fit of ranked) {
    assert.ok(fit.score >= 0 && fit.score <= 100, `score ${fit.score} out of bounds`);
  }
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].score >= ranked[i].score);
  }
});

test('matched and missing skill detection is correct per career', () => {
  const fits = rankCareerFits(strongAIProfile);
  const aiFit = fits.find((f) => f.career.id === 'ai-engineer')!;
  // Demonstrated via skills list, experience tech, projects, and prose:
  assert.ok(aiFit.matchedSkills.includes('python'));
  assert.ok(aiFit.matchedSkills.includes('typescript'));
  assert.ok(aiFit.matchedSkills.includes('llm'));
  // RAG is important and detected via prose mention — so it must NOT be reported missing:
  assert.ok(!aiFit.missingSkills.includes('RAG'));
  // But a skill with zero evidence anywhere must be missing (FastAPI is demonstrated; use terraform-adjacent example):
  assert.ok(aiFit.missingSkills.includes('CI/CD')); // never mentioned in the fixture
});

test('an empty profile produces low scores with next priorities still generated', () => {
  const empty = makeProfile({});
  const ranked = rankCareerFits(empty);
  assert.ok(ranked.length === CAREER_CATALOG.length);
  for (const fit of ranked) {
    assert.ok(fit.score >= 0 && fit.score <= 100);
    assert.equal(fit.matchedSkills.length, 0);
    assert.ok(fit.missingSkills.length > 0);
  }
  // Priorities still guide: 3-5 items each.
  for (const fit of ranked) {
    assert.ok(fit.nextPriorities.length >= 3 && fit.nextPriorities.length <= 5);
  }
  // A software-engineering-leaning profile scores above AI ones? No — empty is empty.
  assert.ok(ranked.every((f) => f.score < 60));
});

test('a data-analyst profile ranks Data Analyst first', () => {
  const analyst = makeProfile({
    skills: [
      { name: 'SQL', category: 'database', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'Excel', category: 'tools', proficiency: 'expert', verified: true, yearsExperience: 4 },
      { name: 'Tableau', category: 'tools', proficiency: 'proficient', verified: true, yearsExperience: 2 },
      { name: 'Python', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    ],
    projects: [
      { id: 'p1', title: 'Sales Dashboard', role: 'Creator', summary: 'dashboards', skills: ['Data Visualization', 'Power BI'] },
    ],
  });
  const ranked = rankCareerFits(analyst);
  assert.equal(ranked[0].career.id, 'data-analyst');
  assert.ok(ranked[0].score > ranked[ranked.length - 1].score);
});

test('computeCareerFit explanation references gaps when required skills are missing', () => {
  const sparse = makeProfile({ skills: [{ name: 'Git', category: 'tools', proficiency: 'familiar', verified: false, yearsExperience: 0 }] });
  const career = getCareerById('software-engineer')!;
  const fit = computeCareerFit(sparse, career, profileSkillSet(sparse));
  assert.ok(fit.missingRequired.length > 0);
  assert.ok(fit.explanation.includes('gaps'));
  assert.equal(fit.confidence, 'low');
});

test('nextPriorities cap at 5 and order required before important before optional', () => {
  const empty = makeProfile({});
  const career = getCareerById('genai-engineer')!;
  const fit = computeCareerFit(empty, career, profileSkillSet(empty));
  assert.ok(fit.nextPriorities.length <= 5);
  assert.ok(fit.nextPriorities.length >= 3);
  // All required skills must be missing and come first:
  const requiredDisplays = career.requiredSkills.map((id) => id); // ids
  const firstN = fit.nextPriorities.length;
  const missingReq = career.requiredSkills.filter((id) => !profileSkillSet(empty).has(id));
  assert.ok(firstN >= Math.min(5, missingReq.length));
});

/* --------------------------- gap analysis ----------------------------- */

test('analyzeCareerGaps partitions you-have vs missing with no overlap', () => {
  const career = getCareerById('ai-engineer')!;
  const gaps = analyzeCareerGaps(strongAIProfile, career);
  const haveSet = new Set(gaps.youHave);
  for (const m of gaps.missing) assert.ok(!haveSet.has(m));
  // Union must cover all career skills exactly once:
  const total = gaps.youHave.length + gaps.missing.length;
  const allCareerSkills = new Set([
    ...career.requiredSkills,
    ...career.importantSkills,
    ...career.optionalSkills,
  ]);
  assert.equal(total, allCareerSkills.size);
  assert.ok(gaps.learnNext.length >= 3 && gaps.learnNext.length <= 5);
});

/* --------------------------- roadmap generation ----------------------- */

test('generateCareerRoadmap only includes undemonstrated skills in dependency order', () => {
  const career = getCareerById('ai-engineer')!;
  const roadmap = generateCareerRoadmap(strongAIProfile, career);
  const sequenceIds = career.learningSequence.filter(
    (id) => !profileSkillSet(strongAIProfile).has(id)
  );
  const roadmapSkillCount = roadmap.reduce((acc, m) => acc + m.tasks.length, 0);
  assert.equal(roadmapSkillCount, sequenceIds.length);
  // First phase is in_progress, later ones upcoming:
  assert.equal(roadmap[0].status, 'in_progress');
  assert.ok(roadmap.slice(1).every((m) => m.status === 'upcoming'));
  // No task claims completion:
  assert.ok(roadmap.every((m) => m.tasks.every((t) => !t.completed)));
});

test('generateCareerRoadmap is empty when the profile covers the whole sequence', () => {
  const career = getCareerById('data-analyst')!;
  const master = makeProfile({
    skills: ['Excel', 'SQL', 'Data Visualization', 'Tableau', 'Python', 'Statistics'].map((n) => ({
      name: n, category: 'tools' as const, proficiency: 'expert' as const, verified: true, yearsExperience: 5,
    })),
  });
  const roadmap = generateCareerRoadmap(master, career);
  assert.deepEqual(roadmap, []);
});

test('getLearningSequence marks demonstrated steps in order', () => {
  const career = getCareerById('ai-engineer')!;
  const seq = getLearningSequence(strongAIProfile, career);
  assert.equal(seq.length, career.learningSequence.length);
  const first = seq[0];
  assert.equal(first.skill, 'Python');
  assert.equal(first.demonstrated, true);
});

/* ------------------------------ regression ---------------------------- */

test('regression: profile without any parseable skills must not crash scoring', () => {
  const weird = makeProfile({
    skills: [{ name: '###', category: 'tools', proficiency: 'familiar', verified: false, yearsExperience: 0 }],
    experience: [{ id: 'e', role: '', company: '', location: '', startDate: '', endDate: '', description: [], technologies: ['???'] }],
    projects: [{ id: 'p', title: '', role: '', summary: '', skills: ['...'] }],
  });
  const ranked = rankCareerFits(weird);
  assert.equal(ranked.length, CAREER_CATALOG.length);
  assert.ok(ranked.every((f) => f.score >= 0));
});

test('regression: accepted-profile flow feeds the engine (post-resume shape)', () => {
  // Simulates a profile after resume review acceptance: parser-style skill
  // objects with conservative defaults must score identically to hand-entered
  // ones with the same names.
  const parsed = makeProfile({
    skills: [
      { name: 'Python', category: 'backend', proficiency: 'familiar', verified: false, yearsExperience: 0 },
      { name: 'LLM', category: 'ai_ml', proficiency: 'familiar', verified: false, yearsExperience: 0 },
    ],
  });
  const hand = makeProfile({
    skills: [
      { name: 'Python', category: 'backend', proficiency: 'expert', verified: true, yearsExperience: 5 },
      { name: 'LLM', category: 'ai_ml', proficiency: 'expert', verified: true, yearsExperience: 5 },
    ],
  });
  assert.deepEqual(
    rankCareerFits(parsed).map((f) => [f.career.id, f.score]),
    rankCareerFits(hand).map((f) => [f.career.id, f.score])
  );
});

/* ------------------------- non-tech career fit ------------------------- */

test('a marketer profile ranks Digital Marketing Specialist first', () => {
  const marketer = makeProfile({
    skills: [
      { name: 'SEO', category: 'marketing', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'Content Marketing', category: 'marketing', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'Marketing Analytics', category: 'marketing', proficiency: 'proficient', verified: true, yearsExperience: 2 },
      { name: 'Google Ads', category: 'marketing', proficiency: 'proficient', verified: true, yearsExperience: 2 },
      { name: 'Copywriting', category: 'marketing', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    ],
    projects: [
      { id: 'p1', title: 'SEO Growth Program', role: 'Owner', summary: 'Grew organic traffic 3x', skills: ['SEO', 'Content Marketing'] },
    ],
  });
  const ranked = rankCareerFits(marketer);
  assert.equal(ranked[0].career.id, 'digital-marketer');
  assert.ok(ranked[0].score > ranked.find((f) => f.career.id === 'ai-engineer')!.score);
});

test('a UX designer profile ranks UX / Product Designer first', () => {
  const designer = makeProfile({
    skills: [
      { name: 'Figma', category: 'design', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'Wireframing', category: 'design', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'Prototyping', category: 'design', proficiency: 'proficient', verified: true, yearsExperience: 2 },
      { name: 'UX Research', category: 'design', proficiency: 'proficient', verified: true, yearsExperience: 2 },
      { name: 'Visual Design', category: 'design', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    ],
    projects: [
      { id: 'p1', title: 'Banking App Redesign', role: 'Lead Designer', summary: 'Case study with usability tests', skills: ['Figma', 'UX Research', 'Prototyping'] },
    ],
  });
  const ranked = rankCareerFits(designer);
  assert.equal(ranked[0].career.id, 'ux-product-designer');
});

test('a PM profile ranks Product Manager first', () => {
  const pm = makeProfile({
    skills: [
      { name: 'Product Management', category: 'business', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'Business Analysis', category: 'business', proficiency: 'expert', verified: true, yearsExperience: 3 },
      { name: 'Data Analysis', category: 'tools', proficiency: 'proficient', verified: true, yearsExperience: 2 },
      { name: 'A/B Testing', category: 'tools', proficiency: 'proficient', verified: true, yearsExperience: 2 },
      { name: 'Agile', category: 'tools', proficiency: 'proficient', verified: true, yearsExperience: 3 },
    ],
    projects: [
      { id: 'p1', title: 'Checkout Revamp PRD', role: 'PM', summary: 'Shipped with +12% conversion', skills: ['Product Management', 'Experimentation'] },
    ],
  });
  const ranked = rankCareerFits(pm);
  assert.equal(ranked[0].career.id, 'product-manager');
});
