import React from 'react';
import {
  ArrowLeft,
  FileText,
  CheckCircle2,
  XCircle,
  Sparkles,
  AlertTriangle,
  ShieldAlert,
  TrendingUp,
  Info,
  Printer,
  BookOpen,
  Wrench,
  FolderGit2,
  GraduationCap,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';
import { AIEnrichmentStatus, type AIStatusTone } from '../common/AIEnrichmentStatus';
import { ATS_DISCLAIMER } from '../../lib/atsEstimate';
import type { ImprovementCategory } from '../../lib/jobImprovement';
import type { ProposedTailoringChange } from '../../types/resumeTailoring';

const SECTION_LABELS: Record<ProposedTailoringChange['section'], string> = {
  summary: 'Summary',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  education: 'Education',
};

const GAP_CATEGORY_META: Record<ImprovementCategory, { icon: React.ReactNode; verb: string; color: string }> = {
  already_demonstrated_rephrase: { icon: <RefreshCw size={13} />, verb: 'Strengthen evidence', color: 'text-mint' },
  strengthen_project_evidence: { icon: <FolderGit2 size={13} />, verb: 'Strengthen evidence', color: 'text-lime-400' },
  build_project: { icon: <Wrench size={13} />, verb: 'Build', color: 'text-lime-400' },
  learn_skill: { icon: <BookOpen size={13} />, verb: 'Learn', color: 'text-amber-400' },
  qualification_gap: { icon: <GraduationCap size={13} />, verb: 'Qualification gap', color: 'text-coral' },
};

/** One reviewable change card: Original → Proposed + why + evidence. */
const ChangeCard: React.FC<{ change: ProposedTailoringChange; index: number }> = ({ change, index }) => {
  const { decideTailoringChange } = useApp();

  return (
    <div
      className={`p-5 rounded-xl border space-y-3 transition-colors ${
        change.status === 'accepted'
          ? 'border-lime-400/40 bg-lime-400/5'
          : change.status === 'rejected'
            ? 'border-ink-500/40 bg-ink-900/40 opacity-60'
            : 'border-ink-500 bg-ink-800/70'
      }`}
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-mono text-grey uppercase tracking-wider">
            {String(index + 1).padStart(2, '0')} · {SECTION_LABELS[change.section]}
          </span>
          <span className="text-xs font-semibold text-ivory">{change.target}</span>
          <Badge variant={change.confidence === 'high' ? 'lime' : change.confidence === 'medium' ? 'amber' : 'zinc'} size="xs">
            {change.confidence.toUpperCase()}
          </Badge>
          {change.verified && (
            <Badge variant="mint" size="xs">
              <CheckCircle2 size={10} /> evidence-verified
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant={change.status === 'accepted' ? 'lime' : 'outline'}
            size="xs"
            icon={<CheckCircle2 size={12} />}
            onClick={() => decideTailoringChange(change.id, 'accepted')}
            disabled={change.status === 'accepted'}
          >
            Accept
          </Button>
          <Button
            variant={change.status === 'rejected' ? 'danger' : 'outline'}
            size="xs"
            icon={<XCircle size={12} />}
            onClick={() => decideTailoringChange(change.id, 'rejected')}
            disabled={change.status === 'rejected'}
          >
            Reject
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-ink-900/60 border border-ink-500/50">
          <p className="text-[10px] font-mono uppercase text-grey tracking-wider mb-1">Original</p>
          <p className="text-xs text-grey leading-relaxed">{change.originalContent}</p>
        </div>
        <div className="p-3 rounded-lg bg-periwinkle-300/5 border border-periwinkle-300/20">
          <p className="text-[10px] font-mono uppercase text-periwinkle-300 tracking-wider mb-1">Proposed</p>
          <p className="text-xs text-ivory/90 leading-relaxed">{change.proposedContent}</p>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-[11px] text-grey leading-relaxed">
          <span className="text-ivory/80 font-medium">Why this change?</span> {change.reason}
        </p>
        <p className="text-[10px] font-mono text-mint/90 leading-relaxed">
          Evidence: {change.evidenceSource}
        </p>
      </div>
    </div>
  );
};

export const TailorResumeView: React.FC = () => {
  const {
    jobAnalysis,
    tailoringReview,
    tailoringStatus,
    tailoringError,
    startTailoring,
    decideAllTailoringChanges,
    discardTailoring,
    aiHealth,
    setActiveTab,
  } = useApp();

  /* ---------------- Empty / error states ---------------- */

  if (!jobAnalysis) {
    return (
      <div className="space-y-6 text-center py-24">
        <FileText size={32} className="mx-auto text-grey" />
        <p className="text-sm text-grey">Analyze a job first — tailoring always targets a specific job.</p>
        <Button variant="lime" size="sm" onClick={() => setActiveTab('jobs')}>
          Go to Jobs
        </Button>
      </div>
    );
  }

  if (tailoringStatus === 'running') {
    return (
      <div className="space-y-6 text-center py-24">
        <Sparkles size={32} className="mx-auto text-periwinkle-300 animate-pulse" />
        <p className="text-sm text-ivory">Building your tailoring proposal…</p>
        <p className="text-xs text-grey font-mono">
          Deterministic engines first, AI pass second. Nothing touches your profile.
        </p>
      </div>
    );
  }

  if (tailoringStatus === 'error' || !tailoringReview) {
    return (
      <div className="space-y-6 text-center py-24 max-w-lg mx-auto">
        <AlertTriangle size={32} className="mx-auto text-amber-400" />
        <p className="text-sm text-ivory">{tailoringError ?? 'Tailoring proposal not available.'}</p>
        <p className="text-xs text-grey">
          The deterministic job analysis is unaffected — you can keep using it, or retry tailoring.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Button variant="lime" size="sm" onClick={startTailoring}>
            Retry Tailoring
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setActiveTab('jobAnalysis')}>
            Back to analysis
          </Button>
        </div>
      </div>
    );
  }

  const { proposal, acceptedResume, acceptedATSScore, originalATSScore } = tailoringReview;
  const pending = proposal.changes.filter((c) => c.status === 'pending');
  const acceptedCount = proposal.changes.filter((c) => c.status === 'accepted').length;
  const rejectedCount = proposal.changes.filter((c) => c.status === 'rejected').length;
  const delta = acceptedATSScore - originalATSScore;
  const allDecided = pending.length === 0;

  const mockProvider = aiHealth?.provider === 'mock';
  const statusTone: AIStatusTone =
    proposal.aiProviderStatus === 'ran' && !mockProvider
      ? 'enhanced'
      : proposal.aiProviderStatus === 'failed'
        ? 'failed'
        : proposal.aiProviderStatus === 'unavailable'
          ? 'unavailable'
          : 'deterministic';

  const plan = jobAnalysis.plan;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-ink-500/70 pb-6">
        <div className="space-y-2">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={() => setActiveTab('jobAnalysis')}>
            Back to job analysis
          </Button>
          <h2 className="text-3xl font-bold tracking-tight text-ivory">
            Tailor Resume for {proposal.jobTitle}
          </h2>
          <p className="text-xs text-grey">
            A separate resume version for this job. Your original profile and resume are never modified —
            nothing enters the tailored version without your explicit Accept.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" icon={<Trash2 size={14} />} onClick={discardTailoring}>
            Discard tailored version
          </Button>
        </div>
      </div>

      {/* ATS before/after + status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">Before</span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold font-mono text-grey">{originalATSScore}</span>
            <span className="text-sm text-grey font-mono">/ 100</span>
          </div>
          <ProgressBar value={originalATSScore} size="md" variant="periwinkle" />
          <p className="text-[11px] text-grey">Original resume · Estimated ATS Compatibility</p>
        </div>

        <div className="p-5 rounded-xl border border-lime-400/25 bg-ink-800/70 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">After (accepted changes)</span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold font-mono text-lime-400">{acceptedATSScore}</span>
            <span className="text-sm text-grey font-mono">/ 100</span>
            {delta > 0 && (
              <Badge variant="lime" size="xs">
                <TrendingUp size={10} /> +{delta}
              </Badge>
            )}
            {delta <= 0 && <Badge variant="zinc" size="xs">+{delta}</Badge>}
          </div>
          <ProgressBar value={acceptedATSScore} size="md" variant="lime" />
          <p className="text-[11px] text-grey">
            Estimated improvement from your accepted changes · recalculated by the deterministic engine
          </p>
        </div>

        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">Review progress</span>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="zinc" size="xs">{pending.length} pending</Badge>
            <Badge variant="lime" size="xs">{acceptedCount} accepted</Badge>
            <Badge variant="coral" size="xs">{rejectedCount} rejected</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="lime" size="xs" onClick={() => decideAllTailoringChanges('accepted')} disabled={allDecided}>
              Accept All
            </Button>
            <Button variant="danger" size="xs" onClick={() => decideAllTailoringChanges('rejected')} disabled={allDecided}>
              Reject All
            </Button>
          </div>
          <AIEnrichmentStatus tone={statusTone} />
        </div>
      </div>

      <p className="text-[10px] text-grey/80 font-mono leading-relaxed flex items-start gap-2">
        <Info size={12} className="shrink-0 mt-0.5" />
        {ATS_DISCLAIMER}
      </p>

      {/* Validation / honesty surface */}
      {proposal.validationNotes.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-400/25 bg-amber-400/5 space-y-1">
          <p className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
            <ShieldAlert size={12} /> Truth filter — {proposal.validationNotes.length} AI proposal{proposal.validationNotes.length === 1 ? '' : 's'} dropped before review
          </p>
          {proposal.validationNotes.slice(0, 4).map((note, i) => (
            <p key={i} className="text-[10px] text-grey leading-relaxed font-mono">· {note}</p>
          ))}
        </div>
      )}

      {/* Proposed changes */}
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <FileText size={15} className="text-lime-400" />
            Proposed changes ({proposal.changes.length})
          </div>
          <span className="text-[11px] text-grey font-mono">nothing is applied until you Accept</span>
        </div>

        {proposal.changes.length === 0 && (
          <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 text-center space-y-2">
            <p className="text-sm text-ivory">No tailoring changes proposed.</p>
            <p className="text-xs text-grey">
              {proposal.aiProviderStatus === 'unavailable'
                ? 'AI unavailable. Deterministic analysis is still available — the resume already aligns with the parsed requirements, or gaps need real skill-building first (see below).'
                : 'Your resume already aligns with the parsed requirements, or the remaining gaps need real skill-building (see below).'}
            </p>
          </div>
        )}

        {proposal.changes.map((change, i) => (
          <ChangeCard key={change.id} change={change} index={i} />
        ))}
      </div>

      {/* Still missing — the trust feature */}
      <div className="p-6 rounded-xl border border-coral/25 bg-ink-800/70 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-coral font-mono">
          <ShieldAlert size={15} />
          Still missing — NOT added to your resume
        </div>
        <p className="text-[11px] text-grey leading-relaxed">
          These requirements were not added because your current profile does not provide evidence for them.
          Fabricating them would surface in interviews and background checks — closing them for real is the only
          honest path.
        </p>
        <div className="space-y-2">
          {proposal.preservedGaps.length === 0 && (
            <p className="text-xs text-lime-400">No unmet requirements — full evidence coverage of the parsed posting.</p>
          )}
          {proposal.preservedGaps.map((gap, i) => {
            const planItem = plan.suggestions.find(
              (s) => s.requirement.toLowerCase() === gap.requirement.toLowerCase()
            );
            const meta = planItem ? GAP_CATEGORY_META[planItem.category] : null;
            return (
              <div key={i} className="p-3 rounded-lg bg-ink-900/50 border border-ink-500/50 space-y-1">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ivory">{gap.requirement}</span>
                    <Badge variant={gap.tier === 'required' ? 'coral' : gap.tier === 'preferred' ? 'amber' : 'zinc'} size="xs">
                      {gap.tier}
                    </Badge>
                  </div>
                </div>
                <p className="text-[11px] text-grey leading-relaxed">{gap.detail}</p>
                {planItem && meta && (
                  <p className="text-[11px] leading-relaxed flex items-start gap-2">
                    <span className={`${meta.color} shrink-0 mt-0.5`}>{meta.icon}</span>
                    <span className="text-grey">
                      <span className="text-ivory/85 font-medium">{meta.verb}:</span> {planItem.detail}
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tailored resume preview (accepted changes only) */}
      <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono">
            <FileText size={15} className="text-periwinkle-300" />
            Tailored Resume for {proposal.jobTitle} — live preview
          </div>
          <Button variant="outline" size="xs" icon={<Printer size={12} />} onClick={() => window.print()}>
            Print / Save as PDF
          </Button>
        </div>

        <div className="space-y-5 text-xs">
          <div>
            <p className="text-base font-bold text-ivory">{acceptedResume.header.fullName}</p>
            <p className="text-grey">
              {acceptedResume.header.email} · {acceptedResume.header.phone} · {acceptedResume.header.location}
            </p>
            <p className="text-grey">
              {[acceptedResume.header.links.github, acceptedResume.header.links.linkedin, acceptedResume.header.links.portfolio]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-lime-400 mb-1">Summary</p>
            <p className="text-ivory/85 leading-relaxed">{acceptedResume.summary || '—'}</p>
          </div>

          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-lime-400 mb-1">Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {acceptedResume.skills.map((s) => (
                <span key={s} className="text-[11px] px-2 py-0.5 rounded bg-ink-900/70 text-ivory/85 border border-ink-500/60">
                  {s}
                </span>
              ))}
            </div>
          </div>

          {acceptedResume.experience.length > 0 && (
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-lime-400 mb-1">Experience</p>
              <div className="space-y-3">
                {acceptedResume.experience.map((e) => (
                  <div key={e.sourceId}>
                    <p className="text-ivory/90 font-medium">
                      {e.role} — {e.company} <span className="text-grey font-mono text-[10px]">({e.startDate} – {e.endDate})</span>
                    </p>
                    <ul className="mt-1 space-y-0.5">
                      {e.description.map((d, i) => (
                        <li key={i} className="text-grey leading-relaxed flex items-start gap-1.5">
                          <span className="w-1 h-1 rounded-full bg-periwinkle-300 mt-1.5 shrink-0" />
                          {d}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {acceptedResume.projects.length > 0 && (
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-lime-400 mb-1">Projects</p>
              <div className="space-y-3">
                {acceptedResume.projects.map((p) => (
                  <div key={p.sourceId}>
                    <p className="text-ivory/90 font-medium">{p.title}</p>
                    <p className="text-grey leading-relaxed">{p.summary}</p>
                    <p className="text-[10px] font-mono text-mint/80 mt-0.5">{p.skills.join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {acceptedResume.education.length > 0 && (
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-lime-400 mb-1">Education</p>
              {acceptedResume.education.map((e) => (
                <p key={e.sourceId} className="text-ivory/85">
                  {e.degree} — {e.institution} <span className="text-grey">({e.graduationYear})</span>
                </p>
              ))}
            </div>
          )}
        </div>

        <p className="text-[10px] text-grey/70 font-mono leading-relaxed border-t border-ink-500/70 pt-3">
          Built ONLY from your accepted changes ({acceptedCount} of {proposal.changes.length}) on top of your original
          resume facts. Generated {new Date(proposal.generatedAt).toLocaleString()} · profile version {proposal.candidateProfileVersion}.
        </p>
      </div>
    </div>
  );
};
