/**
 * Structured career framework types + the controlled career catalog.
 *
 * Kept as plain data (no React) so the scoring engine, roadmap generator,
 * and future LLM enrichment can all consume the same definitions.
 */
import type { CanonicalSkill } from '../lib/skillNormalization';

export type CareerCategory =
  | 'AI / ML'
  | 'Software Engineering'
  | 'Data & Analytics';

export interface CareerDefinition {
  id: string;
  name: string;
  description: string;
  category: CareerCategory;
  /** Non-negotiable skills for credible entry into this career. */
  requiredSkills: CanonicalSkill[];
  /** Skills that strongly differentiate strong candidates. */
  importantSkills: CanonicalSkill[];
  /** Nice-to-have skills that nudge fit upward. */
  optionalSkills: CanonicalSkill[];
  educationExpectations: string[];
  /** Kinds of portfolio work that demonstrate readiness. */
  typicalProjectEvidence: string[];
  /** Real job titles that map to this career. */
  relatedRoles: string[];
  /** Skills ordered as a learning dependency chain (used by roadmap gen). */
  learningSequence: CanonicalSkill[];
}

export const CAREER_CATALOG: CareerDefinition[] = [
  {
    id: 'ai-engineer',
    name: 'AI Engineer',
    description:
      'Builds user-facing products on top of foundation models: LLM orchestration, structured outputs, evals, streaming UIs, and retrieval pipelines.',
    category: 'AI / ML',
    requiredSkills: ['python', 'typescript', 'llm', 'restapi'],
    importantSkills: ['rag', 'promptengineering', 'vector-db', 'react', 'fastapi', 'cicd'],
    optionalSkills: ['agents', 'langchain', 'nextjs', 'postgresql', 'docker', 'testing'],
    educationExpectations: [
      'B.S. in Computer Science or equivalent practical experience',
      'Demonstrated AI project portfolio often substitutes for formal AI coursework',
    ],
    typicalProjectEvidence: [
      'A deployed LLM app with retrieval and structured outputs',
      'An automated eval harness with golden test sets',
      'Streaming chat UI with measurable latency work',
    ],
    relatedRoles: ['AI Application Engineer', 'Forward Deployed AI Engineer', 'Full-Stack AI Developer'],
    learningSequence: ['python', 'git', 'typescript', 'restapi', 'llm', 'promptengineering', 'vector-db', 'rag', 'fastapi', 'agents', 'cicd'],
  },
  {
    id: 'ml-engineer',
    name: 'Machine Learning Engineer',
    description:
      'Trains, evaluates, and ships models to production: feature pipelines, training loops, serving infrastructure, and monitoring.',
    category: 'AI / ML',
    requiredSkills: ['python', 'machinelearning', 'sql'],
    importantSkills: ['pytorch', 'deeplearning', 'statistics', 'docker', 'aws'],
    optionalSkills: ['spark', 'airflow', 'kubernetes', 'experimentation', 'nlp'],
    educationExpectations: [
      'B.S./M.S. in Computer Science, Math, or a quantitative field commonly expected',
      'Strong linear algebra & statistics fundamentals',
    ],
    typicalProjectEvidence: [
      'An end-to-end trained model with documented metrics and baselines',
      'A model served behind an API with monitoring',
      'A reproducible training pipeline (notebooks do not count)',
    ],
    relatedRoles: ['Junior ML Engineer', 'Applied ML Engineer', 'ML Platform Engineer I'],
    learningSequence: ['python', 'git', 'statistics', 'sql', 'machinelearning', 'pytorch', 'deeplearning', 'docker', 'aws'],
  },
  {
    id: 'data-scientist',
    name: 'Data Scientist',
    description:
      'Turns data into decisions: analysis, experimentation, statistical modeling, and communicating insights to stakeholders.',
    category: 'Data & Analytics',
    requiredSkills: ['python', 'sql', 'statistics'],
    importantSkills: ['pandas', 'machinelearning', 'experimentation', 'data-viz'],
    optionalSkills: ['scikitlearn', 'spark', 'dbt', 'powerbi'],
    educationExpectations: [
      'B.S. in a quantitative discipline (Stats, CS, Econ, Math)',
      'A/B testing and causal inference exposure valued',
    ],
    typicalProjectEvidence: [
      'An analysis that drove a concrete decision, with clear visuals',
      'A well-designed experiment with power analysis',
      'A reproducible notebook with documented data cleaning',
    ],
    relatedRoles: ['Junior Data Scientist', 'Product Analyst', 'Decision Scientist'],
    learningSequence: ['python', 'git', 'sql', 'statistics', 'pandas', 'data-viz', 'experimentation', 'machinelearning'],
  },
  {
    id: 'software-engineer',
    name: 'Software Engineer',
    description:
      'Designs and ships reliable software end-to-end: data models, APIs, UIs, testing, and deployment.',
    category: 'Software Engineering',
    requiredSkills: ['typescript', 'react', 'sql', 'git'],
    importantSkills: ['nodejs', 'postgresql', 'testing', 'cicd', 'system-design'],
    optionalSkills: ['nextjs', 'graphql', 'docker', 'redis', 'aws'],
    educationExpectations: [
      'B.S. in Computer Science or equivalent demonstrated skill',
      'DSA fundamentals consistently screened',
    ],
    typicalProjectEvidence: [
      'A full-stack app with auth, persistence, and tests',
      'Meaningful open-source contributions',
      'A project with CI and production deployment',
    ],
    relatedRoles: ['Full Stack Engineer', 'Product Engineer', 'Backend Engineer'],
    learningSequence: ['git', 'htmlcss', 'typescript', 'react', 'sql', 'nodejs', 'testing', 'cicd', 'system-design'],
  },
  {
    id: 'data-analyst',
    name: 'Data Analyst',
    description:
      'Builds the reporting and metric layer: dashboards, ad-hoc analysis, data quality checks, and stakeholder self-serve.',
    category: 'Data & Analytics',
    requiredSkills: ['sql', 'excel', 'data-viz'],
    importantSkills: ['python', 'tableau', 'statistics'],
    optionalSkills: ['powerbi', 'dbt', 'pandas'],
    educationExpectations: [
      'B.A./B.S. in any quantitative or business field',
      'SQL fluency is the primary screen',
    ],
    typicalProjectEvidence: [
      'A dashboard someone actually uses weekly',
      'A metric definition doc with data-quality checks',
      'An analysis that changed a team’s operating decision',
    ],
    relatedRoles: ['Business Analyst', 'Product Analyst', 'Operations Analyst'],
    learningSequence: ['excel', 'sql', 'data-viz', 'tableau', 'python', 'statistics'],
  },
  {
    id: 'genai-engineer',
    name: 'GenAI / LLM Engineer',
    description:
      'Specializes in generative AI systems: RAG architectures, agent loops, fine-tuning, evaluation, and inference optimization.',
    category: 'AI / ML',
    requiredSkills: ['python', 'llm', 'rag'],
    importantSkills: ['vector-db', 'promptengineering', 'agents', 'langchain', 'fastapi'],
    optionalSkills: ['deeplearning', 'pytorch', 'kubernetes', 'typescript'],
    educationExpectations: [
      'Formal AI degrees less common; demonstrated shipped GenAI systems dominate hiring signals',
      'Deep evals & safety awareness expected',
    ],
    typicalProjectEvidence: [
      'A production RAG system with measured retrieval quality',
      'An agentic workflow with tool calling and guardrails',
      'A fine-tune with before/after eval numbers',
    ],
    relatedRoles: ['LLM Engineer', 'Applied AI Engineer', 'GenAI Solutions Engineer'],
    learningSequence: ['python', 'git', 'llm', 'promptengineering', 'vector-db', 'rag', 'langchain', 'agents', 'fastapi', 'deeplearning'],
  },
];

export function getCareerById(id: string): CareerDefinition | undefined {
  return CAREER_CATALOG.find((c) => c.id === id);
}
