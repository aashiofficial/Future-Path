import React, { useState } from 'react';
import {
  Milestone,
  CheckCircle2,
  Clock,
  ExternalLink,
  BookOpen,
  Code2,
  Copy,
  Check,
  Sparkles,
  Zap,
  Flame,
  Layers,
  Route,
  ArrowRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';
import { generateCareerRoadmap } from '../../lib/careerRoadmap';

export const RoadmapView: React.FC = () => {
  const {
    skillGaps,
    milestones,
    toggleMilestoneTask,
    projects,
    showToast,
    setActiveTab,
    setJobFilterCategory,
    selectedCareer,
    profile
  } = useApp();

  const [copiedProjectId, setCopiedProjectId] = useState<string | null>(null);

  const handleCopyBullet = (projectId: string, bulletText: string) => {
    navigator.clipboard.writeText(bulletText);
    setCopiedProjectId(projectId);
    showToast('Copied tailored resume bullet to clipboard!');
    setTimeout(() => setCopiedProjectId(null), 2500);
  };

  const criticalGaps = skillGaps.filter(s => s.priority === 'critical');
  const highValueGaps = skillGaps.filter(s => s.priority === 'high_value');

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-ink-500/70 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono uppercase px-2 py-0.5 rounded bg-lime-400/10 text-lime-400 border border-lime-400/20 font-semibold">
              Dynamic Curriculum
            </span>
            <span className="text-xs text-grey font-mono">
              Target: {selectedCareer ? selectedCareer.name : 'AI Application Engineer'}
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-ivory">
            Personalized Skill Gap Roadmap
          </h2>
          <p className="text-sm text-grey mt-1">
            Prioritized based on 100+ analyzed job postings for early-career software & AI engineers.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="lime"
            size="sm"
            onClick={() => {
              setJobFilterCategory('APPLY_NOW');
              setActiveTab('jobs');
            }}
          >
            Match Against Jobs
          </Button>
        </div>
      </div>

      {/* Career roadmap (deterministic, from the selected career's skill sequence) */}
      {selectedCareer && (
        <div className="p-5 rounded-xl border border-lime-400/25 bg-lime-400/5 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-lime-400 font-mono">
                <Route size={14} />
                {selectedCareer.name} learning sequence
              </div>
              <p className="text-xs text-grey mt-1">
                Deterministically generated from the skill dependency chain for{' '}
                {selectedCareer.name}. Phases below mark only what your accepted profile
                doesn't yet demonstrate.
              </p>
            </div>
            <Button
              variant="outline"
              size="xs"
              icon={<ArrowRight size={12} />}
              onClick={() => setActiveTab('careerDetail')}
            >
              Inspect {selectedCareer.name}
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {generateCareerRoadmap(profile, selectedCareer).map((m) => (
              <div key={m.id} className="p-3.5 rounded-lg bg-ink-900/60 border border-ink-500/60 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80">{m.timeframe}</span>
                  {m.status === 'in_progress' && <Badge variant="lime" size="xs">Start here</Badge>}
                </div>
                <p className="text-xs font-semibold text-ivory leading-snug">{m.title}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Skill Gap Analysis Matrix */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono flex items-center gap-2">
            <Zap size={16} className="text-lime-400" />
            <span>Active Skill Gap Diagnostic</span>
          </h3>
          <span className="text-xs text-grey font-mono">
            {skillGaps.filter(s => s.status === 'mastered').length} / {skillGaps.length} Mastered
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {skillGaps.map((gap) => {
            const isMastered = gap.status === 'mastered';
            return (
              <div
                key={gap.id}
                className="p-4 rounded-xl border border-zinc-800/90 bg-zinc-900/60 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase font-semibold ${
                        gap.priority === 'critical'
                          ? 'bg-coral/10 text-coral border border-coral/20'
                          : gap.priority === 'high_value'
                          ? 'bg-amber-400/10 text-amber-400 border border-amber-400/25'
                          : 'bg-ink-700 text-grey'
                      }`}
                    >
                      {gap.priority.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {isMastered ? 'Mastered' : `~${gap.estimatedHoursToClose} hrs left`}
                    </span>
                  </div>                    <h4 className="text-xs font-semibold text-ivory/90 leading-snug">
                    {gap.name}
                  </h4>
                  <p className="text-[11px] text-grey mt-1">
                    {gap.marketFrequency}
                  </p>
                </div>                  <div className="space-y-1.5 pt-2 border-t border-ink-500/70">
                  <div className="flex justify-between items-center text-[11px] font-mono text-grey">
                    <span>Proficiency</span>
                    <span className={isMastered ? 'text-lime-400 font-bold' : 'text-ivory/90'}>
                      {gap.userProficiency}% / {gap.requiredProficiency}%
                    </span>
                  </div>
                  <ProgressBar
                    value={gap.userProficiency}
                    size="sm"
                    variant={isMastered ? 'lime' : gap.priority === 'critical' ? 'amber' : 'periwinkle'}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chronological Learning Milestones */}
      <div className="space-y-6 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono flex items-center gap-2">
            <Milestone size={16} className="text-periwinkle-300" />
            <span>Chronological Learning Milestones</span>
          </h3>
          <span className="text-xs text-grey font-mono">Interactive Tasks</span>
        </div>

        <div className="space-y-4">
          {milestones.map((milestone) => {
            const isInProgress = milestone.status === 'in_progress';
            const isCompleted = milestone.status === 'completed';

            return (
              <div
                key={milestone.id}
                className={`rounded-2xl border p-6 transition-all ${
                  isInProgress
                    ? 'border-ink-500 bg-ink-800/80 shadow-md ring-1 ring-ink-500/50'
                    : isCompleted
                    ? 'border-lime-400/30 bg-ink-800/50'
                    : 'border-ink-500/70 bg-ink-800/40'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-ink-700 text-ivory/80 border border-ink-500/60">
                        {milestone.timeframe}
                      </span>
                      <span className="text-xs font-mono text-grey">
                        {milestone.phase}
                      </span>
                      {isCompleted && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-lime-400/10 text-lime-400 font-semibold">
                          Completed
                        </span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-ivory mt-1">
                      {milestone.title}
                    </h4>
                    <p className="text-xs text-grey mt-1 max-w-2xl">
                      {milestone.description}
                    </p>
                  </div>                    <div className="w-full md:w-48 shrink-0">
                    <div className="flex justify-between items-center text-xs font-mono text-grey mb-1">
                      <span>Phase Completion</span>
                      <span className="font-semibold text-ivory">
                        {milestone.progressPercentage}%
                      </span>
                    </div>
                    <ProgressBar value={milestone.progressPercentage} size="sm" />
                  </div>
                </div>

                {/* Tasks & Curated Resources */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5">
                  {/* Action Tasks */}
                  <div className="space-y-2.5">                      <span className="text-xs font-semibold uppercase tracking-wider text-grey font-mono block">
                        Practical Tasks
                      </span>
                      <div className="space-y-2">
                        {milestone.tasks.map((task) => (
                          <div
                            key={task.id}
                            onClick={() => toggleMilestoneTask(milestone.id, task.id)}
                            className="flex items-start gap-2.5 p-2.5 rounded-lg bg-ink-800/90 border border-ink-500/70 hover:border-ink-400 cursor-pointer transition-colors text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={task.completed}
                              onChange={() => {}}
                              className="w-4 h-4 rounded mt-0.5 bg-ink-700 border-ink-500 text-lime-400 focus:ring-0 cursor-pointer accent-lime-400"
                            />
                            <span
                              className={`leading-relaxed ${
                                task.completed ? 'line-through text-grey' : 'text-ivory/90'
                              }`}
                            >
                              {task.label}
                            </span>
                          </div>
                        ))}
                      </div>
                  </div>

                  {/* Curated Resources */}
                  <div className="space-y-2.5">                      <span className="text-xs font-semibold uppercase tracking-wider text-grey font-mono block">
                        Curated Guides & Labs
                      </span>
                      <div className="space-y-2">
                        {milestone.resources.map((res, i) => (
                          <a
                            key={i}
                            href={res.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between p-2.5 rounded-lg bg-ink-800/90 border border-ink-500/70 hover:border-ink-400 text-xs transition-colors group"
                          >
                            <div className="flex items-center gap-2.5">
                              <BookOpen size={14} className="text-lime-400 shrink-0" />
                              <div>
                                <p className="font-medium text-ivory/90 group-hover:text-lime-400 transition-colors">
                                  {res.title}
                                </p>
                                <span className="text-[11px] text-grey font-mono">
                                  {res.provider} • {res.type}
                                </span>
                              </div>
                            </div>
                            <ExternalLink size={13} className="text-grey group-hover:text-ivory/90 shrink-0" />
                          </a>
                        ))}
                      </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Gap-Closing Recommended Projects */}
      <div className="space-y-6 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-ivory/90 font-mono flex items-center gap-2">
              <Code2 size={16} className="text-lime-400" />
              <span>Gap-Closing Capstone Projects</span>
            </h3>
            <p className="text-xs text-grey mt-0.5">
              Build these specific projects to unlock high ATS match scores for target roles.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="rounded-xl border border-ink-500 bg-ink-800/70 p-5 flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80 border border-ink-500/60">
                    {proj.difficulty} • ~{proj.estimatedHours}h
                  </span>
                  {proj.completed && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-lime-400/10 text-lime-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 size={12} /> Built
                    </span>
                  )}
                </div>

                <h4 className="text-sm font-bold text-ivory leading-snug">
                  {proj.title}
                </h4>
                <p className="text-xs text-lime-400 mt-1 font-medium">
                  {proj.tagline}
                </p>

                <p className="text-xs text-grey mt-2.5 leading-relaxed">
                  {proj.description}
                </p>

                <div className="mt-3 pt-3 border-t border-ink-500/70">
                  <span className="text-[11px] font-mono text-grey block mb-1.5 font-semibold uppercase">
                    Skills Unlocked:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {proj.skillsClosed.map((s) => (
                      <span
                        key={s}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80 border border-ink-500/60"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Resume Bullet Template */}
              <div className="pt-3 border-t border-ink-500/70 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-grey text-[11px]">Resume Bullet Template:</span>
                  <button
                    onClick={() => handleCopyBullet(proj.id, proj.resumeBulletTemplate)}
                    className="flex items-center gap-1 text-[11px] text-lime-400 hover:text-lime-300 transition-colors font-mono"
                  >
                    {copiedProjectId === proj.id ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedProjectId === proj.id ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-lg bg-ink-900 border border-ink-500 text-xs text-ivory/90 font-sans italic leading-relaxed">
                  "{proj.resumeBulletTemplate}"
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
