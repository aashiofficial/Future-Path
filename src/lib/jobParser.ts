/**
 * Deterministic job-description parser.
 *
 * Turns raw pasted job-description text into a structured Job. Heuristic and
 * conservative: fields it cannot confidently determine stay empty/null and are
 * listed in `unparsedFields`. It NEVER fabricates requirements.
 *
 * No AI, no I/O — pure text in, Job out (plus an id assigned by the caller or
 * auto-generated here).
 */
import type { Job, EmploymentType, JobDescriptionInput } from '../types/jobIntel';
import { cleanSkillToken } from './skillNormalization.ts';

/* ------------------------------------------------------------------ */
/* Section detection                                                  */
/* ------------------------------------------------------------------ */

type SectionKind =
  | 'requirements'      // hard requirements
  | 'preferred'         // nice-to-haves
  | 'responsibilities'
  | 'education'
  | 'experience'
  | 'benefits'          // ignored for skill extraction
  | 'other';

const SECTION_PATTERNS: { kind: SectionKind; pattern: RegExp }[] = [
  // Hard requirement sections
  { kind: 'requirements', pattern: /^(required\s+qualifications?|requirements?|must[- ]have(\s+requirements?)?|min(imum|imal)\s+qualifications?|basic\s+qualifications?|what\s+you.?ll\s+need|what\s+we.?re\s+looking\s+for|you\s+(have|bring))\s*$/i },
  { kind: 'preferred', pattern: /^(preferred\s+qualifications?|nice[- ]to[- ]have(\s+skills?)?|good[- ]to[- ]have|bonus\s+(points?|qualifications?|skills?)|plus(es)?|desirable|preferred(\s+skills?)?|bonus\s+if)\s*$/i },
  { kind: 'responsibilities', pattern: /^(responsibilities|what\s+you.?ll\s+do|your\s+role|the\s+role|day[- ]to[- ]day|duties|what\s+you\s+will\s+be\s+doing|about\s+the\s+(job|role))\s*$/i },
  { kind: 'education', pattern: /^(education(\s*(&|and)\s*qualifications?)?|academic\s+qualifications?)\s*$/i },
  { kind: 'experience', pattern: /^(work\s+)?experience(\s+(requirements?|required))?\s*$/i },
  { kind: 'benefits', pattern: /^(benefits|perks|what\s+we\s+offer|compensation|salary(\s+range)?|our\s+offer|why\s+join(\s+us)?|equal\s+opportunity(\s+(employer|statement))?|eeo)\s*$/i },
];

function classifyHeading(line: string): SectionKind | null {
  // A bulleted/numbered line is content, never a heading.
  if (/^\s*([•\-*·–—]|\d+[.)])\s+/.test(line)) return null;

  const cleaned = line
    .replace(/^[#\s]+/, '')
    .replace(/[:\-–—]\s*$/, '')
    .trim();
  if (!cleaned || cleaned.length > 60) return null;
  // A heading is a short line that ends without a sentence period.
  if (/[.!?]$/.test(cleaned) && !/:$/.test(cleaned)) return null;
  // Patterns are full-line anchored so content like "Experience with Docker"
  // can never be mistaken for an "Experience" heading.
  for (const { kind, pattern } of SECTION_PATTERNS) {
    if (pattern.test(cleaned)) return kind;
  }
  return null;
}

export interface ParsedSection {
  kind: SectionKind;
  heading: string;
  lines: string[];
}

/**
 * Split a job description into labeled sections. Text before any recognized
 * heading lands in an implicit 'other' overview section.
 */
export function splitIntoSections(text: string): ParsedSection[] {
  const lines = text.split(/\r?\n/);
  const sections: ParsedSection[] = [];
  let current: ParsedSection = { kind: 'other', heading: '(overview)', lines: [] };

  for (const line of lines) {
    const kind = classifyHeading(line);
    if (kind) {
      if (current.lines.length > 0 || current.kind !== 'other') sections.push(current);
      current = { kind, heading: line.trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.length > 0 || current.kind !== 'other') sections.push(current);
  return sections;
}

/* ------------------------------------------------------------------ */
/* Bullet/skill extraction                                            */
/* ------------------------------------------------------------------ */

/** Split a section body into bullet-ish items. */
function extractItems(lines: string[]): string[] {
  const items: string[] = [];
  let carry = '';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const isBullet = /^[•\-*·–—]\s+/.test(line) || /^\d+[.)]\s+/.test(line);
    const text = line.replace(/^[•\-*·–—]\s+/, '').replace(/^\d+[.)]\s+/, '').trim();

    if (isBullet) {
      if (carry) items.push(carry);
      carry = text;
    } else if (line.endsWith(':')) {
      if (carry) items.push(carry);
      carry = '';
    } else if (carry) {
      // Continuation of the previous bullet (wrapped line).
      carry = `${carry} ${text}`;
    } else if (text.includes(',')) {
      // Comma-separated run without bullets — split into items.
      for (const part of text.split(/,|\band\b/i)) {
        const p = part.trim();
        if (p.length >= 2) items.push(p);
      }
    } else if (text.length >= 2) {
      items.push(text);
    }
  }
  if (carry) items.push(carry);
  return items;
}

const SKILL_NOISE = new Set([
  'experience', 'skills', 'knowledge', 'understanding', 'ability', 'strong', 'excellent',
  'good', 'plus', 'familiarity', 'proficiency', 'proficient', 'years', 'year', 'working',
  'the', 'and', 'or', 'with', 'of', 'in', 'to', 'a', 'an', 'for', 'on', 'at', 'as', 'by',
  'equivalent', 'similar', 'role', 'work', 'working', 'related', 'field', 'area', 'degree',
  'bachelors', 'master', 'masters', 'phd', 'candidates', 'you', 'your', 'we', 'our', 'us',
  'it', 'is', 'are', 'be', 'will', 'have', 'has', 'had', 'do', 'does', 'must', 'should',
  'can', 'could', 'may', 'might', 'other', 'others', 'etc', 'e', 'g', 'ie', 'eg',
]);

/**
 * Acronyms too generic to treat as skills when they appear standalone.
 * (Skills like "SQL" or "NLP" resolve through the alias registry first and
 * never reach this check.)
 */
const GENERIC_ACRONYMS = new Set(['api', 'apis', 'ui', 'ux', 'ai', 'ml', 'saas', 'paas', 'qa', 'hr', 'pr', 'seo', 'okr', 'kpi', 'ci', 'cd']);

/** Pull skill-ish tokens out of a requirements/preferred section item. */
function extractSkillFromItem(item: string): string[] {
  const found: string[] = [];
  const lowered = item.toLowerCase();

  // 1. Known skills via the curated alias registry (longest aliases first).
  for (const [alias, display] of KNOWN_SKILL_DISPLAY) {
    const pattern = new RegExp(`(^|[^a-z0-9+#])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9+#]|$)`, 'i');
    if (pattern.test(lowered)) found.push(display);
  }

  // 2. Uncatalogued proper-noun-ish tech names. Conservative: a capitalized
  // word only counts mid-sentence (sentence-initial capitals are usually
  // prose), symbols/digits always count, and pure numbers never do.
  const words = item.split(/[\s,;/()–—]+/);
  for (let wi = 0; wi < words.length; wi++) {
    const w = words[wi];
    const cleaned = w.replace(/[^A-Za-z0-9.#+]/g, '');
    if (cleaned.length < 2 || cleaned.length > 25) continue;
    if (!/[A-Za-z]/.test(cleaned)) continue; // skip "3+", "2024"
    const lower = cleanSkillToken(cleaned);
    if (SKILL_NOISE.has(lower)) continue;
    if (GENERIC_ACRONYMS.has(lower)) continue;
    // Skip tokens the alias registry already covers (avoid duplicates).
    if (normalizeSkill(cleaned)) continue;

    const hasSymbolOrDigit = /[#+\d]/.test(cleaned) || /^[a-z]/.test(cleaned) && /\./.test(cleaned);
    const isAllCaps = /^[A-Z0-9+#]{2,}$/.test(cleaned);
    const isMidSentenceCapitalized = /^[A-Z]/.test(cleaned) && wi > 0 && !isCommonProseWord(lower);
    if (hasSymbolOrDigit || isAllCaps || isMidSentenceCapitalized) {
      found.push(cleaned);
    }
  }

  return found;
}

/** Items that describe education, not skills — never skill-mine them. */
const EDUCATION_ITEM_PATTERN = /\b(bachelor|master|b\.?s\.?|m\.?s\.?|ph\.?d|doctorate|degree|university|college|equivalent)\b/i;

/** Capitalized words that are ordinary prose, not tech proper nouns. */
const COMMON_PROSE_WORDS = new Set([
  'the', 'this', 'that', 'these', 'those', 'we', 'our', 'you', 'your', 'they', 'their',
  'it', 'its', 'if', 'when', 'while', 'as', 'at', 'by', 'in', 'on', 'of', 'to', 'with',
  'a', 'an', 'and', 'or', 'but', 'for', 'from', 'not', 'all', 'any', 'each', 'both',
  'about', 'across', 'after', 'before', 'during', 'through', 'under', 'over', 'between',
  'strong', 'excellent', 'good', 'great', 'deep', 'solid', 'proven', 'relevant', 'prior',
  'experience', 'knowledge', 'understanding', 'familiarity', 'proficiency', 'skills',
  'ability', 'able', 'must', 'should', 'will', 'would', 'can', 'could', 'may', 'might',
  'candidates', 'candidate', 'applicant', 'applicants', 'team', 'teams', 'company', 'role',
  'work', 'working', 'years', 'year', 'plus', 'computer', 'science', 'field', 'related',
  'benefits', 'salary', 'location', 'requirements', 'responsibilities', 'qualifications',
  'opportunity', 'opportunities', 'environment', 'solutions', 'services', 'products',
  'customers', 'customer', 'users', 'user', 'data', 'design', 'build', 'building',
]);

function isCommonProseWord(lower: string): boolean {
  return COMMON_PROSE_WORDS.has(lower);
}

/**
 * Curated alias → display mapping for skill recognition inside free text.
 * Sourced from the shared normalization layer's registry to avoid duplication.
 */
import { SKILL_ALIASES, normalizeSkill } from './skillNormalization.ts';
const KNOWN_SKILL_DISPLAY: [string, string][] = (() => {
  const pairs: [string, string][] = [];
  for (const entry of SKILL_ALIASES) {
    for (const alias of entry.aliases) {
      // Prefer multi-char aliases; skip single letters like "r".
      if (alias.length >= 2) pairs.push([alias, entry.display]);
    }
  }
  // Sort longest-first so "machine learning" wins over "ml" fragments.
  return pairs.sort((a, b) => b[0].length - a[0].length);
})();

function extractSkillsFromLines(lines: string[]): string[] {
  const skills: string[] = [];
  for (const item of extractItems(lines)) {
    skills.push(...extractSkillFromItem(item));
  }
  return dedupePreserveOrder(skills);
}

function dedupePreserveOrder(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!seen.has(key) && item.trim().length > 0) {
      seen.add(key);
      out.push(item.trim());
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Header metadata: title, company, location, employment type         */
/* ------------------------------------------------------------------ */

const EMPLOYMENT_TYPES: { type: EmploymentType; pattern: RegExp }[] = [
  { type: 'Full-time', pattern: /\bfull[- ]?time\b/i },
  { type: 'Part-time', pattern: /\bpart[- ]?time\b/i },
  { type: 'Contract', pattern: /\bcontract(or)?\b|\bc2c\b|\bw2\b/i },
  { type: 'Internship', pattern: /\bintern(ship)?\b/i },
];

function extractEmploymentType(text: string): EmploymentType {
  for (const { type, pattern } of EMPLOYMENT_TYPES) {
    if (pattern.test(text)) return type;
  }
  return 'Unknown';
}

function extractLocation(text: string): string {
  // "Location: X" line, or a City, ST / City, Country pattern near the top.
  const labeled = text.match(/^\s*location\s*[:\-–—]\s*(.+)$/im);
  if (labeled) return labeled[1].trim().replace(/\s*\((?:remote|hybrid|onsite)\)\s*/i, '').trim().slice(0, 80);

  const head = text.split(/\r?\n/).slice(0, 12).join('\n');
  const cityState = head.match(/\b([A-Z][a-zA-Z.\-]+(?:\s[A-Z][a-zA-Z.\-]+)*),\s*(?:([A-Z]{2})|([A-Z][a-zA-Z]+))(?:\s*\d{5})?\b/);
  if (cityState) return `${cityState[1]}, ${cityState[2] ?? cityState[3]}`;

  if (/\bremote\b/i.test(head)) return 'Remote';
  return '';
}

function extractTitleAndCompany(text: string, lines: string[]): { title: string; company: string } {
  // Explicit labels win.
  const titleLabel = text.match(/^\s*(?:job\s+)?title\s*[:\-–—]\s*(.+)$/im);
  const companyLabel = text.match(/^\s*company\s*[:\-–—]\s*(.+)$/im);

  let title = titleLabel ? titleLabel[1].trim().slice(0, 90) : '';
  let company = companyLabel ? companyLabel[1].trim().slice(0, 90) : '';

  if (!title) {
    // First non-empty line that looks like a title (contains a role word, no
    // sentence punctuation, reasonable length).
    for (const line of lines.slice(0, 8)) {
      const candidate = line.replace(/^[#*\-•\s]+/, '').trim();
      if (!candidate || candidate.length > 90) continue;
      if (/[.!?,]$/.test(candidate)) continue;
      if (/\b(engineer|developer|designer|scientist|analyst|manager|architect|consultant|specialist|associate|intern|lead|programmer)\b/i.test(candidate)) {
        title = candidate;
        break;
      }
    }
  }

  if (!company) {
    // "at <Company>" in the title line, or a Company-suffixed line near the top.
    const atMatch = title.match(/\bat\s+([A-Z][\w.&+\- ]{1,40})$/);
    // "Role — Company" / "Role - Company" / "Role | Company" header form.
    const sepMatch = title.match(/\s[–—|-]\s*([A-Z][\w.&+\- ]{1,40})\s*$/);
    if (atMatch) {
      company = atMatch[1].trim();
      title = title.replace(/\s+at\s+.*$/, '').trim();
    } else if (sepMatch) {
      company = sepMatch[1].trim();
      title = title.replace(/\s[–—|-]\s*.*$/, '').trim();
    } else {
      // Company-suffixed line near the top. If that line also carries a
      // separator ("Role — Company Inc"), split it instead of swallowing
      // the whole line as the company.
      let matched = false;
      for (const line of lines.slice(0, 10)) {
        const candidate = line.replace(/^[#*\-•\s]+/, '').trim();
        if (!/\b(inc|llc|corp|ltd|gmbh|labs|technologies|systems)\b\.?$/i.test(candidate) || candidate.length > 60) continue;
        const split = candidate.match(/^(.{3,60}?)\s[–—|-]\s+(.+)$/);
        if (split) {
          company = split[2].trim();
          if (!title) title = split[1].trim();
        } else {
          company = candidate;
        }
        matched = true;
        break;
      }
      // Separator header without a company suffix ("Role — Company") where
      // the title loop found nothing (no recognized role keyword).
      if (!matched && !title) {
        for (const line of lines.slice(0, 5)) {
          const candidate = line.replace(/^[#*\-•\s]+/, '').trim();
          const split = candidate.match(/^(.{3,60}?)\s[–—|-]\s+([A-Z][\w.&+\- ]{1,40})$/);
          if (split) {
            title = split[1].trim();
            company = split[2].trim();
            break;
          }
        }
      }
    }
  }

  return { title, company };
}

function extractMinimumExperience(text: string): number | null {
  // "3+ years", "at least 3 years", "minimum 3 years", "2-4 years"
  const plus = text.match(/(\d+)\s*\+?\s*(?:-\s*(\d+)\s*)?(?:\+\s*)?years?\b/i);
  if (plus) {
    const low = parseInt(plus[1], 10);
    if (low >= 0 && low <= 15) return low;
  }
  const atLeast = text.match(/(?:at least|minimum of|min\.?)\s+(\d+)\s+years?/i);
  if (atLeast) {
    const low = parseInt(atLeast[1], 10);
    if (low >= 0 && low <= 15) return low;
  }
  return null;
}

function extractEducation(text: string): { required: string; preferred: string } {
  // Prefer the sentence from a Requirements-style section for clean capture.
  const sections = splitIntoSections(text);
  const reqBody = sections
    .filter((s) => s.kind === 'requirements' || s.kind === 'education')
    .map((s) => s.lines.join(' '))
    .join(' ');
  const searchIn = reqBody.length > 20 ? reqBody : text;

  const requiredMatch = searchIn.match(
    /(?:\b(?:bachelor|master|doctorate)(?:'s)?,?\b|\bb\.?s\.?c?\.?|\bm\.?s\.?c?\.?|\bph\.?d\.?)[^\n.;]{0,60}(?:degree)?\s*(?:in|from)?\s*[A-Za-z][A-Za-z\s,&-]{0,50}?/i
  );
  const required = requiredMatch
    ? requiredMatch[0].trim().replace(/\s+/g, ' ').replace(/[,;]$/, '')
    : '';

  const preferredSection = sections.find((s) => s.kind === 'preferred');
  let preferred = '';
  if (preferredSection) {
    const body = preferredSection.lines.join(' ');
    const m = body.match(/(?:\b(?:bachelor|master)(?:'s)?\b|\bb\.?s\.?|\bm\.?s\.?|\bph\.?d|\bdegree\b)[^.]{0,80}/i);
    if (m) preferred = m[0].trim().replace(/\s+/g, ' ');
  }
  return { required, preferred };
}

/* ------------------------------------------------------------------ */
/* Keywords                                                           */
/* ------------------------------------------------------------------ */

function extractKeywords(text: string, knownSkills: string[]): string[] {
  // Keywords = known skills found anywhere + repeated meaningful terms.
  const kw = new Set(knownSkills.map((s) => s.toLowerCase()));

  const freq = new Map<string, number>();
  const words = text.toLowerCase().match(/\b[a-z][a-z0-9.+#-]{2,20}\b/g) ?? [];
  for (const w of words) {
    if (SKILL_NOISE.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  // Terms appearing 3+ times are likely thematically central.
  for (const [word, count] of freq) {
    if (count >= 3 && word.length >= 4) kw.add(word);
  }
  return Array.from(kw).slice(0, 30);
}

/* ------------------------------------------------------------------ */
/* Main entry                                                         */
/* ------------------------------------------------------------------ */

let jobSeq = 0;

export function parseJobDescription(input: JobDescriptionInput): Job {
  const text = input.description.trim();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const sections = splitIntoSections(text);

  const reqSection = sections.filter((s) => s.kind === 'requirements');
  const prefSection = sections.filter((s) => s.kind === 'preferred');
  const respSection = sections.filter((s) => s.kind === 'responsibilities');

  const requiredSkills = dedupePreserveOrder(
    reqSection.flatMap((s) => extractSkillsFromLines(s.lines))
  );
  const preferredSkills = dedupePreserveOrder(
    prefSection.flatMap((s) => extractSkillsFromLines(s.lines))
  ).filter((s) => !requiredSkills.some((r) => r.toLowerCase() === s.toLowerCase()));

  const responsibilities = dedupePreserveOrder(
    respSection.flatMap((s) => extractItems(s.lines))
  ).filter((r) => r.length > 8).slice(0, 10);

  const { title: parsedTitle, company: parsedCompany } = extractTitleAndCompany(text, lines);
  const location = extractLocation(text);
  const employmentType = extractEmploymentType(text);
  const education = extractEducation(text);
  const minimumExperience = extractMinimumExperience(text);

  // Experience section without any explicit years count is still useful info;
  // minimumExperience stays null when nothing numeric was found.
  const allSkills = [...requiredSkills, ...preferredSkills];
  const requiredKeywords = extractKeywords(text, allSkills);

  // Track what we could NOT determine, for honest UI feedback.
  const unparsedFields: string[] = [];
  if (!parsedTitle) unparsedFields.push('title');
  if (!parsedCompany) unparsedFields.push('company');
  if (!location) unparsedFields.push('location');
  if (employmentType === 'Unknown') unparsedFields.push('employmentType');
  if (!education.required) unparsedFields.push('requiredEducation');
  if (minimumExperience === null) unparsedFields.push('minimumExperience');
  if (requiredSkills.length === 0) unparsedFields.push('requiredSkills');
  if (responsibilities.length === 0) unparsedFields.push('responsibilities');

  return {
    id: `job_parsed_${Date.now().toString(36)}_${jobSeq++}`,
    title: input.title?.trim() || parsedTitle || 'Untitled Role',
    company: input.company?.trim() || parsedCompany || '',
    location: input.location?.trim() || location,
    employmentType,
    description: text,
    requiredSkills,
    preferredSkills,
    requiredEducation: education.required,
    preferredEducation: education.preferred,
    minimumExperience,
    preferredExperience: null,
    requiredKeywords,
    responsibilities,
    source: 'pasted',
    sourceUrl: '',
    rawText: text,
    unparsedFields,
  };
}
