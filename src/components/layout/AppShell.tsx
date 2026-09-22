import React from 'react';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { SettingsModal } from './SettingsModal';
import { useApp } from '../../context/AppContext';
import { CheckCircle, AlertCircle } from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { toastMessage } = useApp();

  return (
    <div className="flex min-h-screen bg-ink-900 text-ivory font-sans">
      {/* Primary Left Navigation */}
      <Sidebar />

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <TopHeader />

        {/* Dynamic Page Content */}
        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-ink-800 border border-ink-500/70 text-ivory shadow-2xl animate-in slide-in-from-bottom-5 duration-200">
          <CheckCircle size={16} className="text-lime-400 shrink-0" />
          <span className="text-xs font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Global Settings Modal */}
      <SettingsModal />
    </div>
  );
};
