import { RawJobListing } from '../types/job';

/**
 * Mock job feed. Each job carries structured skill requirements that the
 * deterministic match engine (src/lib/matchEngine.ts) scores against the
 * candidate profile at runtime — `atsMatch` is computed, never hardcoded.
 * `tailoredKit` stays static because it is hand-written application copy.
 */
export const mockJobs: RawJobListing[] = [
  {
    id: 'job_linear_1',
    title: 'Frontend / Product Engineer (Early Career)',
    company: 'Linear',
    logo: '⚡',
    location: 'San Francisco, CA or Remote (US/EU)',
    workplaceType: 'Remote',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['TypeScript', 'React', 'Tailwind CSS', 'Frontend Performance', 'Local-First'],
    preferredSkills: ['WebSockets', 'Next.js', 'IndexedDB', 'Playwright', 'Yjs'],
    salaryRange: '$135,000 - $165,000 + Equity',
    postedTimeAgo: '1 day ago',
    tags: ['React', 'TypeScript', 'Tailwind', 'Performance', 'Local-First'],
    description: 'We are looking for a product-minded engineer to join our core team. You will craft high-performance interfaces with keyboard-first workflows, collaborative synchronization, and sub-50ms interactions.',
    requirements: [
      'Strong proficiency with modern TypeScript and React.',
      'A deep obsession with interface craftsmanship, typography, and speed.',
      'Familiarity with state synchronization, WebSockets, or local-first data stores.',
      'Demonstrated portfolio of personal projects with real users.'
    ],
    responsibilities: [
      'Build core issue tracking and roadmap views in Linear Web and Desktop.',
      'Optimize client-side rendering pipelines and offline IndexedDB sync.',
      'Collaborate directly with designers to invent fluid interaction paradigms.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Product Engineer specializing in high-speed TypeScript, React & Local-First Collaboration',
      tailoredSummary: 'Passionate product engineer with proven experience architecting low-latency collaborative interfaces (DevSync with sub-30ms sync) and shipping refined user experiences in TypeScript and React. Deeply drawn to Linear’s design-first ethos.',
      highlightBullets: [
        'Engineered DevSync: A local-first collaborative canvas using WebSockets and CRDTs achieving sub-30ms sync latency.',
        'Spearheaded frontend performance optimizations at Aether Financial, trimming latency by 34% across 50K daily requests.',
        'Maintained 100% strict TypeScript types and modular component architecture across all production features.'
      ],
      outreachMessageHook: 'Hi Linear team — loved the recent local sync architecture post. I built DevSync, an open-source real-time CRDT editor, and would love to bring that same obsessive attention to UI speed to the Linear web client.'
    }
  },
  {
    id: 'job_anthropic_1',
    title: 'AI Solutions Engineer (Early Career)',
    company: 'Anthropic',
    logo: '🧠',
    location: 'San Francisco, CA (Hybrid)',
    workplaceType: 'Hybrid',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['Python', 'TypeScript', 'LLM APIs', 'Prompt Engineering', 'RAG'],
    preferredSkills: ['Claude API', 'Tool Use', 'LLM Evals', 'FastAPI'],
    salaryRange: '$140,000 - $175,000 + Equity',
    postedTimeAgo: '3 days ago',
    tags: ['Python', 'TypeScript', 'Claude API', 'LLM Evals', 'Prompt Engineering'],
    description: 'Join the Anthropic Applied team to assist enterprise customers and developers building groundbreaking applications on Claude. You will build reference architectures, design eval pipelines, and debug agentic implementations.',
    requirements: [
      'Strong programming skills in Python and TypeScript.',
      'Practical experience with LLM APIs, prompt caching, tool use, and structured outputs.',
      'Understanding of retrieval augmented generation (RAG) and evaluation methodologies.',
      'Exceptional communication skills and developer empathy.'
    ],
    responsibilities: [
      'Build exemplary reference implementations demonstrating Claude 3.5 Sonnet tool-calling capabilities.',
      'Help strategic partners diagnose prompt failures, latency spikes, and context window optimization.',
      'Work cross-functionally with research scientists to convert customer insights into model capabilities.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Applied AI & Solutions Engineer | Semantic Caching & RAG Architect',
      tailoredSummary: 'Software engineer and applied AI researcher with background in LLM orchestration, semantic caching (PromptMatrix, 350+ stars), and benchmark evals at Berkeley AI Lab. Passionate about helping developers push the boundaries of Claude.',
      highlightBullets: [
        'Created PromptMatrix, an open-source semantic caching proxy cutting LLM API costs by 42% through vector clustering.',
        'Conducted RAG hallucination benchmarking at Berkeley AI Lab, implementing automated scoring across legal document test sets.',
        'Fluent in both Python data pipelines (FastAPI, pgvector) and modern TypeScript client interfaces.'
      ],
      outreachMessageHook: 'Hello Anthropic team — Having researched RAG fidelity at Berkeley and built PromptMatrix for semantic caching, I am super eager to help developers build production-grade agentic workflows with Claude.'
    }
  },
  {
    id: 'job_vercel_1',
    title: 'Full Stack Engineer - AI & Edge Runtime',
    company: 'Vercel',
    logo: '▲',
    location: 'Remote (Worldwide)',
    workplaceType: 'Remote',
    experienceLevel: 'Entry Level (0-2 yrs)',
    experienceRequirementYears: 2,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['Next.js', 'TypeScript', 'React Server Components', 'Streaming'],
    preferredSkills: ['Vercel AI SDK', 'WebStreams API', 'Edge Functions', 'Tailwind CSS'],
    salaryRange: '$125,000 - $155,000 + Equity',
    postedTimeAgo: '5 hours ago',
    tags: ['Next.js', 'React Server Components', 'Edge Functions', 'AI SDK', 'TypeScript'],
    description: 'We are looking for an ambitious engineer to work on the Vercel AI SDK and developer platforms. You will enable hundreds of thousands of developers to stream AI responses seamlessly at the edge.',
    requirements: [
      'Experience with Next.js App Router, Server Actions, and React Server Components.',
      'Solid command of TypeScript and streaming protocols (SSE, WebStreams).',
      'Curiosity for developer ergonomics and high-throughput edge systems.'
    ],
    responsibilities: [
      'Improve core adapters in the Vercel AI SDK.',
      'Author interactive documentation, sample templates, and integration benchmarks.',
      'Optimize edge runtime cold starts and streaming buffering.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Full Stack Engineer | Next.js, Edge Streaming & AI Orchestration',
      tailoredSummary: 'Full-stack builder passionate about the modern web ecosystem and developer tooling. Built and deployed Next.js applications serving thousands of requests, with a deep interest in edge streaming protocols and AI SDKs.',
      highlightBullets: [
        'Engineered Next.js customer workflows slashing onboarding drop-off by 18% in production at Aether Financial.',
        'Demonstrated deep understanding of token streaming and semantic vector caching through open-source tool PromptMatrix.',
        'Active advocate for strict TypeScript typing, sub-100ms load times, and clean DX.'
      ],
      outreachMessageHook: 'Hey Vercel team — huge fan of the Vercel AI SDK. I have been building streaming Next.js workflows and would love to contribute to edge runtime tooling and dev ergonomics.'
    }
  },
  {
    id: 'job_stripe_1',
    title: 'Software Engineer - Developer Platform',
    company: 'Stripe',
    logo: '💳',
    location: 'San Francisco, CA or Seattle, WA',
    workplaceType: 'Hybrid',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['TypeScript', 'PostgreSQL', 'API Design', 'Testing'],
    preferredSkills: ['Go', 'Ruby', 'Idempotency', 'Distributed Transactions', 'Reliability'],
    salaryRange: '$145,000 - $180,000 + Equity',
    postedTimeAgo: '4 days ago',
    tags: ['TypeScript', 'API Design', 'PostgreSQL', 'Reliability', 'Developer Experience'],
    description: 'Build the foundational developer APIs and dashboard experiences that power global internet commerce. We demand unparalleled attention to backward compatibility, idempotent execution, and latency.',
    requirements: [
      'B.S. in Computer Science or equivalent practical experience.',
      'Proficiency in typed languages (TypeScript, Java, Go, or Ruby).',
      'Understanding of relational databases (PostgreSQL), transaction isolation, and idempotency.',
      'High bar for testing, documentation, and operational hygiene.'
    ],
    responsibilities: [
      'Design public-facing API schemas and SDK client libraries.',
      'Build high-uptime dashboard features for Stripe merchants.',
      'Participate in on-call rotations and post-mortem incident analyses.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Software Engineer | API Design, Resilient Architectures & TypeScript',
      tailoredSummary: 'Berkeley CS graduate with a rigorous foundation in database systems and full-stack development. Experienced in building high-throughput APIs and reliable backend systems with strict transactional guarantees.',
      highlightBullets: [
        'Berkeley CS 3.86 GPA with advanced honors coursework in Database Systems and Operating Systems.',
        'Built cached GraphQL micro-layer cutting response latency by 34% across 50,000 daily transactions.',
        'Designed fault-tolerant asynchronous event patterns with PostgreSQL and Redis queues.'
      ],
      outreachMessageHook: 'Hello Stripe Engineering — As an engineer who values Stripe’s legendary API consistency and documentation rigor, I’m excited to apply my database systems background to the Developer Platform team.'
    }
  },
  {
    id: 'job_modal_1',
    title: 'Systems & Backend Engineer (Early Career)',
    company: 'Modal Labs',
    logo: '⚡',
    location: 'New York, NY or San Francisco, CA',
    workplaceType: 'Onsite',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['Python', 'Linux', 'Distributed Systems', 'Containers'],
    preferredSkills: ['cgroups', 'gRPC', 'asyncio', 'Cloud'],
    salaryRange: '$150,000 - $190,000 + Equity',
    postedTimeAgo: '1 week ago',
    tags: ['Python', 'Linux Internals', 'Containers', 'Distributed Systems', 'Cloud'],
    description: 'Modal runs serverless cloud computing for data and AI workloads. We are looking for engineers fascinated by Linux kernel primitives, container cold-starts, and high-performance distributed networking.',
    requirements: [
      'Deep fluency in Python and low-level Linux systems programming.',
      'Understanding of cgroups, namespaces, and virtual memory.',
      'Experience with asynchronous networking (asyncio, epoll, gRPC).',
      'Desire to build developer-first infrastructure with sub-second execution.'
    ],
    responsibilities: [
      'Optimize container provisioning pipelines to execute in under 500ms.',
      'Write kernel-level performance profiling tools and custom telemetry.',
      'Maintain distributed scheduling queues routing thousands of GPU tasks.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Software Engineer | Systems Programming, Python & Cloud Infrastructure',
      tailoredSummary: 'Computer science graduate with rigorous coursework in operating systems, virtualization, and distributed systems. Eager to dive into container internals and high-performance serverless cloud execution at Modal.',
      highlightBullets: [
        'Completed Berkeley OS coursework covering virtual memory management, process scheduling, and file systems.',
        'Proficient in Python concurrency, Docker multi-stage container optimization, and API proxy development.',
        'Demonstrated commitment to low-overhead developer infrastructure through open-source tooling.'
      ],
      outreachMessageHook: 'Hi Modal team — Modal’s sub-second container cold-starts are inspiring. Having studied kernel primitives and built systems tools in Python, I would love the opportunity to learn and contribute to your runtime engine.'
    }
  },
  {
    id: 'job_supabase_1',
    title: 'Developer Experience Engineer - Postgres & Vectors',
    company: 'Supabase',
    logo: '⚡',
    location: 'Remote (Worldwide)',
    workplaceType: 'Remote',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['PostgreSQL', 'TypeScript', 'pgvector', 'Next.js', 'SQL'],
    preferredSkills: ['Vector Embeddings', 'Technical Writing', 'Open Source', 'Supabase Auth'],
    salaryRange: '$115,000 - $145,000 + Equity',
    postedTimeAgo: '2 days ago',
    tags: ['PostgreSQL', 'TypeScript', 'pgvector', 'Open Source', 'DX'],
    description: 'Help developers build AI-native applications with PostgreSQL and pgvector. You will author comprehensive guides, sample apps, benchmark vector distance functions, and make Postgres the obvious choice for modern AI stacks.',
    requirements: [
      'Strong love for PostgreSQL, SQL, and relational databases.',
      'Proficiency in TypeScript and building full-stack apps with Next.js.',
      'Practical hands-on knowledge of pgvector and vector embeddings.',
      'Clear technical writing and desire to build open source.'
    ],
    responsibilities: [
      'Build end-to-end open source demo apps showcasing Supabase Vector and Storage.',
      'Author actionable guides comparing vector indexing methods (HNSW vs IVFFlat).',
      'Engage with developers on Discord, GitHub, and Twitter to solve technical queries.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Developer Experience Engineer | Postgres, pgvector & Full-Stack TypeScript',
      tailoredSummary: 'Passionate open-source builder and PostgreSQL enthusiast. Creator of PromptMatrix, a semantic caching proxy powered by pgvector. Excited to help developers master Supabase for modern AI-native applications.',
      highlightBullets: [
        'Built PromptMatrix, leveraging pgvector HNSW indexing and embeddings for sub-20ms semantic search.',
        'Engineered full-stack applications in Next.js and TypeScript, serving thousands of production users.',
        'Regular author of concise technical write-ups, READMEs, and interactive developer sandboxes.'
      ],
      outreachMessageHook: 'Hey Supabase team — I built PromptMatrix on top of pgvector and am obsessed with showing developers how capable Postgres is for AI applications. Would love to help expand Supabase’s AI DX!'
    }
  },
  {
    id: 'job_ramp_1',
    title: 'Frontend Engineer - Product Growth',
    company: 'Ramp',
    logo: '🟢',
    location: 'New York, NY (In Office)',
    workplaceType: 'Onsite',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'A/B Testing'],
    preferredSkills: ['Design Systems', 'Data Visualization', 'Telemetry'],
    salaryRange: '$130,000 - $160,000 + Equity',
    postedTimeAgo: '6 days ago',
    tags: ['React', 'TypeScript', 'Growth', 'Data Visualizations', 'Design Systems'],
    description: 'Ramp is the ultimate finance automation platform. As a growth engineer, you will build customer acquisition funnels, interactive savings calculators, and viral product invite loops with world-class polish.',
    requirements: [
      'Experience in React, TypeScript, and modern CSS/Tailwind.',
      'Strong intuition for user psychology, activation metrics, and A/B testing.',
      'Eye for design and pixel perfection.'
    ],
    responsibilities: [
      'Develop dynamic growth experiments and landing experiences.',
      'Instrument detailed telemetry and analytics pipelines.',
      'Partner closely with growth marketers and product designers.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Frontend Growth Engineer | React, TypeScript & Conversion Optimization',
      tailoredSummary: 'Product-focused frontend engineer with a track record of driving measurable business outcomes (18% drop-off reduction at fintech internship). Dedicated to crafting seamless, lightning-fast web experiences.',
      highlightBullets: [
        'Overhauled customer onboarding flow at Aether Financial, lifting completion rates by 18%.',
        'Developed modular design system components in React and TypeScript ensuring cross-platform consistency.',
        'Passionate about high-velocity experimentation and data-driven product iteration.'
      ],
      outreachMessageHook: 'Hi Ramp team — Loved the recent savings calculator launch. Having optimized fintech onboarding funnels to improve conversion by 18%, I would love to build viral growth engines for Ramp.'
    }
  },
  {
    id: 'job_datadog_1',
    title: 'Core Observability Engineer (Early Career)',
    company: 'Datadog',
    logo: '🐕',
    location: 'Boston, MA or New York, NY',
    workplaceType: 'Hybrid',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 3,
    educationRequirement: 'B.S. in Computer Science or equivalent',
    requiredSkills: ['Go', 'Distributed Tracing', 'Linux', 'Networking'],
    preferredSkills: ['Kubernetes', 'eBPF', 'Telemetry', 'Performance Profiling'],
    salaryRange: '$135,000 - $165,000',
    postedTimeAgo: '1 week ago',
    tags: ['Distributed Tracing', 'Go', 'Telemetry', 'Kubernetes', 'High Scale'],
    description: 'Join the team building Datadog APM and distributed tracing pipelines that ingest trillions of events per day. You will solve challenging distributed systems problems in Go, Java, and eBPF.',
    requirements: [
      'B.S. in Computer Science or equivalent.',
      'Proficiency in Go, Java, C++, or Rust.',
      'Understanding of networking protocols, concurrency, and Linux diagnostics.',
      'Curiosity for performance profiling and garbage collection tuning.'
    ],
    responsibilities: [
      'Enhance tracer libraries across popular web frameworks.',
      'Optimize high-throughput ingestion pipelines.',
      'Investigate distributed bottlenecks and memory leaks.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Software Engineer | Systems Fundamentals & Performance Profiling',
      tailoredSummary: 'Computer science graduate with deep interests in distributed systems, networking protocols, and performance profiling.',
      highlightBullets: [
        'Analyzed high-throughput GraphQL query latencies at Aether Financial, achieving 34% speedup.',
        'Berkeley CS degree with honors in operating systems and computer architecture.'
      ],
      outreachMessageHook: 'Datadog team — I admire Datadog’s deep systems engineering and am keeping a close eye on the APM team as I expand my distributed systems portfolio.'
    }
  }
];