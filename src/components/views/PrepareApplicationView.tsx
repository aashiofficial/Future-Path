import React, { useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  MapPin,
  FileText,
  Sparkles,
  Copy,
  Check,
  Edit3,
  RefreshCw,
  MessageSquare,
  HelpCircle,
  ShieldAlert,
  Wrench,
  FolderGit2,
  Clock,
  Layers,
  TrendingUp,
  Info,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';
import { ATS_DISCLAIMER } from '../../lib/atsEstimate';
import type { ApplicationArtifact } from '../../types/applicationCopilot';

const DIFFICULTY_VARIANT = {
  Beginner: 'mint',
  Intermediate: 'amber',
  Advanced: 'coral',
} as const;

/** One editable, copyable, acceptable material card. */
const ArtifactCard: React.FC<{ artifact: ApplicationArtifact }> = ({ artifact }) => {
  const { editApplicationArtifact, decideApplicationArtifact, generateApplicationMaterials, copilotStatus } = useApp();
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable — non-blocking */
    }
  };

  const isWithheld = artifact.text.length === 0;
  const prov = artifact.provenance;

  return (
    <div
      className={`p-5 rounded-xl border space-y-3 ${
        artifact.status === 'accepted'
          ? 'border-lime-400/40 bg-lime-400/5'
          : artifact.status === 'rejected'
            ? 'border-ink-500/40 bg-ink-900/40 opacity-60'
            : isWithheld
              ? 'border-amber-400/25 bg-amber-400/5'
              : 'border-ink-500 bg-ink-800/70'
      }`}
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {artifact.kind === 'coverLetter' && <FileText size={13} className="text-periwinkle-300" />}
          {artifact.kind === 'recruiterMessage' && <MessageSquare size={13} className="text-periwinkle-300" />}
          {artifact.kind === 'answer' && <HelpCircle size={13} className="text-periwinkle-300" />}
          <span className="text-xs font-semibold text-ivory">{artifact.label}</span>
          {isWithheld ? (
            <Badge variant="amber" size="xs">
              <ShieldAlert size={10} /> evidence withheld
            </Badge>
          ) : (
            <>
              <Badge variant={prov.confidence === 'high' ? 'lime' : prov.confidence === 'medium' ? 'amber' : 'zinc'} size="xs">
                {prov.confidence.toUpperCase()}
              </Badge>
              {prov.verified && (
                <Badge variant="mint" size="xs">
                  <CheckCircle2 size={10} /> evidence-verified
                </Badge>
              )}
            </>
          )}
          {prov.source === 'user' && !isWithheld && <Badge variant="zinc" size="xs">edited by you</Badge>}
        </div>
        <div className="flex items-center gap-1.5">
          {!isWithheld && (
            <>
              <Button variant="outline" size="xs" icon={copied ? <Check size={12} /> : <Copy size={12} />} onClick={copy}>
                {copied ? 'Copied' : 'Copy'}
              </Button>
              <Button
                variant="outline"
                size="xs"
                icon={editing ? <Check size={12} /> : <Edit3 size={12} />}
                onClick={() => setEditing((e) => !e)}
              >
                {editing ? 'Done' : 'Edit'}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                icon={<RefreshCw size={12} className={copilotStatus === 'running' ? 'animate-spin' : ''} />}
                onClick={() => void generateApplicationMaterials()}
                disabled={copilotStatus === 'running'}
              >
                Regenerate
              </Button>
            </>
          )}
          <Button
            variant={artifact.status === 'accepted' ? 'lime' : 'outline'}
            size="xs"
            icon={<CheckCircle2 size={12} />}
            onClick={() => decideApplicationArtifact(artifact.id, 'accepted')}
            disabled={artifact.status === 'accepted' || isWithheld}
          >
            Accept
          </Button>
          <Button
            variant={artifact.status === 'rejected' ? 'danger' : 'outline'}
            size="xs"
            icon={<XCircle size={12} />}
            onClick={() => decideApplicationArtifact(artifact.id, 'rejected')}
            disabled={artifact.status === 'rejected'}
          >
            Reject
          </Button>
        </div>
      </div>

      {isWithheld ? (
        <p className="text-xs text-amber-400/90 leading-relaxed flex items-start gap-2">
          <ShieldAlert size={13} className="shrink-0 mt-0.5" />
          {artifact.withheldReason || 'FuturePath cannot answer this confidently from your current profile.'}
        </p>
      ) : editing ? (
        <textarea
          className="w-full bg-ink-900/70 border border-periwinkle-300/30 rounded-lg p-3 text-xs text-ivory/90 leading-relaxed focus:outline-none focus:border-periwinkle-300/60 font-sans"
          rows={artifact.kind === 'coverLetter' ? 10 : artifact.kind === 'answer' ? 5 : 4}
          value={artifact.text}
          onChange={(e) => editApplicationArtifact(artifact.id, e.target.value)}
        />
      ) : (
        <p className="text-xs text-ivory/90 leading-relaxed whitespace-pre-wrap">{artifact.text}</p>
      )}

      {!isWithheld && artifact.provenance.evidenceSources.length > 0 && (
        <p className="text-[10px] font-mono text-mint/90">
          Evidence: {artifact.provenance.evidenceSources.join(' · ')}
        </p>
      )}
    </div>
  );
};

export const PrepareApplicationView: React.FC = () => {
  const {
    jobAnalysis,
    preparedApplication,
    tailoringReview,
    copilotState,
    copilotStatus,
    copilotError,
    generateApplicationMaterials,
    decideAllApplicationArtifacts,
    setCopilotResumeVersion,
    trackPreparedApplication,
    setActiveTab,
  } = useApp();

  if (!jobAnalysis || !preparedApplication) {
    return (
      <div className="space-y-6 text-center py-24">
        <Briefcase size={32} className="mx-auto text-grey" />
        <p className="text-sm text-grey">Analyze a job first — application prep always targets a specific role.</p>
        <Button variant="lime" size="sm" onClick={() => setActiveTab('jobs')}>
          Go to Jobs
        </Button>
      </div>
    );
  }

  const { job, match, ats } = jobAnalysis;
  const hasTailored = Boolean(tailoringReview && tailoringReview.proposal.targetJobId === job.id);
  const all = copilotState ? [copilotState.coverLetter, copilotState.recruiterMessage, ...copilotState.answers] : [];
  const pendingCount = all.filter((a) => a.status === 'pending').length;
  const draftedCount = all.filter((a) => a.text.length > 0).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-ink-500/70 pb-6">
        <div className="space-y-2">
          <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={() => setActiveTab('jobAnalysis')}>
            Back to job analysis
          </Button>
          <h2 className="text-3xl font-bold tracking-tight text-ivory">Prepare Application</h2>
          <p className="text-xs text-grey max-w-2xl leading-relaxed">
            Everything you need to apply — gathered in one place. Nothing is submitted automatically; materials are
            drafted from your verified evidence and stay under your control.
          </p>
        </div>
      </div>

      {/* Job summary + resume version */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3 lg:col-span-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">Target job</span>
          <p className="text-base font-bold text-ivory">{job.title}</p>
          <div className="flex items-center gap-3 text-xs text-grey flex-wrap">
            {job.company && (
              <span className="flex items-center gap-1.5">
                <Building2 size={12} /> {job.company}
              </span>
            )}
            {job.location && (
              <span className="flex items-center gap-1.5">
                <MapPin size={12} /> {job.location}
              </span>
            )}
          </div>
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-grey">Match score</span>
              <span className="text-ivory font-bold">{match.overallMatchScore}%</span>
            </div>
            <ProgressBar value={match.overallMatchScore} size="sm" variant="periwinkle" />
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-grey">Estimated ATS Compatibility</span>
              <span className="text-lime-400 font-bold">{ats.score}</span>
            </div>
            <ProgressBar value={ats.score} size="sm" variant="lime" />
          </div>
          <p className="text-[10px] text-grey/80 font-mono leading-relaxed pt-1">{ATS_DISCLAIMER}</p>
        </div>

        {/* Resume version selector */}
        <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/70 space-y-3 lg:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-ivory/90 font-mono">Resume to use</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => setCopilotResumeVersion('original')}
              className={`p-4 rounded-lg border text-left space-y-1.5 transition-colors ${
                preparedApplication.resumeVersion === 'original'
                  ? 'border-lime-400/50 bg-lime-400/5'
                  : 'border-ink-500/70 bg-ink-900/50 hover:border-ink-400'
              }`}
            >
              <div className="flex items-center gap-2">
                <FileText size={14} className="text-grey" />
                <span className="text-xs font-semibold text-ivory">Original Resume</span>
                {preparedApplication.resumeVersion === 'original' && <Badge variant="lime" size="xs">selected</Badge>}
              </div>
              <p className="text-[11px] text-grey leading-relaxed">
                Your profile facts, verbatim. Unmodified by any tailoring.
              </p>
            </button>
            <button
              onClick={() => hasTailored && setCopilotResumeVersion('tailored')}
              className={`p-4 rounded-lg border text-left space-y-1.5 transition-colors ${
                preparedApplication.resumeVersion === 'tailored'
                  ? 'border-lime-400/50 bg-lime-400/5'
                  : hasTailored
                    ? 'border-ink-500/70 bg-ink-900/50 hover:border-ink-400'
                    : 'border-ink-500/40 bg-ink-900/30 opacity-60 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-periwinkle-300" />
                <span className="text-xs font-semibold text-ivory">Tailored Resume</span>
                {preparedApplication.resumeVersion === 'tailored' && <Badge variant="lime" size="xs">selected</Badge>}
                {!hasTailored && <Badge variant="zinc" size="xs">not created</Badge>}
              </div>
              <p className="text-[11px] text-grey leading-relaxed">
                {hasTailored
                  ? 'Your accepted tailoring changes for this job, applied.'
                  : 'Create a tailored version for this job first (from job analysis → Tailor Resume).'}
              </p>
            </button>
          </div>
          <p className="text-[11px] text-grey">
            Default: the tailored version when one exists for this job — it was built for exactly this posting.
          </p>

          {/* Generate materials CTA */}
          <div className="pt-3 border-t border-ink-500/70 flex items-center gap-3 flex-wrap">
            <Button
              variant="lime"
              size="sm"
              icon={<Sparkles size={14} />}
              loading={copilotStatus === 'running'}
              onClick={() => void generateApplicationMaterials()}
            >
              {copilotState ? 'Regenerate Materials' : 'Generate Application Materials'}
            </Button>
            {copilotState && (
              <span className="text-[11px] font-mono text-grey">
                {draftedCount} of {all.length} drafted · {pendingCount} pending review
              </span>
            )}
            {!copilotState && (
              <span className="text-[11px] text-grey">
                Cover letter, recruiter message, and likely-question answers — all evidence-checked before you see them.
              </span>
            )}
          </div>
          {copilotStatus === 'error' && copilotError && (
            <p className="text-[11px] text-amber-400/90 font-mono">{copilotError}</p>
          )}
        </div>
      </div>

      {/* Part B: What should I build? */}
      <div className="p-6 rounded-xl border border-lime-400/25 bg-ink-800/70 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-lime-400 font-mono">
            <Wrench size={15} />
            What should I build? — close several gaps with one project
          </div>
          <span className="text-[11px] font-mono text-grey">deterministic recommendations</span>
        </div>

        {preparedApplication.projectGaps.recommendations.length === 0 ? (
          <p className="text-xs text-lime-400">
            No buildable project recommendations — your profile already covers the parsed requirements, or the gaps
            aren't project-shaped (see How to Improve on the analysis page).
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {preparedApplication.projectGaps.recommendations.slice(0, 4).map((rec) => (
              <div key={rec.template.id} className="p-4 rounded-xl border border-ink-500/70 bg-ink-900/50 space-y-2.5">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <FolderGit2 size={14} className="text-lime-400" />
                    <span className="text-xs font-bold text-ivory">Build: {rec.template.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={DIFFICULTY_VARIANT[rec.template.difficulty]} size="xs">
                      {rec.template.difficulty}
                    </Badge>
                    <Badge variant="zinc" size="xs">
                      <Clock size={10} /> {rec.template.estimatedBuildTime}
                    </Badge>
                  </div>
                </div>
                <p className="text-[11px] text-grey leading-relaxed">{rec.template.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {rec.gapsClosed.map((g) => (
                    <span key={g} className="text-[10px] px-1.5 py-0.5 rounded bg-lime-400/10 text-lime-300 border border-lime-400/20">
                      ✓ {g}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-grey leading-relaxed">
                  <span className="text-ivory/85 font-medium">Why it matters:</span> {rec.template.whyItMatters}
                </p>
                <p className="text-[10px] font-mono text-mint/90 leading-relaxed">
                  Portfolio evidence: {rec.template.portfolioEvidence}
                </p>
                <p className="text-[10px] font-mono text-grey/80 leading-relaxed">
                  Suggested stack: {rec.template.suggestedStack.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        )}

        {preparedApplication.projectGaps.uncoveredGaps.length > 0 && (
          <div className="p-3 rounded-lg bg-coral/5 border border-coral/20 space-y-1">
            <p className="text-[11px] font-semibold text-coral flex items-center gap-1.5">
              <ShieldAlert size={12} /> Not covered by a project template
            </p>
            <p className="text-[11px] text-grey leading-relaxed">
              {preparedApplication.projectGaps.uncoveredGaps.join(', ')} — these need direct study or verified
              experience, not a portfolio project. No template pretends otherwise.
            </p>
          </div>
        )}

        <p className="text-[10px] text-grey/80 font-mono leading-relaxed flex items-start gap-2 border-t border-ink-500/70 pt-3">
          <Info size={12} className="shrink-0 mt-0.5" />
          {preparedApplication.projectGaps.disclaimer}
        </p>
      </div>

      {/* Materials */}
      {copilotStatus === 'running' && (
        <div className="p-6 rounded-xl border border-periwinkle-300/25 bg-ink-800/70 text-center space-y-2">
          <Sparkles size={24} className="mx-auto text-periwinkle-300 animate-pulse" />
          <p className="text-sm text-ivory">Drafting materials from your verified evidence…</p>
          <p className="text-xs text-grey font-mono">
            Every claim is checked against your profile before it reaches you. Insufficient evidence → withheld, not invented.
          </p>
        </div>
      )}

      {copilotState && copilotStatus !== 'running' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono">
              <Layers size={15} className="text-periwinkle-300" />
              Application materials
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="lime"
                size="xs"
                onClick={() => decideAllApplicationArtifacts('accepted')}
                disabled={pendingCount === 0}
              >
                Accept All
              </Button>
              <Button
                variant="danger"
                size="xs"
                onClick={() => decideAllApplicationArtifacts('rejected')}
                disabled={pendingCount === 0}
              >
                Reject All
              </Button>
            </div>
          </div>

          {copilotState.validationNotes.length > 0 && (
            <div className="p-4 rounded-xl border border-amber-400/25 bg-amber-400/5 space-y-1">
              <p className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
                <ShieldAlert size={12} /> Truth filter — {copilotState.validationNotes.length} AI proposal
                {copilotState.validationNotes.length === 1 ? '' : 's'} dropped before review
              </p>
              {copilotState.validationNotes.slice(0, 4).map((note, i) => (
                <p key={i} className="text-[10px] text-grey leading-relaxed font-mono">· {note}</p>
              ))}
            </div>
          )}

          <ArtifactCard artifact={copilotState.coverLetter} />
          <ArtifactCard artifact={copilotState.recruiterMessage} />

          <div className="space-y-3">
            <span className="text-[10px] font-mono uppercase text-grey tracking-wider">
              Likely application questions ({copilotState.answers.length})
            </span>
            {copilotState.answers.map((a) => (
              <ArtifactCard key={a.id} artifact={a} />
            ))}
          </div>
        </div>
      )}

      {/* Track */}
      <div className="p-6 rounded-xl border border-ink-500 bg-ink-800/70 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ivory">Ready when you are</p>
          <p className="text-xs text-grey leading-relaxed">
            Add this role to your pipeline with the selected resume version ({preparedApplication.resumeVersion}).
            FuturePath never submits anything for you.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" icon={<Layers size={14} />} onClick={() => trackPreparedApplication('SAVED')}>
            Save to Pipeline
          </Button>
          <Button
            variant="lime"
            size="sm"
            icon={<TrendingUp size={14} />}
            onClick={() => trackPreparedApplication('APPLIED')}
          >
            Mark as Applied
          </Button>
        </div>
      </div>
    </div>
  );
};
