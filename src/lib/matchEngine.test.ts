/**
 * Regression tests for the deterministic match engine.
 *
 * Runs with Node's built-in test runner (Node 22.6+ with type stripping):
 *   node --test src/lib/matchEngine.test.ts
 *
 * Fixtures are inlined rather than imported from the mock files so the test
 * stays runnable under plain Node (the mock files use bundler-style imports).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeMatch, APPLY_NOW_THRESHOLD, TAKE_A_CHANCE_THRESHOLD } from './matchEngine.ts';
import type { CandidateProfile } from '../types/profile.ts';
import type { RawJobListing } from '../types/job.ts';
import type { RecommendedProject } from '../types/roadmap.ts';

/* ------------------------------ fixtures ------------------------------ */

const profile: CandidateProfile = {
  id: 'cand_9921',
  fullName: 'Alex Chen',
  headline: 'Software Engineer & AI Builder | New Grad / Early Career',
  email: 'alex.chen.dev@gmail.com',
  phone: '+1 (415) 890-3412',
  location: 'San Francisco, CA (Open to Remote)',
  preferredWorkType: 'Remote',
  github: 'https://github.com/alexchen-dev',
  linkedin: 'https://linkedin.com/in/alexchen-eng',
  portfolio: 'https://alexchen.dev',
  summary:
    'Early-career software engineer with a strong foundation in modern TypeScript, React, Python, and cloud architectures. Passionate about LLM orchestration, full-stack performance, and high-impact web products. Built production-ready micro-apps and interned at a high-growth fintech startup.',
  profileCompleteness: 92,
  resumeFileName: 'Alex_Chen_Resume_2026.pdf',
  resumeUploadedAt: '2 hours ago',
  targetRoles: [
    'AI Application Engineer',
    'Full Stack Engineer (Early Career)',
    'Frontend / Product Engineer',
    'Junior Backend Systems Engineer',
  ],
  expectedSalaryRange: '$110,000 - $145,000 USD',
  skills: [
    { name: 'TypeScript', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2 },
    { name: 'React / Next.js', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2.5 },
    { name: 'Python', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'Node.js / Express', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'PostgreSQL & Prisma', category: 'database', proficiency: 'proficient', verified: true, yearsExperience: 1.5 },
    { name: 'Tailwind CSS', category: 'frontend', proficiency: 'expert', verified: true, yearsExperience: 2 },
    { name: 'REST & GraphQL APIs', category: 'backend', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'Git / CI-CD Actions', category: 'tools', proficiency: 'proficient', verified: true, yearsExperience: 2 },
    { name: 'OpenAI / Anthropic APIs', category: 'ai_ml', proficiency: 'proficient', verified: true, yearsExperience: 1 },
    { name: 'Vector Databases (pgvector/Pinecone)', category: 'database', proficiency: 'familiar', verified: false, yearsExperience: 0.5 },
    { name: 'Docker / Containerization', category: 'devops', proficiency: 'familiar', verified: false, yearsExperience: 0.5 },
    { name: 'Kubernetes / Distributed Systems', category: 'devops', proficiency: 'familiar', verified: false, yearsExperience: 0.2 },
  ],
  experience: [
    {
      id: 'exp_1',
      role: 'Full Stack Engineering Intern',
      company: 'Aether Financial',
      location: 'New York, NY (Hybrid)',
      startDate: 'Jun 2025',
      endDate: 'Aug 2025',
      description: [
        'Engineered responsive customer onboarding workflows in Next.js and TypeScript, slashing user drop-off by 18%.',
        'Implemented cached GraphQL resolvers reducing query response latency by 34% across 50,000+ daily requests.',
        'Collaborated with senior designers and product managers in 2-week agile sprints with automated GitHub Actions CI.',
      ],
      technologies: ['React', 'TypeScript', 'Next.js', 'GraphQL', 'Tailwind CSS', 'Jest'],
    },
    {
      id: 'exp_2',
      role: 'Undergraduate Research Assistant - NLP & Systems',
      company: 'Berkeley AI Research Lab',
      location: 'Berkeley, CA',
      startDate: 'Jan 2025',
      endDate: 'May 2025',
      description: [
        'Benchmarked retrieval-augmented generation (RAG) pipelines using Python and LangChain on legal document corpora.',
        'Developed interactive evaluation dashboards using React and Chart.js to inspect semantic hallucination rates.',
      ],
      technologies: ['Python', 'LangChain', 'FastAPI', 'React', 'Vector DBs'],
    },
  ],
  education: [
    {
      id: 'edu_1',
      degree: 'B.S. in Computer Science (Honors)',
      institution: 'University of California, Berkeley',
      graduationYear: 'Class of 2025',
      gpa: '3.86 / 4.0',
      coursework: [
        'Data Structures & Algorithms',
        'Database Systems (CS 186)',
        'Artificial Intelligence & Deep Learning',
        'Operating Systems & System Architecture',
        'Web Application Design',
      ],
    },
  ],
  projects: [
    {
      id: 'proj_1',
      title: 'PromptMatrix: Semantic Prompt Caching Proxy',
      role: 'Creator & Maintainer',
      summary:
        'High-performance API proxy that semantically embeds prompts with pgvector to cache LLM responses, cutting API costs by 42% for repetitive developer queries.',
      skills: ['TypeScript', 'FastAPI', 'pgvector', 'PostgreSQL', 'Docker'],
      metrics: '350+ GitHub stars, 1,200 active demo queries/mo',
    },
    {
      id: 'proj_2',
      title: 'DevSync - Real-Time Collaborative Markdown Canvas',
      role: 'Lead Architect',
      summary:
        'CRDT-backed collaborative editor supporting real-time concurrent typing, rich markdown rendering, and local-first offline persistence.',
      skills: ['React', 'TypeScript', 'WebSockets', 'Yjs', 'Tailwind CSS'],
      metrics: 'Sub-30ms sync latency, 99.9% uptime on Vercel Edge',
    },
  ],
};

const projects: RecommendedProject[] = [
  {
    id: 'proj_rec_1',
    title: 'Agentic Document Intelligence Engine with Hybrid Search',
    tagline: 'Directly resolves Vector DB and Evals gap for Anthropic & Linear target roles',
    description:
      'A full-stack knowledge platform that ingests PDFs, parses tables, creates semantic embeddings in pgvector, performs hybrid lexical + dense search, and evaluates answer faithfulness using automated test probes.',
    keyDeliverables: [
      'pgvector database schema with HNSW index tuning',
      'Next.js 15 Server Action pipeline streaming token-by-token responses',
      'Automated synthetic test script checking hallucination rate across 20 prompt variations',
      'One-command local development setup with Docker Compose',
    ],
    skillsClosed: ['pgvector', 'Hybrid Search', 'LLM Evals', 'Next.js 15 Streaming'],
    difficulty: 'Intermediate',
    estimatedHours: 16,
    portfolioImpact: 'Demonstrates deep systems understanding of modern AI orchestration.',
    resumeBulletTemplate: 'Architected full-stack document RAG platform with hybrid retrieval.',
    completed: false,
  },
  {
    id: 'proj_rec_2',
    title: 'Fault-Tolerant Webhook Dispatcher with Redis Dead-Letter Queues',
    tagline: 'Demonstrates backend scalability and production queue reliability',
    description:
      'An asynchronous event delivery system that dispatches third-party webhooks with exponential backoff retries, dead-letter queues, signature verification, and delivery telemetry.',
    keyDeliverables: [
      'Redis-backed queue processor with concurrent worker pooling',
      'HMAC SHA-256 signature verification middleware',
      'Interactive metrics dashboard visualizing delivery success rates and latencies',
    ],
    skillsClosed: ['Redis', 'BullMQ', 'Node.js', 'Docker', 'Idempotency'],
    difficulty: 'Intermediate',
    estimatedHours: 12,
    portfolioImpact: 'Shows distributed failure modes, idempotency, and queue reliability.',
    resumeBulletTemplate: 'Engineered resilient webhook delivery pipeline with Redis queues.',
    completed: false,
  },
  {
    id: 'proj_rec_3',
    title: 'E2E Tested Monorepo Design System & Component Studio',
    tagline: 'Fills the automated testing & DX gap for top product engineering teams',
    description:
      'An accessible, keyboard-navigable component library built with Tailwind and Radix primitives, covered with 100% unit tests in Vitest and cross-browser visual regression checks in Playwright.',
    keyDeliverables: [
      'Accessible UI component suite (Dialog, Command Palette, Dropdown, Data Table)',
      'Automated CI workflow in GitHub Actions running Playwright test matrices',
      'Published documentation with interactive preview playground',
    ],
    skillsClosed: ['Playwright', 'Vitest', 'TypeScript Strict', 'Storybook'],
    difficulty: 'Beginner',
    estimatedHours: 10,
    portfolioImpact: 'Signals senior-level craftsmanship and modern frontend discipline.',
    resumeBulletTemplate: 'Designed modular UI design system with 98% test coverage via Vitest.',
    completed: true,
  },
];

function makeJob(partial: Partial<RawJobListing> & Pick<RawJobListing, 'id' | 'title' | 'requiredSkills' | 'preferredSkills'>): RawJobListing {
  return {
    company: 'Acme',
    logo: '◈',
    location: 'Remote',
    workplaceType: 'Remote',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    salaryRange: '$100,000 - $130,000',
    postedTimeAgo: '1 day ago',
    tags: [],
    description: '',
    requirements: [],
    responsibilities: [],
    tailoredKit: { headlineAdjustment: '', tailoredSummary: '', highlightBullets: [], outreachMessageHook: '' },
    ...partial,
  };
}

const linearJob = makeJob({
  id: 'job_linear_1',
  title: 'Frontend / Product Engineer (Early Career)',
  company: 'Linear',
  requiredSkills: ['TypeScript', 'React', 'Tailwind CSS', 'Frontend Performance', 'Local-First'],
  preferredSkills: ['WebSockets', 'Next.js', 'IndexedDB', 'Playwright', 'Yjs'],
});

const datadogJob = makeJob({
  id: 'job_datadog_1',
  title: 'Core Observability Engineer (Early Career)',
  company: 'Datadog',
  requiredSkills: ['Go', 'Distributed Tracing', 'Linux', 'Networking'],
  preferredSkills: ['Kubernetes', 'eBPF', 'Telemetry', 'Performance Profiling'],
});

/* -------------------------------- tests ------------------------------- */

test('is deterministic: identical inputs produce identical results', () => {
  const a = computeMatch(profile, linearJob, { strategy: 'balanced', projects });
  const b = computeMatch(profile, linearJob, { strategy: 'balanced', projects });
  assert.deepEqual(a, b);
});

test('Linear is an APPLY_NOW strong match with the mock profile', () => {
  const r = computeMatch(profile, linearJob, { strategy: 'balanced', projects });
  assert.equal(r.category, 'APPLY_NOW');
  assert.equal(r.rating, 'Strong Match');
  assert.ok(r.score >= APPLY_NOW_THRESHOLD);
  const required = r.categories.find((c) => c.key === 'required_skills')!;
  assert.equal(required.score, 100);
  assert.deepEqual(required.missing, []);
  assert.deepEqual(r.missingKeywords, ['IndexedDB', 'Playwright']);
  // The Playwright gap-closing project is recommended, not the RAG one.
  assert.deepEqual(r.recommendedProjectIds, ['proj_rec_3']);
});

test('Datadog (Go/observability) stays a low WATCHLIST match', () => {
  const r = computeMatch(profile, datadogJob, { strategy: 'balanced', projects });
  assert.equal(r.category, 'WATCHLIST');
  assert.ok(r.score < TAKE_A_CHANCE_THRESHOLD);
  assert.ok(r.whyYouDoNotMatch.some((risk) => risk.gap.includes('Go')));
});

test('estimated ATS compatibility is reported alongside overall match', () => {
  const r = computeMatch(profile, linearJob, { strategy: 'balanced', projects });
  assert.ok(r.atsEstimate >= 0 && r.atsEstimate <= 100);
  assert.ok(r.keywordMatchPercentage >= 0 && r.keywordMatchPercentage <= 100);
  assert.equal(r.categories.length, 7);
});

test('matching strategy shifts the score but not the estimate', () => {
  const aggressive = computeMatch(profile, linearJob, { strategy: 'aggressive', projects });
  const balanced = computeMatch(profile, linearJob, { strategy: 'balanced', projects });
  const conservative = computeMatch(profile, linearJob, { strategy: 'conservative', projects });
  assert.ok(aggressive.score > balanced.score);
  assert.ok(balanced.score > conservative.score);
  assert.equal(aggressive.atsEstimate, balanced.atsEstimate);
});

test('profile changes propagate: adding Playwright improves the Linear match', () => {
  const boosted: CandidateProfile = {
    ...profile,
    skills: [...profile.skills, { name: 'Playwright', category: 'tools', proficiency: 'proficient', verified: true, yearsExperience: 1 }],
    projects: [
      ...profile.projects,
      { id: 'proj_x', title: 'E2E Test Suite', role: '', summary: 'Playwright test automation for the DevSync canvas', skills: ['Playwright'], metrics: '' },
    ],
  };
  const before = computeMatch(profile, linearJob, { strategy: 'balanced', projects });
  const after = computeMatch(boosted, linearJob, { strategy: 'balanced', projects });
  assert.ok(after.score > before.score);
  assert.ok(!after.missingKeywords.includes('Playwright'));
  assert.ok(after.missingKeywords.includes('IndexedDB'));
});

test('regression: "IndexedDB" must NOT match "index tuning" via a loose prefix rule', () => {
  const onlyProject = projects.find((p) => p.id === 'proj_rec_1')!;
  const sparse: CandidateProfile = {
    ...profile,
    skills: [],
    experience: [],
    targetRoles: [],
    projects: [
      {
        id: onlyProject.id,
        title: onlyProject.title,
        role: '',
        summary: onlyProject.description + ' ' + onlyProject.tagline,
        skills: onlyProject.skillsClosed,
        metrics: (onlyProject.keyDeliverables ?? []).join(' '),
      },
    ],
  };
  const job = makeJob({ id: 'x', title: 'X', requiredSkills: ['IndexedDB'], preferredSkills: [] });
  const r = computeMatch(sparse, job, { strategy: 'balanced', projects });
  const required = r.categories.find((c) => c.key === 'required_skills')!;
  assert.equal(required.score, 0);
});

test('aliases: SQL matches a profile with PostgreSQL; stem: evals matches evaluation', () => {
  const supabaseJob = makeJob({
    id: 'job_supabase_1',
    title: 'Developer Experience Engineer - Postgres & Vectors',
    requiredSkills: ['PostgreSQL', 'SQL', 'LLM Evals'],
    preferredSkills: [],
  });
  const r = computeMatch(profile, supabaseJob, { strategy: 'balanced', projects });
  const required = r.categories.find((c) => c.key === 'required_skills')!;
  assert.deepEqual(required.missing, []);
  assert.equal(required.score, 100);
});

test('education: a CS degree satisfies the requirement', () => {
  const r = computeMatch(profile, linearJob, { strategy: 'balanced', projects });
  const education = r.categories.find((c) => c.key === 'education')!;
  assert.equal(education.score, 100);
});