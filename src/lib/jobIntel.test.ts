/**
 * Tests for the Job Intelligence Engine: parsing, matching, ATS estimation,
 * recommendation buckets, and improvement planning.
 *
 * Runs with Node's built-in test runner:
 *   node --test src/lib/jobIntel.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJobDescription } from './jobParser.ts';
import { analyzeJobMatch, decideRecommendation } from './jobMatch.ts';
import { estimateAtsCompatibility } from './atsEstimate.ts';
import { buildJobImprovementPlan } from './jobImprovement.ts';
import type { CandidateProfile } from '../types/profile.ts';
import type { Job, JobMatchResult } from '../types/jobIntel.ts';

/* ------------------------------ fixtures ------------------------------ */

const SAMPLE_JD = `Senior Backend Engineer at Nimbus Labs

Location: Austin, TX (Hybrid)
Employment: Full-time

About the role
We are building the next generation of our data platform. You will design APIs and services.

Responsibilities:
- Design and build scalable backend services in Python
- Build REST APIs consumed by our React frontend
- Optimize PostgreSQL queries and data models
- Collaborate with product managers on requirements

Requirements:
- 3+ years of experience with Python
- Strong SQL and PostgreSQL skills
- Experience with Docker and CI/CD pipelines
- REST API design experience
- Bachelor's degree in Computer Science or related field

Preferred Qualifications:
- Experience with Redis
- Familiarity with Kubernetes
- GraphQL knowledge
- Prior startup experience

Nice to Have:
- AWS experience

Benefits:
- Competitive salary and equity
- Health insurance`;

const fullProfile: CandidateProfile = {
  id: 'cand_t',
  fullName: 'Taylor Dev',
  headline: 'Backend Engineer',
  email: 't@x.com',
  phone: '',
  location: '',
  preferredWorkType: 'Any',
  github: '',
  linkedin: '',
  portfolio: '',
  summary: 'Backend engineer focused on Python services and PostgreSQL.',
  profileCompleteness: 85,
  resumeFileName: 'resume.pdf',
  skills: [
    { name: 'Python', category: 'backend', proficiency: 'expert', verified: true, yearsExperience: 3 },
    { name: 'PostgreSQL', category: 'database', proficiency: 'proficient', verified: true, yearsExperience: 3 },
    { name: 'SQL', category: 'database', proficiency: 'expert', verified: true, yearsExperience: 3 },
    { name: 'Docker', category: 'devops', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'CI/CD', category: 'devops', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'Redis', category: 'database', proficiency: 'familiar', verified: false, yearsExperience: 1 },
    { name: 'GraphQL', category: 'backend', proficiency: 'familiar', verified: false, yearsExperience: 1 },
  ],
  experience: [
    {
      id: 'e1', role: 'Backend Engineer', company: 'Acme', location: 'Remote',
      startDate: 'Jan 2024', endDate: 'Present',
      description: ['Built Python REST APIs with PostgreSQL.'],
      technologies: ['Python', 'PostgreSQL', 'Docker', 'REST APIs'],
    },
    {
      id: 'e2', role: 'Intern', company: 'Beta', location: 'NYC',
      startDate: 'Jun 2023', endDate: 'Aug 2023',
      description: ['Automated CI/CD pipelines.'],
      technologies: ['Python', 'GitHub Actions'],
    },
  ],
  education: [
    {
      id: 'ed1', degree: 'B.S. in Computer Science', institution: 'State University',
      graduationYear: '2023', coursework: [],
    },
  ],
  projects: [
    { id: 'p1', title: 'API Service', role: 'Creator', summary: 'Python FastAPI service with PostgreSQL', skills: ['Python', 'PostgreSQL', 'Docker'] },
  ],
  targetRoles: ['Backend Engineer', 'Platform Engineer'],
  expectedSalaryRange: '',
};

function makeJob(over: Partial<Job>): Job {
  return {
    id: 'job_t',
    title: 'Backend Engineer',
    company: 'TestCo',
    location: 'Remote',
    employmentType: 'Full-time',
    description: '',
    requiredSkills: [],
    preferredSkills: [],
    requiredEducation: '',
    preferredEducation: '',
    minimumExperience: null,
    preferredExperience: null,
    requiredKeywords: [],
    responsibilities: [],
    source: 'pasted',
    sourceUrl: '',
    ...over,
  };
}

/* ------------------------------ parsing ------------------------------- */

test('parser extracts required skills from a Requirements section', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  assert.ok(job.requiredSkills.includes('Python'), `got: ${job.requiredSkills.join(',')}`);
  assert.ok(job.requiredSkills.includes('PostgreSQL'));
  assert.ok(job.requiredSkills.includes('Docker'));
  assert.ok(job.requiredSkills.includes('CI/CD'));
});

test('parser separates preferred skills and removes duplicates from required', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  assert.ok(job.preferredSkills.includes('Redis'));
  assert.ok(job.preferredSkills.includes('Kubernetes'));
  // GraphQL appears only under Preferred Qualifications
  assert.ok(job.preferredSkills.includes('GraphQL'));
  assert.ok(!job.requiredSkills.includes('GraphQL'));
});

test('parser extracts header metadata', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  assert.equal(job.title, 'Senior Backend Engineer');
  assert.equal(job.company, 'Nimbus Labs');
  assert.equal(job.location, 'Austin, TX');
  assert.equal(job.employmentType, 'Full-time');
});

test('parser extracts education and minimum experience', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  assert.match(job.requiredEducation, /bachelor/i);
  assert.equal(job.minimumExperience, 3);
});

test('parser extracts responsibilities', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  assert.ok(job.responsibilities.length >= 2);
  assert.ok(job.responsibilities.some((r) => /api/i.test(r)));
});

test('parser tracks unparsable fields instead of fabricating', () => {
  const job = parseJobDescription({ description: 'We are hiring! Great team, great perks. Apply today.' });
  assert.ok(job.unparsedFields!.includes('requiredSkills'));
  assert.ok(job.unparsedFields!.includes('minimumExperience'));
  assert.equal(job.minimumExperience, null);
  assert.equal(job.requiredSkills.length, 0);
});

test('parser tolerates malformed/minimal descriptions without crashing', () => {
  const empty = parseJobDescription({ description: '' });
  assert.equal(empty.requiredSkills.length, 0);
  assert.equal(empty.title, 'Untitled Role');

  const weird = parseJobDescription({ description: '###!!!@@@' });
  assert.equal(weird.requiredSkills.length, 0);

  const bulletsOnly = parseJobDescription({
    description: 'Requirements:\n- Go\n- Kubernetes\n\nResponsibilities:\n- Ship services',
  });
  assert.ok(bulletsOnly.requiredSkills.includes('Go'));
  assert.ok(bulletsOnly.requiredSkills.includes('Kubernetes'));
});

test('explicit input metadata overrides parsed values', () => {
  const job = parseJobDescription({
    description: SAMPLE_JD,
    title: 'Staff Engineer',
    company: 'Override Co',
  });
  assert.equal(job.title, 'Staff Engineer');
  assert.equal(job.company, 'Override Co');
});

test('parser is deterministic on identical input', () => {
  const a = parseJobDescription({ description: SAMPLE_JD });
  const b = parseJobDescription({ description: SAMPLE_JD });
  assert.deepEqual(a.requiredSkills, b.requiredSkills);
  assert.deepEqual(a.preferredSkills, b.preferredSkills);
  assert.deepEqual(a.responsibilities, b.responsibilities);
  assert.equal(a.minimumExperience, b.minimumExperience);
});

/* ------------------------------ matching ------------------------------ */

test('strong match: full profile vs matching JD scores high and recommends APPLY NOW', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  const match = analyzeJobMatch(fullProfile, job);
  assert.equal(match.matchedRequiredSkills.length, job.requiredSkills.length);
  assert.equal(match.missingRequiredSkills.length, 0);
  assert.equal(match.educationMatch.met, true);
  assert.equal(match.experienceMatch.met, true);
  assert.equal(match.recommendation, 'APPLY_NOW');
  assert.ok(match.overallMatchScore >= 70);
});

test('missing mandatory skill blocks APPLY NOW even with many optional skills', () => {
  const job = makeJob({
    requiredSkills: ['Kubernetes', 'Rust', 'Terraform'], // none demonstrated
    preferredSkills: ['Python', 'PostgreSQL', 'Docker', 'Redis', 'GraphQL'], // all demonstrated
    minimumExperience: 0,
  });
  const match = analyzeJobMatch(fullProfile, job);
  assert.equal(match.missingRequiredSkills.length, 3);
  assert.equal(match.matchedPreferredSkills.length, 5);
  // Optional-skill wealth must NOT produce APPLY_NOW:
  assert.notEqual(match.recommendation, 'APPLY_NOW');
  assert.equal(match.recommendation, 'WATCHLIST');
});

test('partial match lands in TAKE_A_CHANCE', () => {
  const job = makeJob({
    requiredSkills: ['Python', 'PostgreSQL', 'Docker', 'Kafka'], // 3/4 met
    preferredSkills: ['Redis'],
    minimumExperience: 2,
    requiredEducation: "Bachelor's degree",
  });
  const match = analyzeJobMatch(fullProfile, job);
  assert.equal(match.matchedRequiredSkills.length, 3);
  assert.equal(match.missingRequiredSkills.length, 1);
  assert.ok(['TAKE_A_CHANCE', 'WATCHLIST'].includes(match.recommendation));
  assert.notEqual(match.recommendation, 'APPLY_NOW'); // mandatory gap blocks it
});

test('weak match lands in WATCHLIST', () => {
  const job = makeJob({
    requiredSkills: ['Swift', 'iOS', 'Objective-C'],
    preferredSkills: [],
    minimumExperience: 7,
    requiredEducation: 'PhD in Computer Science',
  });
  const match = analyzeJobMatch(fullProfile, job);
  assert.equal(match.recommendation, 'WATCHLIST');
  assert.ok(match.overallMatchScore < 55);
});

test('alias matching: React.js in the JD matches a React profile', () => {
  const job = makeJob({ requiredSkills: ['React.js', 'TS'], preferredSkills: [] });
  const reactProfile: CandidateProfile = {
    ...fullProfile,
    skills: [
      { name: 'React', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2 },
      { name: 'TypeScript', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2 },
    ],
  };
  const match = analyzeJobMatch(reactProfile, job);
  assert.equal(match.matchedRequiredSkills.length, 2);
  assert.equal(match.missingRequiredSkills.length, 0);
});

test('missing education is detected and handled explicitly', () => {
  const job = makeJob({
    requiredSkills: ['Python'],
    preferredSkills: [],
    requiredEducation: "Bachelor's degree in Computer Science",
    minimumExperience: 0,
  });
  const noDegree: CandidateProfile = { ...fullProfile, education: [] };
  const match = analyzeJobMatch(noDegree, job);
  assert.equal(match.educationMatch.met, false);
  assert.ok(match.educationMatch.score < 50);
  assert.ok(match.risks.some((r) => /education/i.test(r.gap)));
});

test('matching is deterministic', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  const a = analyzeJobMatch(fullProfile, job);
  const b = analyzeJobMatch(fullProfile, job);
  assert.deepEqual(a, b);
});

test('match handles unparsed jobs without crashing and flags uncertainty', () => {
  const job = makeJob({ requiredSkills: [], preferredSkills: [] });
  const match = analyzeJobMatch(fullProfile, job);
  assert.ok(match.risks.some((r) => /could not be parsed/i.test(r.gap)));
  assert.ok(match.overallMatchScore >= 0 && match.overallMatchScore <= 100);
});

/* --------------------------- recommendation gates --------------------- */

test('decideRecommendation hard-gates mandatory requirements', () => {
  const base = {
    overallMatchScore: 95,
    matchedRequiredSkills: [], missingRequiredSkills: [], matchedPreferredSkills: [], missingPreferredSkills: [],
    educationMatch: { score: 100, note: '', met: true },
    experienceMatch: { score: 100, note: '', met: true },
    titleAlignment: { score: 100, note: '' },
    projectEvidence: { score: 100, note: '', bestProject: null },
    categories: [], strengths: [], risks: [],
  } as unknown as Omit<JobMatchResult, 'recommendation' | 'recommendationReason'>;

  // Even a 95% score with 3 missing mandatory skills cannot APPLY NOW.
  const gated = decideRecommendation(base, { requiredSkillsStated: true, requiredSkillsMissing: 3 });
  assert.notEqual(gated.recommendation, 'APPLY_NOW');

  // Clean sweep at 95% → APPLY NOW.
  const clean = decideRecommendation(base, { requiredSkillsStated: true, requiredSkillsMissing: 0 });
  assert.equal(clean.recommendation, 'APPLY_NOW');
});

/* ------------------------------ ATS ----------------------------------- */

test('ATS estimate is explainable: weights sum to 1 and evidence components match', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  const ats = estimateAtsCompatibility(fullProfile, job);
  const totalWeight = ats.evidence.reduce((s, e) => s + e.weight, 0);
  assert.ok(Math.abs(totalWeight - 1) < 0.001);
  assert.equal(ats.evidence.length, 7); // the documented baseline components
  const recomputed = Math.round(ats.evidence.reduce((s, e) => s + e.weighted, 0));
  assert.equal(ats.score, recomputed);
  assert.ok(ats.score >= 0 && ats.score <= 100);
});

test('ATS required-skill weighting drives the score', () => {
  const heavyReq = makeJob({ requiredSkills: ['Python', 'PostgreSQL'], preferredSkills: [] });
  const lightReq = makeJob({ requiredSkills: ['Kubernetes', 'Kafka', 'Swift', 'Go'], preferredSkills: [] });
  const good = estimateAtsCompatibility(fullProfile, heavyReq).score;
  const bad = estimateAtsCompatibility(fullProfile, lightReq).score;
  assert.ok(good > bad);
});

test('ATS detects missing keywords explicitly', () => {
  const job = makeJob({ requiredSkills: ['Python', 'Kafka'], preferredSkills: ['Redis'] });
  const ats = estimateAtsCompatibility(fullProfile, job);
  assert.ok(ats.missingKeywords.includes('Kafka'));
  assert.ok(ats.matchedKeywords.includes('Python'));
  assert.ok(ats.matchedKeywords.includes('Redis'));
});

test('ATS handles unavailable information explicitly', () => {
  const job = makeJob({ requiredSkills: [], preferredSkills: [], requiredEducation: '', minimumExperience: null });
  const ats = estimateAtsCompatibility(fullProfile, job);
  assert.ok(ats.unavailableFields.includes('requiredSkills'));
  assert.ok(ats.unavailableFields.includes('requiredEducation'));
  assert.ok(ats.unavailableFields.includes('minimumExperience'));
  // Required skills unavailable → scored 0, not assumed matched.
  const reqComponent = ats.evidence.find((e) => e.component === 'Required skills')!;
  assert.equal(reqComponent.score, 0);
});

test('ATS is deterministic', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  assert.deepEqual(estimateAtsCompatibility(fullProfile, job), estimateAtsCompatibility(fullProfile, job));
});

/* ---------------------------- improvement ----------------------------- */

test('rephrase suggestion for alias-demonstrated skills', () => {
  const job = makeJob({ requiredSkills: ['React.js'], preferredSkills: [] });
  const reactProfile: CandidateProfile = {
    ...fullProfile,
    skills: [{ name: 'React', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2 }],
  };
  const match = analyzeJobMatch(reactProfile, job);
  const ats = estimateAtsCompatibility(reactProfile, job);
  const plan = buildJobImprovementPlan(reactProfile, job, match, ats);
  const rephrase = plan.suggestions.find((s) => s.category === 'already_demonstrated_rephrase');
  assert.ok(rephrase, 'expected a rephrase suggestion');
  assert.match(rephrase.detail, /React/);
});

test('missing RAG yields a build-project suggestion; Docker yields learn-skill', () => {
  const job = makeJob({ requiredSkills: ['RAG', 'Docker'], preferredSkills: [] });
  const bare: CandidateProfile = { ...fullProfile, skills: [], experience: [], projects: [] };
  const match = analyzeJobMatch(bare, job);
  const ats = estimateAtsCompatibility(bare, job);
  const plan = buildJobImprovementPlan(bare, job, match, ats);

  const rag = plan.suggestions.find((s) => /RAG/i.test(s.requirement));
  assert.ok(rag);
  assert.equal(rag.category, 'build_project');

  const docker = plan.suggestions.find((s) => /Docker/i.test(s.requirement));
  assert.ok(docker);
  assert.equal(docker.category, 'learn_skill');
  assert.match(docker.detail, /containerize/i);
});

test('experience gap is a qualification gap and never suggests fabricating', () => {
  const job = makeJob({ requiredSkills: [], preferredSkills: [], minimumExperience: 10 });
  const match = analyzeJobMatch(fullProfile, job);
  const ats = estimateAtsCompatibility(fullProfile, job);
  const plan = buildJobImprovementPlan(fullProfile, job, match, ats);
  const gap = plan.suggestions.find((s) => s.category === 'qualification_gap' && /years/.test(s.requirement));
  assert.ok(gap);
  assert.match(gap.detail, /Never inflate|never/i);
});

test('improvement plan projects a higher ATS and disclaims estimates', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  const match = analyzeJobMatch(fullProfile, job);
  const ats = estimateAtsCompatibility(fullProfile, job);
  const plan = buildJobImprovementPlan(fullProfile, job, match, ats);
  assert.ok(plan.projectedAts >= plan.currentAts);
  assert.ok(plan.disclaimer.length > 20);
  assert.match(plan.disclaimer, /estimate/i);
});

test('improvement plan never tells the user to claim unheld skills', () => {
  const job = parseJobDescription({ description: SAMPLE_JD });
  const match = analyzeJobMatch(fullProfile, job);
  const ats = estimateAtsCompatibility(fullProfile, job);
  const plan = buildJobImprovementPlan(fullProfile, job, match, ats);
  for (const s of plan.suggestions) {
    // Suggestion text must be about building/learning/evidencing, never claiming.
    assert.ok(!/just add it to your resume/i.test(s.detail));
    assert.ok(!/claim you know/i.test(s.detail));
  }
});
