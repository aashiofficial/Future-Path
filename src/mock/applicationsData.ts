import { ApplicationItem } from '../types/application';

export const mockApplications: ApplicationItem[] = [
  {
    id: 'app_1',
    jobId: 'job_linear_1',
    company: 'Linear',
    role: 'Frontend / Product Engineer',
    location: 'Remote',
    salaryRange: '$135,000 - $165,000',
    stage: 'INTERVIEWING',
    appliedDate: '2026-09-02',
    lastUpdated: 'Yesterday',
    notes: 'Completed initial Recruiter Call and Take-Home project review. Technical screen with Core UI lead scheduled for Friday.',
    atsScoreAtApplication: 93,
    browserAgentReady: true,
    browserAgentStatus: 'Submitted Successfully',
    outcomeFeedback: {
      stageReached: 'INTERVIEWING',
      feedbackCategory: 'Technical Depth',
      learningsNote: 'Interviewer was highly impressed with DevSync CRDT explanation. Recommended double-checking client-side memory leaks during live whiteboard.',
      suggestedSkillAdjustment: 'Review Chrome DevTools memory profiling and WeakMap patterns for local-first caches.',
      interviewQuestionsEncountered: [
        'How do you handle conflict resolution in collaborative editors without server timestamps?',
        'Walk through how you would optimize rendering 10,000 issues in a virtualized Kanban board.'
      ],
      loggedAt: '2026-09-08'
    }
  },
  {
    id: 'app_2',
    jobId: 'job_supabase_1',
    company: 'Supabase',
    role: 'Developer Experience Engineer - Postgres & Vectors',
    location: 'Remote',
    salaryRange: '$115,000 - $145,000',
    stage: 'INTERVIEWING',
    appliedDate: '2026-09-04',
    lastUpdated: '3 days ago',
    notes: 'DX Lead loved the PromptMatrix repo. Next stage: 45-min code walkthrough & sample developer tutorial presentation.',
    atsScoreAtApplication: 95,
    browserAgentReady: true,
    browserAgentStatus: 'Submitted Successfully',
    outcomeFeedback: {
      stageReached: 'INTERVIEWING',
      feedbackCategory: 'Culture',
      learningsNote: 'Great alignment on open-source philosophy. Focus more on how to simplify complex SQL concepts for beginner developers.',
      interviewQuestionsEncountered: [
        'Explain the difference between IVFFlat and HNSW indexing in pgvector to a junior developer.',
        'How would you debug a high p99 latency in a vector cosine similarity search query?'
      ],
      loggedAt: '2026-09-07'
    }
  },
  {
    id: 'app_3',
    jobId: 'job_anthropic_1',
    company: 'Anthropic',
    role: 'AI Solutions Engineer',
    location: 'San Francisco, CA',
    salaryRange: '$140,000 - $175,000',
    stage: 'APPLIED',
    appliedDate: '2026-09-07',
    lastUpdated: '1 day ago',
    notes: 'Submitted customized application with Berkeley AI Lab eval research highlight and PromptMatrix links.',
    atsScoreAtApplication: 89,
    browserAgentReady: true,
    browserAgentStatus: 'Submitted Successfully'
  },
  {
    id: 'app_4',
    jobId: 'job_vercel_1',
    company: 'Vercel',
    role: 'Full Stack Engineer - AI & Edge Runtime',
    location: 'Remote',
    salaryRange: '$125,000 - $155,000',
    stage: 'SAVED',
    appliedDate: undefined,
    lastUpdated: '5 hours ago',
    notes: 'Tailored application kit generated. Need to submit docs PR to Vercel AI SDK first before pulling trigger.',
    atsScoreAtApplication: 91,
    browserAgentReady: true,
    browserAgentStatus: 'Form Detected'
  },
  {
    id: 'app_5',
    jobId: 'job_stripe_1',
    company: 'Stripe',
    role: 'Software Engineer - Developer Platform',
    location: 'San Francisco, CA',
    salaryRange: '$145,000 - $180,000',
    stage: 'SAVED',
    appliedDate: undefined,
    lastUpdated: '2 days ago',
    notes: 'Stretch role (Take a Chance). Working on the Redis Webhook project to bridge the distributed idempotency gap before applying.',
    atsScoreAtApplication: 79,
    browserAgentReady: true,
    browserAgentStatus: 'Idle'
  },
  {
    id: 'app_6',
    jobId: 'job_modal_1',
    company: 'Modal Labs',
    role: 'Systems & Backend Engineer',
    location: 'New York, NY',
    salaryRange: '$150,000 - $190,000',
    stage: 'REJECTED',
    appliedDate: '2026-08-20',
    lastUpdated: '1 week ago',
    notes: 'Reached recruiter phone screen. They decided to proceed with candidates with more production C/Rust & Linux kernel experience.',
    atsScoreAtApplication: 64,
    browserAgentReady: false,
    outcomeFeedback: {
      stageReached: 'REJECTED',
      feedbackCategory: 'Years of Experience',
      learningsNote: 'Modal is looking for candidates with deeper low-level systems programming experience right now. Copilot correctly flagged this as a high gap (64% match).',
      suggestedSkillAdjustment: 'Re-weight target roles toward Applied AI & Full-Stack Product Engineering where win rate is 3x higher.',
      interviewQuestionsEncountered: [
        'How does the Linux epoll syscall differ from select/poll at high connection counts?'
      ],
      loggedAt: '2026-08-28'
    }
  },
  {
    id: 'app_7',
    jobId: 'job_databricks_1',
    company: 'Databricks',
    role: 'AI Engineer - LLM Platform (New Grad)',
    location: 'Remote',
    salaryRange: '$130,000 - $160,000',
    stage: 'REJECTED',
    appliedDate: '2026-07-28',
    lastUpdated: '3 weeks ago',
    notes: 'Recruiter screen went well; rejected after hiring-manager round — team wanted more production LLM deployment exposure.',
    atsScoreAtApplication: 86,
    matchScoreAtApplication: 81,
    resumeVersionUsed: 'tailored',
    applicationMethod: 'copilot',
    browserAgentReady: true,
    browserAgentStatus: 'Submitted Successfully',
    outcomeFeedback: {
      stageReached: 'REJECTED',
      feedbackCategory: 'Technical Depth',
      learningsNote: 'Rejections at this stage keep citing production LLM deployment. The ReRoute project is evidence of building; deploy it publicly with monitoring to close the gap.',
      suggestedSkillAdjustment: 'Ship ReRoute behind a real domain with uptime monitoring and a short deployment writeup.',
      interviewQuestionsEncountered: [
        'How would you roll back a bad LLM prompt change in production?'
      ],
      loggedAt: '2026-08-05'
    }
  },
  {
    id: 'app_8',
    jobId: 'job_notion_1',
    company: 'Notion',
    role: 'AI Solutions Engineer (Early Career)',
    location: 'Remote',
    salaryRange: '$120,000 - $150,000',
    stage: 'APPLIED',
    appliedDate: '2026-09-10',
    lastUpdated: '2 days ago',
    notes: 'Applied with the tailored kit; follow-up email scheduled.',
    atsScoreAtApplication: 90,
    matchScoreAtApplication: 87,
    resumeVersionUsed: 'tailored',
    applicationMethod: 'copilot',
    browserAgentReady: true,
    browserAgentStatus: 'Submitted Successfully'
  }
];
