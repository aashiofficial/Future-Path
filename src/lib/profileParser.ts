/**
 * Local resume -> CandidateProfile field reconstruction for the AI Career Copilot.
 *
 * This parser turns extracted resume text into candidate-derived fields that
 * update the existing profile. It is intentionally deterministic and heuristic:
 * it does not fabricate identity data; where it is unsure, it falls back to
 * the existing profile values.
 *
 * The output is intended to be merged into the profile via
 * `updateProfile()` in the app context, with user review.
 */

import type { CandidateProfile } from "../types/profile";

export interface ResumeParseResult {
  /**
   * Fields extracted from resume text. When a field cannot be confidently
   * extracted, it falls back to the current profile value.
   */
  updates: Partial<CandidateProfile>;

  /**
   * Raw extraction notes for the user, e.g. what was found and what was not.
   */
  notes: string[];
}

export function parseResumeText(
  text: string,
  currentProfile: CandidateProfile,
): ResumeParseResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      updates: {},
      notes: ["Resume text was empty or could not be extracted."],
    };
  }

  const lines = splitIntoLines(trimmed);
  const lower = trimmed.toLowerCase();
  const lineLower: string[] = lines.map((l) => l.toLowerCase());

  const updates: Partial<CandidateProfile> = {};
  const notes: string[] = [];

  // ---- Identity ----

  const name = extractName(lines, currentProfile.fullName);
  updates.fullName = name.found ? name.value : currentProfile.fullName;
  if (!name.found) notes.push("Could not confidently extract full name.");

  const email = extractEmail(trimmed) ?? "";
  updates.email = email || currentProfile.email;
  if (email) notes.push(`Extracted email: ${email}`);
  else notes.push("No email found in resume.");

  const phone = extractPhone(trimmed) ?? "";
  updates.phone = phone || currentProfile.phone;
  if (phone) notes.push(`Extracted phone: ${phone}`);
  else notes.push("No phone number found in resume.");

  const location = extractLocation(lines, currentProfile.location);
  updates.location = location.found ? location.value : currentProfile.location;
  if (!location.found) notes.push("Could not confidently extract location.");

  // ---- Summary / headline ----

  const summary = extractSummary(trimmed);
  updates.summary = summary || currentProfile.summary;
  if (!summary) notes.push("No summary section detected; kept existing profile summary.");

  const headline = extractHeadline(trimmed, currentProfile.headline);
  updates.headline = headline || currentProfile.headline;
  if (!headline) notes.push("No headline detected; kept existing headline.");

  // ---- Skills ----

  const skills = extractSkills(trimmed);
  if (skills.length > 0) {
    updates.skills = normalizeSkills(skills);
    notes.push(`Extracted ${skills.length} candidate skills from resume text.`);
  } else {
    notes.push("No clear skills list detected; kept existing skills.");
  }

  // ---- Experience ----

  const experience = extractExperience(lines, lineLower);
  if (experience.length > 0) {
    updates.experience = experience;
    notes.push(`Extracted ${experience.length} experience entries from resume text.`);
  } else {
    notes.push("No structured experience entries detected; kept existing experience.");
  }

  // ---- Education ----

  const education = extractEducation(lines, lineLower);
  if (education.length > 0) {
    updates.education = education;
    notes.push(`Extracted ${education.length} education entries from resume text.`);
  } else {
    notes.push("No education entry detected; kept existing education.");
  }

  // ---- Projects ----

  const projects = extractProjects(lines, lineLower);
  if (projects.length > 0) {
    updates.projects = projects;
    notes.push(`Extracted ${projects.length} project entries from resume text.`);
  } else {
    notes.push("No projects section detected; kept existing projects.");
  }

  // ---- Target roles / salary ----

  const targetRoles = extractTargetRoles(trimmed, currentProfile.targetRoles);
  updates.targetRoles = targetRoles.length > 0 ? targetRoles : currentProfile.targetRoles;
  if (targetRoles.length > 0) notes.push("Extracted target roles from resume text.");
  else notes.push("No target roles detected; kept existing target roles.");

  const salaryRange = extractSalaryRange(trimmed);
  updates.expectedSalaryRange = salaryRange || currentProfile.expectedSalaryRange;
  if (salaryRange) notes.push(`Extracted salary range: ${salaryRange}`);
  else notes.push("No salary expectation detected; kept existing range.");

  // NOTE: profileCompleteness is intentionally NOT proposed by the parser.
  // It is derived from the profile after accepted changes in
  // `src/lib/profileCompleteness.ts`, so it can react to individual
  // accept/reject decisions. Parser-absent fields must never delete data.

  return { updates, notes };
}

function splitIntoLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

function extractName(lines: string[], fallback: string): { found: boolean; value: string } {
  for (const line of lines.slice(0, 6)) {
    const candidate = line.replace(/^[#\-*•\s]+/, "").trim();
    if (looksLikeName(candidate)) {
      return { found: true, value: candidate };
    }
  }
  return { found: false, value: fallback };
}

function looksLikeName(text: string): boolean {
  if (text.length < 2) return false;
  // Reject anything with separator/section markers — headlines like
  // "AI Builder & Founder | Generative AI" must never become the name.
  if (/[|&/@+#]|:{2,}/.test(text)) return false;
  // Reject headline/label vocabulary commonly misread as names.
  const headlineWords =
    /\b(builder|founder|engineer|developer|designer|marketer|manager|consultant|analyst|specialist|strategist|freelancer|student|enthusiast|expert|guru|leader|coach|creator|innovator|visionary|resume|curriculum|vitae|profile|portfolio)\b/i;
  if (headlineWords.test(text)) return false;
  const cleaned = text.replace(/[^A-Za-z\-\'\s]/g, "").trim();
  if (cleaned.length < 2) return false;
  const parts = cleaned.split(/\s+/);
  // 2–4 words, each alphabetic (handles "Mary-Jane O'Brien").
  return (
    parts.length >= 2 &&
    parts.length <= 4 &&
    parts.every((p) => p.length >= 2 && /^[A-Za-z\-\']+$/.test(p))
  );
}

function extractEmail(text: string): string | null {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : null;
}

function extractPhone(text: string): string | null {
  const match = text.match(
    /\+?\d[\d\s()\-.]{7,}\d/,
  );
  if (!match) return null;
  const raw = match[0];
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.length < 7) return null;
  return raw;
}

function extractLocation(lines: string[], fallback: string): { found: boolean; value: string } {
  for (const line of lines.slice(0, 8)) {
    const candidate = line.replace(/^[#\-*•\s]+/, "").trim();
    // Strip common labels like "location:", "address:", etc.
    const cleaned = candidate.replace(/^(location|address|city|based\s+in|:\s*)[:\s]*/i, "").trim();
    if (containsLocationPattern(cleaned || candidate)) {
      return { found: true, value: cleaned || candidate };
    }
  }
  return { found: false, value: fallback };
}

function containsLocationPattern(text: string): boolean {
  const lower = text.toLowerCase();
  const cityState = /(,\s*[a-z]{2}\s*\d{5}(-\d{4})?)/;
  const country = /(in\s+[a-z\s]+)/;
  const cityPattern = /[A-Z][a-zA-Z]+,\s*[A-Z][a-zA-Z]+/;
  return cityState.test(text) || country.test(lower) || cityPattern.test(text);
}

function extractSummary(text: string): string | null {
  const sections = extractSections(text, ["summary", "about", "profile", "objective"]);
  if (sections.length === 0) return null;
  return cleanSectionText(sections[0]);
}

function extractHeadline(text: string, fallback: string): string | null {
  const firstLine = text.split(/\r?\n/)[0]?.trim();
  if (!firstLine) return null;
  if (isLikelyTitleLine(firstLine)) return firstLine;
  return fallback ? null : null;
}

function isLikelyTitleLine(line: string): boolean {
  const lower = line.toLowerCase();
  return /(software engineer|data scientist|frontend|backend|full stack|product engineer|devops|ml engineer|ai engineer|researcher|intern)/i.test(lower) && line.length < 120;
}

function extractSections(text: string, keywords: string[]): string[] {
  // The "g" flag is required: without it, exec() always returns the first
  // match and this loop never terminates.
  const regex = new RegExp(
    `\\b(${keywords.join("|")})\\s*[:\\-–—]?\\s*`,
    "gi",
  );
  const chunks: string[] = [];
  let lastIndex = 0;
  let m;
  while ((m = regex.exec(text)) !== null) {
    chunks.push(text.slice(lastIndex, m.index));
    lastIndex = m.index;
  }
  return chunks.filter((c) => c.trim().length > 0);
}

function cleanSectionText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSkills(text: string): string[] {
  const lines = splitIntoLines(text);
  const candidates: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isSkillsListLine(line)) {
      const items = parseCommaList(line);
      candidates.push(...items);
    } else if (isBareSkillsHeader(line)) {
      // Header on its own line ("SKILLS") — the next line(s) hold the list.
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
        const next = lines[j];
        if (isBareSkillsHeader(next) || looksLikeSectionHeader(next)) break;
        candidates.push(...parseCommaList(next));
        if (parseCommaList(next).length > 0) break;
      }
    }
  }

  if (candidates.length === 0) {
    candidates.push(...tokenizeSkillTokens(text));
  }

  return dedupe(candidates);
}

function isSkillsListLine(line: string): boolean {
  const lower = line.toLowerCase();
  const keyword = /(skills|technologies|tech stack|stack|expertise|tools|proficiencies)/i;
  const hasColonList = /:/;
  return keyword.test(lower) && hasColonList.test(line) && line.length < 200;
}

/** A line that is only a skills section header, e.g. "SKILLS" or "Technical Skills". */
function isBareSkillsHeader(line: string): boolean {
  const cleaned = line.replace(/[#\-*•\s:]/g, "").trim();
  if (cleaned.length === 0 || cleaned.length > 40) return false;
  return /^(technical\s+)?(skills|technologies|tech\s+stack|expertise|proficiencies|tools\s*(&\s*technologies)?)$/i.test(
    cleaned
  );
}

function looksLikeSectionHeader(line: string): boolean {
  const cleaned = line.replace(/[#\-*•\s:]/g, "").trim();
  return (
    /^(experience|work\s+experience|education|projects|certifications|summary|objective|profile|contact|achievements|awards|publications|languages|interests|volunteer)$/i.test(
      cleaned
    )
  );
}

function parseCommaList(line: string): string[] {
  return line
    .replace(/(skills|technologies|tech stack|stack|expertise|tools|proficiencies)/gi, "")
    .replace(/^\s*:\s*/, "")
    .split(/[,\n;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function tokenizeSkillTokens(text: string): string[] {
  const likely = new Set<string>();
  const wordRegex = /[A-Za-z][A-Za-z0-9+#\-]*/g;
  const tokens: string[] = [];
  let m;
  while ((m = wordRegex.exec(text)) !== null) {
    tokens.push(m[0]);
  }
  const filtered = tokens.filter((t) => {
    const lower = t.toLowerCase();
    if (STOP_WORDS.has(lower)) return false;
    if (t.length < 3) return false;
    if (/[^A-Za-z]/.test(t)) return true;
    return LIKELY_SKILL_PATTERN.test(lower);
  });
  for (const t of filtered) likely.add(t);
  return Array.from(likely);
}

const STOP_WORDS = new Set([
  "and", "or", "the", "for", "with", "of", "in", "on", "at", "to", "a", "an", "as", "by",
  "is", "are", "was", "were", "be", "been", "from", "that", "this", "these", "those",
]);

const LIKELY_SKILL_PATTERN = /^(?!.*\b(the|and|for|with|from)\b)[a-z]/i;

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function normalizeSkills(names: string[]): CandidateProfile["skills"] {
  return names.map((name) => ({
    name,
    category: inferSkillCategory(name),
    proficiency: "familiar",
    verified: false,
    yearsExperience: 0,
  }));
}

function inferSkillCategory(name: string): CandidateProfile["skills"][number]["category"] {
  const lower = name.toLowerCase();
  if (/react|angular|vue|next|node\.?js|typescript|javascript|frontend|tailwind|html|css|sass|less|jquery/.test(lower))
    return "frontend";
  if (/python|java|c\+\+|c#|dotnet|go|golang|rust|ruby|php|scala|backend|express|fastapi|django|flask|spring|node\.?js|graphql|rest|api/.test(lower))
    return "backend";
  if (/tensorflow|pytorch|keras|llm|openai|anthropic|langchain|rag|embeddings|transformer| nlp|machine learning|deep learning|scikit|huggingface|chatgpt|agents|openai|vector/.test(lower))
    return "ai_ml";
  if (/sql|postgres|mysql|oracle|sqlite|mongodb|redis|cassandra|elasticsearch|prisma|orm|dynamodb|pgvector/.test(lower))
    return "database";
  if (/docker|kubernetes|aws|azure|gcp|terraform|ci\/cd|jenkins|github actions|gitlab|linux|devops|sre|shell|bash|helm|ec2|lambda|cloudformation|argocd|circleci|monitoring|prometheus|grafana|jenkins|ansible|packer/.test(lower))
    return "devops";
  // Marketing
  if (/seo|sem|ppc|google ads|adwords|content market|social media|email market|mailchimp|klaviyo|copywrit|brand|campaign|analytics|ga4|funnel|hubspot|market research|growth/.test(lower))
    return "marketing";
  // Design
  if (/figma|sketch|adobe|photoshop|illustrator|indesign|ux|ui design|user experience|wireframe|prototype|graphic design|visual design|motion|typography|canva|after effects|premiere|design system/.test(lower))
    return "design";
  // Business / Operations
  if (/product management|product owner|roadmap|project management|agile|scrum|business analysis|business development|stakeholder|financial|budget|forecast|sales|negotiation|customer success|account management|operations|supply chain|logistics|hr|recruit|talent|operations research|strategy/.test(lower))
    return "business";
  return "tools";
}

function extractExperience(lines: string[], lineLower: string[]): CandidateProfile["experience"] {
  const entries: CandidateProfile["experience"] = [];
  const startIndices: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (looksLikeExperienceHeader(lines[i], lineLower[i])) {
      startIndices.push(i);
    }
  }

  if (startIndices.length === 0) return entries;

  for (let s = 0; s < startIndices.length; s++) {
    const start = startIndices[s];
    const end = s + 1 < startIndices.length ? startIndices[s + 1] : lines.length;
    const entryLines = lines.slice(start, end);

    const header = entryLines[0];
    const parsedHeader = parseExperienceHeader(header);
    if (!parsedHeader.role) continue;

    const bodyLines = entryLines.slice(1);
    const description = bodyLines.filter((l) => l.length > 5 && !isInlineMeta(l)).slice(0, 6);

    const company = extractCompanyFromHeader(header) ?? "Unknown Company";
    const location = extractLocationFromLines(bodyLines, "") ?? "Remote";
    const dates = parseDatesFromHeader(header);
    const technologies = extractTechnologiesFromLines(bodyLines);

    entries.push({
      id: `exp_${Date.now()}_${s}`,
      role: parsedHeader.role,
      company,
      location,
      startDate: dates.start || "",
      endDate: dates.end || "",
      description,
      technologies,
    });
  }

  return entries;
}

function looksLikeExperienceHeader(line: string, lower: string): boolean {
  if (line.length < 5) return false;

  const hasTitle = /(engineer|developer|manager|intern|lead|principal|senior|junior|associate|analyst|scientist|designer|architect|director|program|product)/i.test(lower);
  const hasDate = DATE_PATTERN.test(line);
  const hasCompany = /bos|inc|llc|corp|co,|ltd|limited|gmbh|technologies|labs|systems|solutions|agency|studio|university|college|lab/i.test(lower);

  return hasTitle || (hasDate && hasCompany);
}

const DATE_PATTERN = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|20\d{2}|19\d{2})\b/gi;

function parseExperienceHeader(header: string): { role?: string } {
  const cleaned = header.replace(/^[#\-*•\s]+/, "").trim();
  const parts = splitHeaderParts(cleaned);
  if (parts.length === 0) return {};
  return { role: parts[0] };
}

function splitHeaderParts(header: string): string[] {
  return header
    .split(/\s{2,}|\t|\|/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

function extractCompanyFromHeader(header: string): string | null {
  const cleaned = header.replace(/^[#\-*•\s]+/, "").trim();
  const companyMatch = cleaned.match(
    /(?:at|@|\bfor\b)?\s*([A-Z][A-Za-z0-9.&+\- ]+?(?:inc|llc|corp|corporation|co|company|ltd|limited|technologies|labs|systems|solutions|gmbh|agency|studio|university|college|lab|group|partners?))/i,
  );
  if (companyMatch) {
    return companyMatch[1].trim();
  }
  return null;
}

function extractLocationFromLines(lines: string[], fallback: string): string | null {
  for (const line of lines) {
    if (containsLocationPattern(line)) {
      return line.trim();
    }
  }
  return null;
}

function parseDatesFromHeader(header: string): { start?: string; end?: string } {
  const cleaned = header.replace(/^[#\-*•\s]+/, "").trim();
  const dateMatches = [...cleaned.matchAll(DATE_PATTERN)];
  const dates: string[] = dateMatches.map((m) => m[0]);
  if (dates.length >= 2) {
    return { start: dates[0], end: dates[1] };
  }
  if (dates.length === 1) {
    return { start: dates[0], end: "Present" };
  }
  return {};
}

function isInlineMeta(line: string): boolean {
  return /^\s*[•\-*]\s/i.test(line) || /^\s*\d+\./.test(line);
}

function extractTechnologiesFromLines(lines: string[]): string[] {
  const techs: string[] = [];
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (/technologies used|tech:|stack:|used |technologies:|built with|tools:/.test(lower)) {
      const items = parseCommaList(line);
      techs.push(...items);
    }
  }
  return dedupe(techs).slice(0, 12);
}

function extractEducation(lines: string[], lineLower: string[]): CandidateProfile["education"] {
  const entries: CandidateProfile["education"] = [];
  const startIndices: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (looksLikeEducationHeader(lines[i], lineLower[i])) {
      startIndices.push(i);
    }
  }

  if (startIndices.length === 0) return entries;

  for (let s = 0; s < startIndices.length; s++) {
    const start = startIndices[s];
    const end = s + 1 < startIndices.length ? startIndices[s + 1] : lines.length;
    const entryLines = lines.slice(start, end);

    const header = entryLines[0];
    const parsedHeader = parseEducationHeader(header);
    const institution = parsedHeader.institution || "Unknown Institution";
    const degree = parsedHeader.degree || "Degree";
    const year = parsedHeader.year || "";

    const coursework: string[] = [];
    for (const line of entryLines.slice(1, 6)) {
      if (line.length > 4 && !isInlineMeta(line)) {
        coursework.push(line);
      }
    }

    entries.push({
      id: `edu_${Date.now()}_${s}`,
      degree,
      institution,
      graduationYear: year,
      gpa: extractGPA(entryLines.join(" ")) || undefined,
      coursework: coursework.slice(0, 8),
    });
  }

  return entries;
}

function looksLikeEducationHeader(line: string, lower: string): boolean {
  if (line.length < 5) return false;
  const hasDegree = /(b\.?s\.?|bachelor|master|m\.?s\.?|ph\.?d|doctorate|associate|degree|diploma|certificate|ms|bs|ba|ma|md|architecture|computer science|engineering|data science|information systems)/i.test(lower);
  if (hasDegree) return true;
  const hasSchool = /(university|college|institute|school|academy|Berkeley|Stanford|MIT|Harvard|Princeton|Yale|Stanford|Georgia Tech|Carnegie)/i.test(lower);
  const hasYear = /(class of|graduated|graduated in|\b20\d{2}\b)/i.test(lower);
  return hasSchool && hasYear;
}

function parseEducationHeader(header: string): { institution?: string; degree?: string; year?: string } {
  const cleaned = header.replace(/^[#\-*•\s]+/, "").trim();
  const parts = splitHeaderParts(cleaned);
  let institution = "";
  let degree = "";
  let year = "";

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (isYearToken(part)) {
      year = part;
    } else if (isLikelyDegreeToken(lower)) {
      degree = part;
    } else if (isLikelyInstitutionToken(lower)) {
      institution = part;
    } else if (!institution) {
      institution = part;
    }
  }

  if (!degree) {
    degree = institution;
    institution = "";
  }

  return { institution, degree, year };
}

function isYearToken(part: string): boolean {
  return /(class of|graduated|graduated in|'2\d|20\d{2}|'19|19\d{2})/i.test(part);
}

function isLikelyDegreeToken(lower: string): boolean {
  return /(b\.?s\.?|bachelor|master|m\.?s\.?|ph\.?d|doctorate|associate|degree|ms|bs|ba|ma|md|architecture|computer science|engineering|data science|information systems)/i.test(lower);
}

function isLikelyInstitutionToken(lower: string): boolean {
  return /(university|college|institute|school|academy|berkeley|stanford|mit|harvard|princeton|yale|georgia tech|carnegie)/i.test(lower);
}

function extractGPA(text: string): string | null {
  const match = text.match(/(\d+\.?\d*)\s*\/\s*(?:4\.0|5\.0|10\.0)/i);
  if (!match) return null;
  return `${match[1]} / ${match[2].trim()}`;
}

function extractProjects(lines: string[], lineLower: string[]): CandidateProfile["projects"] {
  const entries: CandidateProfile["projects"] = [];
  const startIndices: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (looksLikeProjectHeader(lines[i], lineLower[i])) {
      startIndices.push(i);
    }
  }

  if (startIndices.length === 0) return entries;

  for (let s = 0; s < startIndices.length; s++) {
    const start = startIndices[s];
    const end = s + 1 < startIndices.length ? startIndices[s + 1] : lines.length;
    const entryLines = lines.slice(start, end);

    const title = entryLines[0].replace(/^[#\-*•\s]+/, "").trim();
    if (!title) continue;

    const bodyLines = entryLines.slice(1);
    const summaryLines = bodyLines.filter((l) => l.length > 5 && !isInlineMeta(l)).slice(0, 3);
    const summary = summaryLines.join(" ").trim();

    const skills: string[] = [];
    for (const line of bodyLines) {
      if (/skills|technologies|used|built with|stack/.test(line.toLowerCase())) {
        skills.push(...parseCommaList(line));
      }
    }

    const metrics = bodyLines.find((l) => /stars|users|downloads|deploy|uptime|latency|impact|revenue|%/.test(l.toLowerCase()))?.trim() || undefined;

    entries.push({
      id: `proj_${Date.now()}_${s}`,
      title,
      role: "Creator & Maintainer",
      summary: summary || "Project listed on resume.",
      skills: dedupe(skills).slice(0, 10),
      metrics,
      repoUrl: undefined,
      liveUrl: undefined,
    });
  }

  return entries;
}

function looksLikeProjectHeader(line: string, lower: string): boolean {
  const isProjectKeyword = /(project|portfolio|github|open source|repo|repository|built)/i.test(lower);
  const isTitleLike = /[A-Z][a-z]/.test(line) && line.length < 100;
  return isProjectKeyword && isTitleLike;
}

function extractTargetRoles(text: string, fallback: string[]): string[] {
  const lines = splitIntoLines(text);
  const roles: string[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (isTargetRoleCandidate(lower)) {
      const candidate = cleanRoleText(line);
      if (candidate.length > 0) roles.push(candidate);
    }
  }

  return dedupe(roles).length > 0 ? dedupe(roles) : fallback;
}

function isTargetRoleCandidate(lower: string): boolean {
  return /(seeking|targeting|looking for|pursuing|interest|aspiring|goal|aiming| ambitions?|target roles?|desired|next step|next role|career objective)/i.test(lower);
}

function cleanRoleText(line: string): string {
  return line
    .replace(/^(seeking|targeting|looking for|pursuing|interest|aspiring|goal|aiming|target roles?|desired|next step|next role|career objective)/i, "")
    .replace(/^\s*:\s*/, "")
    .replace(/[•\-*]/g, "")
    .trim();
}

function extractSalaryRange(text: string): string | null {
  // First try explicit dollar sign patterns (most reliable)
  const dollarMatch = text.match(/\$\s*\d[\d,]*\s*[-–—]\s*\$?\s*\d[\d,]*/);
  if (dollarMatch) {
    return dollarMatch[0].trim();
  }
  // Then try 'k' patterns like $140k - $180k or 140k - 180k
  const kMatch = text.match(/(?:\$|usd)?\s*(\d{2,})\s*k\s*[-–—]\s*(?:\$)?\s*(\d{2,})\s*k/i);
  if (kMatch) {
    const low = parseInt(kMatch[1], 10) * 1000;
    const high = parseInt(kMatch[2], 10) * 1000;
    return `$${low.toLocaleString()} - $${high.toLocaleString()} USD`;
  }
  // Then try full number patterns like 140,000 - 180,000
  const fullMatch = text.match(/(?:\$|usd)?\s*(\d{2,}[\d,]*)\s*[-–—]\s*(\d{2,}[\d,]*)\s*(?:usd)?/i);
  if (fullMatch) {
    const low = parseInt(fullMatch[1].replace(/,/g, ''), 10);
    const high = parseInt(fullMatch[2].replace(/,/g, ''), 10);
    if (low >= 30000 && high >= low) {
      return `$${fullMatch[1]} - $${fullMatch[2]} USD`;
    }
  }
  const plusK = text.match(/(\d+)\s*\+\s*k/i);
  if (plusK) {
    const low = parseInt(plusK[1], 10) * 1000;
    const rest = text.slice(plusK.index! + plusK[0].length);
    const dash = rest.match(/^\s*-\s*(\d+)\s*\+/);
    const high = dash ? parseInt(dash[1], 10) * 1000 : low + 30000;
    return `$${low.toLocaleString()} - $${high.toLocaleString()} USD`;
  }
  return null;
}
// (estimateCompleteness was removed: completeness is now derived in
// src/lib/profileCompleteness.ts after changes are accepted, not proposed by
// the parser.)
