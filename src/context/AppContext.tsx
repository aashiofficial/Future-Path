import React, { createContext, useContext, useEffect, useMemo, useState, useRef, useCallback } from 'react';
import {
  CandidateProfile,
  CandidateSkill,
  ProposedProfileChange,
  ResumeSourceMeta,
} from '../types/profile';
import { CareerPath } from '../types/career';
import { SkillGapItem, RoadmapMilestone, RecommendedProject } from '../types/roadmap';
import { JobListing, JobCategory, RawJobListing } from '../types/job';
import { ApplicationItem, ApplicationStage, OutcomeFeedback } from '../types/application';
import { computeMatch } from '../lib/matchEngine';
import { useAuth, AuthContext, createBlankProfile } from './AuthContext';
import {
  fetchApplications,
  syncApplications,
  fetchAnalyses,
  syncAnalyses,
  type ApplicationRow,
  type SavedAnalysisRow,
} from '../lib/apiClient';

import { mockProfile } from '../mock/profileData';
import { mockCareerPaths } from '../mock/careerData';
import { mockSkillGaps, mockMilestones, mockRecommendedProjects } from '../mock/roadmapData';
import { mockJobs } from '../mock/jobsData';
import { mockApplications } from '../mock/applicationsData';

import { diffProfileUpdates, applyAcceptedChanges } from '../lib/profileDiff';
import { computeProfileCompleteness } from '../lib/profileCompleteness';
import type { ProfileProvenanceMap } from '../types/profile';
import { rankCareerFits, type CareerFit } from '../lib/careerFit';
import { CAREER_CATALOG, type CareerDefinition } from '../data/careerFramework';
import { parseJobDescription } from '../lib/jobParser';
import { analyzeJobMatch } from '../lib/jobMatch';
import { estimateAtsCompatibility } from '../lib/atsEstimate';
import { buildJobImprovementPlan, type JobImprovementPlan } from '../lib/jobImprovement';
import type { Job, JobDescriptionInput, JobMatchResult } from '../types/jobIntel';
import type { AtsEstimate } from '../lib/atsEstimate';
import { enrichResumeWithAI, aiEnrichmentToProposedChanges } from '../lib/ai/resumeAI';
import { enrichJobWithAI } from '../lib/ai/jobAI';
import { isAIEnrichmentAvailable, fetchAIHealth } from '../lib/ai/provider';
import type { ResumeAIEnrichment, JobAIInsight } from '../types/ai';
import {
  createTailoringProposal,
  setChangeDecision,
  setAllChangesDecision,
} from '../lib/resumeTailoring.ts';
import type { TailoringReviewState } from '../types/resumeTailoring';
import {
  createApplicationCopilotState,
  chooseResumeVersion,
  buildCopilotQuestions as buildQuestionsForJob,
} from '../lib/applicationCopilot.ts';
import type { ApplicationCopilotState, ApplicationArtifact, ResumeVersionKind, PreparedApplicationRecord } from '../types/applicationCopilot';
import { analyzeProjectGaps, type ProjectGapAnalysis } from '../lib/projectGapAnalysis.ts';
import { buildOutcomeReport, type OutcomeReport } from '../lib/applicationAnalytics.ts';
import { applyRoadmapProgress } from '../lib/roadmapProgress.ts';

export type NavigationTab = 'dashboard' | 'career' | 'careerDetail' | 'roadmap' | 'jobs' | 'jobAnalysis' | 'tailorResume' | 'prepareApplication' | 'applications' | 'profile';

/** Full job-intelligence result for one analyzed job. */
export interface JobAnalysisResult {
  job: Job;
  match: JobMatchResult;
  ats: AtsEstimate;
  plan: JobImprovementPlan;
}

/** Application-preparation state (foundation for the tailoring phase). */
export interface PreparedApplication {
  jobTitle: string;
  company: string;
  analyzedAt: string;
  matchScore: number;
  atsEstimate: number;
  projectedAts: number;
  topStrengths: string[];
  topGaps: string[];
  recommendedChanges: string[];
  /** Deterministic skill-gap project intelligence for this job. */
  projectGaps: ProjectGapAnalysis;
  /** Which resume version the copilot materials were built from. */
  resumeVersion: ResumeVersionKind;
}

/** A previously analyzed job, stored so past work survives sign-out. */
export interface SavedAnalysis {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  matchScore: number;
  atsScore: number;
  analyzedAt: string;
  /** Full deterministic result + AI insight (cloud-synced, JSONB). */
  result?: JobAnalysisResult & { aiInsight?: JobAIInsight | null };
}

export interface UserSettings {
  matchingStrategy: 'balanced' | 'aggressive' | 'conservative';
  tailoredTone: 'crisp' | 'technical' | 'conversational';
  autoTrackEnabled: boolean;
  browserAgentSimulation: boolean;
}

/** Pending, unreviewed changes produced by a resume upload (+ AI enrichment). */
export interface PendingProfileReview {
  changes: ProposedProfileChange[];
  source: ResumeSourceMeta;
  /** Raw parsed updates as returned by the parser (kept for reference). */
  rawUpdates: Partial<CandidateProfile>;
  /** Parser notes to display in the review UI. */
  notes: string[];
  /** AI enrichment result when the AI pass ran (provenance 'ai' items). */
  aiEnrichment?: ResumeAIEnrichment | null;
  /** AI enrichment status for display in the review UI. */
  aiStatus?: 'ran' | 'unavailable' | 'failed' | 'skipped';
}

interface AppContextType {
  activeTab: NavigationTab;
  setActiveTab: (tab: NavigationTab) => void;

  profile: CandidateProfile;
  updateProfile: (updates: Partial<CandidateProfile>) => void;
  addSkill: (skill: CandidateSkill) => void;
  removeSkill: (skillName: string) => void;
  processResumeUpload: (file: File) => Promise<{ updates: Partial<CandidateProfile>; notes: string[]; reliable: boolean }>;

  /**
   * Pending review produced by the latest resume parse. While this is set,
   * the profile is untouched; apply via accept/reject actions.
   */
  pendingReview: PendingProfileReview | null;
  acceptChange: (changeId: string) => void;
  rejectChange: (changeId: string) => void;
  acceptAllChanges: () => void;
  rejectAllChanges: () => void;
  clearPendingReview: () => void;

  careerPaths: CareerPath[];

  /** Ranked Career Fit Estimates from the deterministic career-fit engine. */
  careerFits: CareerFit[];
  /** Currently selected career for the career detail view. */
  selectedCareer: CareerDefinition | null;
  selectCareer: (careerId: string) => void;

  /** Parse a pasted job description and analyze it against the profile. */
  analyzeJobDescription: (input: JobDescriptionInput) => Promise<void>;
  /** Result of the last analysis (null before the first analysis). */
  jobAnalysis: JobAnalysisResult | null;
  /** AI job insight for the current analysis, when the AI pass ran. */
  jobAIInsight: JobAIInsight | null;
  jobAIStatus: 'idle' | 'running' | 'ran' | 'unavailable' | 'failed';
  /** Backend AI provider availability snapshot (informational). */
  aiHealth: { configured: boolean; provider: string; model: string | null; reason: string | null } | null;
  clearJobAnalysis: () => void;
  /** Previously analyzed jobs (cloud-synced; newest first). */
  savedAnalyses: SavedAnalysis[];
  /** Re-open a saved analysis in the job-analysis view. */
  loadSavedAnalysis: (analysisId: string) => void;
  /** Application-preparation snapshot for the next phase. */
  preparedApplication: PreparedApplication | null;
  prepareApplication: () => void;

  /* Job-specific resume tailoring (AI proposes → human reviews → separate version) */
  /** Generate a tailoring proposal for the currently analyzed job. */
  startTailoring: () => Promise<void>;
  tailoringReview: TailoringReviewState | null;
  tailoringStatus: 'idle' | 'running' | 'ready' | 'error';
  tailoringError: string | null;
  decideTailoringChange: (changeId: string, decision: 'accepted' | 'rejected') => void;
  decideAllTailoringChanges: (decision: 'accepted' | 'rejected') => void;
  discardTailoring: () => void;

  /* Application Copilot (prepare materials — never auto-submit) */
  /** Open the Prepare Application tab for the analyzed job. */
  openPrepareApplication: () => void;
  /** Generate application materials (cover letter, recruiter msg, answers). */
  generateApplicationMaterials: () => Promise<void>;
  copilotState: ApplicationCopilotState | null;
  copilotStatus: 'idle' | 'running' | 'ready' | 'error';
  copilotError: string | null;
  /** Edit one artifact's text (a user edit — human-owned text). */
  editApplicationArtifact: (artifactId: string, text: string) => void;
  /** Accept/reject one artifact. */
  decideApplicationArtifact: (artifactId: string, decision: 'accepted' | 'rejected') => void;
  /** Accept/reject every artifact at once. */
  decideAllApplicationArtifacts: (decision: 'accepted' | 'rejected') => void;
  /** Switch the resume version materials are built from. */
  setCopilotResumeVersion: (version: ResumeVersionKind) => void;
  /** Move this job into the application tracker with the chosen resume. */
  trackPreparedApplication: (stage?: ApplicationStage) => void;
  /** Record of applications prepared via the copilot. */
  preparedApplications: PreparedApplicationRecord[];

  skillGaps: SkillGapItem[];
  milestones: RoadmapMilestone[];
  toggleMilestoneTask: (milestoneId: string, taskId: string) => void;
  projects: RecommendedProject[];

  jobs: JobListing[];
  activeJobId: string | null;
  setActiveJobId: (id: string | null) => void;
  jobFilterCategory: 'ALL' | JobCategory;
  setJobFilterCategory: (cat: 'ALL' | JobCategory) => void;

  applications: ApplicationItem[];
  /** Deterministic outcome intelligence over the tracked history. */
  outcomeReport: OutcomeReport;
  updateApplicationStage: (appId: string, stage: ApplicationStage) => void;
  addJobToApplications: (jobId: string, stage?: ApplicationStage) => void;
  logOutcomeFeedback: (appId: string, feedback: OutcomeFeedback) => void;

  settings: UserSettings;
  updateSettings: (newSettings: Partial<UserSettings>) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;

  searchQuery: string;
  setSearchQuery: (q: string) => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

/**
 * Safe auth hook: AppProvider renders only inside the signed-in gate, but
 * hooks must still be called unconditionally, so this returns null when the
 * provider is absent (e.g. tests) instead of throwing.
 */
function useAuthSafe(): ReturnType<typeof useAuth> | null {
  const ctx = useContext(AuthContext);
  return ctx ?? null;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Safe auth hook: AppProvider renders only inside the signed-in gate, but
  // hooks must still be called unconditionally (null outside, e.g. tests).
  const auth = useAuthSafe();
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  // Start blank (no mock seed) when signed in without a cloud profile; falls
  // back to the mock profile only outside the auth gate (tests/storybook).
  const [profile, setProfile] = useState<CandidateProfile>(
    () => (auth?.user ? createBlankProfile(auth.user) : mockProfile)
  );

  /* ---------------------------------------------------------------- */
  /* Cloud profile sync (Supabase via backend API)                     */
  /* ---------------------------------------------------------------- */
  const cloudProfile = auth?.cloudProfile ?? null;
  const hydratedRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate the local profile once per cloud profile version (login / reload).
  useEffect(() => {
    if (!cloudProfile) return;
    const versionKey = `${cloudProfile.user_id}:${cloudProfile.updated_at}`;
    if (hydratedRef.current === versionKey) return;
    hydratedRef.current = versionKey;
    setProfile((prev) => ({
      ...prev,
      fullName: cloudProfile.full_name || prev.fullName,
      headline: cloudProfile.headline || prev.headline,
      email: cloudProfile.email || prev.email,
      phone: cloudProfile.phone || prev.phone,
      location: cloudProfile.location || prev.location,
      github: cloudProfile.github || prev.github,
      linkedin: cloudProfile.linkedin || prev.linkedin,
      portfolio: cloudProfile.portfolio || prev.portfolio,
      summary: cloudProfile.summary || prev.summary,
      skills: (cloudProfile.skills as CandidateProfile['skills'])?.length ? (cloudProfile.skills as CandidateProfile['skills']) : prev.skills,
      experience: (cloudProfile.experience as CandidateProfile['experience'])?.length ? (cloudProfile.experience as CandidateProfile['experience']) : prev.experience,
      education: (cloudProfile.education as CandidateProfile['education'])?.length ? (cloudProfile.education as CandidateProfile['education']) : prev.education,
      projects: (cloudProfile.projects as CandidateProfile['projects'])?.length ? (cloudProfile.projects as CandidateProfile['projects']) : prev.projects,
      targetRoles: cloudProfile.target_roles?.length ? cloudProfile.target_roles : prev.targetRoles,
      expectedSalaryRange: cloudProfile.expected_salary_range || prev.expectedSalaryRange,
      resumeFileName: cloudProfile.resume_file_name ?? prev.resumeFileName,
      resumeUploadedAt: cloudProfile.resume_uploaded_at ?? prev.resumeUploadedAt,
      lastParsedNotes: cloudProfile.last_parsed_notes ?? prev.lastParsedNotes,
      profileCompleteness: computeProfileCompleteness({ ...prev }),
    }));
  }, [cloudProfile]);

  /** Debounced save of the CURRENT profile to the cloud after any mutation. */
  const scheduleCloudSave = useCallback((profileOverride?: CandidateProfile) => {
    if (!auth?.user) return;
    const snapshot = profileOverride ?? profileRef.current;
    if (!snapshot) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        await auth.saveProfileToCloud(snapshot);
      } catch {
        // Silent: cloud sync is best-effort; local state remains source of truth.
      }
    }, 1200);
  }, [auth]);

  const [pendingReview, setPendingReview] = useState<PendingProfileReview | null>(null);

  // Always-current profile reference for the debounced cloud save.
  const profileRef = useRef<CandidateProfile>(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  /**
   * Field provenance: which source last set each field path. Only fields the
   * user has explicitly edited are recorded as 'user'; resume-parsed fields
   * default to 'resume'; 'ai' is reserved for a future enrichment pass.
   */
  const [fieldProvenance, setFieldProvenance] = useState<ProfileProvenanceMap>({});
  const [careerPaths] = useState<CareerPath[]>(mockCareerPaths);
  const [selectedCareerId, setSelectedCareerId] = useState<string | null>(null);

  // Career intelligence: deterministic fit ranking recomputed whenever the
  // accepted profile changes (e.g. after resume review acceptance).
  const careerFits = useMemo<CareerFit[]>(() => rankCareerFits(profile), [profile]);
  const selectedCareer = useMemo<CareerDefinition | null>(
    () => CAREER_CATALOG.find((c) => c.id === selectedCareerId) ?? null,
    [selectedCareerId]
  );

  const selectCareer = (careerId: string) => {
    setSelectedCareerId(careerId);
    setActiveTab('careerDetail');
  };

  const [jobAnalysis, setJobAnalysis] = useState<JobAnalysisResult | null>(null);
  const [preparedApplication, setPreparedApplication] = useState<PreparedApplication | null>(null);
  // Previously analyzed jobs — hydrated from the cloud, pruned like applications.
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>([]);
  const analysesLoadedRef = useRef(false);
  const analysesSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const analysesRef = useRef<SavedAnalysis[]>([]);
  useEffect(() => {
    analysesRef.current = savedAnalyses;
  }, [savedAnalyses]);
  /** Latest deterministic result, kept for folding the AI insight in afterwards. */
  const analyzeResultRef = useRef<{ jobId: string; result: JobAnalysisResult } | null>(null);

  /** Debounced full-list sync after any analyses mutation. */
  const scheduleAnalysesSave = useCallback((next: SavedAnalysis[]) => {
    if (!auth?.user) return;
    if (analysesSaveTimerRef.current) clearTimeout(analysesSaveTimerRef.current);
    analysesSaveTimerRef.current = setTimeout(() => {
      syncAnalyses(next as unknown as SavedAnalysisRow[]).catch(() => {});
    }, 1200);
  }, [auth?.user]);

  // Hydrate saved analyses once after sign-in; cloud wins.
  useEffect(() => {
    if (!auth?.user || analysesLoadedRef.current) return;
    analysesLoadedRef.current = true;
    fetchAnalyses()
      .then((rows) => {
        const hydrated: SavedAnalysis[] = rows.map((r) => ({
          id: r.id,
          jobId: r.jobId,
          jobTitle: r.jobTitle,
          company: r.company,
          matchScore: r.matchScore,
          atsScore: r.atsScore,
          analyzedAt: (r.result as { analyzedAt?: string } | null)?.analyzedAt ?? '',
          result: (r.result as unknown as SavedAnalysis['result'] | null) ?? undefined,
        }));
        hydrated.sort((a, b) => (b.analyzedAt || '').localeCompare(a.analyzedAt || ''));
        setSavedAnalyses(hydrated);
      })
      .catch(() => {
        // Offline / not configured: empty local list, retry never blocks UI.
      });
  }, [auth?.user]);
  const [jobAIInsight, setJobAIInsight] = useState<JobAIInsight | null>(null);
  const [jobAIStatus, setJobAIStatus] = useState<'idle' | 'running' | 'ran' | 'unavailable' | 'failed'>('idle');
  const [aiHealth, setAIHealth] = useState<Awaited<ReturnType<typeof fetchAIHealth>> | null>(null);

  // Job-specific resume tailoring: proposal review state (never mutates the profile).
  const [tailoringReview, setTailoringReview] = useState<TailoringReviewState | null>(null);
  const [tailoringStatus, setTailoringStatus] = useState<'idle' | 'running' | 'ready' | 'error'>('idle');
  const [tailoringError, setTailoringError] = useState<string | null>(null);

  // Application Copilot: generated materials for the prepared application.
  const [copilotState, setCopilotState] = useState<ApplicationCopilotState | null>(null);
  const [copilotStatus, setCopilotStatus] = useState<'idle' | 'running' | 'ready' | 'error'>('idle');
  const [copilotError, setCopilotError] = useState<string | null>(null);
  const [preparedApplications, setPreparedApplications] = useState<PreparedApplicationRecord[]>([]);

  // Learn the real provider availability from the backend (60s TTL cache).
  // Purely informational — the deterministic flow never waits on this.
  useEffect(() => {
    let cancelled = false;
    fetchAIHealth().then((status) => {
      if (!cancelled) setAIHealth(status);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Paste → parse → match → ATS → improvement plan, all deterministic. */
  const analyzeJobDescription = async (input: JobDescriptionInput) => {
    const job = parseJobDescription(input);
    const match = analyzeJobMatch(profile, job);
    const ats = estimateAtsCompatibility(profile, job);
    const plan = buildJobImprovementPlan(profile, job, match, ats);
    setJobAnalysis({ job, match, ats, plan });
    setJobAIInsight(null);
    setActiveTab('jobAnalysis');

    // Persist this analysis (full result + AI insight updates land via the
    // debounced scheduleAnalysesSave, keyed on job.id).
    const entry: SavedAnalysis = {
      id: job.id,
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      matchScore: match.overallMatchScore,
      atsScore: ats.score,
      analyzedAt: new Date().toISOString(),
      result: { job, match, ats, plan },
    };
    setSavedAnalyses((prev) => {
      const next = [entry, ...prev.filter((a) => a.id !== entry.id)];
      scheduleAnalysesSave(next);
      return next;
    });
    analyzeResultRef.current = { jobId: job.id, result: { job, match, ats, plan } };
    showToast(`Analyzed "${job.title}"${job.company ? ` at ${job.company}` : ''} — match ${match.overallMatchScore}%, Estimated ATS ${ats.score}.`);

    // AI enrichment: annotates the deterministic result, never recomputes it.
    // Runs after the deterministic analysis is already shown. Gated on the
    // backend health snapshot: a configured=false provider (e.g. empty API
    // key) would only 502, so we skip it and surface the precise reason.
    const aiConfigured = aiHealth ? aiHealth.configured : true;
    if (aiConfigured && isAIEnrichmentAvailable()) {
      setJobAIStatus('running');
      try {
        const aiResult = await enrichJobWithAI(input.description, job);
        if (aiResult.ok && aiResult.insight) {
          // Capture while narrowed; property narrowing does not survive into callbacks.
          const insight = aiResult.insight;
          setJobAIInsight(insight);
          setJobAIStatus('ran');
          // Fold the finished AI insight into the stored result payload.
          const ref = analyzeResultRef.current;
          if (ref && ref.jobId === job.id) {
            setSavedAnalyses((prev) => {
              const next = prev.map((a) => {
                if (a.id !== ref.jobId || !a.result) return a;
                return { ...a, result: { ...a.result, aiInsight: insight } };
              });
              scheduleAnalysesSave(next);
              return next;
            });
          }
        } else {
          setJobAIStatus('failed');
        }
      } catch {
        setJobAIStatus('failed');
      }
    } else {
      setJobAIStatus('unavailable');
    }
  };

  /** Re-open a previously analyzed job from history. */
  const loadSavedAnalysis = (analysisId: string) => {
    const entry = analysesRef.current.find((a) => a.id === analysisId);
    if (!entry?.result) return;
    setJobAnalysis(entry.result);
    setJobAIInsight((entry.result.aiInsight as JobAIInsight | undefined) ?? null);
    setJobAIStatus(entry.result.aiInsight ? 'ran' : 'idle');
    setPreparedApplication(null);
    setActiveTab('jobAnalysis');
  };

  const clearJobAnalysis = () => {
    setJobAnalysis(null);
    setJobAIInsight(null);
    setJobAIStatus('idle');
    setPreparedApplication(null);
    setCopilotState(null);
    setCopilotStatus('idle');
    setCopilotError(null);
    setActiveTab('jobs');
  };

  const prepareApplication = () => {
    if (!jobAnalysis) return;
    const { job, match, ats, plan } = jobAnalysis;
    const { version } = chooseResumeVersion(profile, job.id, tailoringReview);
    setPreparedApplication({
      jobTitle: job.title,
      company: job.company,
      analyzedAt: new Date().toLocaleString(),
      matchScore: match.overallMatchScore,
      atsEstimate: ats.score,
      projectedAts: plan.projectedAts,
      topStrengths: match.strengths.slice(0, 3),
      topGaps: [...match.missingRequiredSkills, ...match.missingPreferredSkills].slice(0, 4),
      recommendedChanges: plan.suggestions.slice(0, 5).map((s) => `${s.title}: ${s.detail}`),
      projectGaps: analyzeProjectGaps(profile, job, match, plan),
      resumeVersion: version,
    });
    setActiveTab('prepareApplication');
    showToast(`Application prep captured for ${job.title}.`);
  };

  /* ---------------------------------------------------------------- */
  /* Job-specific resume tailoring                                     */
  /* ---------------------------------------------------------------- */

  const startTailoring = async () => {
    if (!jobAnalysis) return;
    setTailoringStatus('running');
    setTailoringError(null);
    setActiveTab('tailorResume');
    try {
      const result = await createTailoringProposal(profile, jobAnalysis.job);
      // Refresh the provider snapshot so status badges never claim "AI
      // Enhanced" for a deterministic echo provider.
      fetchAIHealth(true).then(setAIHealth).catch(() => {});
      if (result.ok && result.state) {
        setTailoringReview(result.state);
        setTailoringStatus('ready');
        const total = result.state.proposal.changes.length;
        showToast(
          result.state.proposal.aiProviderStatus === 'ran'
            ? `Tailoring proposal ready — ${total} change${total === 1 ? '' : 's'} proposed, review before anything is applied.`
            : `Deterministic proposal ready — AI unavailable, ${total} evidence-safe suggestion${total === 1 ? '' : 's'} to review.`
        );
      } else {
        setTailoringStatus('error');
        setTailoringError(result.error ?? 'Tailoring failed.');
      }
    } catch (err) {
      setTailoringStatus('error');
      setTailoringError(err instanceof Error ? err.message : String(err));
    }
  };

  const decideTailoringChange = (changeId: string, decision: 'accepted' | 'rejected') => {
    if (!tailoringReview) return;
    setTailoringReview(setChangeDecision(tailoringReview, changeId, decision));
  };

  const decideAllTailoringChanges = (decision: 'accepted' | 'rejected') => {
    if (!tailoringReview) return;
    setTailoringReview(setAllChangesDecision(tailoringReview, decision));
  };

  const discardTailoring = () => {
    setTailoringReview(null);
    setTailoringStatus('idle');
    setTailoringError(null);
    setActiveTab('jobAnalysis');
    showToast('Tailored version discarded — your original resume is unchanged.');
  };

  /* ---------------------------------------------------------------- */
  /* Application Copilot                                               */
  /* ---------------------------------------------------------------- */

  const openPrepareApplication = () => {
    if (!jobAnalysis) return;
    prepareApplication();
  };

  const generateApplicationMaterials = async () => {
    if (!jobAnalysis) return;
    const { job, match, ats, plan } = jobAnalysis;
    setCopilotStatus('running');
    setCopilotError(null);
    try {
      const questions = buildQuestionsForJob(job, match);
      const result = await createApplicationCopilotState(
        profile,
        job,
        match,
        ats,
        plan,
        tailoringReview,
        questions
      );
      if (result.ok && result.state) {
        setCopilotState(result.state);
        setCopilotStatus('ready');
        const drafted = [
          result.state.coverLetter,
          result.state.recruiterMessage,
          ...result.state.answers,
        ].filter((a) => a.text.length > 0).length;
        const total = 2 + result.state.answers.length;
        showToast(
          result.state.aiStatus === 'ran'
            ? `Materials ready — ${drafted} of ${total} drafted from your evidence; review before use.`
            : 'AI unavailable — deterministic analysis intact; materials withheld pending evidence.'
        );
      } else {
        setCopilotStatus('error');
        setCopilotError(result.error ?? 'Copilot failed.');
        showToast(result.error ?? 'Copilot failed.');
      }
    } catch (err) {
      setCopilotStatus('error');
      setCopilotError(err instanceof Error ? err.message : String(err));
      showToast('Copilot failed — deterministic analysis is unaffected.');
    }
  };

  const editApplicationArtifact = (artifactId: string, text: string) => {
    setCopilotState((prev) => {
      if (!prev) return prev;
      const patch = (a: ApplicationArtifact): ApplicationArtifact =>
        a.id === artifactId ? { ...a, text, provenance: { ...a.provenance, source: 'user' as const } } : a;
      return {
        ...prev,
        coverLetter: patch(prev.coverLetter),
        recruiterMessage: patch(prev.recruiterMessage),
        answers: prev.answers.map(patch),
      };
    });
  };

  const decideApplicationArtifact = (artifactId: string, decision: 'accepted' | 'rejected') => {
    setCopilotState((prev) => {
      if (!prev) return prev;
      const patch = (a: ApplicationArtifact): ApplicationArtifact =>
        a.id === artifactId ? { ...a, status: decision } : a;
      return {
        ...prev,
        coverLetter: patch(prev.coverLetter),
        recruiterMessage: patch(prev.recruiterMessage),
        answers: prev.answers.map(patch),
      };
    });
  };

  const decideAllApplicationArtifacts = (decision: 'accepted' | 'rejected') => {
    setCopilotState((prev) => {
      if (!prev) return prev;
      const all = [prev.coverLetter, prev.recruiterMessage, ...prev.answers].map(
        (a) => ({ ...a, status: decision } as ApplicationArtifact)
      );
      return {
        ...prev,
        coverLetter: all[0]!,
        recruiterMessage: all[1]!,
        answers: all.slice(2),
      };
    });
  };

  const setCopilotResumeVersion = (version: ResumeVersionKind) => {
    setCopilotState((prev) => (prev ? { ...prev, resumeVersion: version } : prev));
    setPreparedApplication((prev) => (prev ? { ...prev, resumeVersion: version } : prev));
  };

  const trackPreparedApplication = (stage: ApplicationStage = 'SAVED') => {
    if (!jobAnalysis || !preparedApplication) return;
    const { job } = jobAnalysis;
    const matchScore = jobAnalysis.match.overallMatchScore;
    // Reuse the existing tracker path for mock-feed jobs when possible;
    // otherwise create a tracked record directly for pasted jobs.
    const existingJob = jobs.find((j) => j.title === job.title && j.company === job.company);
    if (existingJob) {
      addJobToApplications(existingJob.id, stage);
    } else {
      const newApp: ApplicationItem = {
        id: `app_${Date.now()}`,
        jobId: job.id,
        company: job.company || 'Unknown company',
        role: job.title,
        location: job.location || 'Not specified',
        stage,
        appliedDate: stage === 'APPLIED' ? new Date().toISOString().split('T')[0] : undefined,
        lastUpdated: 'Just now',
        notes: `Prepared via Application Copilot. Match ${matchScore}% · Estimated ATS ${preparedApplication.atsEstimate}. Resume version: ${preparedApplication.resumeVersion}.`,
        atsScoreAtApplication: preparedApplication.atsEstimate,
        matchScoreAtApplication: matchScore,
        resumeVersionUsed: preparedApplication.resumeVersion,
        applicationMethod: 'copilot',
        browserAgentReady: true,
        browserAgentStatus: 'Form Detected',
      };
      scheduleApplicationsSave((prev) => [newApp, ...prev]);
      showToast(`Tracked "${job.title}" in your pipeline (${stage}).`);
    }
    setPreparedApplications((prev) => [
      {
        id: `prep_${Date.now()}`,
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        preparedAt: new Date().toISOString(),
        resumeVersion: preparedApplication.resumeVersion,
        tailoredResume:
          preparedApplication.resumeVersion === 'tailored' && tailoringReview
            ? tailoringReview.acceptedResume
            : undefined,
        matchScore: matchScore,
        atsEstimate: preparedApplication.atsEstimate,
      },
      ...prev,
    ]);
    setActiveTab('applications');
  };
  const [skillGaps] = useState<SkillGapItem[]>(mockSkillGaps);
  const [milestones, setMilestones] = useState<RoadmapMilestone[]>(mockMilestones);
  /** Roadmap task completion, hydrated from (and synced to) the cloud profile. */
  const cloudRoadmapProgress = cloudProfile?.roadmap_progress ?? null;
  const roadmapHydratedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!cloudRoadmapProgress || roadmapHydratedRef.current === cloudProfile!.updated_at) return;
    roadmapHydratedRef.current = cloudProfile!.updated_at;
    setMilestones((prev) => applyRoadmapProgress(prev, cloudRoadmapProgress));
  }, [cloudRoadmapProgress, cloudProfile]);

  // Push local roadmap toggles into the cloud-backed profile (debounced save
  // is owned by AuthContext's saveProfileToCloud via updateProfile).
  const persistRoadmapProgress = useCallback(
    (nextMilestones: RoadmapMilestone[]) => {
      if (!auth?.user) return;
      const progress: Record<string, boolean> = {};
      for (const m of nextMilestones) {
        for (const t of m.tasks) {
          if (t.completed) progress[t.id] = true;
        }
        // Milestone-level status for future re-hydration fidelity.
        progress[`milestone:${m.id}`] = m.status === 'completed';
      }
      const current = profileRef.current;
      const nextProfile = { ...current, roadmapProgress: progress };
      setProfile(nextProfile);
      profileRef.current = nextProfile;
      // Cancel any pending debounced profile save so its older snapshot can't
      // land after this one and clobber the fresh roadmap progress.
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      auth.saveProfileToCloud(nextProfile).catch(() => {});
    },
    [auth?.user, auth?.saveProfileToCloud]
  );
  const [projects] = useState<RecommendedProject[]>(mockRecommendedProjects);
  const [rawJobs] = useState<RawJobListing[]>(mockJobs);

  const [settings, setSettings] = useState<UserSettings>({
    matchingStrategy: 'balanced',
    tailoredTone: 'technical',
    autoTrackEnabled: true,
    browserAgentSimulation: true,
  });

  // Matches are computed deterministically by the match engine whenever the
  // candidate profile or matching strategy changes. Pending review changes do
  // NOT affect scores — only accepted changes do.
  const jobs = useMemo<JobListing[]>(
    () =>
      rawJobs.map((job) => ({
        ...job,
        atsMatch: computeMatch(profile, job, { strategy: settings.matchingStrategy, projects }),
      })),
    [rawJobs, profile, settings.matchingStrategy, projects]
  );
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobFilterCategory, setJobFilterCategory] = useState<'ALL' | JobCategory>('ALL');
  const [applications, setApplications] = useState<ApplicationItem[]>(mockApplications);
  // Outcome intelligence: recomputed deterministically whenever the history changes.
  const outcomeReport = useMemo<OutcomeReport>(() => buildOutcomeReport(applications), [applications]);

  /* ---------------------------------------------------------------- */
  /* Cloud sync for applications (Supabase via backend API)            */
  /* ---------------------------------------------------------------- */
  const applicationsLoadedRef = useRef(false);
  const appSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate applications once after sign-in; cloud wins, mock is the fallback.
  useEffect(() => {
    if (!auth?.user || applicationsLoadedRef.current) return;
    applicationsLoadedRef.current = true;
    fetchApplications()
      .then((rows) => {
        // Cloud truth wins — including an empty list (new user = blank slate).
        setApplications(rows as unknown as ApplicationItem[]);
      })
      .catch(() => {
        // Offline / not configured: keep local mock data, retry never blocks UI.
      });
  }, [auth?.user]);

  // Debounced full-list sync after any applications mutation.
  const scheduleApplicationsSave = useCallback((updater: (prev: ApplicationItem[]) => ApplicationItem[]) => {
    setApplications((prev) => {
      const next = updater(prev);
      if (auth?.user) {
        if (appSaveTimerRef.current) clearTimeout(appSaveTimerRef.current);
        appSaveTimerRef.current = setTimeout(() => {
          syncApplications(next as unknown as ApplicationRow[]).catch(() => {});
        }, 1200);
      }
      return next;
    });
  }, [auth?.user]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const updateProfile = (updates: Partial<CandidateProfile>) => {
    // Only record provenance for fields the user actually changed.
    const changedKeys = Object.entries(updates).filter(
      ([key, value]) => (profile as unknown as Record<string, unknown>)[key] !== value
    );
    if (changedKeys.length > 0) {
      setFieldProvenance(prevProv => {
        const next = { ...prevProv };
        for (const [key] of changedKeys) next[key] = 'user';
        return next;
      });
    }
    setProfile(prev => {
      const nextProfile = { ...prev, ...updates };
      // Completeness is always derived, never trusted from the caller.
      nextProfile.profileCompleteness = computeProfileCompleteness(nextProfile);
      scheduleCloudSave(nextProfile);
      return nextProfile;
    });
    showToast('Profile updated successfully');
  };

  const addSkill = (skill: CandidateSkill) => {
    setProfile(prev => {
      if (prev.skills.some(s => s.name.toLowerCase() === skill.name.toLowerCase())) return prev;
      const nextProfile = { ...prev, skills: [...prev.skills, skill] };
      nextProfile.profileCompleteness = computeProfileCompleteness(nextProfile);
      scheduleCloudSave(nextProfile);
      return nextProfile;
    });
    showToast(`Added ${skill.name} to profile`);
  };

  const removeSkill = (skillName: string) => {
    setProfile(prev => {
      const nextProfile = { ...prev, skills: prev.skills.filter(s => s.name !== skillName) };
      nextProfile.profileCompleteness = computeProfileCompleteness(nextProfile);
      scheduleCloudSave(nextProfile);
      return nextProfile;
    });
    showToast(`Removed ${skillName}`);
  };

  /**
   * Resume upload flow — auto-applies parsed changes immediately.
   *  1. Extract text (PDF/DOCX).
   *  2. Parse into profile updates.
   *  3. Apply directly to the profile (no review modal).
   *  4. Run AI enrichment in background for extra suggestions.
   */
  const processResumeUpload = async (file: File) => {
    console.log('[AppContext] processResumeUpload called with file:', file.name, 'size:', file.size);
    const { processResumeUpload: extract } = await import('../lib/resumeExtraction');
    console.log('[AppContext] extract function loaded');
    const result = await extract(file, profile);
    console.log('[AppContext] extraction result:', JSON.stringify({ updatesKeys: Object.keys(result.updates), notes: result.notes, reliable: result.reliable }));

    // Immediately apply all deterministic parser changes to the profile.
    const changes = diffProfileUpdates(profile, result.updates);
    if (changes.length > 0) {
      const nextProfile = applyAcceptedChanges(profile, changes);
      const finalized = {
        ...nextProfile,
        profileCompleteness: computeProfileCompleteness(nextProfile),
        resumeFileName: file.name,
        resumeUploadedAt: 'Just now',
        lastParsedNotes: result.notes,
      };
      setProfile(finalized);
      scheduleCloudSave(finalized);

      // Record provenance for every field the parser updated.
      setFieldProvenance(prev => {
        const next = { ...prev };
        for (const change of changes) next[change.path] = change.source;
        return next;
      });

      const extractedFields = changes.map(c => c.field).join(', ');
      showToast(`Resume parsed — applied ${changes.length} change${changes.length === 1 ? '' : 's'}: ${extractedFields}.`);
    } else {
      showToast('Resume parsed — no new changes detected. Your profile is already up to date.');
    }

    // Store notes for display on the upload card.
    setProfile(prev => {
      const next = {
        ...prev,
        resumeFileName: file.name,
        resumeUploadedAt: 'Just now',
        lastParsedNotes: result.notes,
      };
      scheduleCloudSave(next);
      return next;
    });

    // AI enrichment runs in background — non-blocking, adds suggestions later.
    // Same health gate as analyzeJobDescription (skip when provider unconfigured).
    if ((aiHealth ? aiHealth.configured : true) && isAIEnrichmentAvailable()) {
      enrichResumeWithAI({
        resumeText: result.text,
        currentProfile: profile,
        parserOutput: result.updates,
      }).then((aiResult) => {
        if (aiResult.ok && aiResult.enrichment) {
          const aiChanges = aiEnrichmentToProposedChanges(aiResult.enrichment);
          if (aiChanges.length > 0) {
            setPendingReview({
              changes: aiChanges,
              source: {
                fileName: file.name,
                size: file.size,
                uploadedAt: 'Just now',
                notes: result.notes,
                reliable: result.reliable,
              },
              rawUpdates: result.updates,
              notes: result.notes,
              aiEnrichment: aiResult.enrichment,
              aiStatus: 'ran',
            });
            showToast(`AI found ${aiChanges.length} additional suggestion${aiChanges.length === 1 ? '' : 's'} — review in your profile.`);
          }
        }
      }).catch(() => {
        // AI enrichment failed — deterministic results are already applied, no action needed.
      });
    }

    return result;
  };

  /** Record resume provenance for accepted change paths, then finalize. */
  const finalizeAccepted = (nextProfile: CandidateProfile, accepted: ProposedProfileChange[], message: string) => {
    const finalized = {
      ...nextProfile,
      profileCompleteness: computeProfileCompleteness(nextProfile),
    };
    setProfile(finalized);
    scheduleCloudSave(finalized);
    if (accepted.length > 0) {
      setFieldProvenance(prev => {
        const next = { ...prev };
        for (const change of accepted) next[change.path] = change.source;
        return next;
      });
    }
    setPendingReview(null);
    showToast(message);
  };

  const acceptChange = (changeId: string) => {
    if (!pendingReview) return;
    const change = pendingReview.changes.find(c => c.id === changeId);
    if (!change) return;
    const nextProfile = applyAcceptedChanges(profile, [change]);
    const remaining = pendingReview.changes.filter(c => c.id !== changeId);
    finalizeAccepted(
      nextProfile,
      [change],
      remaining.length > 0
        ? `Change applied. ${remaining.length} change${remaining.length === 1 ? '' : 's'} left to review.`
        : 'Change applied. Review complete.'
    );
  };

  const rejectChange = (changeId: string) => {
    if (!pendingReview) return;
    const remaining = pendingReview.changes.filter(c => c.id !== changeId);
    if (remaining.length > 0) {
      setPendingReview({ ...pendingReview, changes: remaining });
      showToast('Change rejected. Field left unchanged.');
    } else {
      setPendingReview(null);
      showToast('Change rejected. Profile unchanged.');
    }
  };

  const acceptAllChanges = () => {
    if (!pendingReview) return;
    const acceptedCount = pendingReview.changes.length;
    const nextProfile = applyAcceptedChanges(profile, pendingReview.changes);
    finalizeAccepted(
      nextProfile,
      pendingReview.changes,
      acceptedCount > 0
        ? `Applied ${acceptedCount} change${acceptedCount === 1 ? '' : 's'} to your profile. Job matches updated.`
        : 'No changes to apply. Profile unchanged.'
    );
  };

  const rejectAllChanges = () => {
    if (!pendingReview) return;
    setPendingReview(null);
    showToast('All proposed changes discarded. Profile unchanged.');
  };

  const clearPendingReview = () => {
    setPendingReview(null);
  };

  const toggleMilestoneTask = (milestoneId: string, taskId: string) => {
    setMilestones(prev => {
      const next = prev.map(m => {
        if (m.id !== milestoneId) return m;
        const updatedTasks = m.tasks.map(t =>
          t.id === taskId ? { ...t, completed: !t.completed } : t
        );
        const completedCount = updatedTasks.filter(t => t.completed).length;
        const progressPercentage = Math.round((completedCount / updatedTasks.length) * 100);
        const status = progressPercentage === 100
          ? ('completed' as const)
          : progressPercentage > 0
            ? ('in_progress' as const)
            : ('upcoming' as const);
        return {
          ...m,
          tasks: updatedTasks,
          progressPercentage,
          status
        };
      });
      persistRoadmapProgress(next);
      return next;
    });
  };

  const updateApplicationStage = (appId: string, stage: ApplicationStage) => {
    scheduleApplicationsSave(prev =>
      prev.map(a =>
        a.id === appId
          ? {
              ...a,
              stage,
              lastUpdated: 'Just now',
              appliedDate: stage === 'APPLIED' && !a.appliedDate ? new Date().toISOString().split('T')[0] : a.appliedDate
            }
          : a
      )
    );
    showToast(`Moved application to ${stage}`);
  };

  const addJobToApplications = (jobId: string, stage: ApplicationStage = 'SAVED') => {
    const job = jobs.find(j => j.id === jobId);
    if (!job) return;

    // Check if already in applications
    const existing = applications.find(a => a.jobId === jobId);
    if (existing) {
      showToast(`${job.company} is already in your applications pipeline.`);
      return;
    }

    const newApp: ApplicationItem = {
      id: `app_${Date.now()}`,
      jobId: job.id,
      company: job.company,
      role: job.title,
      location: job.location,
      salaryRange: job.salaryRange,
      stage,
      appliedDate: stage === 'APPLIED' ? new Date().toISOString().split('T')[0] : undefined,
      lastUpdated: 'Just now',
      notes: `Targeting role. ATS Compatibility estimated at ${job.atsMatch.score}%.`,
      atsScoreAtApplication: job.atsMatch.score,
      browserAgentReady: true,
      browserAgentStatus: stage === 'APPLIED' ? 'Submitted Successfully' : 'Form Detected',
      applicationMethod: 'direct',
    };

    scheduleApplicationsSave(prev => [newApp, ...prev]);
    showToast(`Added ${job.company} (${job.title}) to ${stage}`);
  };

  const logOutcomeFeedback = (appId: string, feedback: OutcomeFeedback) => {
    scheduleApplicationsSave(prev =>
      prev.map(a =>
        a.id === appId
          ? { ...a, outcomeFeedback: feedback, lastUpdated: 'Just now' }
          : a
      )
    );
    showToast('Interview outcome and learnings logged to AI Copilot memory.');
  };

  const updateSettings = (newSettings: Partial<UserSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    showToast('Copilot preferences updated');
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        profile,
        updateProfile,
        addSkill,
        removeSkill,
        processResumeUpload,
        pendingReview,
        acceptChange,
        rejectChange,
        acceptAllChanges,
        rejectAllChanges,
        clearPendingReview,
        careerPaths,
        careerFits,
        selectedCareer,
        selectCareer,
        analyzeJobDescription,
        jobAnalysis,
        jobAIInsight,
        jobAIStatus,
        aiHealth,
        clearJobAnalysis,
        savedAnalyses,
        loadSavedAnalysis,
        preparedApplication,
        prepareApplication,
        startTailoring,
        tailoringReview,
        tailoringStatus,
        tailoringError,
        decideTailoringChange,
        decideAllTailoringChanges,
        discardTailoring,
        openPrepareApplication,
        generateApplicationMaterials,
        copilotState,
        copilotStatus,
        copilotError,
        editApplicationArtifact,
        decideApplicationArtifact,
        decideAllApplicationArtifacts,
        setCopilotResumeVersion,
        trackPreparedApplication,
        preparedApplications,
        skillGaps,
        milestones,
        toggleMilestoneTask,
        projects,
        jobs,
        activeJobId,
        setActiveJobId,
        jobFilterCategory,
        setJobFilterCategory,
        applications,
        outcomeReport,
        updateApplicationStage,
        addJobToApplications,
        logOutcomeFeedback,
        settings,
        updateSettings,
        isSettingsOpen,
        setIsSettingsOpen,
        searchQuery,
        setSearchQuery,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppProvider');
  return ctx;
};
