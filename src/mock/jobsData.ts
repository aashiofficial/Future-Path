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
  },
  {
    id: 'job_notion_pm_1',
    title: 'Associate Product Manager (Early Career)',
    company: 'Notion',
    logo: '📓',
    location: 'Remote (US)',
    workplaceType: 'Remote',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 2,
    educationRequirement: 'B.A./B.S. in any field; product work matters more than major',
    requiredSkills: ['Product Management', 'Business Analysis', 'Data Analysis', 'UX Research'],
    preferredSkills: ['SQL', 'A/B Testing', 'Agile', 'Figma'],
    salaryRange: '$110,000 - $135,000 + Equity',
    postedTimeAgo: '2 days ago',
    tags: ['Product', 'Discovery', 'Experimentation', 'Cross-functional'],
    description: 'Partner with design and engineering to ship Notion\'s collaborative workspace features. You will run discovery interviews, define success metrics, and prioritize a roadmap with measurable outcomes.',
    requirements: [
      '1+ years in product management, product ops, or customer-facing product roles.',
      'Comfort with data: defining metrics, reading dashboards, forming hypotheses.',
      'Experience running user interviews or usability sessions.',
      'Excellent written communication — specs and one-pagers are your craft.'
    ],
    responsibilities: [
      'Own discovery and prioritization for a workspace feature area.',
      'Write crisp PRDs and success metrics; run experiments with design + engineering.',
      'Synthesize qualitative and quantitative signals into roadmap decisions.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Product Manager | Discovery-Led Roadmaps & Metric-Driven Prioritization',
      tailoredSummary: 'Product-minded builder with experience turning customer research into shipped features. Combines data fluency (SQL, A/B testing) with crisp written specs and cross-functional leadership.',
      highlightBullets: [
        'Led discovery for a workspace feature using 20+ user interviews and shipped the top-requested workflow.',
        'Defined adoption metrics and ran an A/B test that lifted activation by 12%.',
        'Wrote PRDs praised by engineering for unambiguous acceptance criteria.'
      ],
      outreachMessageHook: 'Hi Notion team — I moved my entire study group onto Notion in 2021 and never left. I would love to help shape the workflows that make teams adopt it the way mine did.'
    }
  },
  {
    id: 'job_hubspot_marketing_1',
    title: 'Digital Marketing Specialist (Early Career)',
    company: 'HubSpot',
    logo: '🧲',
    location: 'Remote (US) or Cambridge, MA',
    workplaceType: 'Remote',
    experienceLevel: 'Entry Level (0-2 yrs)',
    experienceRequirementYears: 2,
    educationRequirement: 'B.A. in Marketing, Communications, or equivalent experience',
    requiredSkills: ['SEO', 'Content Marketing', 'Marketing Analytics (GA4)'],
    preferredSkills: ['Google Ads', 'Email Marketing', 'Social Media Marketing', 'Copywriting'],
    salaryRange: '$65,000 - $85,000 + Bonus',
    postedTimeAgo: '3 days ago',
    tags: ['SEO', 'Content', 'GA4', 'Email', 'Inbound'],
    description: 'Own acquisition channels for a growing product line: run the SEO content calendar, launch email flows, and tie every dollar of spend to pipeline in GA4 and HubSpot.',
    requirements: [
      'Hands-on SEO experience: keyword research, on-page optimization, link building.',
      'Fluency in GA4 and funnel reporting; can explain what changed and why.',
      'Experience publishing content that ranks (blog, guides, or video).',
      'Bonus: Google Ads, HubSpot, or email automation experience.'
    ],
    responsibilities: [
      'Own the organic content calendar end-to-end, from keyword to published post.',
      'Launch and iterate lifecycle email flows against activation targets.',
      'Report weekly on channel performance with clear recommendations.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Digital Marketer | SEO, Content & Funnel Analytics',
      tailoredSummary: 'Growth-focused marketer with hands-on SEO, content strategy, and GA4 analytics experience. Builds acquisition loops that tie content to pipeline, not just traffic.',
      highlightBullets: [
        'Grew organic sessions 120% in 6 months through a keyword-led content calendar.',
        'Built a GA4 dashboard tying blog traffic to demo requests, informing 2 pivots.',
        'Launched a 5-email lifecycle flow lifting activation 9%.'
      ],
      outreachMessageHook: 'Hi HubSpot team — I have been following your inbound blog since my marketing 101 class. I recently grew an organic channel 120% and would love to bring that playbook to your team.'
    }
  },
  {
    id: 'job_stripe_bizops_1',
    title: 'Business Operations Analyst (Early Career)',
    company: 'Stripe',
    logo: '💸',
    location: 'San Francisco, CA or Seattle, WA',
    workplaceType: 'Hybrid',
    experienceLevel: 'Entry Level (0-2 yrs)',
    experienceRequirementYears: 2,
    educationRequirement: 'B.A./B.S. in Business, Economics, Finance, or related',
    requiredSkills: ['Business Analysis', 'Excel', 'Operations', 'Data Analysis'],
    preferredSkills: ['SQL', 'Financial Modeling', 'Tableau', 'Project Management'],
    salaryRange: '$95,000 - $125,000',
    postedTimeAgo: '5 days ago',
    tags: ['BizOps', 'Excel', 'SQL', 'Process', 'Forecasting'],
    description: 'Join Stripe Business Operations to map processes, build forecasting models, and turn messy operational data into decisions leaders act on.',
    requirements: [
      'Advanced Excel/Sheets modeling; SQL is a strong plus.',
      'Experience mapping business processes and identifying inefficiencies.',
      'Clear written communication: memos and one-pagers that drive decisions.',
      'Comfort presenting analyses to senior stakeholders.'
    ],
    responsibilities: [
      'Build and maintain operational dashboards and forecast models.',
      'Map cross-team processes and recommend measurable improvements.',
      'Partner with finance and engineering on pricing and cost analyses.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Business Operations Analyst | Forecasting, Process Design & SQL',
      tailoredSummary: 'Operations analyst who turns messy process data into clean forecasts and decisions. Advanced Excel, working SQL, and experience shipping measurable process improvements.',
      highlightBullets: [
        'Mapped an order-fulfillment process and cut turnaround 18% with a checklist redesign.',
        'Built a 12-month forecast model in Excel adopted by the ops leadership team.',
        'Automated a weekly KPI report, saving 4 analyst-hours per week.'
      ],
      outreachMessageHook: 'Hi Stripe BizOps — your user-to-Reddit-AMA posts convinced me operations is where products actually get made. I would love to bring my process-mapping and forecasting work to your team.'
    }
  },
  {
    id: 'job_figma_ux_1',
    title: 'Product Designer, Core Product (Early Career)',
    company: 'Figma',
    logo: '🎨',
    location: 'New York, NY or Remote (US)',
    workplaceType: 'Remote',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 2,
    educationRequirement: 'B.A. in Design/HCI or equivalent portfolio',
    requiredSkills: ['Figma', 'Wireframing', 'Prototyping', 'UX Research'],
    preferredSkills: ['Visual Design', 'Design Systems', 'HTML/CSS', 'Motion Graphics'],
    salaryRange: '$120,000 - $150,000 + Equity',
    postedTimeAgo: '1 day ago',
    tags: ['Figma', 'Prototyping', 'Research', 'Design Systems'],
    description: 'Design core editing workflows used by millions. You will run your own research sessions, prototype in Figma, and partner closely with engineering to ship polished interaction details.',
    requirements: [
      'A portfolio demonstrating end-to-end product design: research → prototype → shipped UI.',
      'Expert fluency in Figma, including interactive prototypes.',
      'Experience conducting usability tests and synthesizing findings.',
      'Bonus: understanding of design systems and handoff to engineers.'
    ],
    responsibilities: [
      'Own design for a core editing surface, from problem framing to polish.',
      'Run lightweight research sessions each cycle to de-risk decisions.',
      'Partner daily with engineers on interaction details and edge cases.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Product Designer | Research-Backed Flows & Figma Prototyping',
      tailoredSummary: 'Product designer with end-to-end ownership experience: user research, wireframes, high-fidelity Figma prototypes, and shipped UI backed by usability testing.',
      highlightBullets: [
        'Redesigned an onboarding flow after 12 usability sessions, lifting completion 22%.',
        'Built and maintained a 40-component Figma library used by 3 teams.',
        'Shipped a prototyped editing interaction that became the product default.'
      ],
      outreachMessageHook: 'Hi Figma team — I prototyped my thesis project entirely in Figma and it changed how I think about collaborative tools. I would love to help evolve the canvas that taught me design.'
    }
  },
  {
    id: 'job_shopify_content_1',
    title: 'Brand & Content Strategist (Early Career)',
    company: 'Shopify',
    logo: '🛍️',
    location: 'Remote (Canada/US)',
    workplaceType: 'Remote',
    experienceLevel: 'Entry Level (0-2 yrs)',
    experienceRequirementYears: 2,
    educationRequirement: 'B.A. in Marketing, English, Journalism, or portfolio-equivalent',
    requiredSkills: ['Copywriting', 'Brand Strategy', 'Content Marketing'],
    preferredSkills: ['Social Media Marketing', 'SEO', 'Market Research', 'Visual Design'],
    salaryRange: 'CA$70,000 - CA$90,000',
    postedTimeAgo: '4 days ago',
    tags: ['Brand', 'Copywriting', 'Editorial', 'Storytelling'],
    description: 'Shape how millions of merchants hear about Shopify: own brand voice across channels, direct the editorial calendar, and write the stories that make commerce feel human.',
    requirements: [
      'A writing portfolio that demonstrates range: brand voice, campaigns, editorial.',
      'Experience shaping brand positioning or messaging frameworks.',
      'Comfort planning multi-channel content calendars.',
      'Bonus: SEO literacy and social-first writing.'
    ],
    responsibilities: [
      'Write and edit campaign copy across landing pages, email, and social.',
      'Maintain and evolve brand voice guidelines with the design team.',
      'Plan the editorial calendar and measure what resonates.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Brand & Content Strategist | Voice, Positioning & Editorial Direction',
      tailoredSummary: 'Brand storyteller who turns positioning into copy that converts. Portfolio spans brand voice guidelines, campaign copy, and editorial calendars across channels.',
      highlightBullets: [
        'Wrote a rebrand launch campaign that lifted email CTR 31%.',
        'Authored brand voice guidelines adopted across 4 channels.',
        'Grew a newsletter to 5K subscribers with a consistent editorial calendar.'
      ],
      outreachMessageHook: 'Hi Shopify team — your “anyone can start a business” voice is why I opened my first store at 19. I would love to write the stories that give the next founder that same push.'
    }
  },
  {
    id: 'job_airbnb_visual_1',
    title: 'Brand & Visual Designer (Early Career)',
    company: 'Airbnb',
    logo: '🏡',
    location: 'San Francisco, CA (Hybrid)',
    workplaceType: 'Hybrid',
    experienceLevel: 'Early Career (1-3 yrs)',
    experienceRequirementYears: 2,
    educationRequirement: 'B.A. in Graphic Design or portfolio-equivalent',
    requiredSkills: ['Visual Design', 'Adobe Creative Cloud', 'Brand Strategy'],
    preferredSkills: ['Motion Graphics', 'Figma', 'Video Editing', 'Copywriting'],
    salaryRange: '$115,000 - $140,000 + Equity',
    postedTimeAgo: '6 days ago',
    tags: ['Brand', 'Visual Design', 'Motion', 'Campaign'],
    description: 'Craft the visual identity travelers see everywhere: campaign graphics, motion assets, and brand systems that keep Airbnb recognizable across every surface.',
    requirements: [
      'A portfolio of brand/campaign work with strong typography and color craft.',
      'Expert Adobe Creative Cloud skills (Photoshop, Illustrator, After Effects).',
      'Experience building or extending brand identity systems.',
      'Bonus: motion graphics and short-form video editing.'
    ],
    responsibilities: [
      'Design campaign assets across digital, print, and environmental surfaces.',
      'Extend the brand identity system and document it for other teams.',
      'Collaborate with motion designers on campaign animation.'
    ],
    tailoredKit: {
      headlineAdjustment: 'Brand & Visual Designer | Identity Systems & Campaign Craft',
      tailoredSummary: 'Visual designer with a portfolio of campaign and identity work. Strong typography, color, and Adobe CC craft, extending brand systems across digital and print.',
      highlightBullets: [
        'Designed a festival campaign across 20+ surfaces, from posters to social.',
        'Extended a brand identity system for a nonprofit across print and digital.',
        'Animated 3 launch videos end-to-end in After Effects.'
      ],
      outreachMessageHook: 'Hi Airbnb team — your 2015 “Belong Anywhere” rebrand is the reason I studied design. I would love to contribute to the visual system that inspired my career.'
    }
  }
];