/**
 * Deterministic career roadmap generation.
 *
 * Builds RoadmapMilestone-shaped phases from a career's `learningSequence`
 * (its skill dependency chain), marking a skill as covered ONLY when the
 * candidate's profile actually demonstrates it. Never claims completion the
 * profile doesn't support.
 *
 * Pure: same career + profile in, same roadmap out.
 */
import type { CandidateProfile } from '../types/profile';
import type { RoadmapMilestone } from '../types/roadmap';
import type { CareerDefinition } from '../data/careerFramework.ts';
import { profileSkillSet, skillDisplayName } from './skillNormalization.ts';

/** How many skills each learning phase groups. */
const SKILLS_PER_PHASE = 3;

export function generateCareerRoadmap(
  profile: CandidateProfile,
  career: CareerDefinition,
): RoadmapMilestone[] {
  const demonstrated = profileSkillSet(profile);
  const sequence = career.learningSequence;

  // Only include skills that are NOT yet demonstrated — the roadmap covers
  // what remains to learn. If everything is learned, the roadmap is empty.
  const remaining = sequence.filter((id) => !demonstrated.has(id));

  const milestones: RoadmapMilestone[] = [];
  const totalPhases = Math.ceil(remaining.length / SKILLS_PER_PHASE);

  for (let phaseIdx = 0; phaseIdx < totalPhases; phaseIdx++) {
    const phaseSkills = remaining.slice(
      phaseIdx * SKILLS_PER_PHASE,
      (phaseIdx + 1) * SKILLS_PER_PHASE
    );
    if (phaseSkills.length === 0) break;

    const isFirst = phaseIdx === 0;
    const skillsTargeted = phaseSkills.map(skillDisplayName);

    const tasks = phaseSkills.map((id, i) => ({
      id: `task_${career.id}_${phaseIdx}_${i}`,
      label: `Work through ${skillDisplayName(id)} fundamentals and complete one applied exercise.`,
      completed: false, // never claim completion the profile doesn't support
    }));

    milestones.push({
      id: `milestone_${career.id}_${phaseIdx}`,
      phase: `Phase ${phaseIdx + 1} of ${totalPhases}: ${career.name}`,
      timeframe: `Weeks ${phaseIdx * 3 + 1} - ${phaseIdx * 3 + 3}`,
      title: `${skillsTargeted.join(' → ')}`,
      description: `Focus on ${skillsTargeted.join(', ')}. This builds toward ${career.name} readiness by closing gaps in dependency order — each phase assumes the previous one's skills.`,
      status: isFirst ? 'in_progress' : 'upcoming',
      progressPercentage: 0,
      skillsTargeted,
      tasks,
      resources: [],
    });
  }

  return milestones;
}

/**
 * The full ordered learning sequence for a career, annotated with whether the
 * profile demonstrates each skill. Powers the "suggested learning sequence"
 * UI where completed skills are shown as covered.
 */
export interface LearningSequenceStep {
  skill: string;
  demonstrated: boolean;
}

export function getLearningSequence(
  profile: CandidateProfile,
  career: CareerDefinition,
): LearningSequenceStep[] {
  const demonstrated = profileSkillSet(profile);
  return career.learningSequence.map((id) => ({
    skill: skillDisplayName(id),
    demonstrated: demonstrated.has(id),
  }));
}
