export type SkillPriority = 'critical' | 'high_value' | 'nice_to_have';
export type SkillStatus = 'missing' | 'in_progress' | 'mastered';

export interface SkillGapItem {
  id: string;
  name: string;
  category: string;
  priority: SkillPriority;
  status: SkillStatus;
  userProficiency: number; // 0 - 100
  requiredProficiency: number; // 0 - 100
  marketFrequency: string; // e.g. "Present in 88% of target job posts"
  estimatedHoursToClose: number;
}

export interface RoadmapResource {
  title: string;
  type: 'course' | 'documentation' | 'repo' | 'interactive';
  provider: string;
  url: string;
  free: boolean;
}

export interface RoadmapMilestone {
  id: string;
  phase: string; // e.g. "Phase 1: Foundations"
  timeframe: string; // e.g. "Weeks 1 - 3"
  title: string;
  description: string;
  status: 'completed' | 'in_progress' | 'upcoming';
  progressPercentage: number;
  skillsTargeted: string[];
  tasks: {
    id: string;
    label: string;
    completed: boolean;
  }[];
  resources: RoadmapResource[];
}

export interface RecommendedProject {
  id: string;
  title: string;
  tagline: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedHours: number;
  skillsClosed: string[];
  description: string;
  keyDeliverables: string[];
  portfolioImpact: string; // e.g. "Demonstrates production RAG indexing & low-latency streaming"
  resumeBulletTemplate: string;
  completed?: boolean;
}
