import React from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useApp } from '../../context/AppContext';
import { Sparkles, Bot, ShieldCheck, Sliders, RefreshCw } from 'lucide-react';

export const SettingsModal: React.FC = () => {
  const { isSettingsOpen, setIsSettingsOpen, settings, updateSettings, showToast } = useApp();

  return (
    <Modal
      isOpen={isSettingsOpen}
      onClose={() => setIsSettingsOpen(false)}
      title="AI Copilot Preferences & Matching Logic"
      subtitle="Tune the intelligent scoring models, application tone, and browser assistant behavior."
      maxWidth="xl"
    >
      <div className="space-y-6">
        {/* Matching Strategy */}
        <div>
          <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono block mb-2">
            Matching Strictness Strategy
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                id: 'conservative',
                label: 'Strict (90%+)',
                desc: 'Only highlights roles with nearly identical keyword & stack overlap.',
              },
              {
                id: 'balanced',
                label: 'Balanced (Default)',
                desc: 'Includes strong matches & high-potential stretch opportunities.',
              },
              {
                id: 'aggressive',
                label: 'Aggressive (Broad)',
                desc: 'Casts a wider net across adjacent developer and systems titles.',
              },
            ].map((opt) => (
              <div
                key={opt.id}
                onClick={() => updateSettings({ matchingStrategy: opt.id as any })}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  settings.matchingStrategy === opt.id
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-200">{opt.label}</div>
                <div className="text-[11px] text-zinc-400 mt-1 leading-snug">{opt.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Tailored Material Tone */}
        <div>
          <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono block mb-2">
            Tailored Resume & Outreach Voice Tone
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                id: 'technical',
                label: 'Technical & Metrics',
                desc: 'Focuses on latency, throughput, percentages, and engineering rigor.',
              },
              {
                id: 'crisp',
                label: 'Crisp & Direct',
                desc: 'High-density, fast-to-read bullet points without fluff.',
              },
              {
                id: 'conversational',
                label: 'Authentic & Story',
                desc: 'Warm, mission-driven narratives suited for early-stage founders.',
              },
            ].map((tone) => (
              <div
                key={tone.id}
                onClick={() => updateSettings({ tailoredTone: tone.id as any })}
                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                  settings.tailoredTone === tone.id
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-zinc-100'
                    : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-200">{tone.label}</div>
                <div className="text-[11px] text-zinc-400 mt-1 leading-snug">{tone.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Automation & Browser Agent Toggles */}
        <div className="space-y-3 pt-2 border-t border-zinc-800/80">
          <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono block">
            Automation & Intelligent Assistance
          </label>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/40 border border-zinc-800">
            <div className="flex items-start gap-3">
              <Bot size={18} className="text-emerald-400 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-zinc-200">
                  Browser Application Agent (Stage 2 Integration Prep)
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Pre-extract application form fields (Workday, Greenhouse, Lever) and generate autofill tokens.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.browserAgentSimulation}
              onChange={(e) => updateSettings({ browserAgentSimulation: e.target.checked })}
              className="w-4 h-4 rounded bg-zinc-800 border-zinc-700 text-emerald-500 focus:ring-emerald-500/20 cursor-pointer accent-emerald-500"
            />
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/40 border border-zinc-800">
            <div className="flex items-start gap-3">
              <ShieldCheck size={18} className="text-sky-400 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-zinc-200">
                  Continuous Outcome Feedback Learning Loop
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Automatically re-calibrate career fit scores and skill gaps when you log interview rounds or rejections.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoTrackEnabled}
              onChange={(e) => updateSettings({ autoTrackEnabled: e.target.checked })}
              className="w-4 h-4 rounded bg-zinc-800 border-zinc-700 text-emerald-500 focus:ring-emerald-500/20 cursor-pointer accent-emerald-500"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={14} />}
            onClick={() => {
              showToast('Mock state reset to factory baseline.');
              setIsSettingsOpen(false);
            }}
          >
            Reset Mock Data
          </Button>

          <Button
            variant="emerald"
            size="sm"
            onClick={() => setIsSettingsOpen(false)}
          >
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
};
