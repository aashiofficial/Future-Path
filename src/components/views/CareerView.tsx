import React from 'react';
import {
  Compass,
  TrendingUp,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Target,
  Info
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';
import type { CareerFit, FitConfidence } from '../../lib/careerFit';

const CONFIDENCE_BADGE: Record<FitConfidence, { variant: 'lime' | 'amber' | 'coral'; label: string }> = {
  high: { variant: 'lime', label: 'High fit confidence' },
  medium: { variant: 'amber', label: 'Medium fit confidence' },
  low: { variant: 'coral', label: 'Early-stage fit' },
};

const FitCard: React.FC<{ fit: CareerFit; rank: number; onOpen: () => void }> = ({
  fit,
  rank,
  onOpen,
}) => {
  const confidence = CONFIDENCE_BADGE[fit.confidence];
  const { breakdown } = fit;

  return (
    <div
      onClick={onOpen}
      className="group p-5 rounded-xl border border-ink-500/70 bg-ink-800/50 hover:border-lime-400/50 hover:bg-ink-800/80 transition-all cursor-pointer flex flex-col gap-4"
    >
      {/* Rank + score */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-ink-700 border border-ink-500/60 flex items-center justify-center text-[11px] font-mono font-bold text-lime-400 shrink-0">
            #{rank}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-ivory leading-snug truncate group-hover:text-lime-400 transition-colors">
              {fit.career.name}
            </h3>
            <p className="text-[11px] text-grey font-mono">{fit.career.category}</p>
          </div>
        </div>
        <Badge variant={confidence.variant} size="xs">
          {fit.score}% fit
        </Badge>
      </div>

      {/* Career Fit Estimate bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono text-grey uppercase tracking-wider">
          <span>Career Fit Estimate</span>
          <span>{fit.confidence}</span>
        </div>
        <ProgressBar value={fit.score} size="sm" variant={fit.confidence === 'high' ? 'lime' : fit.confidence === 'medium' ? 'amber' : 'periwinkle'} />
      </div>

      {/* Why */}
      <p className="text-xs text-grey leading-relaxed line-clamp-3">{fit.explanation}</p>

      {/* Coverage chips */}
      <div className="flex flex-wrap gap-1.5">
        {fit.matchedSkills.slice(0, 4).map((id) => (
          <span key={id} className="text-[10px] px-1.5 py-0.5 rounded bg-lime-400/10 text-lime-300 border border-lime-400/20 font-mono">
            ✓ {id}
          </span>
        ))}
        {fit.nextPriorities.slice(0, 2).map((s) => (
          <span key={s} className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/10 text-amber-300 border border-amber-400/25 font-mono">
            + {s}
          </span>
        ))}
      </div>

      <div className="pt-3 mt-auto border-t border-ink-500/70 flex items-center justify-between text-[11px] font-mono text-grey">
        <span>
          Core {breakdown.requiredCovered}/{breakdown.requiredTotal} · Diff {breakdown.importantCovered}/{breakdown.importantTotal}
        </span>
        <span className="flex items-center gap-1 text-lime-400 font-semibold">
          Details <ArrowRight size={12} />
        </span>
      </div>
    </div>
  );
};

export const CareerView: React.FC = () => {
  const { careerFits, selectCareer, setActiveTab, setJobFilterCategory } = useApp();

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-ink-500/70 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono uppercase px-2 py-0.5 rounded bg-lime-400/10 text-lime-400 border border-lime-400/20 font-semibold">
              Career Intelligence
            </span>
            <span className="text-xs text-grey font-mono">Deterministic Fit Engine</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-ivory">
            Career Fit Estimates
          </h2>
          <p className="text-sm text-grey mt-1 max-w-2xl">
            Ranked from your accepted profile's demonstrated skills. A Career Fit Estimate is a
            heuristic alignment measure — not an objective prediction of hiring outcomes.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            icon={<Briefcase size={14} />}
            onClick={() => {
              setJobFilterCategory('APPLY_NOW');
              setActiveTab('jobs');
            }}
          >
            Find Open Roles
          </Button>
        </div>
      </div>

      {/* Ranked career cards — generated from the fit engine */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {careerFits.map((fit, i) => (
          <FitCard
            key={fit.career.id}
            fit={fit}
            rank={i + 1}
            onOpen={() => selectCareer(fit.career.id)}
          />
        ))}
      </div>

      {/* Methodology note */}
      <div className="flex items-start gap-3 p-4 rounded-xl border border-ink-500/50 bg-ink-900/40">
        <Info size={15} className="text-grey shrink-0 mt-0.5" />
        <p className="text-[11px] text-grey leading-relaxed">
          <strong className="text-ivory/80">How scoring works:</strong> 50% core required skills,
          35% important differentiators, 15% optional skills, plus a small depth bonus for skills
          evidenced in multiple places (skills, projects, experience). Missing core skills cap
          confidence. Deterministic and recomputed from your accepted profile.
        </p>
      </div>
    </div>
  );
};
