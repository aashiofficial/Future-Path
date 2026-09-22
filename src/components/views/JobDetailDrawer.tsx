import React, { useMemo, useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Copy,
  Check,
  Briefcase,
  ArrowRight,
  Target,
  FileText,
  Send,
  RefreshCw,
  GraduationCap,
  Crosshair,
  FolderGit2,
  Gauge,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';
import { computeMatch } from '../../lib/matchEngine';
import { MatchCategoryKey } from '../../types/match';

const CATEGORY_ICONS: Record<MatchCategoryKey, React.ReactNode> = {
  required_skills: <Target size={13} />,
  preferred_skills: <Sparkles size={13} />,
  experience: <Briefcase size={13} />,
  education: <GraduationCap size={13} />,
  title_alignment: <Crosshair size={13} />,
  project_evidence: <FolderGit2 size={13} />,
  resume_structure: <FileText size={13} />,
};

export const JobDetailDrawer: React.FC = () => {
  const {
    jobs,
    activeJobId,
    setActiveJobId,
    addJobToApplications,
    profile,
    settings,
    projects,
    showToast,
    setActiveTab,
  } = useApp();

  const [activeTabSection, setActiveTabSection] = useState<'ats' | 'materials' | 'description'>('ats');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [recalcTick, setRecalcTick] = useState(0);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const job = jobs.find((j) => j.id === activeJobId) ?? null;

  // Re-derive the match locally so "Recalculate Match" re-runs the engine.
  // Deterministic: identical inputs always produce the identical result.
  const match = useMemo(
    () => (job ? computeMatch(profile, job, { strategy: settings.matchingStrategy, projects }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recalcTick intentionally re-runs the engine
    [job, profile, settings.matchingStrategy, projects, recalcTick]
  );

  if (!job || !match) return null;

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Copied tailored content to clipboard!');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleAddToApplications = () => {
    addJobToApplications(job.id, 'APPLIED');
    setActiveTab('applications');
    setActiveJobId(null);
  };

  const handleRecalculate = () => {
    setIsRecalculating(true);
    setTimeout(() => {
      setRecalcTick((t) => t + 1);
      setIsRecalculating(false);
      showToast(`Match recalculated against your current profile: ${match.score}% overall, ${match.atsEstimate}% estimated ATS.`);
    }, 450);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={() => setActiveJobId(null)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-2xl bg-[#121214] border-l border-zinc-800 shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="p-6 border-b border-zinc-800/80 bg-zinc-900/60">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-zinc-800 flex items-center justify-center text-2xl shrink-0 border border-zinc-700/60">
                  {job.logo}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="text-lg font-bold text-zinc-100">{job.title}</h3>
                    <Badge category={match.category} size="sm">
                      {match.category === 'APPLY_NOW'
                        ? 'APPLY NOW'
                        : match.category === 'TAKE_A_CHANCE'
                        ? 'TAKE A CHANCE'
                        : 'WATCHLIST'}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-400">
                    <span className="text-zinc-200 font-semibold">{job.company}</span> • {job.location} • {job.salaryRange}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setActiveJobId(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Sub Navigation Tabs */}
            <div className="flex items-center gap-2 mt-6 border-b border-zinc-800 -mb-6 pb-2 text-xs font-medium">
              <button
                onClick={() => setActiveTabSection('ats')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  activeTabSection === 'ats'
                    ? 'bg-zinc-800 text-emerald-400 font-semibold border border-zinc-700'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Match & ATS Diagnostic
              </button>
              <button
                onClick={() => setActiveTabSection('materials')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  activeTabSection === 'materials'
                    ? 'bg-zinc-800 text-emerald-400 font-semibold border border-zinc-700'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Tailored Application Kit
              </button>
              <button
                onClick={() => setActiveTabSection('description')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  activeTabSection === 'description'
                    ? 'bg-zinc-800 text-emerald-400 font-semibold border border-zinc-700'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Job Description
              </button>
            </div>
          </div>

          {/* Scrollable Content Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* TAB 1: MATCH & ATS DIAGNOSTIC */}
            {activeTabSection === 'ats' && (
              <div className="space-y-6">
                {/* Score Gauge Card */}
                <div className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-4">
                  <div className="flex items-start justify-between gap-6">
                    <div>
                      <span className="text-xs font-mono uppercase text-zinc-400 block mb-1">
                        Overall Match
                      </span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-black font-mono text-emerald-400">
                          {match.score}%
                        </span>
                        <span className="text-xs font-semibold text-zinc-200 px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700">
                          {match.rating}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/25">
                          Estimated ATS Compatibility: {match.atsEstimate}%
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60">
                          {match.keywordMatchPercentage}% keyword coverage
                        </span>
                      </div>
                      <p className="text-[10px] text-zinc-500 mt-2 leading-snug max-w-sm">
                        Estimated only — derived from keyword coverage and resume structure. Not the employer's actual ATS score.
                      </p>
                    </div>

                    <div className="w-32 shrink-0">
                      <ProgressBar value={match.score} size="lg" />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                    <span className="text-[11px] text-zinc-400 font-mono">
                      Deterministic engine · strategy: {settings.matchingStrategy}
                    </span>
                    <Button
                      variant="outline"
                      size="xs"
                      icon={<RefreshCw size={12} className={isRecalculating ? 'animate-spin' : ''} />}
                      onClick={handleRecalculate}
                      disabled={isRecalculating}
                    >
                      {isRecalculating ? 'Recalculating…' : 'Recalculate Match'}
                    </Button>
                  </div>
                </div>

                {/* Category Breakdown */}
                <div className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 font-mono flex items-center gap-2">
                      <Gauge size={15} className="text-emerald-400" />
                      <span>Match Diagnostic — 7 Dimensions</span>
                    </h4>
                    <span className="text-[10px] text-zinc-500 font-mono">Weighted · sums to {match.score}%</span>
                  </div>

                  <div className="space-y-3.5">
                    {match.categories.map((cat) => (
                      <div key={cat.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 text-zinc-300 font-medium">
                            <span className="text-zinc-500">{CATEGORY_ICONS[cat.key]}</span>
                            {cat.label}
                            <span className="text-[10px] font-mono text-zinc-500">
                              ×{Math.round(cat.weight * 100)}%
                            </span>
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              cat.score >= 85
                                ? 'text-emerald-400'
                                : cat.score >= 65
                                ? 'text-amber-400'
                                : 'text-sky-400'
                            }`}
                          >
                            {cat.score}%
                          </span>
                        </div>
                        <ProgressBar
                          value={cat.score}
                          size="sm"
                          variant={cat.score >= 85 ? 'emerald' : cat.score >= 65 ? 'amber' : 'sky'}
                        />
                        {(cat.matched.length > 0 || cat.missing.length > 0) && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {cat.matched.slice(0, 4).map((kw) => (
                              <span
                                key={`m-${kw}`}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                              >
                                ✓ {kw}
                              </span>
                            ))}
                            {cat.missing.slice(0, 4).map((kw) => (
                              <span
                                key={`x-${kw}`}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/25"
                              >
                                ✕ {kw}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-[11px] text-zinc-500 leading-snug">{cat.note}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* WHY YOU MATCH */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 font-mono flex items-center gap-2">
                    <CheckCircle2 size={16} />
                    <span>Why You Match ({match.whyYouMatch.length} Key Signals)</span>
                  </h4>
                  {match.whyYouMatch.length === 0 ? (
                    <p className="text-xs text-zinc-500 p-3.5 rounded-xl bg-zinc-900 border border-zinc-800">
                      No strong positive signals — see the gaps below for what would change this.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {match.whyYouMatch.map((m, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-emerald-950/10 border border-emerald-500/20 text-xs space-y-1"
                        >
                          <p className="font-semibold text-emerald-300">{m.point}</p>
                          <p className="text-zinc-300 leading-relaxed">{m.evidence}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* WHY YOU DO NOT MATCH */}
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400 font-mono flex items-center gap-2">
                    <AlertCircle size={16} />
                    <span>Why You Don't Match (Skill Gaps & Risks)</span>
                  </h4>
                  {match.whyYouDoNotMatch.length === 0 ? (
                    <p className="text-xs text-zinc-500 p-3.5 rounded-xl bg-zinc-900 border border-zinc-800">
                      No significant gaps detected for this role.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {match.whyYouDoNotMatch.map((g, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-amber-950/10 border border-amber-500/20 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <p className="font-semibold text-amber-300">{g.gap}</p>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                              {g.impact} Impact
                            </span>
                          </div>
                          <p className="text-zinc-300 leading-relaxed">{g.suggestion}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* KEYWORDS: MATCHED VS MISSING */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                  <div>
                    <span className="text-xs font-mono uppercase text-zinc-400 block mb-2">
                      Matched ATS Keywords ({match.matchedKeywords.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {match.matchedKeywords.length === 0 ? (
                        <span className="text-xs text-zinc-500">None matched.</span>
                      ) : (
                        match.matchedKeywords.map((kw) => (
                          <span
                            key={kw}
                            className="text-xs px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono"
                          >
                            ✓ {kw}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80">
                    <span className="text-xs font-mono uppercase text-amber-400 block mb-2">
                      Missing ATS Keywords ({match.missingKeywords.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {match.missingKeywords.length === 0 ? (
                        <span className="text-xs text-zinc-500">Nothing missing — full keyword coverage.</span>
                      ) : (
                        match.missingKeywords.map((kw) => (
                          <span
                            key={kw}
                            className="text-xs px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono"
                          >
                            ✕ {kw}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* RECOMMENDED GAP CLOSING PROJECT */}
                {match.recommendedProjectIds.length > 0 && (
                  <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono uppercase text-purple-300 font-semibold flex items-center gap-1.5">
                        <Sparkles size={14} /> Recommended Project to Close Gaps
                      </span>
                    </div>
                    {projects
                      .filter((p) => match.recommendedProjectIds.includes(p.id))
                      .map((p) => (
                        <div key={p.id} className="pt-1">
                          <p className="text-xs font-bold text-zinc-200">{p.title}</p>
                          <p className="text-xs text-zinc-400 mt-0.5">{p.portfolioImpact}</p>
                          <button
                            onClick={() => {
                              setActiveTab('roadmap');
                              setActiveJobId(null);
                            }}
                            className="text-xs text-purple-400 hover:text-purple-300 font-semibold mt-2 inline-flex items-center gap-1"
                          >
                            <span>Inspect Project Blueprint in Roadmap</span>
                            <ArrowRight size={12} />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: TAILORED APPLICATION KIT */}
            {activeTabSection === 'materials' && (
              <div className="space-y-6">
                {/* Tailored Headline */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase text-zinc-400">
                      Tailored Resume Headline
                    </span>
                    <button
                      onClick={() => handleCopy('headline', job.tailoredKit.headlineAdjustment)}
                      className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-mono"
                    >
                      {copiedKey === 'headline' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedKey === 'headline' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-zinc-200">
                    {job.tailoredKit.headlineAdjustment}
                  </p>
                </div>

                {/* Tailored Executive Summary */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase text-zinc-400">
                      Tailored Resume Summary (Job-Matched)
                    </span>
                    <button
                      onClick={() => handleCopy('summary', job.tailoredKit.tailoredSummary)}
                      className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-mono"
                    >
                      {copiedKey === 'summary' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedKey === 'summary' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {job.tailoredKit.tailoredSummary}
                  </p>
                </div>

                {/* Suggested High-Impact Resume Bullets */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-3">
                  <span className="text-xs font-mono uppercase text-zinc-400 block">
                    Recommended High-Priority Bullet Adjustments
                  </span>
                  <div className="space-y-2.5">
                    {job.tailoredKit.highlightBullets.map((bullet, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80 flex items-start justify-between gap-3 group"
                      >
                        <p className="text-xs text-zinc-300 leading-relaxed">{bullet}</p>
                        <button
                          onClick={() => handleCopy(`bullet_${i}`, bullet)}
                          className="text-zinc-400 group-hover:text-emerald-400 transition-colors p-1 shrink-0"
                          title="Copy bullet"
                        >
                          {copiedKey === `bullet_${i}` ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recruiter Outreach Hook */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase text-zinc-400">
                      Direct Outreach Hook (LinkedIn / Email)
                    </span>
                    <button
                      onClick={() => handleCopy('hook', job.tailoredKit.outreachMessageHook)}
                      className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-mono"
                    >
                      {copiedKey === 'hook' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedKey === 'hook' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-zinc-300 font-mono italic leading-relaxed bg-zinc-950 p-3 rounded-lg border border-zinc-800">
                    "{job.tailoredKit.outreachMessageHook}"
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: FULL JOB DESCRIPTION */}
            {activeTabSection === 'description' && (
              <div className="space-y-6 text-xs text-zinc-300">
                <div>
                  <h4 className="font-semibold text-zinc-100 uppercase tracking-wider font-mono text-[11px] mb-2">
                    About The Role
                  </h4>
                  <p className="leading-relaxed text-zinc-400">{job.description}</p>
                </div>

                <div>
                  <h4 className="font-semibold text-zinc-100 uppercase tracking-wider font-mono text-[11px] mb-2">
                    Core Responsibilities
                  </h4>
                  <ul className="space-y-1.5 list-disc pl-4 text-zinc-400">
                    {job.responsibilities.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-zinc-100 uppercase tracking-wider font-mono text-[11px] mb-2">
                    Candidate Requirements
                  </h4>
                  <ul className="space-y-1.5 list-disc pl-4 text-zinc-400">
                    {job.requirements.map((req, i) => (
                      <li key={i}>{req}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Footer Action Bar */}
          <div className="p-4 border-t border-zinc-800 bg-zinc-900/80 flex items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                addJobToApplications(job.id, 'SAVED');
                showToast(`Saved ${job.company} to Watchlist`);
              }}
            >
              Save to Watchlist
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="emerald"
                size="sm"
                icon={<Send size={14} />}
                onClick={handleAddToApplications}
              >
                Track in Applications
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};