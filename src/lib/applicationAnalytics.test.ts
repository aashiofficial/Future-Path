/**
 * Tests for the deterministic career outcome intelligence engine.
 *
 * Coverage: outcome semantics (what counts as sent/responded), rates, funnel,
 * role-type and resume-version segmentation, feedback themes, insights with
 * evidence, next best action, empty/minimal histories, determinism.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ApplicationItem } from '../types/application.ts';
import {
  computeRates,
  computeFunnel,
  classifyRoleType,
  hasOutcomeSignal,
  segmentByRoleType,
  segmentByResumeVersion,
  segmentByFeedbackCategory,
  buildOutcomeInsights,
  nextBestAction,
  buildOutcomeReport,
} from './applicationAnalytics.ts';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

let seq = 0;
function makeApp(overrides: Partial<ApplicationItem> = {}): ApplicationItem {
  seq += 1;
  return {
    id: `app_test_${seq}`,
    jobId: `job_${seq}`,
    company: `Company${seq}`,
    role: 'Software Engineer',
    location: 'Remote',
    stage: 'APPLIED',
    lastUpdated: 'Just now',
    notes: '',
    atsScoreAtApplication: 80,
    browserAgentReady: false,
    ...overrides,
  };
}

const REJECTED_WITH_FEEDBACK = (overrides: Partial<ApplicationItem> = {}): ApplicationItem =>
  makeApp({
    stage: 'REJECTED',
    outcomeFeedback: {
      stageReached: 'REJECTED',
      feedbackCategory: 'Years of Experience',
      learningsNote: 'needed more systems depth',
      loggedAt: '2026-09-01',
    },
    ...overrides,
  });

/* ------------------------------------------------------------------ */
/* Outcome semantics                                                   */
/* ------------------------------------------------------------------ */

test('hasOutcomeSignal: SAVED is not an outcome; APPLIED/INTERVIEWING/OFFER are; bare REJECTED is not', () => {
  assert.equal(hasOutcomeSignal(makeApp({ stage: 'SAVED' })), false);
  assert.equal(hasOutcomeSignal(makeApp({ stage: 'APPLIED' })), true);
  assert.equal(hasOutcomeSignal(makeApp({ stage: 'INTERVIEWING' })), true);
  assert.equal(hasOutcomeSignal(makeApp({ stage: 'OFFER' })), true);
  assert.equal(hasOutcomeSignal(makeApp({ stage: 'REJECTED' })), false, 'bare rejection without feedback = pending signal');
  assert.equal(hasOutcomeSignal(REJECTED_WITH_FEEDBACK()), true, 'rejection WITH feedback is a real signal');
});

test('computeRates: 6 apps → 5 sent, 3 responded, 2 interviewed, silence=2', () => {
  const apps = [
    makeApp({ stage: 'SAVED' }), // not sent
    makeApp({ stage: 'APPLIED' }), // sent, silent
    makeApp({ stage: 'APPLIED' }), // sent, silent
    makeApp({ stage: 'INTERVIEWING' }), // sent, responded
    REJECTED_WITH_FEEDBACK(), // sent, responded (rejection IS a response)
    makeApp({ stage: 'OFFER' }),
  ];
  const rates = computeRates(apps);
  assert.equal(rates.sent, 5);
  assert.equal(rates.responses, 3);
  assert.equal(rates.interviews, 2, 'OFFER counts as interview-stage reached');
  assert.equal(rates.offers, 1);
  assert.equal(rates.silence, 2);
  assert.equal(rates.responseRate, 60);
  assert.equal(rates.interviewRate, 40);
  assert.equal(rates.offerRate, 20);
});

test('computeRates: empty history → all zeros, no division errors', () => {
  const rates = computeRates([]);
  assert.deepEqual(rates, {
    sent: 0, responses: 0, interviews: 0, offers: 0,
    responseRate: 0, interviewRate: 0, offerRate: 0, silence: 0,
  });
});

test('computeFunnel: stage reachability — rejected-with-feedback only counts as sent', () => {
  const apps = [
    makeApp({ stage: 'APPLIED' }),
    makeApp({ stage: 'INTERVIEWING' }),
    makeApp({ stage: 'OFFER' }),
    REJECTED_WITH_FEEDBACK(),
  ];
  const funnel = computeFunnel(apps);
  const byStage = Object.fromEntries(funnel.map((f) => [f.stage, f.count]));
  assert.equal(byStage['APPLIED'], 4, 'all 4 sent reached applied');
  assert.equal(byStage['INTERVIEWING'], 2, 'interviewing + offer reached interviewing');
  assert.equal(byStage['OFFER'], 1);
  assert.equal(funnel[0]!.conversionFromSent, 100);
});

/* ------------------------------------------------------------------ */
/* Classification + segmentation                                       */
/* ------------------------------------------------------------------ */

test('classifyRoleType: AI/ML, Frontend, Backend, Data, Security, fallback Other', () => {
  assert.equal(classifyRoleType('AI Solutions Engineer'), 'AI/ML');
  assert.equal(classifyRoleType('Machine Learning Engineer'), 'AI/ML');
  assert.equal(classifyRoleType('Frontend / Product Engineer'), 'Frontend');
  assert.equal(classifyRoleType('Systems & Backend Engineer'), 'Backend');
  assert.equal(classifyRoleType('Data Analyst'), 'Data');
  assert.equal(classifyRoleType('Security Engineer'), 'Security');
  assert.equal(classifyRoleType('Sales Engineer'), 'Other');
});

test('segmentByRoleType: AI/ML segment outperforms, sorted by interview rate', () => {
  const apps = [
    makeApp({ role: 'AI Engineer', stage: 'INTERVIEWING', company: 'A' }),
    makeApp({ role: 'AI Engineer', stage: 'APPLIED', company: 'B' }),
    makeApp({ role: 'Backend Engineer', stage: 'APPLIED', company: 'C' }),
    makeApp({ role: 'Backend Engineer', stage: 'APPLIED', company: 'D' }),
  ];
  const segs = segmentByRoleType(apps);
  const ai = segs.find((s) => s.key === 'AI/ML')!;
  const be = segs.find((s) => s.key === 'Backend')!;
  assert.equal(ai.rates.interviewRate, 50);
  assert.equal(be.rates.interviewRate, 0);
  assert.equal(segs[0]!.key, 'AI/ML', 'higher interview rate sorts first');
});

test('segmentByResumeVersion: legacy entries (no version) are excluded from the comparison', () => {
  const apps = [
    makeApp({ stage: 'INTERVIEWING', resumeVersionUsed: 'tailored' }),
    makeApp({ stage: 'APPLIED', resumeVersionUsed: 'tailored' }),
    makeApp({ stage: 'APPLIED', resumeVersionUsed: 'original' }),
    makeApp({ stage: 'APPLIED' }), // legacy — no version recorded
  ];
  const segs = segmentByResumeVersion(apps);
  assert.equal(segs.length, 2);
  assert.ok(segs.every((s) => s.total === 1 || s.total === 2));
  assert.ok(!segs.some((s) => s.total === 4));
});

test('segmentByFeedbackCategory: counts and rejection flags', () => {
  const apps = [
    REJECTED_WITH_FEEDBACK({ company: 'A' }),
    makeApp({ stage: 'INTERVIEWING', outcomeFeedback: { stageReached: 'INTERVIEWING', feedbackCategory: 'Technical Depth', learningsNote: 'x', loggedAt: '2026-09-02' } }),
    REJECTED_WITH_FEEDBACK({ company: 'B' }),
  ];
  const cats = segmentByFeedbackCategory(apps);
  const years = cats.find((c) => c.category === 'Years of Experience')!;
  assert.equal(years.count, 2);
  assert.equal(years.rejected, true);
  const tech = cats.find((c) => c.category === 'Technical Depth')!;
  assert.equal(tech.rejected, false);
});

/* ------------------------------------------------------------------ */
/* Insights                                                            */
/* ------------------------------------------------------------------ */

test('insights: role-type winner requires >=2 sent and cites evidence companies', () => {
  const apps = [
    makeApp({ role: 'AI Engineer', stage: 'INTERVIEWING', company: 'Anthropic-ish' }),
    makeApp({ role: 'AI Engineer', stage: 'APPLIED', company: 'OpenAI-ish' }),
    makeApp({ role: 'Backend Engineer', stage: 'APPLIED', company: 'Backend Co' }),
    makeApp({ role: 'Backend Engineer', stage: 'APPLIED', company: 'Backend Co 2' }),
  ];
  const insights = buildOutcomeInsights(apps);
  const winner = insights.find((i) => i.title.includes('AI/ML roles convert best'));
  assert.ok(winner, 'AI/ML should be flagged as the converting segment');
  assert.equal(winner!.kind, 'positive');
  assert.ok(winner!.evidence.includes('Anthropic-ish'), 'insight must cite its evidence');
});

test('insights: single sent application never produces a rate insight (min sample size)', () => {
  const apps = [
    makeApp({ role: 'AI Engineer', stage: 'INTERVIEWING', company: 'One Co' }),
  ];
  const insights = buildOutcomeInsights(apps);
  assert.equal(insights.find((i) => i.title.includes('convert best')), undefined, 'n=1 must not overclaim');
});

test('insights: silence warning fires at >=60% silence with >=4 sent', () => {
  const apps = [
    makeApp({ stage: 'APPLIED' }),
    makeApp({ stage: 'APPLIED' }),
    makeApp({ stage: 'APPLIED' }),
    makeApp({ stage: 'INTERVIEWING' }),
  ];
  const insights = buildOutcomeInsights(apps);
  const silence = insights.find((i) => i.title.includes('no response'));
  assert.ok(silence, '3/4 silent should trigger the warning');
  assert.equal(silence!.kind, 'warning');
});

test('insights: recurring rejection theme requires >=2 logged rejections', () => {
  const apps = [
    REJECTED_WITH_FEEDBACK({ company: 'A' }),
    REJECTED_WITH_FEEDBACK({ company: 'B' }),
    makeApp({ stage: 'APPLIED' }),
  ];
  const insights = buildOutcomeInsights(apps);
  const theme = insights.find((i) => i.title.includes('Years of Experience'));
  assert.ok(theme, 'two logged YoE rejections should surface the theme');
  assert.equal(theme!.kind, 'warning');
});

test('insights: offer is always surfaced', () => {
  const apps = [makeApp({ stage: 'OFFER', company: 'Dream Co' })];
  const insights = buildOutcomeInsights(apps);
  const offer = insights.find((i) => i.title.includes('Dream Co'));
  assert.ok(offer);
  assert.equal(offer!.kind, 'positive');
});

/* ------------------------------------------------------------------ */
/* Next best action                                                    */
/* ------------------------------------------------------------------ */

test('nextBestAction: unlogged interviews take priority', () => {
  const apps = [
    makeApp({ stage: 'INTERVIEWING' }),
    makeApp({ stage: 'SAVED' }),
    makeApp({ stage: 'SAVED' }),
    makeApp({ stage: 'SAVED' }),
  ];
  const action = nextBestAction(apps);
  assert.ok(action!.title.includes('Log outcome feedback'));
});

test('nextBestAction: saved roles next, then silent applications', () => {
  const saved = [makeApp({ stage: 'SAVED' }), makeApp({ stage: 'SAVED' }), makeApp({ stage: 'SAVED' })];
  assert.ok(nextBestAction(saved)!.title.includes('saved roles'));
  const silent = [makeApp({ stage: 'APPLIED' }), makeApp({ stage: 'APPLIED' }), makeApp({ stage: 'APPLIED' })];
  assert.ok(nextBestAction(silent)!.title.includes('awaiting response'));
});

test('nextBestAction: null when pipeline is clean', () => {
  assert.equal(nextBestAction([makeApp({ stage: 'SAVED' })]), null);
  assert.equal(nextBestAction([]), null);
});

/* ------------------------------------------------------------------ */
/* Full report + determinism                                           */
/* ------------------------------------------------------------------ */

test('report: full shape from a mixed history', () => {
  const apps = [
    makeApp({ stage: 'SAVED' }),
    makeApp({ role: 'AI Engineer', stage: 'INTERVIEWING', company: 'Nimbus' }),
    REJECTED_WITH_FEEDBACK({ role: 'Backend Engineer', company: 'Modal-ish' }),
    makeApp({ stage: 'APPLIED' }),
    makeApp({ stage: 'OFFER', company: 'Dream Co', role: 'AI Engineer' }),
  ];
  const report = buildOutcomeReport(apps);
  assert.equal(report.total, 5);
  assert.equal(report.saved, 1);
  assert.equal(report.rates.sent, 4);
  assert.equal(report.funnel.length, 3);
  assert.ok(report.byRoleType.length > 0);
  assert.ok(report.insights.some((i) => i.title.includes('Dream Co')));
  assert.ok(report.nextBestAction, 'unlogged interview at Nimbus should be the nba');
});

test('report: empty history produces a valid, all-zero report', () => {
  const report = buildOutcomeReport([]);
  assert.equal(report.total, 0);
  assert.equal(report.rates.sent, 0);
  assert.equal(report.funnel.every((f) => f.count === 0), true);
  assert.equal(report.insights.length, 0);
  assert.equal(report.nextBestAction, null);
});

test('determinism: same history in, identical report out', () => {
  const apps = [
    makeApp({ stage: 'INTERVIEWING', company: 'A', resumeVersionUsed: 'tailored' }),
    REJECTED_WITH_FEEDBACK({ company: 'B', resumeVersionUsed: 'original' }),
    makeApp({ stage: 'APPLIED', company: 'C', resumeVersionUsed: 'tailored' }),
    makeApp({ stage: 'SAVED', company: 'D' }),
  ];
  const a = buildOutcomeReport(apps);
  const b = buildOutcomeReport(apps);
  assert.deepEqual(a, b);
});
