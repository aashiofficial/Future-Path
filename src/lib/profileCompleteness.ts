/**
 * Derived profile completeness.
 *
 * Completeness is a pure function of the profile: after any accepted profile
 * change (resume accept or manual edit) it is recomputed from the profile's
 * actual content instead of being stored as a parsed artifact. This keeps the
 * number honest when changes are accepted/rejected individually.
 */
import type { CandidateProfile } from '../types/profile';

export function computeProfileCompleteness(profile: CandidateProfile): number {
  let score = 0;

  // Identity & contact (35)
  if (profile.fullName?.trim()) score += 10;
  if (profile.email?.includes('@')) score += 10;
  if (profile.phone?.replace(/\D/g, '').length >= 7) score += 8;
  if (profile.location?.trim()) score += 4;
  if (profile.headline?.trim()) score += 3;

  // Summary (10)
  if (profile.summary && profile.summary.length > 40) score += 10;

  // Portfolio presence (15)
  if (profile.github?.trim()) score += 5;
  if (profile.linkedin?.trim()) score += 5;
  if (profile.portfolio?.trim()) score += 5;

  // Structured content (40)
  if (profile.skills.length >= 3) score += 6;
  else score += Math.min(6, profile.skills.length * 2);
  if (profile.experience.length >= 1) score += 8;
  if (profile.education.length >= 1) score += 4;
  if (profile.projects.length >= 1) score += 5;
  if (profile.targetRoles.length >= 1) score += 3;
  if (profile.expectedSalaryRange?.trim()) score += 2;
  if (profile.resumeFileName?.trim()) score += 4;
  if (profile.preferredWorkType && profile.preferredWorkType !== 'Any') score += 8;

  return Math.min(100, Math.max(0, score));
}
