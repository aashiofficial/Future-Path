import React, { useState, useMemo } from 'react';
import {
  Briefcase,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Bookmark,
  History,
  Sparkles,
  ArrowRight,
  ExternalLink,
  MapPin,
  Building,
  DollarSign
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { JobCategory, JobListing } from '../../types/job';
import { JobDetailDrawer } from './JobDetailDrawer';
import { JobDescriptionInput } from '../jobs/JobDescriptionInput';

export const JobsView: React.FC = () => {
  const {
    jobs,
    activeJobId,
    setActiveJobId,
    jobFilterCategory,
    setJobFilterCategory,
    searchQuery,
    setSearchQuery,
    addJobToApplications,
  } = useApp();

  const [workplaceFilter, setWorkplaceFilter] = useState<'ALL' | 'Remote' | 'Hybrid' | 'Onsite'>('ALL');

  // Filtered jobs list
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      // Category filter
      if (jobFilterCategory !== 'ALL' && job.atsMatch.category !== jobFilterCategory) {
        return false;
      }
      // Workplace filter
      if (workplaceFilter !== 'ALL' && job.workplaceType !== workplaceFilter) {
        return false;
      }
      // Search query
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesTitle = job.title.toLowerCase().includes(q);
        const matchesCompany = job.company.toLowerCase().includes(q);
        const matchesTags = job.tags.some((t) => t.toLowerCase().includes(q));
        const matchesLocation = job.location.toLowerCase().includes(q);
        if (!matchesTitle && !matchesCompany && !matchesTags && !matchesLocation) {
          return false;
        }
      }
      return true;
    });
  }, [jobs, jobFilterCategory, workplaceFilter, searchQuery]);

  const applyNowCount = jobs.filter((j) => j.atsMatch.category === 'APPLY_NOW').length;
  const takeChanceCount = jobs.filter((j) => j.atsMatch.category === 'TAKE_A_CHANCE').length;
  const watchlistCount = jobs.filter((j) => j.atsMatch.category === 'WATCHLIST').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <AnalysisHistoryStrip />
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* View Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-ink-500/70 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono uppercase px-2 py-0.5 rounded bg-lime-400/10 text-lime-400 border border-lime-400/20 font-semibold">
              Live Feed & Intelligence
            </span>
            <span className="text-xs text-grey font-mono">
              Resume Pair: Alex_Chen_Resume_2026.pdf
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-ivory">
            Jobs & ATS Compatibility
          </h2>
          <p className="text-sm text-grey mt-1">
            Jobs categorized by candidate readiness, hard skill overlap, and potential stretch upside.
          </p>
        </div>
      </div>

      {/* Paste-a-JD analyzer */}
      <JobDescriptionInput />

      {/* Category Tabs Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Primary Categories */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setJobFilterCategory('ALL')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold font-mono transition-all shrink-0 ${
              jobFilterCategory === 'ALL'
                ? 'bg-ink-700 text-ivory border border-ink-500 shadow-sm'
                : 'text-grey hover:text-ivory hover:bg-ink-800 border border-transparent'
            }`}
          >
            ALL ROLES ({jobs.length})
          </button>

          <button
            onClick={() => setJobFilterCategory('APPLY_NOW')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold font-mono transition-all flex items-center gap-2 shrink-0 ${
              jobFilterCategory === 'APPLY_NOW'
                ? 'bg-lime-400/15 text-lime-300 border border-lime-400/30 shadow-sm shadow-glow-lime/20'
                : 'text-grey hover:text-lime-400 hover:bg-ink-800 border border-transparent'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${jobFilterCategory === 'APPLY_NOW' ? 'bg-lime-400 animate-pulse-lime' : 'bg-lime-400/60'}`} />
            APPLY NOW ({applyNowCount})
          </button>

          <button
            onClick={() => setJobFilterCategory('TAKE_A_CHANCE')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold font-mono transition-all flex items-center gap-2 shrink-0 ${
              jobFilterCategory === 'TAKE_A_CHANCE'
                ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30 shadow-sm'
                : 'text-grey hover:text-amber-400 hover:bg-ink-800 border border-transparent'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            TAKE A CHANCE ({takeChanceCount})
          </button>

          <button
            onClick={() => setJobFilterCategory('WATCHLIST')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold font-mono transition-all flex items-center gap-2 shrink-0 ${
              jobFilterCategory === 'WATCHLIST'
                ? 'bg-periwinkle-300/15 text-periwinkle-300 border border-periwinkle-300/30 shadow-sm shadow-glow-periwinkle/20'
                : 'text-grey hover:text-periwinkle-300 hover:bg-ink-800 border border-transparent'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-periwinkle-300" />
            WATCHLIST ({watchlistCount})
          </button>
        </div>

        {/* Workplace Type Dropdown / Filters */}
        <div className="flex items-center gap-2 shrink-0">
          {(['ALL', 'Remote', 'Hybrid', 'Onsite'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setWorkplaceFilter(type)}
              className={`px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                workplaceFilter === type
                  ? 'bg-ink-700 text-ivory border border-ink-500 font-medium'
                  : 'text-grey hover:text-ivory/90'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Jobs Listing Feed */}          <div className="space-y-3">
        {filteredJobs.length === 0 ? (
          <div className="p-12 text-center rounded-xl border border-ink-500/70 bg-ink-800/60 space-y-3">
            <Briefcase size={32} className="mx-auto text-grey/70" />
            <p className="text-sm font-semibold text-ivory/90">No jobs match your filter criteria.</p>
            <p className="text-xs text-grey/80">Try changing your search terms or clearing category filters.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setJobFilterCategory('ALL');
                setWorkplaceFilter('ALL');
                setSearchQuery('');
              }}
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          filteredJobs.map((job) => {
            const isSelected = activeJobId === job.id;
            return (
              <div
                key={job.id}
                onClick={() => setActiveJobId(job.id)}
                className={`p-5 rounded-xl border transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-5 group ${
                  isSelected
                    ? 'border-lime-400/60 bg-ink-800/90 shadow-md ring-1 ring-lime-400/20 shadow-glow-lime/10'
                    : 'border-ink-500/70 bg-ink-800/60 hover:border-ink-400 hover:bg-ink-800/80'
                }`}
              >
                {/* Left Side: Logo & Info */}
                <div className="flex items-start gap-4 min-w-0">                    <div className="w-12 h-12 rounded-xl bg-ink-700/90 flex items-center justify-center text-2xl shrink-0 border border-ink-500/60 shadow-sm">
                    {job.logo}
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-ivory group-hover:text-lime-400 transition-colors truncate">
                        {job.title}
                      </h3>
                      <Badge category={job.atsMatch.category} size="xs">
                        {job.atsMatch.category === 'APPLY_NOW'
                          ? 'APPLY NOW'
                          : job.atsMatch.category === 'TAKE_A_CHANCE'
                          ? 'TAKE A CHANCE'
                          : 'WATCHLIST'}
                      </Badge>
                    </div>                      <div className="flex items-center gap-3 text-xs text-grey flex-wrap">
                      <span className="text-ivory font-semibold">{job.company}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <MapPin size={12} className="text-grey/70" />
                        {job.location}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 font-mono text-ivory/80">
                        <DollarSign size={12} className="text-grey/70" />
                        {job.salaryRange}
                      </span>
                      <span>•</span>
                      <span className="text-[11px] text-grey/70 font-mono">{job.postedTimeAgo}</span>
                    </div>

                    {/* Tags & Skill Chips */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {job.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] font-mono px-2 py-0.5 rounded bg-ink-700/70 text-ivory/80 border border-ink-500/40"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Side: ATS Match Gauge & Action Trigger */}                  <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-ink-500 gap-3">
                  <div className="text-left md:text-right">
                    <div className="flex items-center md:justify-end gap-1.5 font-mono">
                      <span className="text-xs text-grey">ATS Match:</span>
                      <span
                        className={`text-base font-bold ${
                          job.atsMatch.score >= 85
                            ? 'text-lime-400'
                            : job.atsMatch.score >= 65
                            ? 'text-amber-400'
                            : 'text-periwinkle-300'
                        }`}
                      >
                        {job.atsMatch.score}%
                      </span>
                    </div>
                    <span className="text-[11px] text-grey">
                      {job.atsMatch.matchedKeywords.length} matching criteria
                    </span>
                  </div>

                  <Button
                    variant="outline"
                    size="xs"
                    icon={<ArrowRight size={13} />}
                    iconPosition="right"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveJobId(job.id);
                    }}
                  >
                    Inspect ATS & Tailor
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Slide-Over Drawer Component */}
      <JobDetailDrawer />
    </div>
  );
};

/** Cloud-synced history of pasted-JD analyses — click to reopen instantly. */
const AnalysisHistoryStrip: React.FC = () => {
  const { savedAnalyses, loadSavedAnalysis, setActiveTab } = useApp();

  if (savedAnalyses.length === 0) return null;

  return (
    <div className="rounded-xl border border-ink-500/70 bg-ink-800/40 p-3">
      <div className="flex items-center justify-between pb-2 border-b border-ink-500/60">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ivory">
          <History size={13} className="text-periwinkle-300" />
          Analysis History
          <span className="text-[10px] font-mono text-grey">cloud-synced</span>
        </div>
        <button
          onClick={() => setActiveTab('applications')}
          className="text-[10px] font-mono text-grey hover:text-ivory transition-colors"
        >
          View pipeline →
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pt-2">
        {savedAnalyses.map((a) => (
          <button
            key={a.id}
            onClick={() => loadSavedAnalysis(a.id)}
            className="shrink-0 max-w-56 text-left p-2.5 rounded-lg bg-ink-700/60 border border-ink-500/60 hover:border-lime-400/50 hover:bg-ink-700 transition-colors"
          >
            <p className="text-xs font-semibold text-ivory truncate">
              {a.jobTitle || 'Untitled role'}
              {a.company ? <span className="text-grey font-normal"> · {a.company}</span> : null}
            </p>
            <p className="text-[11px] font-mono text-grey mt-0.5">
              <span className="text-lime-400">{a.matchScore}%</span> match · ATS{' '}
              {a.atsScore}%
              {a.analyzedAt
                ? ` · ${new Date(a.analyzedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}`
                : ''}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};
