import React, { useState } from 'react';
import {
  Layers,
  Bot,
  Send,
  Calendar,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowRight,
  Sparkles,
  Edit3,
  HelpCircle,
  Clock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ApplicationItem, ApplicationStage, OutcomeFeedback } from '../../types/application';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { ProgressBar } from '../common/ProgressBar';
import { TrendingUp, ShieldCheck, Lightbulb, AlertTriangle } from 'lucide-react';
import type { OutcomeInsight } from '../../lib/applicationAnalytics.ts';

/** One evidence-cited insight card. */
const InsightCard: React.FC<{ insight: OutcomeInsight }> = ({ insight }) => {
  const meta = {
    positive: { icon: <TrendingUp size={13} />, cls: 'text-lime-400', border: 'border-lime-400/25', bg: 'bg-lime-400/5' },
    warning: { icon: <AlertTriangle size={13} />, cls: 'text-amber-400', border: 'border-amber-400/25', bg: 'bg-amber-400/5' },
    neutral: { icon: <Lightbulb size={13} />, cls: 'text-periwinkle-300', border: 'border-periwinkle-300/25', bg: 'bg-periwinkle-300/5' },
  }[insight.kind];
  return (
    <div className={`p-3.5 rounded-lg border ${meta.border} ${meta.bg} space-y-1`}>
      <p className={`text-xs font-semibold flex items-center gap-1.5 ${meta.cls}`}>
        {meta.icon} {insight.title}
      </p>
      <p className="text-[11px] text-zinc-300 leading-relaxed">{insight.detail}</p>
      {insight.evidence.length > 0 && (
        <p className="text-[10px] font-mono text-zinc-500">Evidence: {insight.evidence.join(', ')}</p>
      )}
    </div>
  );
};

export const ApplicationsView: React.FC = () => {
  const {
    applications,
    outcomeReport,
    updateApplicationStage,
    logOutcomeFeedback,
    setActiveJobId,
    setActiveTab,
    showToast,
  } = useApp();

  const [activeFeedbackApp, setActiveFeedbackApp] = useState<ApplicationItem | null>(null);
  const [feedbackCategory, setFeedbackCategory] = useState<OutcomeFeedback['feedbackCategory']>('Technical Depth');
  const [learningsNote, setLearningsNote] = useState('');
  const [interviewQuestion, setInterviewQuestion] = useState('');
  const [suggestedSkill, setSuggestedSkill] = useState('');

  const stages: { id: ApplicationStage; label: string; countColor: string }[] = [
    { id: 'SAVED', label: 'Watchlist / Saved', countColor: 'text-zinc-400' },
    { id: 'APPLIED', label: 'Applied', countColor: 'text-sky-400' },
    { id: 'INTERVIEWING', label: 'Interviewing', countColor: 'text-emerald-400' },
    { id: 'OFFER', label: 'Offer Received', countColor: 'text-emerald-300' },
    { id: 'REJECTED', label: 'Outcome Logged', countColor: 'text-rose-400' },
  ];

  const handleOpenFeedback = (app: ApplicationItem) => {
    setActiveFeedbackApp(app);
    setFeedbackCategory(app.outcomeFeedback?.feedbackCategory || 'Technical Depth');
    setLearningsNote(app.outcomeFeedback?.learningsNote || '');
    setInterviewQuestion(app.outcomeFeedback?.interviewQuestionsEncountered?.[0] || '');
    setSuggestedSkill(app.outcomeFeedback?.suggestedSkillAdjustment || '');
  };

  const handleSaveFeedback = () => {
    if (!activeFeedbackApp) return;

    const feedback: OutcomeFeedback = {
      stageReached: activeFeedbackApp.stage,
      feedbackCategory,
      learningsNote: learningsNote || 'Logged interview notes for AI Copilot recalibration.',
      suggestedSkillAdjustment: suggestedSkill,
      interviewQuestionsEncountered: interviewQuestion ? [interviewQuestion] : [],
      loggedAt: new Date().toISOString().split('T')[0],
    };

    logOutcomeFeedback(activeFeedbackApp.id, feedback);
    setActiveFeedbackApp(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
              Pipeline & Intelligence
            </span>
            <span className="text-xs text-zinc-400 font-mono">
              Learning Feedback Loop
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-100">
            Application Tracker & Outcome Feedback
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Track active interviews, prep for browser agent auto-submissions, and teach Copilot from interview outcomes.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="emerald"
            size="sm"
            onClick={() => setActiveTab('jobs')}
          >
            Find More Roles
          </Button>
        </div>
      </div>

      {/* Outcome intelligence — deterministic, evidence-cited */}
      <div className="p-6 rounded-xl border border-ink-500/70 bg-ink-800/70 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <ShieldCheck size={15} className="text-lime-400" />
            What's actually working — outcome intelligence
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            computed from your tracked history · no AI involved in any number
          </span>
        </div>

        {/* Rates + funnel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">Your rates</span>
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800">
                <p className="text-2xl font-bold font-mono text-ivory">{outcomeReport.rates.responseRate}%</p>
                <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">Response rate</p>
              </div>
              <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800">
                <p className="text-2xl font-bold font-mono text-lime-400">{outcomeReport.rates.interviewRate}%</p>
                <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">Interview rate</p>
              </div>
              <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800">
                <p className="text-2xl font-bold font-mono text-periwinkle-300">{outcomeReport.rates.offerRate}%</p>
                <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">Offer rate</p>
              </div>
            </div>
            <p className="text-[10px] text-zinc-500 font-mono leading-relaxed">
              {outcomeReport.rates.sent} sent · {outcomeReport.rates.responses} responded · {outcomeReport.rates.silence} silent · {outcomeReport.total} tracked ({outcomeReport.saved} saved, not sent)
            </p>
            <p className="text-[10px] text-zinc-500 font-mono leading-relaxed">
              A bare rejection without logged learnings stays "pending signal" — it is not counted as a response, because silence and rejection are different signals.
            </p>
          </div>

          <div className="space-y-3">
            <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">Funnel (share of sent)</span>
            {outcomeReport.funnel.map((step) => (
              <div key={step.stage} className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-zinc-300">{step.label}</span>
                  <span className="text-ivory">{step.count} · {step.conversionFromSent}%</span>
                </div>
                <ProgressBar value={step.conversionFromSent} size="sm" variant="periwinkle" />
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">By role type</span>
            {outcomeReport.byRoleType.length === 0 && <p className="text-[11px] text-zinc-500">No tracked applications yet.</p>}
            {outcomeReport.byRoleType.map((seg) => (
              <div key={seg.key} className="flex items-center justify-between gap-3 text-[11px]">
                <div className="min-w-0">
                  <p className="text-zinc-200 font-medium">{seg.label}</p>
                  <p className="text-zinc-500 font-mono">{seg.total} tracked · {seg.rates.sent} sent</p>
                </div>
                <span className="font-mono text-ivory shrink-0">{seg.rates.interviewRate}% interview</span>
              </div>
            ))}
          </div>
</div>

        {/* Insights + next best action */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">Evidence-backed insights</span>
            {outcomeReport.insights.length === 0 && (
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Not enough history for reliable patterns yet. Track outcomes — especially logged learnings — and insights appear here.
              </p>
            )}
            {outcomeReport.insights.map((insight, i) => (
              <InsightCard key={i} insight={insight} />
            ))}
          </div>

          <div className="space-y-2.5">
            <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">Next best action</span>
            {outcomeReport.nextBestAction ? (
              <div className="p-3.5 rounded-lg border border-periwinkle-300/25 bg-periwinkle-300/5 space-y-1">
                <p className="text-xs font-semibold text-periwinkle-300">{outcomeReport.nextBestAction.title}</p>
                <p className="text-[11px] text-zinc-300 leading-relaxed">{outcomeReport.nextBestAction.detail}</p>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-500 leading-relaxed">Pipeline is clean — nothing actionable right now.</p>
            )}
            {outcomeReport.byFeedbackCategory.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-zinc-400 tracking-wider">Outcome themes</span>
                {outcomeReport.byFeedbackCategory.map((cat) => (
                  <div key={cat.category} className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300">{cat.category}</span>
                    <span className={`font-mono ${cat.rejected ? 'text-rose-400' : 'text-lime-400'}`}>× {cat.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Browser Agent Status Notice */}
      <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
            <Bot size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-semibold text-zinc-200">
                Browser Application Agent: Ready for Stage 2
              </h4>
              <span className="text-[10px] font-mono px-2 py-0.2 bg-zinc-800 text-zinc-400 rounded">
                Autonomous Form Automation
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Candidate profile tokens and customized responses are pre-mapped for Greenhouse, Lever, and Ashby forms.
            </p>
          </div>
        </div>

        <span className="text-xs font-mono text-emerald-400 shrink-0 px-3 py-1 rounded bg-zinc-900 border border-emerald-500/30">
          Agent Status: Connected
        </span>
      </div>

      {/* Kanban Pipeline Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {stages.map((stage) => {
          const stageApps = applications.filter((a) => a.stage === stage.id);
          return (
            <div
              key={stage.id}
              className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-3.5 flex flex-col min-h-[480px]"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800/80">
                <span className="text-xs font-semibold uppercase tracking-wider font-mono text-zinc-300">
                  {stage.label}
                </span>
                <span className={`text-xs font-mono font-bold ${stage.countColor}`}>
                  {stageApps.length}
                </span>
              </div>

              {/* Cards in Column */}
              <div className="space-y-3 flex-1 overflow-y-auto">
                {stageApps.length === 0 ? (
                  <div className="text-center py-12 text-zinc-600 text-xs font-mono">
                    No applications
                  </div>
                ) : (
                  stageApps.map((app) => (
                    <div
                      key={app.id}
                      className="p-3.5 rounded-lg bg-zinc-900 border border-zinc-800/90 hover:border-zinc-700 transition-all space-y-3 shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-zinc-100">{app.company}</span>
                          <span className="text-[11px] font-mono font-semibold text-emerald-400">
                            {app.atsScoreAtApplication}% ATS
                          </span>
                        </div>
                        <p className="text-xs text-zinc-300 font-medium leading-snug">{app.role}</p>
                        <p className="text-[11px] text-zinc-400 mt-1">{app.location}</p>
                      </div>

                      {/* Notes snippet */}
                      <p className="text-[11px] text-zinc-400 bg-zinc-950 p-2 rounded border border-zinc-850 line-clamp-2">
                        {app.notes}
                      </p>

                      {/* Outcome feedback badge if present */}
                      {app.outcomeFeedback && (
                        <div className="p-2 rounded bg-purple-950/20 border border-purple-500/25 text-[11px] space-y-1">
                          <span className="text-purple-300 font-semibold font-mono block">
                            Learnings Logged:
                          </span>
                          <p className="text-zinc-300 line-clamp-2">
                            {app.outcomeFeedback.learningsNote}
                          </p>
                        </div>
                      )}

                      {/* Stage Mover Selector */}
                      <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                        <select
                          value={app.stage}
                          onChange={(e) => updateApplicationStage(app.id, e.target.value as ApplicationStage)}
                          className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-[11px] text-zinc-300 focus:outline-none"
                        >
                          <option value="SAVED">Saved</option>
                          <option value="APPLIED">Applied</option>
                          <option value="INTERVIEWING">Interviewing</option>
                          <option value="OFFER">Offer</option>
                          <option value="REJECTED">Rejected</option>
                        </select>

                        <button
                          onClick={() => handleOpenFeedback(app)}
                          className="text-[11px] text-zinc-400 hover:text-emerald-400 transition-colors flex items-center gap-1"
                          title="Log feedback & interview notes"
                        >
                          <Edit3 size={12} />
                          <span>Notes</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Outcome Feedback Modal */}
      {activeFeedbackApp && (
        <Modal
          isOpen={true}
          onClose={() => setActiveFeedbackApp(null)}
          title={`Log Outcome & Learnings: ${activeFeedbackApp.company}`}
          subtitle={`Teach Copilot how to refine skill recommendations and future interview prep.`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="font-semibold text-zinc-300 uppercase tracking-wider font-mono block mb-1.5">
                Feedback Area / Primary Reason
              </label>
              <select
                value={feedbackCategory}
                onChange={(e) => setFeedbackCategory(e.target.value as any)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-zinc-200 text-xs focus:outline-none focus:border-zinc-700"
              >
                <option value="Technical Depth">Technical Depth (Coding / Algorithms)</option>
                <option value="System Design">System Design & Architecture</option>
                <option value="Years of Experience">Years of Experience / Seniority Delta</option>
                <option value="Culture">Team & Cultural Alignment</option>
                <option value="Ghosted/No Reply">Ghosted / Recruiter No Reply</option>
                <option value="Offer Accepted">Offer Extended</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-zinc-300 uppercase tracking-wider font-mono block mb-1.5">
                Key Interview Questions Encountered
              </label>
              <input
                type="text"
                value={interviewQuestion}
                onChange={(e) => setInterviewQuestion(e.target.value)}
                placeholder="e.g. How do you tune HNSW vector indexing for low recall variance?"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-zinc-200 text-xs focus:outline-none focus:border-zinc-700 font-sans"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-300 uppercase tracking-wider font-mono block mb-1.5">
                Learnings & Recalibration Notes
              </label>
              <textarea
                rows={3}
                value={learningsNote}
                onChange={(e) => setLearningsNote(e.target.value)}
                placeholder="What did the interviewer focus on? What could be improved in your profile or answers?"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-zinc-200 text-xs focus:outline-none focus:border-zinc-700 font-sans leading-relaxed"
              />
            </div>

            <div>
              <label className="font-semibold text-zinc-300 uppercase tracking-wider font-mono block mb-1.5">
                Suggested Skill Adjustment to Roadmap
              </label>
              <input
                type="text"
                value={suggestedSkill}
                onChange={(e) => setSuggestedSkill(e.target.value)}
                placeholder="e.g. Add sliding-window caching to project DevSync"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-2.5 text-zinc-200 text-xs focus:outline-none focus:border-zinc-700"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveFeedbackApp(null)}
              >
                Cancel
              </Button>
              <Button
                variant="emerald"
                size="sm"
                onClick={handleSaveFeedback}
              >
                Save & Recalibrate Copilot
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
