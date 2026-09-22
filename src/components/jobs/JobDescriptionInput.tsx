import React, { useState } from 'react';
import { ClipboardPaste, Sparkles, X, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../common/Button';

/**
 * Paste-a-JD analyzer entry. Collapsible panel at the top of JobsView.
 * Parsing/analysis is fully deterministic and instant; the brief "loading"
 * state keeps the interaction feeling deliberate.
 */
export const JobDescriptionInput: React.FC = () => {
  const { analyzeJobDescription } = useApp();
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canAnalyze = description.trim().length >= 40;

  const handleAnalyze = () => {
    if (!canAnalyze || submitting) return;
    setSubmitting(true);
    // Deterministic analysis resolves instantly; the AI insight pass (when a
    // provider is configured) streams in afterwards on the analysis view.
    setTimeout(() => {
      void analyzeJobDescription({
        description,
        title: title.trim() || undefined,
        company: company.trim() || undefined,
        location: location.trim() || undefined,
      }).finally(() => {
        setSubmitting(false);
        setOpen(false);
        setDescription('');
        setTitle('');
        setCompany('');
        setLocation('');
      });
    }, 350);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-between gap-4 p-4 rounded-xl border border-lime-400/40 bg-lime-400/5 hover:bg-lime-400/10 transition-all text-left group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-lime-400/10 border border-lime-400/30 flex items-center justify-center text-lime-400 shrink-0">
            <ClipboardPaste size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ivory">Analyze a job description</p>
            <p className="text-xs text-grey truncate">
              Paste any posting — get your match, Estimated ATS Compatibility, gaps, and an improvement plan.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-lime-400 text-ink-900 shrink-0 group-hover:bg-lime-300 transition-colors">
          <Sparkles size={13} />
          Analyze
        </span>
      </button>
    );
  }

  return (
    <div className="p-5 rounded-xl border border-ink-500 bg-ink-800/80 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-ivory flex items-center gap-2">
          <ClipboardPaste size={15} className="text-lime-400" />
          Paste job description
        </h3>
        <button
          onClick={() => setOpen(false)}
          className="text-grey hover:text-ivory p-1 rounded-lg hover:bg-ink-700 transition-colors"
          aria-label="Close"
        >
          <X size={16} />
        </button>
      </div>

      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={'Paste the full job posting here…\n\nSections like "Requirements", "Must Have", "Preferred Qualifications", "Nice to Have" and "Responsibilities" are recognized automatically.'}
        rows={10}
        className="w-full bg-ink-900 border border-ink-500 rounded-lg px-3.5 py-3 text-xs text-ivory placeholder-grey/70 focus:outline-none focus:border-lime-400/50 font-sans leading-relaxed resize-y"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Job title (optional)"
          className="bg-ink-900 border border-ink-500 rounded-lg px-3 py-2 text-xs text-ivory placeholder-grey/70 focus:outline-none focus:border-lime-400/50"
        />
        <input
          type="text"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Company (optional)"
          className="bg-ink-900 border border-ink-500 rounded-lg px-3 py-2 text-xs text-ivory placeholder-grey/70 focus:outline-none focus:border-lime-400/50"
        />
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Location (optional)"
          className="bg-ink-900 border border-ink-500 rounded-lg px-3 py-2 text-xs text-ivory placeholder-grey/70 focus:outline-none focus:border-lime-400/50"
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-grey font-mono">
          {description.trim().length < 40
            ? `${40 - description.trim().length} more characters needed`
            : `Ready — ${description.trim().split(/\s+/).length} words. Parsed deterministically, no AI.`}
        </p>
        <Button
          variant="lime"
          size="sm"
          onClick={handleAnalyze}
          disabled={!canAnalyze || submitting}
          icon={submitting ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
        >
          {submitting ? 'Analyzing…' : 'Analyze Job'}
        </Button>
      </div>
    </div>
  );
};
