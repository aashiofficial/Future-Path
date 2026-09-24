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
  | 'Data & Analytics'
  | 'Marketing'
  | 'Business & Operations'
  | 'Design';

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
  {
    id: 'digital-marketer',
    name: 'Digital Marketing Specialist',
    description:
      'Owns measurable acquisition channels: SEO, paid search and social, email flows, and funnel analytics that tie spend to revenue.',
    category: 'Marketing',
    requiredSkills: ['seo', 'content-marketing', 'marketing-analytics'],
    importantSkills: ['sem', 'email-marketing', 'social-media-marketing', 'copywriting', 'crm'],
    optionalSkills: ['market-research', 'brand-strategy', 'excel', 'data-analysis', 'experimentation'],
    educationExpectations: [
      'B.A./B.S. in Marketing, Communications, or equivalent practical experience',
      'Certifications (Google Ads, GA4, HubSpot) commonly substitute for formal marketing degrees',
    ],
    typicalProjectEvidence: [
      'A site or campaign with documented organic traffic growth and keyword strategy',
      'An email flow or paid campaign with before/after conversion metrics',
      'A funnel or channel dashboard tracking spend, CAC, and conversion rate',
    ],
    relatedRoles: ['Digital Marketing Specialist', 'Growth Marketing Associate', 'Performance Marketing Analyst'],
    learningSequence: ['marketing-analytics', 'seo', 'content-marketing', 'copywriting', 'email-marketing', 'social-media-marketing', 'sem', 'crm', 'brand-strategy', 'experimentation'],
  },
  {
    id: 'brand-content-strategist',
    name: 'Brand & Content Strategist',
    description:
      'Shapes how a company sounds and what it publishes: positioning, editorial direction, and multi-channel content that builds audience trust.',
    category: 'Marketing',
    requiredSkills: ['copywriting', 'brand-strategy', 'content-marketing'],
    importantSkills: ['social-media-marketing', 'market-research', 'visual-design', 'seo'],
    optionalSkills: ['email-marketing', 'marketing-analytics', 'figma', 'video-editing'],
    educationExpectations: [
      'B.A. in Marketing, English, Journalism, or equivalent portfolio-backed experience',
      'A writing portfolio typically outweighs formal credentials',
    ],
    typicalProjectEvidence: [
      'A content calendar and published series with engagement or ranking outcomes',
      'A brand voice guide or repositioning deck with before/after messaging',
      'Campaign creative (copy + visual direction) shipped across channels',
    ],
    relatedRoles: ['Content Strategist', 'Brand Associate', 'Editorial Marketing Lead'],
    learningSequence: ['copywriting', 'brand-strategy', 'market-research', 'content-marketing', 'social-media-marketing', 'seo', 'visual-design', 'email-marketing', 'marketing-analytics'],
  },
  {
    id: 'product-manager',
    name: 'Product Manager',
    description:
      'Turns customer problems into shipped roadmaps: discovery, prioritization, specs, and cross-functional execution with engineering and design.',
    category: 'Business & Operations',
    requiredSkills: ['product-management', 'business-analysis', 'data-analysis'],
    importantSkills: ['experimentation', 'agile', 'ux-research', 'prototyping', 'sql'],
    optionalSkills: ['financial-modeling', 'project-management', 'figma', 'marketing-analytics'],
    educationExpectations: [
      'B.A./B.S. in any field; business, economics, or CS backgrounds all common',
      'Demonstrated product work (case studies, shipped features, PM certifications) often substitutes for experience titles',
    ],
    typicalProjectEvidence: [
      'A product teardown or PRD with prioritized requirements and success metrics',
      'A case study: problem → research → shipped solution with measured outcome',
      'A retro on a cross-functional project you coordinated end-to-end',
    ],
    relatedRoles: ['Associate Product Manager', 'Product Owner', 'Technical Product Manager'],
    learningSequence: ['business-analysis', 'product-management', 'ux-research', 'data-analysis', 'experimentation', 'agile', 'prototyping', 'sql', 'financial-modeling'],
  },
  {
    id: 'business-ops-analyst',
    name: 'Business Operations Analyst',
    description:
      'Makes the business run better with data: process mapping, reporting, forecasting, and operational improvements across teams.',
    category: 'Business & Operations',
    requiredSkills: ['business-analysis', 'excel', 'operations'],
    importantSkills: ['data-analysis', 'project-management', 'financial-modeling', 'powerbi'],
    optionalSkills: ['sql', 'tableau', 'crm', 'supply-chain', 'statistics'],
    educationExpectations: [
      'B.A./B.S. in Business, Economics, Finance, or related field',
      'Excel/Sheets fluency is assumed; SQL is a strong differentiator',
    ],
    typicalProjectEvidence: [
      'An ops dashboard or model that changed a real decision (budget, staffing, inventory)',
      'A documented process improvement with time/cost savings measured',
      'A financial forecast or scenario model built for a team or club',
    ],
    relatedRoles: ['Business Operations Analyst', 'Strategy & Ops Associate', 'BizOps Analyst'],
    learningSequence: ['excel', 'business-analysis', 'operations', 'data-analysis', 'project-management', 'financial-modeling', 'sql', 'powerbi', 'statistics'],
  },
  {
    id: 'ux-product-designer',
    name: 'UX / Product Designer',
    description:
      'Designs how products feel and flow: research, wireframes, interactive prototypes, and polished UI backed by a strong portfolio.',
    category: 'Design',
    requiredSkills: ['figma', 'wireframing', 'prototyping'],
    importantSkills: ['ux-research', 'visual-design', 'design-systems', 'htmlcss'],
    optionalSkills: ['motion-graphics', 'agile', 'copywriting', 'adobe-cc'],
    educationExpectations: [
      'B.A./B.S. in Design, HCI, or equivalent — portfolios carry more weight than degrees',
      'Bootcamp or self-taught paths are widely accepted with strong case studies',
    ],
    typicalProjectEvidence: [
      'A 2–3 case-study portfolio: problem → research → iterations → shipped design',
      'Usability test findings that changed a real design decision',
      'A component library or design system documented in Figma',
    ],
    relatedRoles: ['Product Designer', 'UX Designer', 'Interaction Designer'],
    learningSequence: ['figma', 'wireframing', 'ux-research', 'prototyping', 'visual-design', 'design-systems', 'htmlcss', 'motion-graphics', 'agile'],
  },
  {
    id: 'brand-visual-designer',
    name: 'Brand & Visual Designer',
    description:
      'Creates the visual identity of brands: logos, campaign graphics, motion assets, and consistent design across every surface.',
    category: 'Design',
    requiredSkills: ['visual-design', 'adobe-cc'],
    importantSkills: ['motion-graphics', 'figma', 'video-editing', 'brand-strategy'],
    optionalSkills: ['design-systems', 'prototyping', 'copywriting', 'social-media-marketing'],
    educationExpectations: [
      'B.A. in Graphic Design or equivalent — the portfolio is the credential',
      'Freelance and agency work count as core experience',
    ],
    typicalProjectEvidence: [
      'A complete brand identity system (logo, palette, type, applications)',
      'Campaign assets shipped across print, social, and web with consistent voice',
      'A motion reel or animated brand assets in actual use',
    ],
    relatedRoles: ['Visual Designer', 'Brand Designer', 'Marketing Designer'],
    learningSequence: ['visual-design', 'adobe-cc', 'figma', 'brand-strategy', 'motion-graphics', 'video-editing', 'design-systems', 'social-media-marketing'],
  },
];

export function getCareerById(id: string): CareerDefinition | undefined {
  return CAREER_CATALOG.find((c) => c.id === id);
}
