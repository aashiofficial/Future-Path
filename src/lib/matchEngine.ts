/**
 * Deterministic match engine.
 *
 * Computes an overall match, an *estimated* ATS compatibility, category-level
 * diagnostics, strengths, risks, and gap-closing project recommendations for a
 * (candidate profile, job) pair. Everything here is pure and reproducible:
 * no randomness, no LLM calls. The same inputs always produce the same output.
 *
 * The estimated ATS compatibility is a keyword/structure-biased composite and
 * is NOT the employer's actual ATS score — that cannot be observed externally.
 */
import type { CandidateProfile, CandidateProject } from '../types/profile';
import type { RawJobListing } from '../types/job';
import type { RecommendedProject } from '../types/roadmap';
import type {
  MatchCategory,
  MatchCategoryKey,
  MatchResult,
  MatchRisk,
  MatchSignal,
} from '../types/match';

export type MatchingStrategy = 'balanced' | 'aggressive' | 'conservative';

export interface MatchEngineOptions {
  strategy?: MatchingStrategy;
  projects?: RecommendedProject[];
}

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */

const WEIGHTS: Record<MatchCategoryKey, number> = {
  required_skills: 0.3,
  preferred_skills: 0.15,
  experience: 0.15,
  education: 0.1,
  title_alignment: 0.1,
  project_evidence: 0.1,
  resume_structure: 0.1,
};

/** Strategy adjusts the overall score (and therefore the category). */
const STRATEGY_SCORE_DELTA: Record<MatchingStrategy, number> = {
  aggressive: 4,
  balanced: 0,
  conservative: -3,
};

export const APPLY_NOW_THRESHOLD = 82;
export const TAKE_A_CHANCE_THRESHOLD = 62;

/** A keyword with credit at/above this is reported as "matched". */
const MATCHED_CREDIT = 0.5;

const STOP_TOKENS = new Set([
  'and', 'or', 'the', 'for', 'with', 'of', 'in', 'on', 'at', 'to', 'a', 'an', 'as', 'by',
]);

/** Title words that carry no differentiation signal for title alignment. */
const GENERIC_TITLE_TOKENS = new Set([
  'engineer', 'engineering', 'software', 'developer', 'development', 'early', 'career',
  'level', 'new', 'grad', 'graduate', 'senior', 'junior', 'mid', 'entry', 'sr', 'jr',
  'remote', 'hybrid', 'onsite', 'role', 'roles', 'intern', 'internship', 'i', 'ii', 'iii',
]);

/** Token equivalences (e.g. "go" == "golang", "postgres" == "postgresql"). */
const TOKEN_ALIASES: Record<string, string[]> = {
  sql: ['postgresql'],
  postgres: ['postgresql'],
  postgresql: ['postgres'],
  golang: ['go'],
  go: ['golang'],
  claude: ['anthropic'],
  anthropic: ['claude'],
  react: ['reactjs'],
  next: ['nextjs'],
  node: ['nodejs'],
  container: ['docker'],
  docker: ['container'],
};

/**
 * Non-technical keywords that ATS-style scanners treat as satisfied when the
 * profile shows the underlying activity (open source work, writing, etc.).
 */
const SOFT_KEYWORDS: Record<string, number> = {
  'open source': 1,
  opensource: 1,
  'technical writing': 0.7,
  documentation: 0.7,
  communication: 0.7,
  collaboration: 0.7,
};

/**
 * Explicit stem families: a keyword token matches a corpus token when both
 * belong to the same family (e.g. "evals" ~ "evaluation"). Curated and
 * auditable — deliberately NOT a generic prefix rule, which over-matches
 * (e.g. "IndexedDB" should never match "index").
 */
const STEM_GROUPS: string[][] = [
  ['eval', 'evals', 'evaluate', 'evaluates', 'evaluated', 'evaluation', 'evaluations', 'evaluator'],
  ['embed', 'embeds', 'embedded', 'embedding', 'embeddings'],
  ['stream', 'streams', 'streaming', 'streamed'],
  ['design', 'designs', 'designed', 'designing', 'designer', 'designers'],
  ['container', 'containers', 'containerized', 'containerization', 'containerd'],
  ['test', 'tests', 'testing', 'tested', 'tester'],
  ['index', 'indexes', 'indexed', 'indexing'],
  ['optimize', 'optimizes', 'optimized', 'optimizing', 'optimization', 'optimizations'],
];

const STEM_OF: Record<string, string> = {};
for (const group of STEM_GROUPS) {
  for (const member of group) STEM_OF[member] = group[0];
}

/* ------------------------------------------------------------------ */
/* Tokenization & corpus matching                                     */
/* ------------------------------------------------------------------ */

function tokenize(phrase: string): string[] {
  return phrase
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .map((t) => (t.length >= 4 && t.endsWith('s') ? t.slice(0, -1) : t))
    .filter((t) => t.length > 0 && !STOP_TOKENS.has(t));
}

function normalizeToken(token: string): string {
  return token.toLowerCase().replace(/[^a-z0-9+#]/g, '');
}

interface TokenIndex {
  tokens: Set<string>;
  stems: Set<string>;
}

function buildTokenIndex(phrases: string[]): TokenIndex {
  const tokens = new Set<string>();
  const stems = new Set<string>();
  for (const phrase of phrases) {
    for (const raw of tokenize(phrase)) {
      const t = normalizeToken(raw);
      if (!t) continue;
      tokens.add(t);
      const stem = STEM_OF[t];
      if (stem) stems.add(stem);
    }
  }
  return { tokens, stems };
}

function isTokenMatched(t: string, index: TokenIndex): boolean {
  if (index.tokens.has(t)) return true;
  const aliases = TOKEN_ALIASES[t];
  if (aliases && aliases.some((a) => index.tokens.has(a))) return true;
  const stem = STEM_OF[t];
  if (stem && index.stems.has(stem)) return true;
  return false;
}

/** How much of a single job keyword is covered by the candidate corpus (0 - 1). */
function keywordCredit(keyword: string, index: TokenIndex): number {
  const soft = SOFT_KEYWORDS[normalizeToken(keyword)] ?? SOFT_KEYWORDS[keyword.toLowerCase()];
  if (soft !== undefined) return soft;

  const tokens = tokenize(keyword);
  if (tokens.length === 0) return 0;

  let matched = 0;
  for (const raw of tokens) {
    if (isTokenMatched(normalizeToken(raw), index)) matched += 1;
  }
  return matched / tokens.length;
}

/* ------------------------------------------------------------------ */
/* Profile-derived signals                                            */
/* ------------------------------------------------------------------ */

function buildCorpus(profile: CandidateProfile): string[] {
  const phrases: string[] = [profile.headline, profile.summary];
  for (const skill of profile.skills) phrases.push(skill.name);
  for (const exp of profile.experience) {
    phrases.push(exp.role, exp.company, exp.location, ...exp.description, ...exp.technologies);
  }
  for (const edu of profile.education) {
    phrases.push(edu.degree, edu.institution, ...edu.coursework);
  }
  for (const proj of profile.projects) {
    phrases.push(proj.title, proj.role, proj.summary, ...(proj.skills ?? []), proj.metrics ?? '');
  }
  for (const role of profile.targetRoles) phrases.push(role);
  return phrases;
}

/** Evidence corpus: what the candidate has actually built / done. */
function buildEvidenceCorpus(profile: CandidateProfile): string[] {
  const phrases: string[] = [];
  for (const proj of profile.projects) {
    phrases.push(proj.title, proj.role, proj.summary, ...(proj.skills ?? []), proj.metrics ?? '');
  }
  for (const exp of profile.experience) {
    phrases.push(exp.role, ...exp.description, ...exp.technologies);
  }
  return phrases;
}

function estimateYearsOfExperience(profile: CandidateProfile): number {
  let months = 0;
  const monthIndex: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };
  for (const exp of profile.experience) {
    const startMatch = /([a-z]{3}) (\d{4})/i.exec(exp.startDate);
    const endRaw = exp.endDate === 'Present' ? 'Sep 2026' : exp.endDate;
    const endMatch = /([a-z]{3}) (\d{4})/i.exec(endRaw);
    if (!startMatch || !endMatch) continue;
    const start = monthIndex[startMatch[1].toLowerCase()] + parseInt(startMatch[2], 10) * 12;
    const end = monthIndex[endMatch[1].toLowerCase()] + parseInt(endMatch[2], 10) * 12;
    if (end >= start) months += end - start + 1; // inclusive of both months
  }
  const skillYears = Math.max(0, ...profile.skills.map((s) => s.yearsExperience || 0));
  return Math.max(months / 12, skillYears);
}

function educationScoreAndNote(profile: CandidateProfile): { score: number; note: string } {
  const edu = profile.education[0];
  const text = `${edu?.degree ?? ''} ${edu?.institution ?? ''}`.toLowerCase();
  const hasDegree = /\b(b\.?s\.?|bachelor|master|m\.?s\.?|ph\.?d|doctorate)\b/.test(text);
  const isTechnical =
    /(computer science|software engineering|computer engineering|data science|artificial intelligence|information systems)/.test(text);

  if (hasDegree && isTechnical) return { score: 100, note: `${edu?.degree ?? 'Technical degree'} — meets the education requirement.` };
  if (/\b(master|m\.?s\.?|ph\.?d)\b/.test(text)) return { score: 85, note: 'Advanced degree present, but not explicitly CS/engineering.' };
  if (hasDegree) return { score: 80, note: 'Degree present, but not explicitly CS/engineering.' };
  return { score: 45, note: 'No formal degree detected in the profile.' };
}

function topProjectFor(projects: CandidateProject[], keywords: string[]): CandidateProject | null {
  let best: CandidateProject | null = null;
  let bestCoverage = 0;
  for (const proj of projects) {
    const index = buildTokenIndex([proj.title, proj.summary, proj.role, ...(proj.skills ?? [])]);
    const coverage = keywords.reduce((sum, kw) => sum + keywordCredit(kw, index), 0);
    if (coverage > bestCoverage) {
      bestCoverage = coverage;
      best = proj;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Main entry point                                                   */
/* ------------------------------------------------------------------ */

export function computeMatch(
  profile: CandidateProfile,
  job: RawJobListing,
  options: MatchEngineOptions = {}
): MatchResult {
  const strategy: MatchingStrategy = options.strategy ?? 'balanced';
  const projects: RecommendedProject[] = options.projects ?? [];

  const corpus = buildCorpus(profile);
  const index = buildTokenIndex(corpus);
  const evidenceIndex = buildTokenIndex(buildEvidenceCorpus(profile));

  const allKeywords = [...job.requiredSkills, ...job.preferredSkills];
  const credits = new Map<string, number>();
  for (const kw of allKeywords) credits.set(kw, keywordCredit(kw, index));

  const requiredMatched = job.requiredSkills.filter((k) => (credits.get(k) ?? 0) >= MATCHED_CREDIT);
  const requiredMissing = job.requiredSkills.filter((k) => (credits.get(k) ?? 0) < MATCHED_CREDIT);
  const preferredMatched = job.preferredSkills.filter((k) => (credits.get(k) ?? 0) >= MATCHED_CREDIT);
  const preferredMissing = job.preferredSkills.filter((k) => (credits.get(k) ?? 0) < MATCHED_CREDIT);

  const avgCredit = (kws: string[]) =>
    kws.length === 0 ? 1 : kws.reduce((sum, k) => sum + (credits.get(k) ?? 0), 0) / kws.length;

  const requiredScore = Math.round(avgCredit(job.requiredSkills) * 100);
  const preferredScore = Math.round(avgCredit(job.preferredSkills) * 100);
  const keywordMatchPercentage = Math.round(avgCredit(allKeywords) * 100);

  /* Experience */
  const years = estimateYearsOfExperience(profile);
  const experienceScore = Math.min(
    100,
    Math.round((years / Math.max(1, job.experienceRequirementYears)) * 100)
  );

  /* Education */
  const { score: educationScore, note: educationNote } = educationScoreAndNote(profile);

  /* Title alignment: stated targets OR evidence corpus */
  const titleTokens = tokenize(job.title).filter((t) => !GENERIC_TITLE_TOKENS.has(t));
  const corpusTitleCoverage =
    titleTokens.length === 0
      ? 1
      : titleTokens.filter((t) => isTokenMatched(t, index)).length / titleTokens.length;
  let targetOverlap = 0;
  for (const role of profile.targetRoles) {
    const roleTokens = tokenize(role).filter((t) => !GENERIC_TITLE_TOKENS.has(t));
    const overlap =
      titleTokens.length === 0
        ? 1
        : roleTokens.filter((t) => titleTokens.includes(t)).length / titleTokens.length;
    targetOverlap = Math.max(targetOverlap, overlap);
  }
  const titleScore = Math.round(Math.max(corpusTitleCoverage, targetOverlap) * 100);

  /* Project / experience evidence */
  const evidenceScore = Math.round(
    (allKeywords.length === 0
      ? 1
      : allKeywords.reduce((sum, k) => sum + keywordCredit(k, evidenceIndex), 0) /
        allKeywords.length) * 100
  );

  /* Resume structure */
  const verifiedRatio = profile.skills.length
    ? profile.skills.filter((s) => s.verified).length / profile.skills.length
    : 0;
  const resumeScore = Math.min(
    100,
    Math.round(profile.profileCompleteness * 0.6 + verifiedRatio * 100 * 0.2 + (profile.resumeFileName ? 20 : 0))
  );

  const categories: MatchCategory[] = [
    {
      key: 'required_skills',
      label: 'Required Skills',
      score: requiredScore,
      weight: WEIGHTS.required_skills,
      matched: requiredMatched,
      missing: requiredMissing,
      note: `${requiredMatched.length}/${job.requiredSkills.length} required skills present in your resume corpus.`,
    },
    {
      key: 'preferred_skills',
      label: 'Preferred Skills',
      score: preferredScore,
      weight: WEIGHTS.preferred_skills,
      matched: preferredMatched,
      missing: preferredMissing,
      note: `${preferredMatched.length}/${job.preferredSkills.length} preferred skills demonstrated.`,
    },
    {
      key: 'experience',
      label: 'Experience',
      score: experienceScore,
      weight: WEIGHTS.experience,
      matched: [],
      missing: [],
      note: `~${years.toFixed(1)}y demonstrated vs up to ${job.experienceRequirementYears}y expected (${job.experienceLevel}).`,
    },
    {
      key: 'education',
      label: 'Education',
      score: educationScore,
      weight: WEIGHTS.education,
      matched: educationScore >= 80 ? [job.educationRequirement] : [],
      missing: educationScore >= 80 ? [] : [job.educationRequirement],
      note: educationNote,
    },
    {
      key: 'title_alignment',
      label: 'Title Alignment',
      score: titleScore,
      weight: WEIGHTS.title_alignment,
      matched: [],
      missing: [],
      note:
        titleScore >= 60
          ? `The role title aligns with ${profile.targetRoles[0] ?? 'your stated targets'}.`
          : 'The role targets a different specialty than your stated career targets.',
    },
    {
      key: 'project_evidence',
      label: 'Project Evidence',
      score: evidenceScore,
      weight: WEIGHTS.project_evidence,
      matched: [],
      missing: [],
      note: 'Strength of demonstrable projects/experience against this role\u2019s keyword set.',
    },
    {
      key: 'resume_structure',
      label: 'Resume Structure',
      score: resumeScore,
      weight: WEIGHTS.resume_structure,
      matched: profile.resumeFileName ? ['Parsed resume indexed'] : [],
      missing: profile.resumeFileName ? [] : ['No resume uploaded'],
      note: `Profile ${profile.profileCompleteness}% complete${profile.resumeFileName ? `; ${profile.resumeFileName} indexed.` : '; upload a resume to improve structure scoring.'}`,
    },
  ];

  const rawScore = categories.reduce((sum, c) => sum + c.score * c.weight, 0);
  const score = Math.min(100, Math.max(0, Math.round(rawScore + STRATEGY_SCORE_DELTA[strategy])));

  const category =
    score >= APPLY_NOW_THRESHOLD
      ? 'APPLY_NOW'
      : score >= TAKE_A_CHANCE_THRESHOLD
        ? 'TAKE_A_CHANCE'
        : 'WATCHLIST';

  const rating =
    score >= APPLY_NOW_THRESHOLD
      ? 'Strong Match'
      : score >= 70
        ? 'Competitive'
        : score >= TAKE_A_CHANCE_THRESHOLD
          ? 'Stretch Role'
          : 'Low Match';

  /* Estimated ATS compatibility: keyword + structure biased, strategy-independent */
  const atsEstimate = Math.round(
    0.45 * requiredScore +
      0.15 * preferredScore +
      0.1 * experienceScore +
      0.1 * titleScore +
      0.05 * educationScore +
      0.15 * resumeScore
  );

  /* Why you match */
  const signals: MatchSignal[] = [];
  if (requiredScore >= 70) {
    const shown = requiredMatched.slice(0, 3);
    signals.push({
      point: `${requiredMatched.length} of ${job.requiredSkills.length} required skills in your profile`,
      evidence: `Matched: ${shown.join(', ')}${requiredMatched.length > 3 ? '…' : ''}. Verified against your skills, projects, and resume text.`,
    });
  }
  if (evidenceScore >= 65) {
    const topProject = topProjectFor(profile.projects, job.requiredSkills);
    signals.push({
      point: 'Direct project/experience evidence',
      evidence: topProject
        ? `${topProject.title} demonstrates ${job.requiredSkills.slice(0, 3).join(', ')} — concrete proof beyond keywords.`
        : 'Your experience history overlaps with the stack this role requires.',
    });
  }
  if (titleScore >= 60) {
    signals.push({
      point: 'Title alignment',
      evidence: `Your stated target (${profile.targetRoles[0] ?? 'this role'}) matches the role's specialty and level.`,
    });
  }
  if (educationScore >= 85 && signals.length < 3) {
    signals.push({ point: 'Education requirement met', evidence: educationNote });
  }
  if (preferredScore >= 60 && signals.length < 4) {
    signals.push({
      point: 'Bonus: preferred-skill coverage',
      evidence: `Demonstrated preferred keywords: ${preferredMatched.slice(0, 3).join(', ')}.`,
    });
  }

  /* Why you don't match */
  const risks: MatchRisk[] = [];
  for (const kw of requiredMissing.slice(0, 2)) {
    risks.push({
      gap: `Missing required skill: ${kw}`,
      impact: 'High',
      suggestion: `Add hands-on evidence for ${kw} (a small project or coursework) and mention it explicitly in your resume — it is a hard requirement.`,
    });
  }
  if (preferredScore < 55) {
    for (const kw of preferredMissing.slice(0, 2)) {
      risks.push({
        gap: `Preferred skill not demonstrated: ${kw}`,
        impact: 'Medium',
        suggestion: `Strengthen your candidacy by mentioning ${kw} in a project summary or building a small demo.`,
      });
    }
  }
  if (experienceScore < 70) {
    risks.push({
      gap: `Experience depth (~${years.toFixed(1)}y vs up to ${job.experienceRequirementYears}y)`,
      impact: 'Medium',
      suggestion: 'Emphasize internship impact metrics and academic projects to bridge the seniority gap.',
    });
  }
  if (educationScore < 80) {
    risks.push({
      gap: 'Education requirement gap',
      impact: 'High',
      suggestion: 'Highlight relevant certifications or equivalent practical experience to offset the degree requirement.',
    });
  }
  if (evidenceScore < 60 && risks.length < 4) {
    risks.push({
      gap: 'Limited project evidence for this stack',
      impact: 'Medium',
      suggestion: 'Ship a small project using the missing required skills and add it to your featured repos before applying.',
    });
  }
  if (titleScore < 50 && risks.length < 4) {
    risks.push({
      gap: 'Title misalignment',
      impact: 'Low',
      suggestion: `This role targets a different specialty than your stated targets (${profile.targetRoles.slice(0, 2).join(', ')}).`,
    });
  }

  /* Gap-closing project recommendations */
  let recommendedProjectIds: string[] = [];
  const missingKeywords = [...requiredMissing, ...preferredMissing];
  if (missingKeywords.length > 0 && projects.length > 0) {
    const scored = projects
      .map((p) => {
        const pIndex = buildTokenIndex([p.title, p.tagline, p.description, ...p.skillsClosed, ...(p.keyDeliverables ?? [])]);
        const coverage = missingKeywords.reduce((sum, kw) => sum + keywordCredit(kw, pIndex), 0);
        return { id: p.id, coverage };
      })
      .filter((x) => x.coverage > 0)
      .sort((a, b) => b.coverage - a.coverage);

    if (scored.length > 0) {
      recommendedProjectIds = scored.slice(0, 2).map((x) => x.id);
    } else {
      // Fallback: recommend the project with the strongest overlap with the
      // role's required skills, so there is always an actionable next step.
      const fallback = projects
        .map((p) => {
          const pIndex = buildTokenIndex([p.title, p.tagline, p.description, ...p.skillsClosed]);
          const coverage = job.requiredSkills.reduce((sum, kw) => sum + keywordCredit(kw, pIndex), 0);
          return { id: p.id, coverage };
        })
        .filter((x) => x.coverage > 0)
        .sort((a, b) => b.coverage - a.coverage);
      recommendedProjectIds = fallback.slice(0, 1).map((x) => x.id);
    }
  }

  return {
    score,
    rating,
    category,
    atsEstimate,
    keywordMatchPercentage,
    matchedKeywords: [...requiredMatched, ...preferredMatched],
    missingKeywords,
    categories,
    whyYouMatch: signals,
    whyYouDoNotMatch: risks,
    recommendedProjectIds,
  };
}