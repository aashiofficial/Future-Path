export interface CareerPath {
  id: string;
  title: string;
  category: string;
  badge: string;
  matchScore: number; // 0 - 100
  marketDemand: 'Very High' | 'High' | 'Moderate';
  yoyGrowth: string; // e.g. "+38% YoY"
  entrySalaryRange: string;
  medianSalaryRange: string;
  description: string;
  dayInTheLife: string;
  coreSkills: string[];
  overlappingSkills: string[];
  missingSkills: string[];
  recommendedEntryRoles: string[];
  topHiringCompanies: string[];
}
