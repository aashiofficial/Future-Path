/**
 * Deterministic skill normalization.
 *
 * Maps free-form skill strings (from resumes, profiles, or job posts) onto
 * canonical skill ids so comparison across sources is consistent. Pure and
 * synchronous — no AI, no network.
 */

export type CanonicalSkill =
  | 'javascript' | 'typescript' | 'python' | 'java' | 'go' | 'rust' | 'csharp' | 'cpp' | 'sql'
  | 'react' | 'nextjs' | 'vue' | 'angular' | 'tailwind' | 'htmlcss' | 'nodejs' | 'express' | 'graphql' | 'restapi'
  | 'postgresql' | 'mysql' | 'mongodb' | 'redis' | 'sqlite' | 'prisma'
  | 'docker' | 'kubernetes' | 'aws' | 'gcp' | 'azure' | 'terraform' | 'cicd' | 'linux'
  | 'machinelearning' | 'deeplearning' | 'nlp' | 'computervision' | 'llm' | 'rag' | 'promptengineering' | 'agents'
  | 'pytorch' | 'tensorflow' | 'scikitlearn' | 'pandas' | 'numpy' | 'langchain' | 'vector-db'
  | 'fastapi' | 'django' | 'flask' | 'spring'
  | 'git' | 'testing' | 'agile'
  | 'data-analysis' | 'data-viz' | 'excel' | 'tableau' | 'powerbi' | 'spark' | 'airflow' | 'dbt'
  | 'statistics' | 'experimentation'
  | 'system-design' | 'microservices' | 'streaming-data'
  | 'security' | 'auth'
  // --- Marketing ---
  | 'seo' | 'sem' | 'content-marketing' | 'social-media-marketing' | 'email-marketing'
  | 'copywriting' | 'brand-strategy' | 'marketing-analytics' | 'crm' | 'market-research'
  // --- Business / Operations ---
  | 'product-management' | 'project-management' | 'business-analysis' | 'financial-modeling'
  | 'sales' | 'negotiation' | 'customer-success' | 'operations' | 'supply-chain' | 'hr'
  // --- Design ---
  | 'figma' | 'ux-research' | 'wireframing' | 'prototyping' | 'visual-design' | 'design-systems'
  | 'motion-graphics' | 'video-editing' | 'adobe-cc'
  | 'other';

export interface SkillAliasEntry {
  canonical: CanonicalSkill;
  /** Display name shown in the UI. */
  display: string;
  /** Lowercase alias strings recognized as this skill. Matched as whole tokens. */
  aliases: string[];
}

/** Canonical skill registry. Order does not matter for lookup correctness. */
export const SKILL_ALIASES: SkillAliasEntry[] = [
  { canonical: 'javascript', display: 'JavaScript', aliases: ['javascript', 'js', 'es6', 'ecmascript'] },
  { canonical: 'typescript', display: 'TypeScript', aliases: ['typescript', 'ts'] },
  { canonical: 'python', display: 'Python', aliases: ['python', 'py'] },
  { canonical: 'java', display: 'Java', aliases: ['java'] },
  { canonical: 'go', display: 'Go', aliases: ['go', 'golang'] },
  { canonical: 'rust', display: 'Rust', aliases: ['rust'] },
  { canonical: 'csharp', display: 'C#', aliases: ['c#', 'csharp', '.net', 'dotnet'] },
  { canonical: 'cpp', display: 'C++', aliases: ['c++', 'cpp'] },
  { canonical: 'sql', display: 'SQL', aliases: ['sql'] },
  { canonical: 'react', display: 'React', aliases: ['react', 'react.js', 'reactjs'] },
  { canonical: 'nextjs', display: 'Next.js', aliases: ['next.js', 'nextjs', 'next'] },
  { canonical: 'vue', display: 'Vue', aliases: ['vue', 'vue.js', 'vuejs'] },
  { canonical: 'angular', display: 'Angular', aliases: ['angular'] },
  { canonical: 'tailwind', display: 'Tailwind CSS', aliases: ['tailwind', 'tailwind css', 'tailwindcss'] },
  { canonical: 'htmlcss', display: 'HTML/CSS', aliases: ['html', 'css', 'html/css', 'sass', 'less'] },
  { canonical: 'nodejs', display: 'Node.js', aliases: ['node', 'node.js', 'nodejs', 'node.js / express'] },
  { canonical: 'express', display: 'Express', aliases: ['express', 'express.js'] },
  { canonical: 'graphql', display: 'GraphQL', aliases: ['graphql', 'apollo'] },
  { canonical: 'restapi', display: 'REST APIs', aliases: ['rest', 'rest api', 'rest apis', 'restful'] },
  { canonical: 'postgresql', display: 'PostgreSQL', aliases: ['postgresql', 'postgres', 'psql', 'pgvector'] },
  { canonical: 'mysql', display: 'MySQL', aliases: ['mysql'] },
  { canonical: 'mongodb', display: 'MongoDB', aliases: ['mongodb', 'mongo'] },
  { canonical: 'redis', display: 'Redis', aliases: ['redis'] },
  { canonical: 'sqlite', display: 'SQLite', aliases: ['sqlite'] },
  { canonical: 'prisma', display: 'Prisma', aliases: ['prisma'] },
  { canonical: 'docker', display: 'Docker', aliases: ['docker', 'containerization', 'containers'] },
  { canonical: 'kubernetes', display: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { canonical: 'aws', display: 'AWS', aliases: ['aws', 'amazon web services', 'lambda', 's3', 'ec2'] },
  { canonical: 'gcp', display: 'GCP', aliases: ['gcp', 'google cloud'] },
  { canonical: 'azure', display: 'Azure', aliases: ['azure'] },
  { canonical: 'terraform', display: 'Terraform', aliases: ['terraform'] },
  { canonical: 'cicd', display: 'CI/CD', aliases: ['ci/cd', 'cicd', 'ci-cd', 'github actions', 'gitlab ci', 'jenkins'] },
  { canonical: 'linux', display: 'Linux', aliases: ['linux', 'bash', 'shell'] },
  { canonical: 'machinelearning', display: 'Machine Learning', aliases: ['machine learning', 'ml'] },
  { canonical: 'deeplearning', display: 'Deep Learning', aliases: ['deep learning', 'neural networks'] },
  { canonical: 'nlp', display: 'NLP', aliases: ['nlp', 'natural language processing'] },
  { canonical: 'computervision', display: 'Computer Vision', aliases: ['computer vision', 'cv'] },
  { canonical: 'llm', display: 'LLMs', aliases: ['llm', 'llms', 'large language model', 'large language models', 'gpt', 'openai', 'anthropic', 'claude'] },
  { canonical: 'rag', display: 'RAG', aliases: ['rag', 'retrieval augmented generation', 'retrieval-augmented generation'] },
  { canonical: 'promptengineering', display: 'Prompt Engineering', aliases: ['prompt engineering', 'prompting'] },
  { canonical: 'agents', display: 'AI Agents', aliases: ['agents', 'agentic', 'ai agents', 'tool calling', 'function calling'] },
  { canonical: 'pytorch', display: 'PyTorch', aliases: ['pytorch', 'torch'] },
  { canonical: 'tensorflow', display: 'TensorFlow', aliases: ['tensorflow', 'keras'] },
  { canonical: 'scikitlearn', display: 'scikit-learn', aliases: ['scikit-learn', 'sklearn', 'scikit learn'] },
  { canonical: 'pandas', display: 'pandas', aliases: ['pandas'] },
  { canonical: 'numpy', display: 'NumPy', aliases: ['numpy'] },
  { canonical: 'langchain', display: 'LangChain', aliases: ['langchain', 'llamaindex', 'llama index'] },
  { canonical: 'vector-db', display: 'Vector Databases', aliases: ['vector db', 'vector database', 'vector databases', 'vector dbs', 'pinecone', 'weaviate', 'chroma', 'pgvector', 'faiss'] },
  { canonical: 'fastapi', display: 'FastAPI', aliases: ['fastapi'] },
  { canonical: 'django', display: 'Django', aliases: ['django'] },
  { canonical: 'flask', display: 'Flask', aliases: ['flask'] },
  { canonical: 'spring', display: 'Spring', aliases: ['spring', 'spring boot'] },
  { canonical: 'git', display: 'Git', aliases: ['git', 'github', 'gitlab', 'version control'] },
  { canonical: 'testing', display: 'Testing', aliases: ['testing', 'jest', 'pytest', 'playwright', 'vitest', 'cypress', 'unit testing', 'e2e testing'] },
  { canonical: 'agile', display: 'Agile', aliases: ['agile', 'scrum'] },
  { canonical: 'data-analysis', display: 'Data Analysis', aliases: ['data analysis', 'analytics', 'eda'] },
  { canonical: 'data-viz', display: 'Data Visualization', aliases: ['data visualization', 'chart.js', 'd3', 'plotly', 'matplotlib', 'seaborn'] },
  { canonical: 'excel', display: 'Excel', aliases: ['excel', 'spreadsheets'] },
  { canonical: 'tableau', display: 'Tableau', aliases: ['tableau'] },
  { canonical: 'powerbi', display: 'Power BI', aliases: ['power bi', 'powerbi'] },
  { canonical: 'spark', display: 'Spark', aliases: ['spark', 'pyspark', 'apache spark'] },
  { canonical: 'airflow', display: 'Airflow', aliases: ['airflow', 'apache airflow'] },
  { canonical: 'dbt', display: 'dbt', aliases: ['dbt'] },
  { canonical: 'statistics', display: 'Statistics', aliases: ['statistics', 'stats', 'probability', 'statistical modeling'] },
  { canonical: 'experimentation', display: 'A/B Testing', aliases: ['a/b testing', 'ab testing', 'experimentation'] },
  { canonical: 'system-design', display: 'System Design', aliases: ['system design', 'distributed systems', 'scalability'] },
  { canonical: 'microservices', display: 'Microservices', aliases: ['microservices'] },
  { canonical: 'streaming-data', display: 'Event Streaming', aliases: ['kafka', 'event streaming', 'stream processing', 'rabbitmq'] },
  { canonical: 'security', display: 'Security', aliases: ['security', 'cybersecurity', 'appsec', 'infosec', 'owasp', 'penetration testing', 'vulnerability analysis'] },
  { canonical: 'auth', display: 'Authentication', aliases: ['authentication', 'authorization', 'oauth', 'oauth2', 'jwt', 'rbac', 'sso', 'saml', 'oidc'] },
  // --- Marketing ---
  { canonical: 'seo', display: 'SEO', aliases: ['seo', 'search engine optimization', 'on-page seo', 'off-page seo', 'link building', 'keyword research', 'ahrefs', 'semrush', 'google search console'] },
  { canonical: 'sem', display: 'Paid Ads (SEM)', aliases: ['sem', 'search engine marketing', 'ppc', 'google ads', 'adwords', 'paid media', 'paid search', 'paid social', 'meta ads', 'facebook ads', 'display ads'] },
  { canonical: 'content-marketing', display: 'Content Marketing', aliases: ['content marketing', 'content strategy', 'content creation', 'blogging', 'editorial', 'content calendar'] },
  { canonical: 'social-media-marketing', display: 'Social Media Marketing', aliases: ['social media marketing', 'social media', 'smm', 'community management', 'instagram marketing', 'tiktok marketing', 'linkedin marketing', 'influencer marketing'] },
  { canonical: 'email-marketing', display: 'Email Marketing', aliases: ['email marketing', 'mailchimp', 'klaviyo', 'sendgrid', 'newsletter', 'drip campaigns', 'email automation'] },
  { canonical: 'copywriting', display: 'Copywriting', aliases: ['copywriting', 'copywriting', 'ad copy', 'sales copy', 'landing page copy', 'brand voice', 'storytelling'] },
  { canonical: 'brand-strategy', display: 'Brand Strategy', aliases: ['brand strategy', 'branding', 'brand management', 'positioning', 'brand identity', 'rebranding'] },
  { canonical: 'marketing-analytics', display: 'Marketing Analytics', aliases: ['marketing analytics', 'ga4', 'google analytics', 'web analytics', 'conversion rate optimization', 'cro', 'funnel analytics', 'attribution', 'marketing roi', 'kpi tracking', 'hubspot analytics'] },
  { canonical: 'crm', display: 'CRM & Marketing Tools', aliases: ['crm', 'hubspot', 'salesforce', 'customer relationship management', 'zoho', 'pipedrive', 'marketo', 'lead generation', 'marketing automation'] },
  { canonical: 'market-research', display: 'Market Research', aliases: ['market research', 'competitor analysis', 'competitive analysis', 'market sizing', 'customer research', 'survey design', 'focus groups'] },
  // --- Business / Operations ---
  { canonical: 'product-management', display: 'Product Management', aliases: ['product management', 'product strategy', 'roadmapping', 'product roadmap', 'product discovery', 'prd', 'product requirements', 'jira product'] },
  { canonical: 'project-management', display: 'Project Management', aliases: ['project management', 'pmp', 'asana', 'trello', 'notion project', 'gantt', 'waterfall', 'program management', 'stakeholder management'] },
  { canonical: 'business-analysis', display: 'Business Analysis', aliases: ['business analysis', 'business analytics', 'requirements gathering', 'process mapping', 'swot', 'business case', 'kpi reporting'] },
  { canonical: 'financial-modeling', display: 'Financial Modeling', aliases: ['financial modeling', 'financial analysis', 'forecasting', 'budgeting', 'p&l', 'valuation', 'dcf', 'accounting', 'quickbooks'] },
  { canonical: 'sales', display: 'Sales', aliases: ['sales', 'b2b sales', 'b2c sales', 'inside sales', 'outside sales', 'sales pipeline', 'cold outreach', 'closing', 'quota', 'upselling'] },
  { canonical: 'negotiation', display: 'Negotiation', aliases: ['negotiation', 'contract negotiation', 'vendor management', 'partnerships', 'business development'] },
  { canonical: 'customer-success', display: 'Customer Success', aliases: ['customer success', 'account management', 'client relations', 'customer support', 'customer retention', 'churn reduction', 'zendesk', 'intercom'] },
  { canonical: 'operations', display: 'Operations', aliases: ['operations', 'business operations', 'bizops', 'process improvement', 'lean', 'six sigma', 'sop', 'vendor coordination'] },
  { canonical: 'supply-chain', display: 'Supply Chain', aliases: ['supply chain', 'logistics', 'inventory management', 'procurement', 'fulfillment', 'warehouse management'] },
  { canonical: 'hr', display: 'HR & People Ops', aliases: ['hr', 'human resources', 'people operations', 'recruiting', 'talent acquisition', 'onboarding', 'performance management', 'employee engagement'] },
  // --- Design ---
  { canonical: 'figma', display: 'Figma', aliases: ['figma', 'sketch app', 'adobe xd', 'invision'] },
  { canonical: 'ux-research', display: 'UX Research', aliases: ['ux research', 'user research', 'usability testing', 'user interviews', 'user testing', 'persona development', 'journey mapping', 'customer journeys'] },
  { canonical: 'wireframing', display: 'Wireframing', aliases: ['wireframing', 'wireframes', 'lo-fi design', 'low fidelity', 'information architecture', 'user flows'] },
  { canonical: 'prototyping', display: 'Prototyping', aliases: ['prototyping', 'interactive prototypes', 'high fidelity', 'clickable prototypes', 'framer', 'proto pie'] },
  { canonical: 'visual-design', display: 'Visual Design', aliases: ['visual design', 'graphic design', 'typography', 'color theory', 'layout design', 'illustration', 'icon design', 'photoshop', 'illustrator', 'canva'] },
  { canonical: 'design-systems', display: 'Design Systems', aliases: ['design systems', 'component libraries', 'style guides', 'design tokens', 'accessibility design', 'wcag'] },
  { canonical: 'motion-graphics', display: 'Motion Graphics', aliases: ['motion graphics', 'after effects', 'animation', 'motion design', 'lottie'] },
  { canonical: 'video-editing', display: 'Video Editing', aliases: ['video editing', 'premiere pro', 'final cut', 'davinci resolve', 'video production', 'capcut'] },
  { canonical: 'adobe-cc', display: 'Adobe Creative Cloud', aliases: ['adobe cc', 'adobe creative cloud', 'creative suite', 'adobe creative suite', 'indesign', 'lightroom', 'acrobat'] },
];

/** Lowercase alias -> canonical id. Built once at module load. */
const ALIAS_INDEX: Map<string, CanonicalSkill> = (() => {
  const map = new Map<string, CanonicalSkill>();
  for (const entry of SKILL_ALIASES) {
    for (const alias of entry.aliases) {
      // First writer wins; aliases are curated to avoid collisions.
      if (!map.has(alias)) map.set(alias, entry.canonical);
    }
  }
  return map;
})();

/** Canonical id -> display name. */
const DISPLAY: Map<CanonicalSkill, string> = new Map(
  SKILL_ALIASES.map((e) => [e.canonical, e.display])
);

/** Strip separators and lowercase a raw skill string. */
export function cleanSkillToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[()./,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolve a raw skill string to its canonical skill id.
 * Handles exact alias matches, compound "A / B" names (each side tried),
 * and prefix matching for names like "React / Next.js".
 * Returns null when the string is unrecognized — never fabricates a skill.
 */
export function normalizeSkill(raw: string): CanonicalSkill | null {
  const cleaned = cleanSkillToken(raw);
  if (!cleaned) return null;

  // Whole-string alias hit.
  const direct = ALIAS_INDEX.get(cleaned);
  if (direct) return direct;

  // Compound names like "React / Next.js", "Node.js / Express", "PostgreSQL & Prisma".
  const parts = cleaned.split(/\s*[/&+]\s*|\s+and\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    for (const part of parts) {
      const resolved = ALIAS_INDEX.get(part);
      if (resolved) return resolved;
    }
  }

  // Trailing/leading qualifier trims, e.g. "kubernetes / distributed systems".
  for (const part of parts) {
    const words = part.split(' ');
    if (words.length > 1) {
      for (let take = words.length - 1; take >= 1; take--) {
        const candidate = words.slice(0, take).join(' ');
        const resolved = ALIAS_INDEX.get(candidate);
        if (resolved) return resolved;
      }
    }
  }

  return null;
}

/** Canonical display name for a skill id. */
export function skillDisplayName(id: CanonicalSkill): string {
  return DISPLAY.get(id) ?? id;
}

/**
 * Normalize a list of raw skill strings into a deduplicated set of canonical
 * ids. Unrecognized skills are ignored (never fabricated).
 */
export function normalizeSkillList(rawSkills: string[]): Set<CanonicalSkill> {
  const set = new Set<CanonicalSkill>();
  for (const raw of rawSkills) {
    const id = normalizeSkill(raw);
    if (id) set.add(id);
  }
  return set;
}

/**
 * Collect every canonical skill demonstrated anywhere on the profile:
 * skills list, experience technologies, project skills, and (as a weak
 * signal) headline/summary text mentions of known skills.
 */
export function profileSkillSet(profile: {
  skills: { name: string }[];
  experience: { technologies: string[] }[];
  projects: { skills: string[] }[];
  headline?: string;
  summary?: string;
}): Set<CanonicalSkill> {
  const set = new Set<CanonicalSkill>();

  for (const s of profile.skills) {
    const id = normalizeSkill(s.name);
    if (id) set.add(id);
  }
  for (const exp of profile.experience) {
    for (const tech of exp.technologies) {
      const id = normalizeSkill(tech);
      if (id) set.add(id);
    }
  }
  for (const proj of profile.projects) {
    for (const sk of proj.skills) {
      const id = normalizeSkill(sk);
      if (id) set.add(id);
    }
  }

  // Weak textual signal from headline/summary so self-taught skills mentioned
  // in prose count only when no stronger evidence exists elsewhere.
  const prose = `${profile.headline ?? ''} ${profile.summary ?? ''}`.toLowerCase();
  for (const [alias, canonical] of ALIAS_INDEX) {
    if (canonical === 'other') continue;
    const pattern = new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
    if (pattern.test(prose)) set.add(canonical);
  }

  return set;
}
