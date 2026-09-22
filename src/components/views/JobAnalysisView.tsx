import React from 'react';
import {
  ArrowLeft,
  MapPin,
  Building2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Zap,
  Target,
  ShieldAlert,
  TrendingUp,
  Info,
  ClipboardList,
  FileText,
  Wrench,
  Lightbulb,
  FolderGit2,
  BookOpen,
  RefreshCw,
  GraduationCap,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';
import { AIEnrichmentStatus, type AIStatusTone } from '../common/AIEnrichmentStatus';
import { ATS_DISCLAIMER } from '../../lib/atsEstimate';
import type { ImprovementCategory } from '../../lib/jobImprovement';
import type { JobRecommendation } from '../../types/jobIntel';

const RECOMMENDATION_STYLES: Record<JobRecommendation, { variant: 'lime' | 'amber' | 'periwinkle'; dot: string; label: string; blurb: string }> = {
  APPLY_NOW: { variant: 'lime', dot: '🟢', label: 'APPLY NOW', blurb: 'Strong alignment — go for it.' },
  TAKE_A_CHANCE: { variant: 'amber', dot: '🟡', label: 'TAKE A CHANCE', blurb: 'Meaningful gaps, transferable evidence.' },
  WATCHLIST: { variant: 'periwinkle', dot: '🔵', label: 'WATCHLIST', blurb: 'Too far today — revisit after targeted improvement.' },
};

const CATEGORY_META: Record<ImprovementCategory, { icon: React.ReactNode; color: string }> = {
  already_demonstrated_rephrase: { icon: <RefreshCw size={13} />, color: 'text-mint' },
  strengthen_project_evidence: { icon: <FolderGit2 size={13} />, color: 'text-lime-400' },
  build_project: { icon: <Wrench size={13} />, color: 'text-lime-400' },
  learn_skill: { icon: <BookOpen size={13} />, color: 'text-amber-400' },
  qualification_gap: { icon: <GraduationCap size={13} />, color: 'text-coral' },
};

const TIER_STYLES: Record<'required' | 'preferred' | 'implicit', { label: string; className: string }> = {
  required: { label: 'required', className: 'text-coral border-coral/25 bg-coral/10' },
  preferred: { label: 'preferred', className: 'text-amber-300 border-amber-400/25 bg-amber-400/10' },
  implicit: { label: 'implicit', className: 'text-periwinkle-300 border-periwinkle-300/25 bg-periwinkle-300/10' },
};

/** AI insight panel — annotation only; the deterministic scores above are untouched. */
const AIInsightPanel: React.FC = () => {
  const { jobAIInsight, jobAIStatus, aiHealth } = useApp();

  if (jobAIStatus === 'running') {
    return (
      <div className="p-4 rounded-xl border border-periwinkle-300/25 bg-periwinkle-300/5 flex items-center gap-2.5">
        <Sparkles size={14} className="text-periwinkle-300 animate-pulse" />
        <p className="text-xs text-periwinkle-300 font-mono">AI insight pass running… deterministic scores are already final.</p>
      </div>
    );
  }
  if (jobAIStatus === 'unavailable') {
    return (
      <div className="p-4 rounded-xl border border-ink-500/70 bg-ink-800/40">
        <p className="text-[11px] text-grey/80 font-mono">
          AI enrichment unavailable ({aiHealth?.reason ?? 'no provider configured'}) — deterministic analysis shown.
          Configure AI_PROVIDER + the matching key on the backend to enable the insight pass.
        </p>
      </div>
    );
  }
  if (jobAIStatus === 'failed') {
    return (
      <div className="p-4 rounded-xl border border-amber-400/25 bg-amber-400/5">
        <p className="text-[11px] text-amber-400/90 font-mono">
          AI insight pass failed — deterministic analysis is unaffected and remains the source of truth.
        </p>
      </div>
    );
  }
  if (!jobAIInsight) return null;
  // A configured-but-empty response (e.g. the backend mock echo) renders no
  // panel — only real insight content earns the space.
  const hasInsightContent =
    jobAIInsight.skillInsights.length > 0 ||
    jobAIInsight.roleSummary.length > 0 ||
    jobAIInsight.implicitExpectations.length > 0 ||
    jobAIInsight.processHints.length > 0;
  if (jobAIStatus === 'ran' && !hasInsightContent) return null;

  return (
    <div className="p-5 rounded-xl border border-periwinkle-300/30 bg-ink-800/70 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-periwinkle-300 font-mono">
          <Sparkles size={15} />
          AI insight
        </div>
        <Badge variant="periwinkle" size="xs">
          model confidence: {jobAIInsight.model.overallConfidence}
        </Badge>
      </div>

      {jobAIInsight.roleSummary && (
        <p className="text-xs text-ivory/85 leading-relaxed">{jobAIInsight.roleSummary}</p>
      )}

      {jobAIInsight.skillInsights.length > 0 && (
        <div className="space-y-2">
          <span className="text-[10px] font-mono uppercase text-grey tracking-wider">Skill read</span>
          {jobAIInsight.skillInsights.map((s, i) => {
            const tier = TIER_STYLES[s.tier];
            return (
              <div key={i} className="flex items-start justify-between gap-3 text-[11px]">
                <div className="min-w-0">
                  <span className="text-ivory/90 font-medium">{s.skill}</span>
                  <span className={`ml-2 px-1.5 py-0.5 rounded border text-[9px] font-mono uppercase ${tier.className}`}>
                    {tier.label}
                  </span>
                  <p className="text-grey leading-relaxed">{s.rationale}</p>
                </div>
                <span className="font-mono text-grey/70 shrink-0">{s.confidence}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {jobAIInsight.implicitExpectations.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-grey tracking-wider">Unwritten expectations</span>
            {jobAIInsight.implicitExpectations.map((e, i) => (
              <p key={i} className="text-[11px] text-grey leading-relaxed">· {e}</p>
            ))}
          </div>
        )}
        {jobAIInsight.processHints.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-grey tracking-wider">Process hints</span>
            {jobAIInsight.processHints.map((h, i) => (
              <p key={i} className="text-[11px] text-grey leading-relaxed">· {h}</p>
            ))}
          </div>
        )}
      </div>

      {jobAIInsight.model.couldNotDetermine.length > 0 && (
        <p className="text-[10px] text-grey/70 font-mono leading-relaxed">
          AI could not determine: {jobAIInsight.model.couldNotDetermine.join('; ')}.
        </p>
      )}
      <p className="text-[10px] text-grey/60 font-mono leading-relaxed">
        AI insight annotates the deterministic analysis — it never changes your match score, ATS estimate or
        recommendation, and never invents requirements the posting doesn't support.
      </p>
    </div>
  );
};

export const JobAnalysisView: React.FC = () => {
  const { jobAnalysis, jobAIStatus, aiHealth, clearJobAnalysis, prepareApplication, preparedApplication, setActiveTab, startTailoring, tailoringStatus, tailoringReview } = useApp();

  if (!jobAnalysis) {
    return (
      <div className="space-y-6 text-center py-24">
        <p className="text-sm text-grey">No job analyzed yet.</p>
        <Button variant="lime" size="sm" onClick={() => setActiveTab('jobs')}>
          Analyze a Job
        </Button>
      </div>
    );
  }

  const { job, match, ats, plan } = jobAnalysis;
  const rec = RECOMMENDATION_STYLES[match.recommendation];
  // The backend 'mock' provider is a deterministic echo — never label its
  // output "AI Enhanced"; only a real provider earns that badge.
  const mockProvider = aiHealth?.provider === 'mock';
  const statusTone: AIStatusTone =
    jobAIStatus === 'ran' && !mockProvider
      ? 'enhanced'
      : jobAIStatus === 'failed'
        ? 'failed'
        : jobAIStatus === 'unavailable'
          ? 'unavailable'
          : 'deterministic';

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-ink-500/70 pb-6">
        <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={clearJobAnalysis}>
          Back to jobs
        </Button>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setActiveTab('jobs')}>
            Browse Mock Feed
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={<FileText size={14} />}
            onClick={startTailoring}
            loading={tailoringStatus === 'running'}
          >
            Tailor Resume
          </Button>
          <Button variant="lime" size="sm" icon={<ClipboardList size={14} />} onClick={prepareApplication}>
            Prepare Application
          </Button>
        </div>
      </div>

      {/* Job overview */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={rec.variant} size="xs">
            {rec.dot} {rec.label}
          </Badge>
          {job.employmentType !== 'Unknown' && (
            <Badge variant="zinc" size="xs">
              <Clock size={10} /> {job.employmentType}
            </Badge>
          )}
          <Badge variant="zinc" size="xs">parsed from pasted description</Badge>
          <AIEnrichmentStatus tone={statusTone} />
        </div>
        <h2 className="text-3xl font-bold tracking-tight text-ivory">{job.title}</h2>
        <div className="flex items-center gap-4 text-xs text-grey flex-wrap">
          {job.company && (
            <span className="flex items-center gap-1.5">
              <Building2 size={13} /> {job.company}
            </span>
          )}
          {job.location && (
            <span className="flex items-center gap-1.5">
              <MapPin size={13} /> {job.location}
            </span>
          )}
        </div>
        {job.unparsedFields && job.unparsedFields.length > 0 && (
          <p className="text-[11px] text-amber-400/90 font-mono">
            Could not confidently parse: {job.unparsedFields.join(', ')} — treated as unknown, not assumed.
          </p>
        )}
      </div>

      {/* Score panel row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Your match */}
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">Your match</span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold font-mono text-ivory">{match.overallMatchScore}%</span>
            <span className="text-sm text-grey font-mono">Match</span>
          </div>
          <ProgressBar
            value={match.overallMatchScore}
            size="md"
            variant={match.recommendation === 'APPLY_NOW' ? 'lime' : match.recommendation === 'TAKE_A_CHANCE' ? 'amber' : 'periwinkle'}
          />
          <p className="text-[11px] text-grey leading-relaxed">{match.recommendationReason}</p>
        </div>

        {/* Estimated ATS Compatibility */}
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            Estimated ATS Compatibility
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold font-mono text-lime-400">{ats.score}</span>
            <span className="text-sm text-grey font-mono">/ 100</span>
          </div>
          <ProgressBar value={ats.score} size="md" variant="lime" />
          <p className="text-[10px] text-grey/80 leading-relaxed">{ATS_DISCLAIMER}</p>
        </div>

        {/* Recommendation */}
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">Recommendation</span>
          <div className="flex items-center gap-2.5">
            <span className="text-3xl">{rec.dot}</span>
            <div>
              <p className="text-base font-bold text-ivory font-mono">{rec.label}</p>
              <p className="text-[11px] text-grey">{rec.blurb}</p>
            </div>
          </div>
          {preparedApplication && preparedApplication.jobTitle === job.title && (
            <div className="p-2.5 rounded-lg bg-lime-400/10 border border-lime-400/25 space-y-1">
              <p className="text-[11px] font-semibold text-lime-400 flex items-center gap-1.5">
                <ClipboardList size={12} /> Application prep captured
              </p>
              <p className="text-[10px] text-grey">
                Match {preparedApplication.matchScore}% · ATS {preparedApplication.atsEstimate} → ~{preparedApplication.projectedAts} after improvements.
              </p>
            </div>
          )}
          {tailoringStatus === 'ready' && tailoringReview !== null && (
            <div className="p-2.5 rounded-lg bg-periwinkle-300/10 border border-periwinkle-300/25 space-y-1">
              <p className="text-[11px] font-semibold text-periwinkle-300 flex items-center gap-1.5">
                <FileText size={12} /> Tailored resume version exists
              </p>
              <button
                className="text-[10px] text-grey hover:text-ivory underline underline-offset-2 transition-colors"
                onClick={() => setActiveTab('tailorResume')}
              >
                Open Tailor Resume for {job.title} →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* AI insight (annotation layer — appears above the deterministic detail) */}
      <AIInsightPanel />

      {/* Matched / Missing */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-lime-400 font-mono">
            <CheckCircle2 size={14} />
            You match on ({match.matchedRequiredSkills.length + match.matchedPreferredSkills.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {match.matchedRequiredSkills.length === 0 && match.matchedPreferredSkills.length === 0 && (
              <p className="text-xs text-grey">No overlap detected — see How to Improve.</p>
            )}
            {match.matchedRequiredSkills.map((s) => (
              <span key={s} className="text-xs px-2 py-0.5 rounded bg-lime-400/10 text-lime-300 border border-lime-400/20">
                {s}
              </span>
            ))}
            {match.matchedPreferredSkills.map((s) => (
              <span key={s} className="text-xs px-2 py-0.5 rounded bg-mint/10 text-mint border border-mint/25">
                {s} <span className="opacity-60">(pref.)</span>
              </span>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400 font-mono">
            <AlertCircle size={14} />
            You're missing ({match.missingRequiredSkills.length + match.missingPreferredSkills.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {match.missingRequiredSkills.length === 0 && match.missingPreferredSkills.length === 0 && (
              <p className="text-xs text-lime-400">Nothing missing — full parsed coverage.</p>
            )}
            {match.missingRequiredSkills.map((s) => (
              <span key={s} className="text-xs px-2 py-0.5 rounded bg-coral/10 text-coral border border-coral/25">
                {s}
              </span>
            ))}
            {match.missingPreferredSkills.map((s) => (
              <span key={s} className="text-xs px-2 py-0.5 rounded bg-amber-400/10 text-amber-300 border border-amber-400/25">
                {s} <span className="opacity-60">(pref.)</span>
              </span>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-coral font-mono">
            <ShieldAlert size={14} />
            Risks
          </div>
          <ul className="space-y-2">
            {match.risks.slice(0, 4).map((risk, i) => (
              <li key={i} className="text-xs text-grey leading-relaxed flex items-start gap-2">
                <Badge variant={risk.impact === 'High' ? 'coral' : risk.impact === 'Medium' ? 'amber' : 'zinc'} size="xs">
                  {risk.impact}
                </Badge>
                <span className="text-ivory/80">{risk.gap}</span>
              </li>
            ))}
            {match.risks.length === 0 && <p className="text-xs text-lime-400">No blocking risks detected.</p>}
          </ul>
        </div>
      </div>

      {/* Strengths + Requirements detail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <Target size={14} className="text-lime-400" />
            Why this score
          </div>
          <ul className="space-y-2">
            {match.strengths.map((s, i) => (
              <li key={i} className="text-xs text-grey leading-relaxed flex items-start gap-2">
                <CheckCircle2 size={13} className="text-lime-400 shrink-0 mt-0.5" />
                <span className="text-ivory/85">{s}</span>
              </li>
            ))}
          </ul>
          <div className="pt-3 border-t border-ink-500/70 space-y-2">
            <span className="text-[10px] font-mono uppercase text-grey tracking-wider">Category breakdown</span>
            {match.categories.map((c) => (
              <div key={c.key} className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-grey">
                  <span>{c.label}</span>
                  <span className="text-ivory/80">{c.score} × {Math.round(c.weight * 100)}%</span>
                </div>
                <ProgressBar value={c.score} size="sm" variant={c.score >= 70 ? 'lime' : c.score >= 45 ? 'amber' : 'periwinkle'} />
              </div>
            ))}
          </div>
        </div>

        {/* ATS evidence table */}
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <TrendingUp size={14} className="text-lime-400" />
            Estimated ATS Compatibility — evidence
          </div>
          <div className="space-y-2">
            {ats.evidence.map((e) => (
              <div key={e.component} className="flex items-start justify-between gap-3 text-[11px]">
                <div className="min-w-0">
                  <p className="text-ivory/85 font-medium">{e.component} <span className="text-grey font-mono">({Math.round(e.weight * 100)}%)</span></p>
                  <p className="text-grey">{e.note}</p>
                </div>
                <span className="font-mono text-ivory/90 shrink-0">{e.weighted}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t border-ink-500/70 text-xs font-mono">
              <span className="text-grey">Total</span>
              <span className="text-lime-400 font-bold">{ats.score} / 100</span>
            </div>
          </div>
          {ats.unavailableFields.length > 0 && (
            <p className="text-[10px] text-amber-400/90 font-mono leading-relaxed">
              Unavailable in the posting (scored conservatively, not assumed): {ats.unavailableFields.join(', ')}.
            </p>
          )}
        </div>
      </div>

      {/* Responsibilities */}
      {job.responsibilities.length > 0 && (
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <ClipboardList size={14} className="text-periwinkle-300" />
            Responsibilities (parsed)
          </div>
          <ul className="space-y-1.5">
            {job.responsibilities.map((r, i) => (
              <li key={i} className="text-xs text-grey leading-relaxed flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-periwinkle-300 mt-1.5 shrink-0" />
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* What should I build? — deterministic skill-gap project intelligence */}
      {preparedApplication && preparedApplication.jobTitle === job.title && preparedApplication.projectGaps.recommendations.length > 0 && (
        <div className="p-6 rounded-xl border border-lime-400/25 bg-ink-800/70 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-lime-400 font-mono">
              <Wrench size={15} />
              What should I build?
            </div>
            <span className="text-[11px] font-mono text-grey">deterministic recommendations from your missing skills</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {preparedApplication.projectGaps.recommendations.slice(0, 2).map((rec) => (
              <div key={rec.template.id} className="p-4 rounded-xl border border-ink-500/70 bg-ink-900/50 space-y-2">
                <div className="flex items-center gap-2">
                  <FolderGit2 size={14} className="text-lime-400" />
                  <span className="text-xs font-bold text-ivory">Build: {rec.template.title}</span>
                  <Badge variant="lime" size="xs">closes {rec.gapsClosed.length} gap{rec.gapsClosed.length === 1 ? '' : 's'}</Badge>
                </div>
                <p className="text-[11px] text-grey leading-relaxed">{rec.template.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {rec.gapsClosed.map((g) => (
                    <span key={g} className="text-[10px] px-1.5 py-0.5 rounded bg-lime-400/10 text-lime-300 border border-lime-400/20">✓ {g}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-grey">
            Full project briefs and recommendations live in{' '}
            <button className="text-periwinkle-300 underline underline-offset-2 hover:text-ivory transition-colors" onClick={prepareApplication}>
              Prepare Application
            </button>.
          </p>
        </div>
      )}

      {/* How to improve */}
      <div className="p-6 rounded-xl border border-lime-400/25 bg-ink-800/70 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-lime-400 font-mono">
            <Zap size={15} />
            How to improve
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-grey">
            <span>Estimated ATS Compatibility:</span>
            <span className="text-ivory font-bold">{plan.currentAts}</span>
            <TrendingUp size={12} className="text-lime-400" />
            <span className="text-lime-400 font-bold">~{plan.projectedAts}</span>
            <span>after top actions</span>
          </div>
        </div>

        <div className="space-y-3">
          {plan.suggestions.length === 0 && (
            <p className="text-xs text-lime-400">No legitimate gaps found against the parsed requirements.</p>
          )}
          {plan.suggestions.slice(0, 8).map((s) => {
            const meta = CATEGORY_META[s.category];
            return (
              <div key={s.id} className="p-4 rounded-xl border border-ink-500/70 bg-ink-900/50 space-y-1.5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className={meta.color}>{meta.icon}</span>
                    <span className="text-xs font-semibold text-ivory">{s.title}</span>
                    {s.estimatedGain > 0 && (
                      <Badge variant="lime" size="xs">+{s.estimatedGain} est. ATS</Badge>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-grey">{s.requirement}</span>
                </div>
                <p className="text-[11px] text-grey leading-relaxed">{s.detail}</p>
              </div>
            );
          })}
        </div>

        <div className="flex items-start gap-2.5 pt-2 border-t border-ink-500/70">
          <Info size={13} className="text-grey shrink-0 mt-0.5" />
          <p className="text-[10px] text-grey/80 leading-relaxed">{plan.disclaimer} Never fabricate experience or claim skills you don't hold.</p>
        </div>
      </div>
    </div>
  );
};
