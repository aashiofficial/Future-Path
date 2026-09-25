/**
 * Node test for roadmap progress persistence helpers (no DOM, no vitest).
 * Run via: node --test (registered in package.json test script).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RoadmapMilestone } from '../types/roadmap';
import {
  applyRoadmapProgress,
  roadmapProgressFromMilestones,
} from './roadmapProgress.ts';

function makeMilestones(): RoadmapMilestone[] {
  return [
    {
      id: 'm1',
      phase: 'Phase 1: Foundations',
      timeframe: 'Weeks 1 - 3',
      title: 'Core fundamentals',
      description: 'Learn the basics.',
      status: 'upcoming',
      progressPercentage: 0,
      skillsTargeted: ['figma'],
      tasks: [
        { id: 't1', label: 'Task one', completed: false },
        { id: 't2', label: 'Task two', completed: false },
        { id: 't3', label: 'Task three', completed: false },
      ],
      resources: [],
    },
    {
      id: 'm2',
      phase: 'Phase 2: Application',
      timeframe: 'Weeks 4 - 6',
      title: 'Apply the skills',
      description: 'Build something real.',
      status: 'upcoming',
      progressPercentage: 0,
      skillsTargeted: ['ux-research'],
      tasks: [
        { id: 't4', label: 'Task four', completed: false },
        { id: 't5', label: 'Task five', completed: false },
      ],
      resources: [],
    },
  ];
}

test('applyRoadmapProgress marks saved tasks complete and recomputes progress', () => {
  const milestones = applyRoadmapProgress(makeMilestones(), { t1: true, t2: true });
  const m1 = milestones[0];
  assert.equal(m1.tasks[0].completed, true);
  assert.equal(m1.tasks[1].completed, true);
  assert.equal(m1.tasks[2].completed, false);
  assert.equal(m1.progressPercentage, 67);
  assert.equal(m1.status, 'in_progress');
  // Untouched milestone stays upcoming.
  assert.equal(milestones[1].status, 'upcoming');
});

test('applyRoadmapProgress treats a fully completed milestone as completed', () => {
  const milestones = applyRoadmapProgress(makeMilestones(), { t1: true, t2: true, t3: true });
  assert.equal(milestones[0].progressPercentage, 100);
  assert.equal(milestones[0].status, 'completed');
});

test('applyRoadmapProgress can un-check tasks saved as incomplete', () => {
  const milestones = applyRoadmapProgress(makeMilestones(), { t1: false, t4: true });
  assert.equal(milestones[0].tasks[0].completed, false);
  assert.equal(milestones[1].tasks[0].completed, true);
});

test('roadmapProgressFromMilestones round-trips through applyRoadmapProgress', () => {
  const toggled = applyRoadmapProgress(makeMilestones(), { t1: true, t4: true });
  const progress = roadmapProgressFromMilestones(toggled);
  assert.deepEqual(progress, { t1: true, t4: true });
  // Re-applying the round-tripped map is idempotent.
  const again = applyRoadmapProgress(makeMilestones(), progress);
  assert.equal(again[0].tasks[0].completed, true);
  assert.equal(again[1].tasks[0].completed, true);
  assert.equal(again[0].tasks[1].completed, false);
});

test('empty progress map leaves defaults untouched', () => {
  const original = makeMilestones();
  const milestones = applyRoadmapProgress(original, {});
  assert.deepEqual(milestones, original);
});
