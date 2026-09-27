import React, { useState } from 'react';
import {
  Search,
  Bell,
  Sparkles,
  ChevronDown,
  CheckCircle2,
  Sliders,
  LogOut,
  ExternalLink,
  Target
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { ApiStatusIndicator } from './ApiStatusIndicator';

export const TopHeader: React.FC = () => {
  const {
    activeTab,
    profile,
    searchQuery,
    setSearchQuery,
    setIsSettingsOpen,
    setActiveTab,
    setActiveJobId,
    careerFits,
    jobs,
    applications,
    milestones,
  } = useApp();
  const { user, doLogout } = useAuth();

  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const initials = (user?.email ?? profile.email)
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  /** Live readiness: the top ranked Career Fit Estimate (0-100, deterministic). */
  const topFit = careerFits[0];
  const readiness = topFit ? topFit.score : profile.profileCompleteness;

  // Real notifications, derived from live app state (no mock data).
  const bestJob = [...jobs]
    .sort((a, b) => b.atsMatch.score - a.atsMatch.score)[0];
  const interviewingCount = applications.filter(
    (a) => a.stage === 'INTERVIEWING'
  ).length;
  const nextRoadmapTask = milestones
    .flatMap((m) => m.tasks.map((t) => ({ ...t, phase: m.phase })))
    .find((t) => !t.completed);
  const hasNotifications = Boolean(bestJob || interviewingCount > 0 || nextRoadmapTask);

  const tabLabels: Record<string, string> = {
    dashboard: 'Dashboard Overview',
    career: 'Career Discovery & Growth Paths',
    roadmap: 'Personalized Skill Gap Roadmap',
    jobs: 'Job Intelligence & ATS Analysis',
    applications: 'Application Pipeline & Outcome Loop',
    profile: 'Candidate Profile & Resume Data',
  };

  return (
    <header className="h-16 border-b border-ink-500/70 bg-ink-900/80 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Current View Title / Quick Breadcrumb */}
      <div className="flex items-center gap-3">
        <div>
          <h1 className="text-sm font-semibold text-ivory flex items-center gap-2">
            <span>{tabLabels[activeTab]}</span>
          </h1>
        </div>
      </div>

      {/* Global Search and Action Shortcuts */}
      <div className="flex items-center gap-3">
        {/* Quick Search */}
        <div className="relative w-64 md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-grey" size={15} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search roles, skills, or companies... (⌘K)"
            className="w-full bg-ink-800/90 border border-ink-500 rounded-lg pl-9 pr-12 py-1.5 text-xs text-ivory placeholder-grey focus:outline-none focus:border-ink-400 transition-colors font-sans"
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-grey bg-ink-800 px-1.5 py-0.5 rounded border border-ink-500/50">
            ⌘K
          </span>
        </div>

        {/* Readiness Badge */}
        <div
          onClick={() => setActiveTab('roadmap')}
          className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-ink-800 border border-ink-500 hover:border-ink-400 cursor-pointer transition-colors"
        >
          <Target size={14} className="text-lime-400" />
          <span className="text-xs text-ivory/80">
            Readiness: <strong className="text-lime-400 font-mono">{readiness}%</strong>
          </span>
          {topFit && (
            <span className="hidden xl:inline text-[10px] text-grey font-mono max-w-28 truncate">
              {topFit.career.name}
            </span>
          )}
        </div>

        {/* Backend API Status */}
        <ApiStatusIndicator />

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="p-2 rounded-lg bg-ink-800 border border-ink-500 hover:border-ink-400 text-grey hover:text-ivory transition-colors relative"
            aria-label="Notifications"
          >
            <Bell size={16} />
            {hasNotifications && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-lime-400 ring-2 ring-ink-900" />
            )}
          </button>

          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-ink-800 border border-ink-500 rounded-xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between pb-2 border-b border-ink-500 text-xs font-semibold text-ivory">
                <span>Copilot Alerts</span>
                <span className="text-[10px] text-grey font-mono">
                  {[bestJob, interviewingCount > 0 ? 'i' : null, nextRoadmapTask].filter(Boolean).length} New
                </span>
              </div>
              <div className="divide-y divide-ink-500/60 text-xs">
                {bestJob && (
                  <div
                    className="py-2.5 cursor-pointer hover:bg-ink-700/60 px-1.5 rounded transition-colors"
                    onClick={() => {
                      setActiveTab('jobs');
                      setActiveJobId(bestJob.id);
                      setIsNotificationsOpen(false);
                    }}
                  >
                    <p className="font-medium text-ivory flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-lime-400" />
                      Best ATS Match ({bestJob.atsMatch.score}%)
                    </p>
                    <p className="text-grey text-[11px] mt-0.5">
                      {bestJob.company}: {bestJob.title}
                    </p>
                  </div>
                )}
                {interviewingCount > 0 && (
                  <div
                    className="py-2.5 cursor-pointer hover:bg-ink-700/60 px-1.5 rounded transition-colors"
                    onClick={() => {
                      setActiveTab('applications');
                      setIsNotificationsOpen(false);
                    }}
                  >
                    <p className="font-medium text-ivory">Interview Follow-Up Ready</p>
                    <p className="text-grey text-[11px] mt-0.5">
                      {interviewingCount} application{interviewingCount === 1 ? '' : 's'} in interview stage.
                    </p>
                  </div>
                )}
                {nextRoadmapTask && (
                  <div
                    className="py-2.5 cursor-pointer hover:bg-ink-700/60 px-1.5 rounded transition-colors"
                    onClick={() => {
                      setActiveTab('roadmap');
                      setIsNotificationsOpen(false);
                    }}
                  >
                    <p className="font-medium text-ivory">Skill Gap Actionable</p>
                    <p className="text-grey text-[11px] mt-0.5">{nextRoadmapTask.label}</p>
                  </div>
                )}
                {!hasNotifications && (
                  <div className="py-2.5 px-1.5 text-grey text-[11px]">
                    No alerts yet — analyze a job or upload a resume to get started.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Avatar with Menu */}
        <div className="relative">
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2 p-1.5 pl-2 rounded-lg bg-ink-800 border border-ink-500 hover:border-ink-400 transition-colors"
          >
            <div className="w-6 h-6 rounded-full bg-lime-400/20 border border-lime-400/40 text-lime-300 flex items-center justify-center text-[11px] font-bold">
              {initials}
            </div>
            <span className="text-xs font-medium text-ivory/80 hidden sm:inline-block">
              {profile.fullName.split(' ')[0]}
            </span>
            <ChevronDown size={14} className="text-grey" />
          </button>

          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-ink-800 border border-ink-500 rounded-xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-2 border-b border-ink-500">
                <p className="text-xs font-semibold text-ivory">{profile.fullName}</p>
                <p className="text-[11px] text-grey truncate">{profile.email}</p>
                <div className="mt-2 flex items-center gap-1 text-[11px] text-lime-400 font-medium">
                  <CheckCircle2 size={12} />
                  <span>Resume Indexed & Active</span>
                </div>
                {user?.email && (
                  <p className="mt-1.5 text-[10px] font-mono text-grey/80 truncate">
                    Signed in as {user.email}
                  </p>
                )}
              </div>

              <div className="py-1 text-xs">
                <button
                  onClick={() => {
                    setActiveTab('profile');
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-ivory/80 hover:text-ivory hover:bg-ink-700/60 rounded-lg transition-colors text-left"
                >
                  <Target size={14} />
                  <span>Candidate Profile</span>
                </button>

                <button
                  onClick={() => {
                    setIsSettingsOpen(true);
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-ivory/80 hover:text-ivory hover:bg-ink-700/60 rounded-lg transition-colors text-left"
                >
                  <Sliders size={14} />
                  <span>Settings & Matching Logic</span>
                </button>

                {(profile.portfolio || profile.github) && (
                  <a
                    href={profile.portfolio || profile.github}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full flex items-center justify-between px-3 py-2 text-grey hover:text-ivory hover:bg-ink-700/60 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <ExternalLink size={14} />
                      <span>Public Portfolio</span>
                    </div>
                    <span className="text-[10px] font-mono text-grey truncate max-w-24">
                      {(profile.portfolio || profile.github).replace(/^https?:\/\//, '')}
                    </span>
                  </a>
                )}
              </div>

              <div className="pt-1 border-t border-ink-500 text-xs">
                <button
                  onClick={() => {
                    setIsProfileMenuOpen(false);
                    doLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 text-grey hover:text-coral hover:bg-coral/10 rounded-lg transition-colors text-left"
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
