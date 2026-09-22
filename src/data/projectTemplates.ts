/**
 * Structured project-template catalog for skill-gap project intelligence.
 *
 * Each template is a REAL, buildable project concept whose purpose is to
 * close several skill gaps with one meaningful build. Templates are data —
 * never embedded in UI — and the recommendation logic lives entirely in
 * `src/lib/projectGapAnalysis.ts`.
 *
 * `skillsDemonstrated` entries must be canonical skill ids from
 * skillNormalization.ts so matching against missing skills is exact.
 */
import type { CanonicalSkill } from '../lib/skillNormalization';

export type ProjectDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface ProjectTemplate {
  id: string;
  title: string;
  /** One-line description shown in recommendation cards. */
  description: string;
  difficulty: ProjectDifficulty;
  /** Estimated build time for a focused solo build. */
  estimatedBuildTime: string;
  /** Canonical skill ids the finished project genuinely demonstrates. */
  skillsDemonstrated: CanonicalSkill[];
  /** Human-readable display names for the same skills (UI). */
  skillNames: string[];
  /** Career categories this project is evidence for. */
  targetRoles: string[];
  /** Suggested technology stack (display names). */
  suggestedStack: string[];
  /** Why this project matters for hiring signals. */
  whyItMatters: string;
  /** Concrete portfolio artifact the finished build produces. */
  portfolioEvidence: string;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  /* ------------------------------ AI / LLM ------------------------------ */
  {
    id: 'proj_ai_research_assistant',
    title: 'AI Research Assistant',
    description:
      'A web app that ingests PDFs/URLs, builds a searchable knowledge base, and answers questions with cited sources via an LLM.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '3–4 weeks part-time',
    skillsDemonstrated: ['python', 'fastapi', 'rag', 'llm', 'vector-db', 'postgresql', 'react', 'docker'],
    skillNames: ['Python', 'FastAPI', 'RAG', 'LLMs', 'Vector Databases', 'PostgreSQL', 'React', 'Docker'],
    targetRoles: ['AI Engineer', 'Machine Learning Engineer', 'GenAI / LLM Engineer'],
    suggestedStack: ['Python', 'FastAPI', 'pgvector or Chroma', 'PostgreSQL', 'React', 'Docker'],
    whyItMatters:
      'Retrieval quality, citation correctness and latency are exactly what AI teams interview on — and the project touches the full RAG stack end to end.',
    portfolioEvidence:
      'A deployed demo + README with an evaluation table (answer faithfulness, retrieval hit-rate) and a repo with clean commits.',
  },
  {
    id: 'proj_rag_knowledge_base',
    title: 'RAG Knowledge Base',
    description:
      'Focused retrieval-augmented generation service: chunking, embedding, hybrid search, and a grounded answer API with source citations.',
    difficulty: 'Beginner',
    estimatedBuildTime: '1–2 weeks part-time',
    skillsDemonstrated: ['python', 'rag', 'llm', 'vector-db', 'fastapi'],
    skillNames: ['Python', 'RAG', 'LLMs', 'Vector Databases', 'FastAPI'],
    targetRoles: ['AI Engineer', 'GenAI / LLM Engineer', 'Data Scientist'],
    suggestedStack: ['Python', 'FastAPI', 'Chroma or pgvector', 'an embedding model'],
    whyItMatters:
      'RAG is the single most-requested GenAI skill in current postings; a tight, evaluated implementation beats a sprawling unfinished one.',
    portfolioEvidence: 'A repo with chunking/eval scripts and a live API endpoint returning cited answers.',
  },
  {
    id: 'proj_document_intelligence',
    title: 'Document Intelligence System',
    description:
      'Pipeline that extracts structure from messy documents (invoices, resumes, contracts), validates fields, and exposes a query API.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '2–3 weeks part-time',
    skillsDemonstrated: ['python', 'llm', 'fastapi', 'postgresql', 'docker', 'restapi'],
    skillNames: ['Python', 'LLMs', 'FastAPI', 'PostgreSQL', 'Docker', 'REST APIs'],
    targetRoles: ['AI Engineer', 'Software Engineer', 'Data Analyst'],
    suggestedStack: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'an LLM API'],
    whyItMatters:
      'Structured extraction with validation mirrors real production AI work: messy input, strict output schemas, honest failure modes.',
    portfolioEvidence: 'A repo with schema-validated extraction tests and a demo UI showing before/after documents.',
  },
  {
    id: 'proj_multi_agent_workflow',
    title: 'Multi-Agent Research Workflow',
    description:
      'Orchestrated agents (planner, researcher, critic) that collaborate over tools to produce a sourced research brief.',
    difficulty: 'Advanced',
    estimatedBuildTime: '3–5 weeks part-time',
    skillsDemonstrated: ['python', 'agents', 'llm', 'rag', 'fastapi', 'docker'],
    skillNames: ['Python', 'AI Agents', 'LLMs', 'RAG', 'FastAPI', 'Docker'],
    targetRoles: ['AI Engineer', 'Machine Learning Engineer', 'GenAI / LLM Engineer'],
    suggestedStack: ['Python', 'an agent framework', 'FastAPI', 'Docker'],
    whyItMatters:
      'Agent orchestration with tool use and evaluation is the current frontier; a working workflow with traces demonstrates systems thinking.',
    portfolioEvidence: 'A repo with agent traces/logs, a failure-mode writeup, and a demo run notebook.',
  },

  /* ------------------------------ Backend ------------------------------- */
  {
    id: 'proj_api_monitoring',
    title: 'API Monitoring Platform',
    description:
      'Service that continuously probes HTTP endpoints, stores latency/uptime series, and alerts on regressions with a dashboard.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '2–3 weeks part-time',
    skillsDemonstrated: ['python', 'fastapi', 'postgresql', 'docker', 'cicd', 'restapi', 'system-design'],
    skillNames: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'CI/CD', 'REST APIs', 'System Design'],
    targetRoles: ['Software Engineer', 'Backend Systems Engineer'],
    suggestedStack: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'GitHub Actions'],
    whyItMatters:
      'Uptime, alerting and time-series handling demonstrate operational maturity that pure CRUD apps never show.',
    portfolioEvidence: 'A live status page monitoring your own services + a repo with alerting rules and tests.',
  },
  {
    id: 'proj_event_driven_backend',
    title: 'Event-Driven Backend',
    description:
      'Order-processing backend built on a message queue: producers, idempotent consumers, retries, and a dead-letter path.',
    difficulty: 'Advanced',
    estimatedBuildTime: '3–4 weeks part-time',
    skillsDemonstrated: ['python', 'streaming-data', 'postgresql', 'docker', 'system-design', 'microservices'],
    skillNames: ['Python', 'Event Streaming', 'PostgreSQL', 'Docker', 'System Design', 'Microservices'],
    targetRoles: ['Software Engineer', 'Backend Systems Engineer'],
    suggestedStack: ['Python', 'Kafka or RabbitMQ', 'PostgreSQL', 'Docker'],
    whyItMatters:
      'Idempotency, retries and DLQs are the difference between toy and production backends — interviewers probe exactly here.',
    portfolioEvidence: 'A repo with architecture diagrams, failure-injection tests, and throughput numbers.',
  },
  {
    id: 'proj_auth_rbac_service',
    title: 'Authentication + RBAC Service',
    description:
      'Stand-alone auth service: sessions, OAuth login, role-based access control, and audited permission checks other apps can call.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '2–3 weeks part-time',
    skillsDemonstrated: ['auth', 'security', 'python', 'fastapi', 'postgresql', 'restapi'],
    skillNames: ['Authentication', 'Security', 'Python', 'FastAPI', 'PostgreSQL', 'REST APIs'],
    targetRoles: ['Software Engineer', 'Backend Systems Engineer'],
    suggestedStack: ['Python', 'FastAPI', 'PostgreSQL', 'OAuth2 / JWT'],
    whyItMatters:
      'Security-sensitive code done correctly (token handling, least privilege, audit logs) is a strong differentiator for backend roles.',
    portfolioEvidence: 'A repo with a threat-model note, permission-matrix tests, and an integration example app.',
  },

  /* -------------------------------- Data -------------------------------- */
  {
    id: 'proj_analytics_dashboard',
    title: 'Analytics Intelligence Dashboard',
    description:
      'End-to-end analytics: ingest a real dataset, model it in SQL, compute KPIs, and render an interactive dashboard with drill-downs.',
    difficulty: 'Beginner',
    estimatedBuildTime: '1–2 weeks part-time',
    skillsDemonstrated: ['sql', 'data-analysis', 'data-viz', 'python', 'react'],
    skillNames: ['SQL', 'Data Analysis', 'Data Visualization', 'Python', 'React'],
    targetRoles: ['Data Analyst', 'Data Scientist', 'Software Engineer'],
    suggestedStack: ['SQL', 'Python (pandas)', 'React or Plotly'],
    whyItMatters:
      'Turning raw data into a decision-ready narrative is the core analyst skill; a real dataset makes it credible.',
    portfolioEvidence: 'A deployed dashboard + a short writeup of three decisions the data informed.',
  },
  {
    id: 'proj_recommendation_engine',
    title: 'Recommendation Engine',
    description:
      'Content-based + collaborative recommender over a public dataset, with offline evaluation (precision/recall) and an API.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '2–4 weeks part-time',
    skillsDemonstrated: ['python', 'machinelearning', 'pandas', 'postgresql', 'fastapi', 'statistics'],
    skillNames: ['Python', 'Machine Learning', 'pandas', 'PostgreSQL', 'FastAPI', 'Statistics'],
    targetRoles: ['Data Scientist', 'Machine Learning Engineer', 'Software Engineer'],
    suggestedStack: ['Python', 'pandas / scikit-learn', 'FastAPI', 'PostgreSQL'],
    whyItMatters:
      'Recommenders force honest evaluation: baselines, offline metrics, and cold-start handling — all common interview topics.',
    portfolioEvidence: 'A repo with evaluation notebooks comparing models and an API serving recommendations.',
  },
  {
    id: 'proj_data_quality_pipeline',
    title: 'Data Quality Pipeline',
    description:
      'Scheduled pipeline that ingests raw sources, validates schema/data quality rules, and publishes clean tables with a report.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '2–3 weeks part-time',
    skillsDemonstrated: ['python', 'sql', 'airflow', 'dbt', 'postgresql', 'docker'],
    skillNames: ['Python', 'SQL', 'Airflow', 'dbt', 'PostgreSQL', 'Docker'],
    targetRoles: ['Data Analyst', 'Data Scientist', 'Software Engineer'],
    suggestedStack: ['Python', 'Airflow or cron', 'dbt', 'PostgreSQL'],
    whyItMatters:
      'Data reliability work (validation, freshness, lineage) is what separates analytics engineers from notebook tourists.',
    portfolioEvidence: 'A repo with DAG definitions, data-quality tests, and a published freshness dashboard.',
  },

  /* ---------------------------- Cybersecurity ---------------------------- */
  {
    id: 'proj_security_log_analyzer',
    title: 'Security Log Analyzer',
    description:
      'Ingests auth/web logs, detects brute-force and anomaly patterns with deterministic rules, and produces incident reports.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '2–3 weeks part-time',
    skillsDemonstrated: ['python', 'security', 'sql', 'docker', 'data-analysis'],
    skillNames: ['Python', 'Security', 'SQL', 'Docker', 'Data Analysis'],
    targetRoles: ['Security Analyst', 'Software Engineer'],
    suggestedStack: ['Python', 'SQL', 'Docker', 'a log format of choice (e.g. auth.log)'],
    whyItMatters:
      'Detection engineering on real log formats demonstrates both security thinking and practical data handling.',
    portfolioEvidence: 'A repo with detection rules, sample-incident reports, and precision notes on the rules.',
  },
  {
    id: 'proj_phishing_detection',
    title: 'Phishing Detection Assistant',
    description:
      'Classifier + browser extension that scores suspicious emails/URLs using header, content and reputation features.',
    difficulty: 'Intermediate',
    estimatedBuildTime: '2–4 weeks part-time',
    skillsDemonstrated: ['python', 'security', 'machinelearning', 'restapi', 'docker'],
    skillNames: ['Python', 'Security', 'Machine Learning', 'REST APIs', 'Docker'],
    targetRoles: ['Security Analyst', 'Machine Learning Engineer', 'Software Engineer'],
    suggestedStack: ['Python', 'scikit-learn', 'FastAPI', 'a minimal browser extension'],
    whyItMatters:
      'A security ML project with an explainable feature set shows applied ML and security judgment in one artifact.',
    portfolioEvidence: 'A repo with a labeled dataset, feature documentation, and measured precision/recall.',
  },
];
