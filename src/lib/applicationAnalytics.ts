/**
 * Career outcome intelligence — "What is actually working for me?".
 *
 * Fully deterministic: rates, funnel, per-role-type and per-resume-version
 * performance, and evidence-backed insights are all computed from the tracked
 * application history. No AI required for any number here — AI may later
 * *phrase* the story, but the numbers stay deterministic.
 *
 * Outcome semantics are honest by design:
 *  - SAVED is not an outcome (nothing was sent);
 *  - REJECTED requires a logged OutcomeFeedback to count as "outcome known" —
 *    a rejection with no feedback is indistinguishable from silence, so it
 *    stays "pending signal", not a response-rate denominator lie.
 *  - Missing metadata (match score, resume version) is excluded from the
 *    specific aggregation it would contaminate and counted as unknown.
 *
 * Pure functions: same applications in, same report out.
 */
import type { ApplicationItem, ApplicationStage } from '../types/application';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

/** Candidate-labeled archetype of an application's role, matched from its title. */
export type RoleType =
  | 'AI/ML'
  | 'Frontend'
  | 'Full-Stack'
  | 'Backend'
  | 'Data'
  | 'Security'
  | 'Other';

export interface RateSet {
  /** Sent = ever left SAVED (applied / interviewing / offer / rejected-with-feedback). */
  sent: number;
  /** Responses = moved beyond APPLIED (interviewing / offer / rejected-with-feedback). */
  responses: number;
  interviews: number;
  offers: number;
  /** responses / sent, 0 when sent === 0. */
  responseRate: number;
  /** interviews / sent, 0 when sent === 0. */
  interviewRate: number;
  /** offers / sent, 0 when sent === 0. */
  offerRate: number;
  /** sent − responses (interviewing+offer+rejected-with-feedback); never negative. */
  silence: number;
}

export interface FunnelStep {
  stage: ApplicationStage;
  label: string;
  count: number;
  /** Share of `sent` that ever reached this stage (offers also counted in interviews). */
  conversionFromSent: number;
}

export interface SegmentPerformance {
  key: string;
  label: string;
  /** Total tracked applications in this segment (all stages, incl. SAVED). */
  total: number;
  rates: RateSet;
}

export interface OutcomeInsight {
  kind: 'positive' | 'warning' | 'neutral';
  title: string;
  detail: string;
  /** The applications this insight was derived from (evidence, not vibes). */
  evidence: string[];
}

export interface OutcomeReport {
  total: number;
  saved: number;
  rates: RateSet;
  funnel: FunnelStep[];
  byRoleType: SegmentPerformance[];
  byResumeVersion: SegmentPerformance[];
  byFeedbackCategory: { category: string; count: number; rejected: boolean }[];
  insights: OutcomeInsight[];
  /** Deterministic "next best action" for the pipeline, or null when N/A. */
  nextBestAction: { title: string; detail: string } | null;
}

/* ------------------------------------------------------------------ */
/* Classification helpers                                              */
/* ------------------------------------------------------------------ */

const ROLE_TYPE_PATTERNS: [RoleType, RegExp][] = [
  ['AI/ML', /\bai\b|\bml\b|machine learning|llm|nlp|data scien|ai solution|prompt/i],
  ['Frontend', /frontend|front-end|ui engineer|product engineer|web engineer/i],
  ['Full-Stack', /full[\s-]?stack/i],
  ['Backend', /backend|back-end|systems|infrastructure|platform engineer|developer platform/i],
  ['Data', /data (analyst|engineer)|analytics|business intelligence/i],
  ['Security', /security|appsec|infosec/i],
];

export function classifyRoleType(role: string): RoleType {
  for (const [type, pattern] of ROLE_TYPE_PATTERNS) {
    if (pattern.test(role)) return type;
  }
  return 'Other';
}

/**
 * An application counts as "outcome known" when it was actually sent AND the
 * history records a real signal. A bare REJECTED stage with no feedback log is
 * treated as "pending signal" — honest about what the history does and does
 * not know.
 */
export function hasOutcomeSignal(app: ApplicationItem): boolean {
  if (app.stage === 'SAVED') return false;
  if (app.stage === 'REJECTED') return Boolean(app.outcomeFeedback);
  return true; // APPLIED / INTERVIEWING / OFFER are real signals
}

/* ------------------------------------------------------------------ */
/* Rates + funnel                                                      */
/* ------------------------------------------------------------------ */

export function computeRates(apps: ApplicationItem[]): RateSet {
  const sent = apps.filter((a) => hasOutcomeSignal(a)).length;
  const responded = apps.filter(
    (a) => a.stage === 'INTERVIEWING' || a.stage === 'OFFER' || (a.stage === 'REJECTED' && Boolean(a.outcomeFeedback))
  );
  const interviews = apps.filter((a) => a.stage === 'INTERVIEWING' || a.stage === 'OFFER');
  const offers = apps.filter((a) => a.stage === 'OFFER');
  const pct = (n: number) => (sent === 0 ? 0 : Math.round((n / sent) * 100));
  return {
    sent,
    responses: responded.length,
    interviews: interviews.length,
    offers: offers.length,
    responseRate: pct(responded.length),
    interviewRate: pct(interviews.length),
    offerRate: pct(offers.length),
    silence: Math.max(0, sent - responded.length),
  };
}

const FUNNEL_ORDER: { stage: ApplicationStage; label: string }[] = [
  { stage: 'APPLIED', label: 'Sent' },
  { stage: 'INTERVIEWING', label: 'Interviewing' },
  { stage: 'OFFER', label: 'Offer' },
];

export function computeFunnel(apps: ApplicationItem[]): FunnelStep[] {
  const sent = apps.filter((a) => hasOutcomeSignal(a)).length;
  const everIn = (stage: ApplicationStage) =>
    apps.filter((a) => {
      if (!hasOutcomeSignal(a)) return false;
      // An app's CURRENT stage implies the stages it passed through, except
      // REJECTED — without feedback we don't know how far it got.
      if (a.stage === 'REJECTED') return stage === 'APPLIED' && Boolean(a.outcomeFeedback);
      const order: ApplicationStage[] = ['APPLIED', 'INTERVIEWING', 'OFFER'];
      return order.indexOf(a.stage) >= order.indexOf(stage);
    }).length;
  return FUNNEL_ORDER.map(({ stage, label }) => ({
    stage,
    label,
    count: everIn(stage),
    conversionFromSent: sent === 0 ? 0 : Math.round((everIn(stage) / sent) * 100),
  }));
}

/* ------------------------------------------------------------------ */
/* Segmentation                                                        */
/* ------------------------------------------------------------------ */

export function segmentBy<T extends string>(
  apps: ApplicationItem[],
  keyOf: (app: ApplicationItem) => T | undefined,
  labelOf: (key: T) => string,
): SegmentPerformance[] {
  const groups = new Map<T, ApplicationItem[]>();
  for (const app of apps) {
    const key = keyOf(app);
    if (key === undefined) continue;
    const list = groups.get(key) ?? [];
    list.push(app);
    groups.set(key, list);
  }
  const segments = [...groups.entries()].map(([key, list]) => ({
    key,
    label: labelOf(key),
    total: list.length,
    rates: computeRates(list),
  }));
  // Deterministic order: interview rate desc, then volume desc, then key.
  segments.sort((a, b) => {
    if (b.rates.interviewRate !== a.rates.interviewRate) return b.rates.interviewRate - a.rates.interviewRate;
    if (b.total !== a.total) return b.total - a.total;
    return a.key.localeCompare(b.key);
  });
  return segments;
}

export function segmentByRoleType(apps: ApplicationItem[]): SegmentPerformance[] {
  return segmentBy(apps, (a) => classifyRoleType(a.role), (k) => k);
}

export function segmentByResumeVersion(apps: ApplicationItem[]): SegmentPerformance[] {
  return segmentBy(
    apps,
    (a) => a.resumeVersionUsed,
    (k) => (k === 'tailored' ? 'Tailored resume' : 'Original resume')
  );
}

export function segmentByFeedbackCategory(
  apps: ApplicationItem[]
): { category: string; count: number; rejected: boolean }[] {
  const counts = new Map<string, { count: number; rejected: boolean }>();
  for (const app of apps) {
    const feedback = app.outcomeFeedback;
    if (!feedback?.feedbackCategory) continue;
    const key = feedback.feedbackCategory;
    const entry = counts.get(key) ?? { count: 0, rejected: app.stage === 'REJECTED' };
    entry.count += 1;
    entry.rejected = entry.rejected || app.stage === 'REJECTED';
    counts.set(key, entry);
  }
  return [...counts.entries()]
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

/* ------------------------------------------------------------------ */
/* Insights                                                            */
/* ------------------------------------------------------------------ */

const MIN_SEGMENT_FOR_RATES = 2;

/**
 * Deterministic, evidence-cited insights. Every insight names the companies
 * it is derived from. Minimum sample sizes are enforced so the report never
 * overclaims from one data point.
 */
export function buildOutcomeInsights(apps: ApplicationItem[]): OutcomeInsight[] {
  const insights: OutcomeInsight[] = [];
  const companiesOf = (list: ApplicationItem[]) => list.map((a) => a.company).slice(0, 5);

  /* 1. Role-type winners (requires ≥2 sent in the segment). */
  const roleSegments = segmentByRoleType(apps).filter((s) => s.rates.sent >= MIN_SEGMENT_FOR_RATES);
  const overall = computeRates(apps);
  for (const seg of roleSegments) {
    if (seg.rates.interviewRate > overall.interviewRate && seg.rates.interviews > 0) {
      insights.push({
        kind: 'positive',
        title: `${seg.label} roles convert best for you`,
        detail: `${seg.rates.interviewRate}% interview rate (${seg.rates.interviews}/${seg.rates.sent} sent) vs ${overall.interviewRate}% overall. Lean into ${seg.label} postings.`,
        evidence: companiesOf(apps.filter((a) => classifyRoleType(a.role) === seg.key)),
      });
    } else if (seg.rates.sent >= 2 && seg.rates.interviews === 0) {
      insights.push({
        kind: 'warning',
        title: `${seg.label} roles are not converting yet`,
        detail: `0 interviews from ${seg.rates.sent} sent. Review the improvement plans for those roles before sending more.`,
        evidence: companiesOf(apps.filter((a) => classifyRoleType(a.role) === seg.key)),
      });
    }
  }

  /* 2. Resume-version comparison (requires ≥2 sent per version). */
  const versions = segmentByResumeVersion(apps).filter((s) => s.rates.sent >= MIN_SEGMENT_FOR_RATES);
  if (versions.length === 2) {
    const [a, b] = versions;
    const better = a.rates.interviewRate >= b.rates.interviewRate ? a : b;
    const worse = better === a ? b : a;
    if (better.rates.interviewRate > worse.rates.interviewRate) {
      insights.push({
        kind: 'positive',
        title: `${better.label} is performing better`,
        detail: `${better.rates.interviewRate}% vs ${worse.rates.interviewRate}% interview rate (${better.rates.interviews}/${better.rates.sent} vs ${worse.rates.interviews}/${worse.rates.sent} sent). Small sample — direction, not proof.`,
        evidence: companiesOf(
          apps.filter((app) => (better.label === 'Tailored resume' ? app.resumeVersionUsed === 'tailored' : app.resumeVersionUsed !== 'tailored'))
        ),
      });
    }
  }

  /* 3. Silence warning. */
  if (overall.sent >= 4 && overall.silence / overall.sent >= 0.6) {
    insights.push({
      kind: 'warning',
      title: 'Most of your sent applications get no response',
      detail: `${overall.silence} of ${overall.sent} sent applications are silent. Follow up where appropriate, and prioritize roles with higher match scores.`,
      evidence: [],
    });
  }

  /* 4. Feedback-theme signal: recurring rejection reason. */
  const categories = segmentByFeedbackCategory(apps).filter((c) => c.rejected && c.count >= 2);
  for (const cat of categories) {
    insights.push({
      kind: 'warning',
      title: `Recurring outcome theme: ${cat.category}`,
      detail: `${cat.count} outcomes logged in "${cat.category}". Read the logged learnings below and adjust targeting or skills accordingly.`,
      evidence: companiesOf(apps.filter((a) => a.outcomeFeedback?.feedbackCategory === cat.category)),
    });
  }

  /* 5. Offer — always worth surfacing. */
  const offers = apps.filter((a) => a.stage === 'OFFER');
  if (offers.length > 0) {
    insights.push({
      kind: 'positive',
      title: `Offer stage reached at ${offers.map((o) => o.company).join(', ')}`,
      detail: 'The pipeline works end to end — study what differed for this role.',
      evidence: companiesOf(offers),
    });
  }

  return insights.slice(0, 6);
}

/* ------------------------------------------------------------------ */
/* Next best action                                                    */
/* ------------------------------------------------------------------ */

/**
 * One deterministic, honest nudge derived from the current pipeline state.
 * Never fabricates urgency; returns null when nothing is actionable.
 */
export function nextBestAction(apps: ApplicationItem[]): { title: string; detail: string } | null {
  const interviewing = apps.filter((a) => a.stage === 'INTERVIEWING' && a.outcomeFeedback === undefined);
  if (interviewing.length > 0) {
    return {
      title: `Log outcome feedback for ${interviewing.length} interview${interviewing.length === 1 ? '' : 's'}`,
      detail: `Interviews at ${companies(interviewing)} have no logged learnings yet — every logged outcome sharpens this report.`,
    };
  }
  const saved = apps.filter((a) => a.stage === 'SAVED');
  if (saved.length >= 3) {
    return {
      title: `${saved.length} saved roles are waiting`,
      detail: `You have strong prep for ${companies(saved.slice(0, 3))} — decide: prepare materials, or drop them to keep the pipeline honest.`,
    };
  }
  const silent = apps.filter((a) => a.stage === 'APPLIED' && !a.outcomeFeedback);
  if (silent.length >= 3) {
    return {
      title: `${silent.length} applications awaiting response`,
      detail: `Sent to ${companies(silent.slice(0, 3))} with no response yet. A polite follow-up is reasonable.`,
    };
  }
  return null;
}

function companies(apps: ApplicationItem[]): string {
  return apps.map((a) => a.company).slice(0, 3).join(', ');
}

/* ------------------------------------------------------------------ */
/* Full report                                                         */
/* ------------------------------------------------------------------ */

export function buildOutcomeReport(apps: ApplicationItem[]): OutcomeReport {
  const rates = computeRates(apps);
  return {
    total: apps.length,
    saved: apps.filter((a) => a.stage === 'SAVED').length,
    rates,
    funnel: computeFunnel(apps),
    byRoleType: segmentByRoleType(apps),
    byResumeVersion: segmentByResumeVersion(apps),
    byFeedbackCategory: segmentByFeedbackCategory(apps),
    insights: buildOutcomeInsights(apps),
    nextBestAction: nextBestAction(apps),
  };
}
