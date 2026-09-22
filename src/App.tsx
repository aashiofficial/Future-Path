import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { AuthScreen } from './components/auth/AuthScreen';
import { DashboardView } from './components/views/DashboardView';
import { CareerView } from './components/views/CareerView';
import { CareerDetailView } from './components/views/CareerDetailView';
import { RoadmapView } from './components/views/RoadmapView';
import { JobsView } from './components/views/JobsView';
import { JobAnalysisView } from './components/views/JobAnalysisView';
import { TailorResumeView } from './components/views/TailorResumeView';
import { PrepareApplicationView } from './components/views/PrepareApplicationView';
import { ApplicationsView } from './components/views/ApplicationsView';
import { ProfileView } from './components/views/ProfileView';

const MainContent: React.FC = () => {
  const { activeTab } = useApp();

  switch (activeTab) {
    case 'dashboard':
      return <DashboardView />;
    case 'career':
      return <CareerView />;
    case 'careerDetail':
      return <CareerDetailView />;
    case 'roadmap':
      return <RoadmapView />;
    case 'jobs':
      return <JobsView />;
    case 'jobAnalysis':
      return <JobAnalysisView />;
    case 'tailorResume':
      return <TailorResumeView />;
    case 'prepareApplication':
      return <PrepareApplicationView />;
    case 'applications':
      return <ApplicationsView />;
    case 'profile':
      return <ProfileView />;
    default:
      return <DashboardView />;
  }
};

/** Renders the app only when signed in; shows the auth screen otherwise. */
const AuthGate: React.FC = () => {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="min-h-screen w-full bg-ink-900 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-xl bg-lime-400/10 border border-lime-400/25 flex items-center justify-center mx-auto">
            <span className="text-lime-400 font-bold">FP</span>
          </div>
          <p className="text-xs font-mono text-grey">Loading FuturePath…</p>
        </div>
      </div>
    );
  }

  if (status === 'signedOut') {
    return <AuthScreen />;
  }

  return (
    <AppProvider>
      <AppShell>
        <MainContent />
      </AppShell>
    </AppProvider>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}

export default App;
