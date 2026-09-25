import React from 'react';
import {
  LayoutDashboard,
  Compass,
  Milestone,
  Briefcase,
  Layers,
  User,
  Sparkles,
  ChevronRight,
  Sliders
} from 'lucide-react';
import { useApp, NavigationTab } from '../../context/AppContext';

export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, jobs, applications, setIsSettingsOpen, profile, careerFits } = useApp();

  const applyNowJobsCount = jobs.filter(j => j.atsMatch.category === 'APPLY_NOW').length;
  const activeAppsCount = applications.filter(a => a.stage === 'APPLIED' || a.stage === 'INTERVIEWING').length;
  const topFit = careerFits[0];
  const matchAvg = topFit ? topFit.score : profile.profileCompleteness;

  const activeBadgeFor = (id: NavigationTab): string | undefined => {
    if (id === 'jobs')    return applyNowJobsCount > 0 ? `${applyNowJobsCount}` : undefined;
    if (id === 'applications') return activeAppsCount > 0 ? `${activeAppsCount}` : undefined;
    if (id === 'profile') return `${profile.profileCompleteness}%`;
    return undefined;
  };

  const navItems: {
    id: NavigationTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'dashboard',  label: 'Dashboard',  icon: <LayoutDashboard size={18} /> },
    { id: 'career',     label: 'Career',     icon: <Compass size={18} /> },
    { id: 'roadmap',    label: 'Roadmap',    icon: <Milestone size={18} /> },
    { id: 'jobs',       label: 'Jobs',       icon: <Briefcase size={18} /> },
    { id: 'applications',label: 'Applications',icon: <Layers size={18} /> },
    { id: 'profile',    label: 'Profile',    icon: <User size={18} /> },
  ];

  return (
    <aside className="w-64 shrink-0 border-r border-zinc-800/80 bg-[#09090b] flex flex-col justify-between h-screen sticky top-0 select-none z-30">
      <div>
        {/* Logo / Brand Header */}
        <div className="h-16 px-5 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-zinc-950 font-black shadow-sm shadow-emerald-500/20">
              FP
            </div>
            <div>
              <span className="font-bold tracking-tight text-zinc-100 text-sm flex items-center gap-1.5">
                FuturePath
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60 font-semibold">
                  AI
                </span>
              </span>
              <p className="text-[11px] text-zinc-500 leading-tight">Career Copilot</p>
            </div>
          </div>
        </div>

        {/* Primary Navigation Links */}
        <div className="p-3 space-y-1">
          <div className="px-3 py-1.5 text-[11px] font-semibold text-zinc-400 uppercase tracking-wider font-mono">
            Navigation
          </div>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all group ${
                  isActive
                    ? 'bg-ink-700/80 text-ivory border border-ink-500/70 shadow-sm shadow-glow-lime/20'
                    : 'text-grey hover:text-ivory hover:bg-ink-800/80 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`transition-colors shrink-0 ${
                      isActive
                        ? item.id === 'career'
                          ? 'text-periwinkle-300'
                          : 'text-lime-400'
                        : 'text-grey group-hover:text-ivory'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className={isActive ? 'text-ivory' : ''}>{item.label}</span>
                </div>
                {activeBadgeFor(item.id) !== undefined && (
                  <span
                    className={`text-[11px] font-mono px-2 py-0.5 rounded-md font-semibold ${
                      item.id === 'jobs'
                        ? 'bg-lime-400/10 text-lime-400 border border-lime-400/30'
                        : item.id === 'applications'
                        ? 'bg-ink-800 text-ivory/80 border border-ink-500/50'
                        : 'bg-ink-800 text-grey border border-ink-500/40'
                    }`}
                  >
                    {activeBadgeFor(item.id)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* AI Copilot Status Card */}
        <div className="px-3 py-2">
          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
            <div className="flex items-center gap-2 text-xs font-semibold text-ivory mb-1">
              <Sparkles size={14} className="text-lime-400 animate-pulse-lime" />
              <span>Copilot Engine v2.4</span>
            </div>
            <p className="text-[11px] text-grey leading-relaxed mb-2.5">
              Target role:{' '}
              <span className="text-ivory font-medium">
                {topFit ? topFit.career.name : 'Complete your profile'}
              </span>
            </p>
            <div className="flex items-center justify-between text-[11px] font-mono text-grey pt-2 border-t border-ink-500/70">
              <span className="text-lime-400 flex items-center gap-1.5 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse-lime" />
                Active Analysis
              </span>
              <span>{matchAvg}% Match</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Profile / Quick Settings Menu */}        <div className="p-3 border-t border-ink-500/70 space-y-1">
        <button
          onClick={() => setIsSettingsOpen(true)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-grey hover:text-ivory hover:bg-ink-800 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Sliders size={15} />
            <span>Copilot Settings</span>
          </div>
          <span className="text-[10px] font-mono text-grey bg-ink-800 px-1.5 py-0.5 rounded border border-ink-500/40">⌘,</span>
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-ink-800/90 border border-transparent hover:border-ink-500 transition-all text-left group"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-ink-700 border border-ink-500/70 flex items-center justify-center text-xs font-semibold text-ivory shrink-0">
              AC
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ivory truncate">{profile.fullName}</p>
              <p className="text-[11px] text-grey truncate">{profile.targetRoles[0]}</p>
            </div>
          </div>
          <ChevronRight size={14} className="text-grey group-hover:text-ivory shrink-0" />
        </button>
      </div>
    </aside>
  );
};
