/**
 * Deterministic candidate ↔ job matching for parsed job descriptions.
 *
 * Complements (does not replace) the existing matchEngine.ts, which scores
 * structured mock listings. This module works on the Job model produced by
 * jobParser.ts and reuses the shared skill-normalization layer — no alias
 * logic is duplicated.
 *
 * Pure: same profile + job in, same result out. No AI, no I/O.
 */
import type { CandidateProfile } from '../types/profile';
import type { Job, JobMatchResult, JobMatchCategory, JobRecommendation } from '../types/jobIntel';
import {
  normalizeSkill,
  profileSkillSet,
  skillDisplayName,
  type CanonicalSkill,
} from './skillNormalization.ts';

/* ------------------------------------------------------------------ */
/* Skill matching                                                     */
/* ------------------------------------------------------------------ */

export const REQUIRED_SKILL_WEIGHT = 0.55;
export const PREFERRED_SKILL_WEIGHT = 0.2;
export const EXPERIENCE_WEIGHT = 0.1;
export const EDUCATION_WEIGHT = 0.1;
export const TITLE_WEIGHT = 0.05;

/** Split a raw skill string into the canonical ids it references. */
function skillToCanonical(raw: string): CanonicalSkill | null {
  return normalizeSkill(raw);
}

export function partitionSkills(
  jobSkills: string[],
  demonstrated: Set<CanonicalSkill>,
): { matched: string[]; missing: string[] } {
  const matched: string[] = [];
  const missing: string[] = [];
  for (const skill of jobSkills) {
    const id = skillToCanonical(skill);
    if (id && demonstrated.has(id)) {
      matched.push(skill);
    } else if (!id) {
      // Unknown-to-catalog skill: fall back to substring check over the raw
      // profile skill names, but never fabricate a match.
      const lowered = skill.toLowerCase();
      const rawHit = demonstrated.size >= 0 && RAW_PROFILE_SKILLS.get(lowered) === true;
      if (rawHit) matched.push(skill);
      else missing.push(skill);
    } else {
      missing.push(skill);
    }
  }
  return { matched, missing };
}

/** Populated by analyzeJobMatch so partition can honor raw names. */
const RAW_PROFILE_SKILLS = new Map<string, boolean>();

/* ------------------------------------------------------------------ */
/* Experience / education / title / evidence                          */
/* ------------------------------------------------------------------ */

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
    if (end >= start) months += end - start + 1;
  }
  const skillYears = Math.max(0, ...profile.skills.map((s) => s.yearsExperience || 0));
  return Math.max(months / 12, skillYears);
}

function educationAnalysis(profile: CandidateProfile, job: Job): { score: number; note: string; met: boolean } {
  const degreeText = `${job.requiredEducation} ${job.description}`.toLowerCase();

  const requiresDegree = /\b(bachelor|b\.?s\.?|master|m\.?s\.?|ph\.?d|doctorate|degree)\b/.test(degreeText);
  if (!requiresDegree) {
    return { score: 100, note: 'No explicit degree requirement detected in the job description.', met: true };
  }

  const edu = profile.education[0];
  const profileText = `${edu?.degree ?? ''} ${edu?.institution ?? ''}`.toLowerCase();
  const hasBachelors = /\b(b\.?s\.?|bachelor|b\.?a\.?)\b/.test(profileText);
  const hasMasters = /\b(master|m\.?s\.?|ph\.?d|doctorate)\b/.test(profileText);

  const jobWantsMasters = /\b(master|m\.?s\.?|ph\.?d|doctorate)\b/.test(job.requiredEducation.toLowerCase());

  if (jobWantsMasters && hasMasters) return { score: 100, note: 'You hold an advanced degree; the requirement is met.', met: true };
  if (jobWantsMasters && !hasMasters && hasBachelors) {
    return { score: 55, note: 'The role prefers an advanced degree; you hold a bachelor\u2019s.', met: false };
  }
  if (hasBachelors || hasMasters) {
    return { score: 95, note: `Your ${edu?.degree ?? 'degree'} satisfies the stated education requirement.`, met: true };
  }
  return { score: 35, note: 'The job states a degree requirement; no degree detected on your profile.', met: false };
}

function experienceAnalysis(profile: CandidateProfile, job: Job): { score: number; note: string; met: boolean } {
  if (job.minimumExperience === null) {
    return { score: 85, note: 'No explicit years-of-experience requirement detected.', met: true };
  }
  const years = estimateYearsOfExperience(profile);
  const required = job.minimumExperience;
  if (years >= required) {
    return { score: 100, note: `~${years.toFixed(1)}y demonstrated meets the ${required}y+ requirement.`, met: true };
  }
  const ratio = required === 0 ? 1 : years / required;
  const score = Math.round(Math.min(90, ratio * 85));
  return {
    score,
    note: `~${years.toFixed(1)}y demonstrated vs ${required}y+ required.`,
    met: false,
  };
}

function titleAlignment(profile: CandidateProfile, job: Job): { score: number; note: string } {
  const GENERIC = new Set(['engineer', 'engineering', 'software', 'developer', 'senior', 'junior', 'mid', 'entry', 'level', 'the', 'and', 'of', 'i', 'ii', 'iii']);
  const jobTokens = job.title.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !GENERIC.has(t));

  let bestOverlap = 0;
  let bestTarget = '';
  for (const role of profile.targetRoles) {
    const roleTokens = role.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !GENERIC.has(t));
    if (jobTokens.length === 0) { bestOverlap = 1; break; }
    const overlap = jobTokens.filter((t) => roleTokens.includes(t)).length / jobTokens.length;
    if (overlap > bestOverlap) { bestOverlap = overlap; bestTarget = role; }
  }

  // Also check headline as a signal.
  const headlineTokens = profile.headline.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !GENERIC.has(t));
  const headlineOverlap = jobTokens.length === 0 ? 1 : jobTokens.filter((t) => headlineTokens.includes(t)).length / jobTokens.length;

  const score = Math.round(Math.max(bestOverlap, headlineOverlap) * 100);
  return {
    score,
    note: bestTarget
      ? `Aligns with your stated target "${bestTarget}".`
      : headlineOverlap > 0.4
      ? 'Your headline covers this role\u2019s specialty.'
      : 'No strong overlap with your stated targets or headline.',
  };
}

function projectEvidence(profile: CandidateProfile, jobSkills: string[]): { score: number; note: string; bestProject: string | null } {
  if (profile.projects.length === 0) {
    return { score: 0, note: 'No projects on your profile to evidence this stack.', bestProject: null };
  }
  const demonstrated = profileSkillSet(profile);
  let best = 0;
  let bestTitle: string | null = null;
  for (const proj of profile.projects) {
    const projSkills = new Set<CanonicalSkill>();
    for (const s of proj.skills) {
      const id = normalizeSkill(s);
      if (id) projSkills.add(id);
    }
    const jobIds = jobSkills.map(skillToCanonical).filter((x): x is CanonicalSkill => x !== null);
    const overlap = jobIds.filter((id) => projSkills.has(id) || demonstrated.has(id)).length;
    const coverage = jobIds.length === 0 ? 0 : overlap / jobIds.length;
    if (coverage > best) { best = coverage; bestTitle = proj.title; }
  }
  return {
    score: Math.round(best * 100),
    note: bestTitle
      ? `"${bestTitle}" overlaps this role's keyword set.`
      : 'Projects exist but don\u2019t overlap this role\u2019s keywords.',
    bestProject: bestTitle,
  };
}

/* ------------------------------------------------------------------ */
/* Recommendation buckets (not score-only)                            */
/* ------------------------------------------------------------------ */

export const APPLY_NOW_MIN_SCORE = 78;
export const TAKE_A_CHANCE_MIN_SCORE = 55;

export function decideRecommendation(
  result: Omit<JobMatchResult, 'recommendation' | 'recommendationReason'>,
  opts: { requiredSkillsStated: boolean; requiredSkillsMissing: number }
): { recommendation: JobRecommendation; reason: string } {
  const { overallMatchScore: score } = result;
  const { requiredSkillsStated, requiredSkillsMissing } = opts;

  // Hard gates: missing mandatory requirements can never yield APPLY NOW,
  // regardless of how many optional skills are demonstrated.
  if (requiredSkillsStated && requiredSkillsMissing > 0) {
    if (requiredSkillsMissing >= 3 || score < TAKE_A_CHANCE_MIN_SCORE) {
      // Too many mandatory gaps — watchlist territory unless score is decent.
      if (score >= TAKE_A_CHANCE_MIN_SCORE && result.experienceMatch.met && result.educationMatch.met) {
        return {
          recommendation: 'TAKE_A_CHANCE',
          reason: `${requiredSkillsMissing} required skill${requiredSkillsMissing === 1 ? '' : 's'} missing, but your experience and education requirements are met and your overall fit (${score}%) shows transferable evidence. Closing the top gap could make this a strong application.`,
        };
      }
      return {
        recommendation: 'WATCHLIST',
        reason: `${requiredSkillsMissing} mandatory requirement${requiredSkillsMissing === 1 ? ' is' : 's are'} unmet and the overall fit is ${score}%. Worth revisiting after targeted skill-building — applying now would likely be filtered out.`,
      };
    }
    // Exactly 1-2 required gaps with otherwise strong fit.
    if (score >= APPLY_NOW_MIN_SCORE && result.experienceMatch.met && result.educationMatch.met) {
      return {
        recommendation: 'TAKE_A_CHANCE',
        reason: `Strong overall fit (${score}%) but ${requiredSkillsMissing} required skill${requiredSkillsMissing === 1 ? '' : 's'} still missing — close ${requiredSkillsMissing === 1 ? 'it' : 'them'} first, then apply. Not APPLY NOW while a mandatory requirement is unmet.`,
      };
    }
    return {
      recommendation: 'TAKE_A_CHANCE',
      reason: `Meaningful fit (${score}%) with ${requiredSkillsMissing} required gap${requiredSkillsMissing === 1 ? '' : 's'}; your demonstrated evidence suggests transferability.`,
    };
  }

  // No missing mandatory requirements:
  if (score >= APPLY_NOW_MIN_SCORE) {
    return {
      recommendation: 'APPLY_NOW',
      reason: `All stated mandatory requirements are demonstrated and the overall fit is ${score}%. Time to apply.`,
    };
  }
  if (score >= TAKE_A_CHANCE_MIN_SCORE) {
    return {
      recommendation: 'TAKE_A_CHANCE',
      reason: `Requirements covered but overall fit is ${score}% — strengthen preferred skills and project evidence before applying to be competitive.`,
    };
  }
  return {
    recommendation: 'WATCHLIST',
    reason: `Fit is only ${score}% despite covering the stated requirements — likely missing implicit expectations (seniority, domain depth). Revisit after building more evidence.`,
  };
}

/* ------------------------------------------------------------------ */
/* Main entry                                                         */
/* ------------------------------------------------------------------ */

export function analyzeJobMatch(profile: CandidateProfile, job: Job): JobMatchResult {
  const demonstrated = profileSkillSet(profile);

  // Let partitionSkills check raw (unknown-to-catalog) profile skill names.
  RAW_PROFILE_SKILLS.clear();
  for (const s of profile.skills) RAW_PROFILE_SKILLS.set(s.name.toLowerCase(), true);

  const req = partitionSkills(job.requiredSkills, demonstrated);
  const pref = partitionSkills(job.preferredSkills, demonstrated);

  const reqRatio = job.requiredSkills.length === 0 ? 0.5 /* unknown → neutral, flagged */ : req.matched.length / job.requiredSkills.length;
  const prefRatio = job.preferredSkills.length === 0 ? 0.5 : pref.matched.length / job.preferredSkills.length;

  const edu = educationAnalysis(profile, job);
  const exp = experienceAnalysis(profile, job);
  const title = titleAlignment(profile, job);
  const evidence = projectEvidence(profile, [...job.requiredSkills, ...job.preferredSkills]);

  // When the parser found no required skills at all, say so explicitly rather
  // than assuming a match.
  let reqNote = `${req.matched.length}/${job.requiredSkills.length} required skills demonstrated.`;
  if (job.requiredSkills.length === 0) {
    reqNote = 'No required skills could be parsed from the description — treat the skill match as unknown.';
  }

  const categories: JobMatchCategory[] = [
    {
      key: 'required_skills',
      label: 'Required Skills',
      score: Math.round(reqRatio * 100),
      weight: REQUIRED_SKILL_WEIGHT,
      matched: req.matched,
      missing: req.missing,
      note: reqNote,
    },
    {
      key: 'preferred_skills',
      label: 'Preferred Skills',
      score: Math.round(prefRatio * 100),
      weight: PREFERRED_SKILL_WEIGHT,
      matched: pref.matched,
      missing: pref.missing,
      note: `${pref.matched.length}/${job.preferredSkills.length} preferred skills demonstrated.`,
    },
    {
      key: 'experience',
      label: 'Experience',
      score: exp.score,
      weight: EXPERIENCE_WEIGHT,
      matched: exp.met ? [`${job.minimumExperience ?? 0}y+`] : [],
      missing: exp.met ? [] : [`${job.minimumExperience ?? '?'}y+`],
      note: exp.note,
    },
    {
      key: 'education',
      label: 'Education',
      score: edu.score,
      weight: EDUCATION_WEIGHT,
      matched: edu.met ? [job.requiredEducation || 'No explicit requirement'] : [],
      missing: edu.met ? [] : [job.requiredEducation || 'Degree required'],
      note: edu.note,
    },
    {
      key: 'title_alignment',
      label: 'Title Alignment',
      score: title.score,
      weight: TITLE_WEIGHT,
      matched: title.score >= 50 ? [job.title] : [],
      missing: title.score >= 50 ? [] : [job.title],
      note: title.note,
    },
  ];

  const overallMatchScore = Math.round(
    categories.reduce((sum, c) => sum + c.score * c.weight, 0)
  );

  const strengths: string[] = [];
  if (req.matched.length > 0) {
    strengths.push(`Core stack demonstrated: ${req.matched.slice(0, 5).join(', ')}.`);
  }
  if (exp.met) strengths.push(`Experience requirement met (~${estimateYearsOfExperience(profile).toFixed(1)}y).`);
  if (edu.met && job.requiredEducation) strengths.push(`Education requirement satisfied.`);
  if (evidence.bestProject) strengths.push(`Project evidence: "${evidence.bestProject}" overlaps the role's stack.`);
  if (pref.matched.length > 0) strengths.push(`Preferred-skill bonuses: ${pref.matched.slice(0, 4).join(', ')}.`);
  if (title.score >= 50) strengths.push(`Title aligns with your stated targets.`);

  const risks: JobMatchResult['risks'] = [];
  for (const skill of req.missing) {
    risks.push({ gap: `Missing required skill: ${skill}`, impact: 'High', detail: 'This is a mandatory requirement in the posting.' });
  }
  if (!exp.met) {
    risks.push({ gap: `Experience gap: ${exp.note}`, impact: job.minimumExperience !== null && job.minimumExperience > 5 ? 'High' : 'Medium', detail: 'Seniority filters are commonly automated.' });
  }
  if (!edu.met) {
    risks.push({ gap: `Education gap: ${edu.note}`, impact: 'Medium', detail: 'Some employers accept equivalent practical experience.' });
  }
  for (const skill of pref.missing.slice(0, 3)) {
    risks.push({ gap: `Preferred skill not demonstrated: ${skill}`, impact: 'Low', detail: 'Nice-to-have — a differentiator among otherwise similar candidates.' });
  }
  if (job.requiredSkills.length === 0) {
    risks.push({ gap: 'Requirements could not be parsed', impact: 'Medium', detail: 'The description had no recognizable requirements section; treat match numbers with caution.' });
  }

  const base = {
    overallMatchScore,
    matchedRequiredSkills: req.matched,
    missingRequiredSkills: req.missing,
    matchedPreferredSkills: pref.matched,
    missingPreferredSkills: pref.missing,
    educationMatch: edu,
    experienceMatch: exp,
    titleAlignment: title,
    projectEvidence: evidence,
    categories,
    strengths,
    risks,
  };

  const { recommendation, reason } = decideRecommendation(base, {
    requiredSkillsStated: job.requiredSkills.length > 0,
    requiredSkillsMissing: req.missing.length,
  });

  return { ...base, recommendation, recommendationReason: reason };
}
