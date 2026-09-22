export type ApplicationStage = 'SAVED' | 'APPLIED' | 'INTERVIEWING' | 'OFFER' | 'REJECTED';

/** How the candidate actually applied (tracked once the copilot is used). */
export type ApplicationMethod = 'copilot' | 'direct';

export interface OutcomeFeedback {
  stageReached: ApplicationStage;
  feedbackCategory?: 'Technical Depth' | 'System Design' | 'Years of Experience' | 'Culture' | 'Ghosted/No Reply' | 'Offer Accepted';
  learningsNote: string;
  suggestedSkillAdjustment?: string;
  interviewQuestionsEncountered?: string[];
  loggedAt: string;
}

export interface ApplicationItem {
  id: string;
  jobId: string;
  company: string;
  role: string;
  location: string;
  salaryRange?: string;
  stage: ApplicationStage;
  appliedDate?: string;
  lastUpdated: string;
  notes: string;
  /** Estimated ATS Compatibility of the resume version actually used. */
  atsScoreAtApplication: number;
  /** Match score at application time, when known (copilot-tracked roles). */
  matchScoreAtApplication?: number;
  /** Which resume version was used ('original' | 'tailored'); undefined for legacy entries. */
  resumeVersionUsed?: 'original' | 'tailored';
  /** How the application was made; undefined for legacy entries. */
  applicationMethod?: ApplicationMethod;
  browserAgentReady: boolean;
  browserAgentStatus?: 'Idle' | 'Form Detected' | 'Submitted Successfully' | 'Action Needed';
  outcomeFeedback?: OutcomeFeedback;
}
