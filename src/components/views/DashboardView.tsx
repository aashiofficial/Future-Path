import React from 'react';
import {
  Sparkles,
  TrendingUp,
  Target,
  Briefcase,
  Layers,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
  ChevronRight,
  BookOpen
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { ProgressBar } from '../common/ProgressBar';

export const DashboardView: React.FC = () => {
  const {
    profile,
    jobs,
    milestones,
    toggleMilestoneTask,
    setActiveJobId,
    setActiveTab,
    applications,
    careerFits,
    outcomeReport,
  } = useApp();

  const applyNowJobs = jobs.filter(j => j.atsMatch.category === 'APPLY_NOW');
  const activeMilestone = milestones.find(m => m.status === 'in_progress') || milestones[0];
  const activeApplications = applications.filter(a => a.stage === 'APPLIED' || a.stage === 'INTERVIEWING');
  const avgAtsEstimate = jobs.length
    ? Math.round(jobs.reduce((sum, j) => sum + j.atsMatch.atsEstimate, 0) / jobs.length)
    : 0;
  const topJob = [...jobs].sort((a, b) => b.atsMatch.score - a.atsMatch.score)[0];
  const topFit = careerFits[0];
  const readiness = topFit ? topFit.score : profile.profileCompleteness;
  // Deterministic copilot guidance — computed, never hard-coded.
  const nextRoadmapTask = activeMilestone?.tasks.find((t) => !t.completed) ?? null;
  const pipelineAction = outcomeReport.nextBestAction;
  const latestInsights = outcomeReport.insights.slice(0, 2);
  const topMatches = [...jobs].sort((a, b) => b.atsMatch.score - a.atsMatch.score).slice(0, 3);

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Candidate Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-ink-500/70 bg-gradient-to-r from-ink-800 via-ink-800/90 to-ink-800/60 p-6 md:p-8">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-semibold uppercase px-2.5 py-1 rounded-md bg-lime-400/10 text-lime-400 border border-lime-400/20">
                Copilot Cycle Active
              </span>
              <span className="text-xs text-grey font-mono">
                Resume: {profile.resumeFileName ?? 'none uploaded yet'}
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-ivory">
              Welcome back, {profile.fullName.split(' ')[0]}.
            </h2>
            <p className="text-sm text-grey max-w-2xl leading-relaxed">
              Your strongest-fit path is{' '}
              <span className="text-ivory font-medium">
                {topFit ? topFit.career.name : 'exploring your options'}
              </span>
              {topFit && profile.targetRoles.length > 0
                ? ` (also targeting ${profile.targetRoles.slice(0, 2).join(', ')})`
                : ''}
              . Your estimated candidate match readiness is at{' '}
              <strong className="text-lime-400 font-mono">{readiness}%</strong>, computed live from your demonstrated skills by the career-fit engine.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Button
              variant="outline"
              size="sm"
              icon={<BookOpen size={14} />}
              onClick={() => setActiveTab('roadmap')}
            >
              View Roadmap
            </Button>
            <Button
              variant="lime"
              size="sm"
              icon={<ArrowRight size={14} />}
              iconPosition="right"
              onClick={() => setActiveTab('jobs')}
            >
              Explore {applyNowJobs.length} Apply-Ready Jobs
            </Button>
          </div>
        </div>
      </div>

      {/* Core Product Loop Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Average Estimated ATS Compatibility"
          value={`${avgAtsEstimate}%`}
          sublabel={`Deterministic engine · across ${jobs.length} analyzed roles`}
          icon={<Target size={18} className="text-lime-400" />}
          trend={topJob ? { positive: true, text: `Best: ${topJob.atsMatch.atsEstimate}%` } : undefined}
        />
        <StatCard
          label="Apply-Now Roles"
          value={applyNowJobs.length}
          sublabel="Score > 85% with current skills"
          icon={<Briefcase size={18} className="text-lime-400" />}
          onClick={() => setActiveTab('jobs')}
        />
        <StatCard
          label="Active Pipeline"
          value={activeApplications.length}
          sublabel="2 in technical interview rounds"
          icon={<Layers size={18} className="text-periwinkle-300" />}
          onClick={() => setActiveTab('applications')}
        />
        <StatCard
          label="Roadmap Progress"
          value={`${activeMilestone?.progressPercentage ?? 0}%`}
          sublabel={activeMilestone?.phase ?? 'No active milestone'}
          icon={<TrendingUp size={18} className="text-periwinkle-300" />}
          onClick={() => setActiveTab('roadmap')}
        />
      </div>

      {/* Main 2-Column Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns: Next Best Actions & Apply-Now Jobs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Next Best Actions Copilot Guidance */}
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-lime-400" />
                <h3 className="text-sm font-semibold text-ivory">Next Best Actions</h3>
              </div>
              <span className="text-xs text-grey font-mono">Priority Ranked</span>
            </div>

            <div className="space-y-3">
              {/* Action: strongest live job match */}
              {topJob && topJob.atsMatch.score > 0 && (
                <div
                  onClick={() => {
                    setActiveTab('jobs');
                    setActiveJobId(topJob.id);
                  }}
                  className="p-3.5 rounded-lg bg-ink-800 border border-ink-500/70 hover:border-ink-400 cursor-pointer transition-all flex items-start justify-between gap-4 group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-lime-400/10 text-lime-400 flex items-center justify-center font-bold shrink-0 border border-lime-400/20 text-xs">
                      {topJob.atsMatch.score}%
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-semibold text-ivory group-hover:text-lime-400 transition-colors">
                          Apply to {topJob.company}: {topJob.title}
                        </h4>
                        <Badge category={topJob.atsMatch.category} size="xs">
                          {topJob.atsMatch.category === 'APPLY_NOW'
                            ? 'Apply Now'
                            : topJob.atsMatch.category === 'TAKE_A_CHANCE'
                            ? 'Take a Chance'
                            : 'Watchlist'}
                        </Badge>
                      </div>
                      <p className="text-xs text-grey mt-1">
                        {topJob.atsMatch.matchedKeywords.length} matching skills detected by the match engine. Review the tailored kit before applying.
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-grey group-hover:text-ivory shrink-0 mt-2" />
                </div>
              )}

              {/* Action: next incomplete roadmap task */}
              {activeMilestone && nextRoadmapTask && (
                <div
                  onClick={() => setActiveTab('roadmap')}
                  className="p-3.5 rounded-lg bg-ink-800 border border-ink-500/70 hover:border-ink-400 cursor-pointer transition-all flex items-start justify-between gap-4 group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-periwinkle-300/10 text-periwinkle-300 flex items-center justify-center shrink-0 border border-periwinkle-300/20">
                      <Target size={15} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-semibold text-ivory group-hover:text-periwinkle-300 transition-colors">
                          {nextRoadmapTask.label}
                        </h4>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80 border border-ink-500/50">
                          {activeMilestone.phase}
                        </span>
                      </div>
                      <p className="text-xs text-grey mt-1">
                        {activeMilestone.title} — {activeMilestone.progressPercentage}% of this phase done.
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-grey group-hover:text-ivory shrink-0 mt-2" />
                </div>
              )}

              {/* Action: deterministic pipeline coach */}
              {pipelineAction && (
                <div
                  onClick={() => setActiveTab('applications')}
                  className="p-3.5 rounded-lg bg-ink-800 border border-ink-500/70 hover:border-ink-400 cursor-pointer transition-all flex items-start justify-between gap-4 group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-periwinkle-300/10 text-periwinkle-300 flex items-center justify-center shrink-0 border border-periwinkle-300/20">
                      <Clock size={15} />
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-ivory group-hover:text-periwinkle-300 transition-colors">
                        {pipelineAction.title}
                      </h4>
                      <p className="text-xs text-grey mt-1">{pipelineAction.detail}</p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-grey group-hover:text-ivory shrink-0 mt-2" />
                </div>
              )}

              {!topJob && !nextRoadmapTask && !pipelineAction && (
                <div className="p-4 rounded-lg bg-ink-800 border border-ink-500/70 text-xs text-grey">
                  Upload a resume or analyze a job description — actions appear here as the engine learns your profile.
                </div>
              )}
            </div>
          </div>

          {/* High Priority Match Preview */}
          <div className="rounded-xl border border-ink-500/70 bg-ink-800/70 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-ivory">Top ATS Job Matches</h3>
                <p className="text-xs text-grey mt-0.5">Ranked live by the deterministic match engine</p>
              </div>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setActiveTab('jobs')}
                icon={<ChevronRight size={14} />}
                iconPosition="right"
              >
                View all {jobs.length} jobs
              </Button>
            </div>

            <div className="space-y-3">
              {topMatches.map((job) => (
                <div
                  key={job.id}
                  onClick={() => {
                    setActiveJobId(job.id);
                  }}
                  className="p-4 rounded-xl bg-ink-800/90 border border-ink-500/70 hover:border-ink-400 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-ink-700 flex items-center justify-center text-lg shrink-0 border border-ink-500/60">
                      {job.logo}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-semibold text-ivory hover:text-lime-400 transition-colors">
                          {job.title}
                        </h4>
                        <Badge category={job.atsMatch.category} size="xs">
                          {job.atsMatch.category === 'APPLY_NOW'
                            ? 'Apply Now'
                            : job.atsMatch.category === 'TAKE_A_CHANCE'
                            ? 'Take a Chance'
                            : 'Watchlist'}
                        </Badge>
                      </div>
                      <p className="text-xs text-grey mt-1">
                        <span className="text-ivory font-medium">{job.company}</span> • {job.location} • {job.salaryRange}
                      </p>
                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        {job.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] font-mono px-2 py-0.5 rounded bg-ink-700 text-ivory/80 border border-ink-500/40"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-ink-500">
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="text-xs text-grey">ATS Match:</span>
                      <span className={`text-sm font-bold ${
                        job.atsMatch.score >= 85
                          ? 'text-lime-400'
                          : job.atsMatch.score >= 65
                          ? 'text-amber-400'
                          : 'text-periwinkle-300'
                      }`}>
                        {job.atsMatch.score}%
                      </span>
                    </div>
                    <span className="text-[11px] text-grey hidden sm:inline-block">
                      {job.atsMatch.matchedKeywords.length} matching skills
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 1 Column: Active Roadmap Milestone & Pipeline Snapshot */}
        <div className="space-y-6">
          {/* Active Roadmap Milestone Card */}
          <div className="rounded-xl border border-ink-500/70 bg-ink-800/70 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-lime-400 font-semibold">
                  {activeMilestone.timeframe}
                </span>
                <h3 className="text-sm font-semibold text-ivory mt-0.5">
                  {activeMilestone.phase}
                </h3>
              </div>
              <span className="text-xs font-mono text-grey">
                {activeMilestone.progressPercentage}% Done
              </span>
            </div>

            <p className="text-xs text-grey leading-relaxed">
              {activeMilestone.title}
            </p>

            <ProgressBar value={activeMilestone.progressPercentage} size="sm" />

            <div className="space-y-2 pt-2 border-t border-ink-500/70">
              <span className="text-xs font-semibold text-grey uppercase tracking-wider font-mono block">
                Sprint Checkpoints
              </span>
              {activeMilestone.tasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => toggleMilestoneTask(activeMilestone.id, task.id)}
                  className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-ink-700/60 cursor-pointer transition-colors text-xs"
                >
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => {}}
                    className="w-4 h-4 rounded mt-0.5 bg-ink-700 border-ink-500 text-lime-400 focus:ring-0 cursor-pointer accent-lime-400"
                  />
                  <span
                    className={`${
                      task.completed ? 'line-through text-grey' : 'text-ivory/90'
                    }`}
                  >
                    {task.label}
                  </span>
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full text-xs"
              onClick={() => setActiveTab('roadmap')}
            >
              Open Full Roadmap Matrix
            </Button>
          </div>

          {/* Outcome Feedback Loop Snapshot */}
          <div className="rounded-xl border border-ink-500/70 bg-ink-800/70 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-ivory uppercase tracking-wider font-mono">
                Recent Outcome Learning
              </h4>
              <span className="text-[10px] text-grey font-mono">Feedback Loop</span>
            </div>

            {latestInsights.length > 0 ? (
              latestInsights.map((insight) => (
                <div
                  key={insight.title}
                  className="p-3 rounded-lg bg-ink-800 border border-ink-500 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-ivory/90">{insight.title}</span>
                    <span
                      className={`text-[10px] font-mono ${
                        insight.kind === 'positive'
                          ? 'text-lime-400'
                          : insight.kind === 'warning'
                          ? 'text-amber-400'
                          : 'text-grey'
                      }`}
                    >
                      {insight.kind}
                    </span>
                  </div>
                  <p className="text-grey text-[11px] leading-snug">{insight.detail}</p>
                  {insight.evidence.length > 0 && (
                    <div className="text-[10px] text-grey/80 font-mono pt-1">
                      Evidence: {insight.evidence.slice(0, 3).join(' · ')}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="p-3 rounded-lg bg-ink-800 border border-ink-500 text-xs">
                <p className="text-grey text-[11px] leading-snug">
                  No outcome data yet. Track applications and log interview feedback — patterns and recommendations will surface here.
                </p>
              </div>
            )}

            <Button
              variant="ghost"
              size="xs"
              className="w-full text-xs text-grey"
              onClick={() => setActiveTab('applications')}
            >
              View Application Pipeline
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
