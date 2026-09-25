/**
 * Roadmap progress persistence helpers.
 *
 * Milestone task checkmarks live in a flat `taskId -> completed` map that is
 * synced to the cloud profile (profiles.roadmap_progress JSONB). These pure
 * functions convert between that map and the milestone list — no AI, no I/O,
 * so node --test can exercise them directly.
 */
import type { RoadmapMilestone } from '../types/roadmap';

/** Re-apply a saved completion map onto the default milestone list. */
export function applyRoadmapProgress(
  milestones: RoadmapMilestone[],
  progress: Record<string, boolean>,
): RoadmapMilestone[] {
  return milestones.map((m) => {
    const tasks = m.tasks.map((t) =>
      Object.prototype.hasOwnProperty.call(progress, t.id)
        ? { ...t, completed: Boolean(progress[t.id]) }
        : t,
    );
    const completedCount = tasks.filter((t) => t.completed).length;
    const progressPercentage =
      tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
    return {
      ...m,
      tasks,
      progressPercentage,
      status:
        progressPercentage === 100
          ? 'completed'
          : progressPercentage > 0
          ? 'in_progress'
          : 'upcoming',
    };
  });
}

/** Flatten milestones into the cloud progress map (only completed tasks). */
export function roadmapProgressFromMilestones(
  milestones: RoadmapMilestone[],
): Record<string, boolean> {
  const progress: Record<string, boolean> = {};
  for (const m of milestones) {
    for (const t of m.tasks) {
      if (t.completed) progress[t.id] = true;
    }
  }
  return progress;
}
