import { CandidateProfile } from '../types/profile';

export const mockProfile: CandidateProfile = {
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
  summary: 'Early-career software engineer with a strong foundation in modern TypeScript, React, Python, and cloud architectures. Passionate about LLM orchestration, full-stack performance, and high-impact web products. Built production-ready micro-apps and interned at a high-growth fintech startup.',
  profileCompleteness: 92,
  resumeFileName: 'Alex_Chen_Resume_2026.pdf',
  resumeUploadedAt: '2 hours ago',
  lastParsedNotes: ['Indexed Alex_Chen_Resume_2026.pdf from 2 hours ago'],
  targetRoles: [
    'AI Application Engineer',
    'Full Stack Engineer (Early Career)',
    'Frontend / Product Engineer',
    'Junior Backend Systems Engineer'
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
        'Collaborated with senior designers and product managers in 2-week agile sprints with automated GitHub Actions CI.'
      ],
      technologies: ['React', 'TypeScript', 'Next.js', 'GraphQL', 'Tailwind CSS', 'Jest']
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
        'Developed interactive evaluation dashboards using React and Chart.js to inspect semantic hallucination rates.'
      ],
      technologies: ['Python', 'LangChain', 'FastAPI', 'React', 'Vector DBs']
    }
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
        'Web Application Design'
      ]
    }
  ],
  projects: [
    {
      id: 'proj_1',
      title: 'PromptMatrix: Semantic Prompt Caching Proxy',
      role: 'Creator & Maintainer',
      summary: 'High-performance API proxy that semantically embeds prompts with pgvector to cache LLM responses, cutting API costs by 42% for repetitive developer queries.',
      skills: ['TypeScript', 'FastAPI', 'pgvector', 'PostgreSQL', 'Docker'],
      metrics: '350+ GitHub stars, 1,200 active demo queries/mo',
      repoUrl: 'https://github.com/alexchen-dev/prompt-matrix',
      liveUrl: 'https://promptmatrix.dev'
    },
    {
      id: 'proj_2',
      title: 'DevSync - Real-Time Collaborative Markdown Canvas',
      role: 'Lead Architect',
      summary: 'CRDT-backed collaborative editor supporting real-time concurrent typing, rich markdown rendering, and local-first offline persistence.',
      skills: ['React', 'TypeScript', 'WebSockets', 'Yjs', 'Tailwind CSS'],
      metrics: 'Sub-30ms sync latency, 99.9% uptime on Vercel Edge',
      repoUrl: 'https://github.com/alexchen-dev/devsync'
    }
  ]
};
