import { SkillGapItem, RoadmapMilestone, RecommendedProject } from '../types/roadmap';

export const mockSkillGaps: SkillGapItem[] = [
  {
    id: 'gap_1',
    name: 'Vector Search & pgvector Optimization',
    category: 'AI & Data Infrastructure',
    priority: 'critical',
    status: 'in_progress',
    userProficiency: 45,
    requiredProficiency: 85,
    marketFrequency: 'Required in 84% of AI Engineer postings',
    estimatedHoursToClose: 14
  },
  {
    id: 'gap_2',
    name: 'LLM Evals & Structured JSON Outputs',
    category: 'Applied AI',
    priority: 'critical',
    status: 'in_progress',
    userProficiency: 55,
    requiredProficiency: 90,
    marketFrequency: 'Required in 78% of modern AI postings',
    estimatedHoursToClose: 12
  },
  {
    id: 'gap_3',
    name: 'End-to-End Testing (Playwright / Vitest)',
    category: 'Engineering Rigor',
    priority: 'high_value',
    status: 'missing',
    userProficiency: 20,
    requiredProficiency: 75,
    marketFrequency: 'Required in 72% of product engineering roles',
    estimatedHoursToClose: 10
  },
  {
    id: 'gap_4',
    name: 'Docker & Production Containerization',
    category: 'DevOps & Deployment',
    priority: 'high_value',
    status: 'missing',
    userProficiency: 30,
    requiredProficiency: 70,
    marketFrequency: 'Required in 65% of full-stack roles',
    estimatedHoursToClose: 8
  },
  {
    id: 'gap_5',
    name: 'Redis Caching & In-Memory Rate Limiting',
    category: 'Backend Scalability',
    priority: 'nice_to_have',
    status: 'missing',
    userProficiency: 25,
    requiredProficiency: 65,
    marketFrequency: 'Found in 54% of scale-up job descriptions',
    estimatedHoursToClose: 8
  },
  {
    id: 'gap_6',
    name: 'TypeScript Strict Mode & Generics',
    category: 'Frontend & Core',
    priority: 'critical',
    status: 'mastered',
    userProficiency: 92,
    requiredProficiency: 85,
    marketFrequency: 'Required in 95% of target roles',
    estimatedHoursToClose: 0
  }
];

export const mockMilestones: RoadmapMilestone[] = [
  {
    id: 'milestone_1',
    phase: 'Phase 1: Production RAG & Evals',
    timeframe: 'Weeks 1 - 2 (Current)',
    title: 'Master Vector Indexing, Hybrid Search & Automated Evals',
    description: 'Transition from basic API wrapper calls to production-grade retrieval with reciprocal rank fusion (RRF), semantic caching, and deterministic JSON schemas.',
    status: 'in_progress',
    progressPercentage: 65,
    skillsTargeted: ['Vector Databases', 'pgvector', 'Structured Outputs', 'LLM Evals'],
    tasks: [
      { id: 't1', label: 'Implement HNSW indexing on PostgreSQL with pgvector', completed: true },
      { id: 't2', label: 'Benchmark hybrid keyword (tsvector) + semantic cosine similarity', completed: true },
      { id: 't3', label: 'Build an automated evaluation runner with synthetic golden assertions', completed: false },
      { id: 't4', label: 'Deploy low-latency streaming endpoint with server-sent events (SSE)', completed: false }
    ],
    resources: [
      {
        title: 'pgvector High-Performance Indexing Guide',
        type: 'documentation',
        provider: 'Supabase Docs',
        url: 'https://supabase.com/docs/guides/database/extensions/pgvector',
        free: true
      },
      {
        title: 'Building Reliable LLM Applications & Evals',
        type: 'course',
        provider: 'DeepLearning.AI',
        url: 'https://www.deeplearning.ai',
        free: true
      }
    ]
  },
  {
    id: 'milestone_2',
    phase: 'Phase 2: Full-Stack Reliability & Testing',
    timeframe: 'Weeks 3 - 5',
    title: 'Playwright Test Automation & Dockerized Deployment',
    description: 'Establish enterprise engineering rigor: containerize multi-service applications, configure CI/CD quality gates, and write robust end-to-end user flows.',
    status: 'upcoming',
    progressPercentage: 15,
    skillsTargeted: ['Playwright', 'Vitest', 'Docker', 'GitHub Actions'],
    tasks: [
      { id: 't5', label: 'Author multi-stage Dockerfile for Next.js & Node backend', completed: true },
      { id: 't6', label: 'Set up Playwright smoke tests for authentication and form journeys', completed: false },
      { id: 't7', label: 'Integrate automated test runs into GitHub Actions PR workflows', completed: false }
    ],
    resources: [
      {
        title: 'Playwright Modern E2E Testing Workshop',
        type: 'interactive',
        provider: 'Playwright Dev',
        url: 'https://playwright.dev',
        free: true
      }
    ]
  },
  {
    id: 'milestone_3',
    phase: 'Phase 3: High-Concurrency & Caching',
    timeframe: 'Weeks 6 - 8',
    title: 'Distributed In-Memory Caching & Token Rate-Limiting',
    description: 'Harden backends against traffic surges, implement sliding-window rate limiters with Redis/Upstash, and design resilient fallback mechanisms.',
    status: 'upcoming',
    progressPercentage: 0,
    skillsTargeted: ['Redis', 'Rate Limiting', 'Resilience Patterns'],
    tasks: [
      { id: 't8', label: 'Implement Upstash sliding window rate limiter in Edge middleware', completed: false },
      { id: 't9', label: 'Design cache invalidation strategy for dynamic user dashboard state', completed: false }
    ],
    resources: [
      {
        title: 'System Design: Redis In-Memory Patterns',
        type: 'repo',
        provider: 'GitHub Open Guide',
        url: 'https://github.com',
        free: true
      }
    ]
  }
];

export const mockRecommendedProjects: RecommendedProject[] = [
  {
    id: 'proj_rec_1',
    title: 'Agentic Document Intelligence Engine with Hybrid Search',
    tagline: 'Directly resolves Vector DB and Evals gap for Anthropic & Linear target roles',
    difficulty: 'Intermediate',
    estimatedHours: 16,
    skillsClosed: ['pgvector', 'Hybrid Search', 'LLM Evals', 'Next.js 15 Streaming'],
    description: 'A full-stack knowledge platform that ingests PDFs, parses tables, creates semantic embeddings in pgvector, performs hybrid lexical + dense search, and evaluates answer faithfulness using automated test probes.',
    keyDeliverables: [
      'pgvector database schema with HNSW index tuning',
      'Next.js 15 Server Action pipeline streaming token-by-token responses',
      'Automated synthetic test script checking hallucination rate across 20 prompt variations',
      'One-command local development setup with Docker Compose'
    ],
    portfolioImpact: 'Demonstrates deep systems understanding of modern AI orchestration beyond superficial API calls.',
    resumeBulletTemplate: 'Architected full-stack document RAG platform in Next.js & pgvector with hybrid lexical-semantic retrieval, cutting latency to <180ms and validating retrieval precision with automated eval suites.',
    completed: false
  },
  {
    id: 'proj_rec_2',
    title: 'Fault-Tolerant Webhook Dispatcher with Redis Dead-Letter Queues',
    tagline: 'Demonstrates backend scalability and production queue reliability',
    difficulty: 'Intermediate',
    estimatedHours: 12,
    skillsClosed: ['Redis', 'BullMQ', 'Node.js', 'Docker', 'Idempotency'],
    description: 'An asynchronous event delivery system that dispatches third-party webhooks with exponential backoff retries, dead-letter queues, signature verification, and delivery telemetry.',
    keyDeliverables: [
      'Redis-backed queue processor with concurrent worker pooling',
      'HMAC SHA-256 signature verification middleware',
      'Interactive metrics dashboard visualizing delivery success rates and latencies'
    ],
    portfolioImpact: 'Shows hiring managers you understand distributed failure modes, idempotency, and high-volume backend queues.',
    resumeBulletTemplate: 'Engineered resilient webhook delivery pipeline processing 5,000+ synthetic payloads/sec using Node.js & Redis queues with exponential backoff and automated DLQ recovery.',
    completed: false
  },
  {
    id: 'proj_rec_3',
    title: 'E2E Tested Monorepo Design System & Component Studio',
    tagline: 'Fills the automated testing & DX gap for top product engineering teams',
    difficulty: 'Beginner',
    estimatedHours: 10,
    skillsClosed: ['Playwright', 'Vitest', 'TypeScript Strict', 'Storybook'],
    description: 'An accessible, keyboard-navigable component library built with Tailwind and Radix primitives, covered with 100% unit tests in Vitest and cross-browser visual regression checks in Playwright.',
    keyDeliverables: [
      'Accessible UI component suite (Dialog, Command Palette, Dropdown, Data Table)',
      'Automated CI workflow in GitHub Actions running Playwright test matrices',
      'Published documentation with interactive preview playground'
    ],
    portfolioImpact: 'Signals senior-level craftsmanship and modern frontend engineering discipline.',
    resumeBulletTemplate: 'Designed modular UI design system with 20+ accessible components, achieving 98% test coverage via Vitest and automated visual regression checks in Playwright CI.',
    completed: true
  }
];
