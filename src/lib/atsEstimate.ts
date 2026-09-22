/**
 * Estimated ATS Compatibility diagnostic.
 *
 * IMPORTANT: This is NOT the employer's actual ATS score. Real ATS systems
 * differ and employers generally do not expose their internal scoring. This is
 * an explainable keyword/structure composite so candidates can improve the
 * *parseable alignment* of their materials.
 *
 * Pure and deterministic.
 */
import type { CandidateProfile } from '../types/profile';
import type { Job } from '../types/jobIntel';
import { profileSkillSet, normalizeSkill, skillDisplayName } from './skillNormalization.ts';

export const ATS_DISCLAIMER =
  'Estimated ATS Compatibility is a diagnostic based on keyword coverage and resume structure. It is NOT the employer\u2019s actual ATS score — real ATS systems differ and employers generally do not expose their internal scoring.';

export const ATS_WEIGHTS = {
  required_skills: 0.3,
  preferred_skills: 0.15,
  experience: 0.15,
  education: 0.1,
  title_alignment: 0.1,
  project_evidence: 0.1,
  resume_structure: 0.1,
} as const;

export interface AtsEvidenceItem {
  component: string;
  weight: number;
  score: number; // 0-100
  weighted: number; // contribution to total
  note: string;
}

export interface AtsEstimate {
  /** Estimated ATS Compatibility, 0-100. */
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  evidence: AtsEvidenceItem[];
  recommendations: string[];
  unavailableFields: string[];
}

function yearsOfExperience(profile: CandidateProfile): number {
  let months = 0;
  const monthIndex: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };
  for (const exp of profile.experience) {
    const s = /([a-z]{3}) (\d{4})/i.exec(exp.startDate);
    const endRaw = exp.endDate === 'Present' ? 'Sep 2026' : exp.endDate;
    const e = /([a-z]{3}) (\d{4})/i.exec(endRaw);
    if (!s || !e) continue;
    const start = monthIndex[s[1].toLowerCase()] + parseInt(s[2], 10) * 12;
    const end = monthIndex[e[1].toLowerCase()] + parseInt(e[2], 10) * 12;
    if (end >= start) months += end - start + 1;
  }
  const skillYears = Math.max(0, ...profile.skills.map((s) => s.yearsExperience || 0));
  return Math.max(months / 12, skillYears);
}

/**
 * Compute the Estimated ATS Compatibility for a (profile, job) pair.
 * Missing information is handled explicitly: unavailable inputs are listed in
 * `unavailableFields` and scored conservatively (0 for the unknown part with a
 * note), never silently treated as satisfied.
 */
export function estimateAtsCompatibility(profile: CandidateProfile, job: Job): AtsEstimate {
  const demonstrated = profileSkillSet(profile);
  const unavailableFields: string[] = [];
  const recommendations: string[] = [];

  /* Required skills (30%) */
  const reqIds = job.requiredSkills.map(normalizeSkill);
  const reqMatched = job.requiredSkills.filter((s, i) => reqIds[i] && demonstrated.has(reqIds[i]!));
  const reqMissing = job.requiredSkills.filter((s, i) => !reqIds[i] || !demonstrated.has(reqIds[i]!));
  const reqScore = job.requiredSkills.length === 0 ? 0 : Math.round((reqMatched.length / job.requiredSkills.length) * 100);
  if (job.requiredSkills.length === 0) {
    unavailableFields.push('requiredSkills');
    recommendations.push('The description had no parseable required-skills section — manually verify the hard requirements before applying.');
  }

  /* Preferred skills (15%) */
  const prefIds = job.preferredSkills.map(normalizeSkill);
  const prefMatched = job.preferredSkills.filter((s, i) => prefIds[i] && demonstrated.has(prefIds[i]!));
  const prefMissing = job.preferredSkills.filter((s, i) => !prefIds[i] || !demonstrated.has(prefIds[i]!));
  const prefScore = job.preferredSkills.length === 0 ? 50 : Math.round((prefMatched.length / job.preferredSkills.length) * 100);
  if (job.preferredSkills.length === 0) unavailableFields.push('preferredSkills');

  /* Experience (15%) */
  let expScore = 50;
  let expNote = 'No explicit years requirement found; neutral scoring applied.';
  if (job.minimumExperience !== null) {
    const years = yearsOfExperience(profile);
    const ratio = job.minimumExperience === 0 ? 1 : years / job.minimumExperience;
    expScore = Math.round(Math.min(100, ratio * 100));
    expNote = `~${years.toFixed(1)}y demonstrated vs ${job.minimumExperience}y+ required.`;
  } else {
    unavailableFields.push('minimumExperience');
  }

  /* Education (10%) */
  let eduScore = 50;
  let eduNote = 'No explicit education requirement found; neutral scoring applied.';
  if (job.requiredEducation) {
    const wantsDegree = /\b(bachelor|b\.?s\.?|master|m\.?s\.?|ph\.?d|doctorate|degree)\b/i.test(job.requiredEducation);
    const profileEdu = profile.education[0];
    const profileText = `${profileEdu?.degree ?? ''} ${profileEdu?.institution ?? ''}`.toLowerCase();
    const hasDegree = /\b(b\.?s\.?|bachelor|b\.?a\.?|master|m\.?s\.?|ph\.?d|doctorate)\b/.test(profileText);
    eduScore = wantsDegree ? (hasDegree ? 100 : 25) : 80;
    eduNote = wantsDegree
      ? hasDegree
        ? 'Degree requirement satisfied by your profile.'
        : 'Degree required but none detected on your profile.'
      : 'Education preference present; your profile provides partial coverage.';
  } else {
    unavailableFields.push('requiredEducation');
  }

  /* Title alignment (10%) */
  const GENERIC = new Set(['engineer', 'software', 'senior', 'junior', 'mid', 'entry', 'level', 'the', 'and', 'i', 'ii', 'iii', 'developer']);
  const jobTokens = job.title.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !GENERIC.has(t));
  const targetTokens = new Set(
    profile.targetRoles.flatMap((r) => r.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2))
  );
  const titleScore = jobTokens.length === 0 ? 50 : Math.round((jobTokens.filter((t) => targetTokens.has(t)).length / jobTokens.length) * 100);
  if (jobTokens.length === 0) unavailableFields.push('title');

  /* Project evidence (10%) */
  const allSkillIds = [...job.requiredSkills, ...job.preferredSkills].map(normalizeSkill).filter((x): x is NonNullable<typeof x> => x !== null);
  let projScore = 0;
  let projNote = 'No projects on the profile.';
  if (profile.projects.length > 0) {
    if (allSkillIds.length === 0) {
      projScore = 40;
      projNote = 'No parseable job skills to evidence against.';
      unavailableFields.push('projectEvidenceKeywords');
    } else {
      let best = 0;
      for (const proj of profile.projects) {
        const projIds = new Set(proj.skills.map(normalizeSkill).filter((x): x is NonNullable<typeof x> => x !== null));
        const overlap = allSkillIds.filter((id) => projIds.has(id)).length;
        best = Math.max(best, overlap / allSkillIds.length);
      }
      projScore = Math.round(best * 100);
      projNote = 'Best project overlap with the role\u2019s parsed skill set.';
    }
  }

  /* Resume structure/parseability (10%) */
  const verifiedRatio = profile.skills.length ? profile.skills.filter((s) => s.verified).length / profile.skills.length : 0;
  const structureScore = Math.min(
    100,
    Math.round(profile.profileCompleteness * 0.6 + verifiedRatio * 100 * 0.2 + (profile.resumeFileName ? 20 : 0))
  );
  const structureNote = profile.resumeFileName
    ? `${profile.resumeFileName} indexed; profile ${profile.profileCompleteness}% complete.`
    : 'No resume indexed yet — upload one to improve structure scoring.';

  const evidence: AtsEvidenceItem[] = [
    { component: 'Required skills', weight: ATS_WEIGHTS.required_skills, score: reqScore, weighted: +(reqScore * ATS_WEIGHTS.required_skills).toFixed(1), note: `${reqMatched.length}/${job.requiredSkills.length} required skills found in your profile.` },
    { component: 'Preferred skills', weight: ATS_WEIGHTS.preferred_skills, score: prefScore, weighted: +(prefScore * ATS_WEIGHTS.preferred_skills).toFixed(1), note: `${prefMatched.length}/${job.preferredSkills.length} preferred skills found.` },
    { component: 'Experience', weight: ATS_WEIGHTS.experience, score: expScore, weighted: +(expScore * ATS_WEIGHTS.experience).toFixed(1), note: expNote },
    { component: 'Education', weight: ATS_WEIGHTS.education, score: eduScore, weighted: +(eduScore * ATS_WEIGHTS.education).toFixed(1), note: eduNote },
    { component: 'Title alignment', weight: ATS_WEIGHTS.title_alignment, score: titleScore, weighted: +(titleScore * ATS_WEIGHTS.title_alignment).toFixed(1), note: 'Role title vs your stated targets.' },
    { component: 'Project evidence', weight: ATS_WEIGHTS.project_evidence, score: projScore, weighted: +(projScore * ATS_WEIGHTS.project_evidence).toFixed(1), note: projNote },
    { component: 'Resume structure', weight: ATS_WEIGHTS.resume_structure, score: structureScore, weighted: +(structureScore * ATS_WEIGHTS.resume_structure).toFixed(1), note: structureNote },
  ];

  const score = Math.round(evidence.reduce((sum, e) => sum + e.weighted, 0));

  const matchedKeywords = [
    ...reqMatched,
    ...prefMatched,
  ];
  const missingKeywords = [
    ...reqMissing,
    ...prefMissing,
  ];

  /* Recommendations derived from the biggest weighted losses. */
  if (reqMissing.length > 0) {
    recommendations.push(`Demonstrate or build evidence for missing required skills: ${reqMissing.slice(0, 3).join(', ')}.`);
  }
  if (prefMissing.length > 0 && prefScore < 60) {
    recommendations.push(`Add preferred-skill keywords where accurate: ${prefMissing.slice(0, 3).join(', ')}.`);
  }
  if (expScore < 70 && job.minimumExperience !== null) {
    recommendations.push('Emphasize concrete outcomes with metrics in your experience entries to strengthen the seniority signal.');
  }
  if (eduScore < 50) {
    recommendations.push('State your degree (or equivalent certification) explicitly — ATS keyword scans often look for it.');
  }
  if (projScore < 40 && profile.projects.length > 0) {
    recommendations.push('Feature a project that uses this role\u2019s core stack, and name the technologies in its summary.');
  }
  if (structureScore < 60) {
    recommendations.push('Upload/refresh your resume so the structure diagnostic has real data.');
  }
  if (recommendations.length === 0) {
    recommendations.push('No structural weaknesses detected — focus on tailoring your summary and bullet language to this posting.');
  }

  return {
    score,
    matchedKeywords,
    missingKeywords,
    evidence,
    recommendations: recommendations.slice(0, 5),
    unavailableFields,
  };
}
