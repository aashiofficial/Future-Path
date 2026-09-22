import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Target,
  CheckCircle2,
  AlertCircle,
  Zap,
  FolderGit2,
  GraduationCap,
  Route,
  Info,
  Briefcase
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';
import {
  analyzeCareerGaps,
  computeCareerFit,
} from '../../lib/careerFit';
import { profileSkillSet } from '../../lib/skillNormalization';
import { generateCareerRoadmap, getLearningSequence } from '../../lib/careerRoadmap';

export const CareerDetailView: React.FC = () => {
  const { selectedCareer, profile, setActiveTab, setJobFilterCategory } = useApp();

  const analysis = useMemo(() => {
    if (!selectedCareer) return null;
    const demonstrated = profileSkillSet(profile);
    const fit = computeCareerFit(profile, selectedCareer, demonstrated);
    const gaps = analyzeCareerGaps(profile, selectedCareer);
    const roadmap = generateCareerRoadmap(profile, selectedCareer);
    const sequence = getLearningSequence(profile, selectedCareer);
    return { fit, gaps, roadmap, sequence };
  }, [profile, selectedCareer]);

  if (!selectedCareer || !analysis) {
    return (
      <div className="space-y-6 text-center py-24">
        <p className="text-sm text-grey">No career selected.</p>
        <Button variant="lime" size="sm" onClick={() => setActiveTab('career')}>
          Browse Career Fits
        </Button>
      </div>
    );
  }

  const { fit, gaps, roadmap, sequence } = analysis;
  const confidenceVariant = fit.confidence === 'high' ? 'lime' : fit.confidence === 'medium' ? 'amber' : 'periwinkle';

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-ink-500/70 pb-6">
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={() => setActiveTab('career')}>
            All careers
          </Button>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            icon={<Briefcase />}
            onClick={() => {
              setJobFilterCategory('ALL');
              setActiveTab('jobs');
            }}
          >
            Matched Jobs
          </Button>
          <Button
            variant="lime"
            size="sm"
            icon={<Route size={14} />}
            onClick={() => setActiveTab('roadmap')}
          >
            Open Roadmap
          </Button>
        </div>
      </div>

      {/* Career overview + fit score */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant={confidenceVariant} size="xs">
                {fit.career.category}
              </Badge>
              <span className="text-[11px] font-mono text-grey">
                Career Fit Estimate · {fit.confidence} confidence
              </span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-ivory">{fit.career.name}</h2>
            <p className="text-sm text-grey mt-2 leading-relaxed">{fit.career.description}</p>
          </div>

          {/* Why this fits you */}
          <div className="p-5 rounded-xl border border-lime-400/25 bg-lime-400/5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-lime-400 font-mono">
              <Target size={14} />
              Why this fits you
            </div>
            <p className="text-xs text-ivory/90 leading-relaxed">{fit.explanation}</p>
            {fit.strengths.map((s, i) => (
              <p key={i} className="text-xs text-grey leading-relaxed flex items-start gap-2">
                <CheckCircle2 size={13} className="text-lime-400 shrink-0 mt-0.5" />
                {s}
              </p>
            ))}
          </div>
        </div>

        {/* Fit score panel */}
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4 self-start">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            Career Fit Estimate
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold font-mono text-lime-400">{fit.score}</span>
            <span className="text-sm text-grey font-mono">/ 100</span>
          </div>
          <ProgressBar value={fit.score} size="md" variant={confidenceVariant} />
          <div className="space-y-1.5 text-[11px] font-mono text-grey pt-2 border-t border-ink-500/70">
            <div className="flex justify-between">
              <span>Core required</span>
              <span className="text-ivory/90">
                {fit.breakdown.requiredCovered}/{fit.breakdown.requiredTotal}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Differentiators</span>
              <span className="text-ivory/90">
                {fit.breakdown.importantCovered}/{fit.breakdown.importantTotal}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Optional</span>
              <span className="text-ivory/90">
                {fit.breakdown.optionalCovered}/{fit.breakdown.optionalTotal}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Evidence depth bonus</span>
              <span className="text-lime-400">+{fit.breakdown.evidenceBonus}</span>
            </div>
          </div>
          <p className="text-[10px] text-grey/80 leading-relaxed">
            A heuristic alignment measure from your accepted profile — not an objective prediction of hiring outcomes.
          </p>
        </div>
      </div>

      {/* You have / Missing / Learn next */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-lime-400 font-mono">
            <CheckCircle2 size={14} />
            You have ({gaps.youHave.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {gaps.youHave.length === 0 && <p className="text-xs text-grey">No overlap detected yet.</p>}
            {gaps.youHave.map((s) => (
              <span key={s} className="text-xs px-2 py-0.5 rounded bg-lime-400/10 text-lime-300 border border-lime-400/20">
                {s}
              </span>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400 font-mono">
            <AlertCircle size={14} />
            Missing ({gaps.missing.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {gaps.missing.length === 0 && (
              <p className="text-xs text-lime-400">No required gaps — full coverage.</p>
            )}
            {gaps.missing.map((s) => (
              <span key={s} className="text-xs px-2 py-0.5 rounded bg-amber-400/10 text-amber-300 border border-amber-400/25">
                {s}
              </span>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-lime-400/30 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-lime-400 font-mono">
            <Zap size={14} />
            Learn next
          </div>
          <ol className="space-y-2">
            {fit.nextPriorities.map((s, i) => (
              <li key={s} className="flex items-center gap-2.5 text-xs">
                <span className="w-5 h-5 rounded-md bg-lime-400/15 text-lime-400 flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                  {i + 1}
                </span>
                <span className="text-ivory/90 font-medium">{s}</span>
              </li>
            ))}
          </ol>
          <p className="text-[10px] text-grey/80">
            Highest-value gaps first: required, then differentiators.
          </p>
        </div>
      </div>

      {/* Project evidence + education */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <FolderGit2 size={14} className="text-periwinkle-300" />
            Relevant project evidence
          </div>
          <ul className="space-y-2">
            {fit.career.typicalProjectEvidence.map((ev) => (
              <li key={ev} className="flex items-start gap-2 text-xs text-grey leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-periwinkle-300 mt-1.5 shrink-0" />
                {ev}
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <GraduationCap size={14} className="text-periwinkle-300" />
            Education expectations
          </div>
          <ul className="space-y-2">
            {fit.career.educationExpectations.map((ed) => (
              <li key={ed} className="flex items-start gap-2 text-xs text-grey leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-periwinkle-300 mt-1.5 shrink-0" />
                {ed}
              </li>
            ))}
          </ul>
          <div className="pt-2 border-t border-ink-500/70">
            <span className="text-[11px] font-mono text-grey block mb-1.5">Related roles:</span>
            <div className="flex flex-wrap gap-1.5">
              {fit.career.relatedRoles.map((r) => (
                <span key={r} className="text-[11px] px-2 py-0.5 rounded bg-ink-700 text-ivory/80 border border-ink-500/60">
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Suggested learning sequence */}
      <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <Route size={14} className="text-lime-400" />
            Suggested learning sequence
          </div>
          <span className="text-[11px] font-mono text-grey">
            {sequence.filter((s) => s.demonstrated).length}/{sequence.length} covered
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sequence.map((step, i) => (
            <React.Fragment key={step.skill}>
              {i > 0 && <span className="text-grey/50 text-xs">→</span>}
              <span
                className={`text-xs px-2.5 py-1 rounded-lg border ${
                  step.demonstrated
                    ? 'bg-lime-400/10 text-lime-300 border-lime-400/25 line-through decoration-lime-400/50'
                    : 'bg-ink-900/60 text-ivory/80 border-ink-500'
                }`}
              >
                {step.skill}
              </span>
            </React.Fragment>
          ))}
        </div>
        <p className="text-[11px] text-grey/80">
          Struck-through skills are already demonstrated on your accepted profile — the generated
          roadmap below skips them.
        </p>

        {/* Generated roadmap phases */}
        {roadmap.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-3 border-t border-ink-500/70">
            {roadmap.map((m) => (
              <div key={m.id} className="p-4 rounded-xl bg-ink-900/60 border border-ink-500/60 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80">
                    {m.timeframe}
                  </span>
                  {m.status === 'in_progress' && (
                    <Badge variant="lime" size="xs">Start here</Badge>
                  )}
                </div>
                <p className="text-xs font-semibold text-ivory leading-snug">{m.title}</p>
                <p className="text-[11px] text-grey leading-relaxed">{m.description}</p>
              </div>
            ))}
          </div>
        )}
        {roadmap.length === 0 && (
          <p className="text-xs text-lime-400 pt-2">
            Full sequence covered — no remaining roadmap phases for this career.
          </p>
        )}
      </div>

      <div className="flex items-start gap-3 p-4 rounded-xl border border-ink-500/50 bg-ink-900/40">
        <Info size={15} className="text-grey shrink-0 mt-0.5" />
        <p className="text-[11px] text-grey leading-relaxed">
          All analysis on this page is computed deterministically from your accepted profile — no
          AI, no external calls. Same profile in, same result out.
        </p>
      </div>
    </div>
  );
};
