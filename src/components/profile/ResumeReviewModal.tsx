import React from 'react';
import {
  FileText,
  Check,
  X,
  Sparkles,
  Plus,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import type { ProposedProfileChange, ProfileFieldConfidence } from '../../types/profile';

/* ------------------------------------------------------------------ */
/* Value rendering helpers                                             */
/* ------------------------------------------------------------------ */

const CONFIDENCE_STYLES: Record<ProfileFieldConfidence, { badge: 'lime' | 'amber' | 'coral'; label: string }> = {
  high: { badge: 'lime', label: 'High confidence' },
  medium: { badge: 'amber', label: 'Medium confidence' },
  low: { badge: 'coral', label: 'Low confidence' },
};

const SOURCE_STYLES: Record<ProposedProfileChange['source'], { label: string }> = {
  resume: { label: 'From resume' },
  user: { label: 'User-entered' },
  ai: { label: 'AI suggested' },
};

const EVIDENCE_LABEL: Record<string, string> = {
  explicit: 'Explicit evidence',
  strong_inference: 'Strong inference',
  weak_inference: 'Weak inference — review carefully',
};

function summarizeValue(value: unknown): string {
  if (value === undefined || value === null) return '— not set —';
  if (typeof value === 'string') return value.length > 180 ? `${value.slice(0, 180)}…` : value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    return value.map((v) => summarizeValue(v)).join(' · ');
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.name === 'string') {
      const meta: string[] = [];
      if (typeof obj.category === 'string') meta.push(String(obj.category));
      if (typeof obj.proficiency === 'string') meta.push(String(obj.proficiency));
      if (typeof obj.verified === 'boolean' && obj.verified) meta.push('verified');
      return meta.length > 0 ? `${obj.name} (${meta.join(', ')})` : obj.name;
    }
    if (typeof obj.title === 'string') return String(obj.title);
    if (typeof obj.role === 'string') return `${obj.role}${obj.company ? ` @ ${obj.company}` : ''}`;
    if (typeof obj.degree === 'string') return `${obj.degree}${obj.institution ? ` — ${obj.institution}` : ''}`;
    return JSON.stringify(value).slice(0, 180);
  }
  return String(value);
}

function ValueBlock({ label, value, tone }: { label: string; value: unknown; tone: 'current' | 'proposed' }) {
  const isCurrent = tone === 'current';
  return (
    <div
      className={`flex-1 min-w-0 p-2.5 rounded-lg border ${
        isCurrent ? 'bg-ink-900/60 border-ink-500/50' : 'bg-lime-400/5 border-lime-400/25'
      }`}
    >
      <span className={`block text-[10px] font-mono uppercase tracking-wider mb-1 ${isCurrent ? 'text-grey' : 'text-lime-400'}`}>
        {label}
      </span>
      <p className={`text-xs leading-relaxed break-words ${isCurrent ? 'text-ivory/60' : 'text-ivory'}`}>
        {summarizeValue(value)}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Single change row                                                   */
/* ------------------------------------------------------------------ */

const ChangeRow: React.FC<{
  change: ProposedProfileChange;
  onAccept: () => void;
  onReject: () => void;
}> = ({ change, onAccept, onReject }) => {
  const isAdd = change.changeType === 'add' || change.changeType === 'array-add';
  const confidence = CONFIDENCE_STYLES[change.confidence];
  const isAI = change.source === 'ai';

  return (
    <div className={`p-4 rounded-xl border space-y-3 ${isAI ? 'border-periwinkle-300/40 bg-periwinkle-300/5' : 'border-ink-500/70 bg-ink-800/60'}`}>
      {/* Header: section/field + badges */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-wider text-grey">
              {change.section}
            </span>
            <span className="text-grey/50">/</span>
            <span className="text-xs font-semibold text-ivory">{change.field}</span>
            {change.path.startsWith('skills[') && (
              <Badge variant="periwinkle" size="xs">
                <Plus size={10} /> New skill
              </Badge>
            )}
            {change.path === 'targetRoles' && (
              <Badge variant="periwinkle" size="xs">
                <Plus size={10} /> Roles
              </Badge>
            )}
          </div>
          <p className="text-[10px] font-mono text-grey/70 mt-0.5 truncate">{change.path}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Badge variant={confidence.badge} size="xs">
            {change.confidence === 'high' ? (
              <ShieldCheck size={10} />
            ) : (
              <AlertTriangle size={10} />
            )}
            {confidence.label}
          </Badge>
          <Badge variant={isAI ? 'periwinkle' : 'zinc'} size="xs">
            {isAI ? <Sparkles size={10} /> : <FileText size={10} />}
            {SOURCE_STYLES[change.source].label}
          </Badge>
        </div>
      </div>

      {/* AI evidence class + quote */}
      {isAI && change.evidence && (
        <p className="text-[10px] font-mono text-periwinkle-300/90">
          {EVIDENCE_LABEL[change.evidence] ?? change.evidence}
          {change.note ? ` — ${change.note}` : ''}
        </p>
      )}

      {/* Current -> Proposed */}
      <div className="flex items-stretch gap-2">
        <ValueBlock label="Current" value={change.currentValue} tone="current" />
        <div className="flex items-center text-grey/60 px-0.5">
          {isAdd ? <Plus size={13} /> : <RefreshCw size={13} />}
        </div>
        <ValueBlock label={isAdd ? 'Proposed (new)' : 'Proposed'} value={change.proposedValue} tone="proposed" />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="outline" size="xs" icon={<X size={12} />} onClick={onReject}>
          Reject
        </Button>
        <Button variant="lime" size="xs" icon={<Check size={12} />} onClick={onAccept}>
          Accept
        </Button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Review modal                                                        */
/* ------------------------------------------------------------------ */

export const ResumeReviewModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    pendingReview,
    acceptChange,
    rejectChange,
    acceptAllChanges,
    rejectAllChanges,
  } = useApp();

  if (!pendingReview) return null;

  const { changes, source, notes, aiStatus } = pendingReview;

  // Show a helpful message when extraction succeeded but produced no new changes.
  if (changes.length === 0) {
    return (
      <Modal isOpen onClose={onClose} maxWidth="md">
        <div className="space-y-4 text-center">
          <div className="w-12 h-12 rounded-xl bg-ink-700 flex items-center justify-center mx-auto text-lime-400 border border-ink-500/60">
            <FileText size={20} />
          </div>
          <h3 className="text-lg font-bold text-ivory">Resume parsed — no new changes</h3>
          <p className="text-sm text-grey max-w-sm mx-auto">
            We extracted text from <span className="font-mono text-ivory/80">{source.fileName}</span> but the parsed fields already match your current profile, or the resume format couldn't be fully read.
          </p>
          {notes.length > 0 && (
            <div className="p-3 rounded-lg bg-ink-900/60 border border-ink-500/50 text-left space-y-1">
              {notes.slice(0, 4).map((note, i) => (
                <p key={i} className="text-[11px] text-grey font-mono">· {note}</p>
              ))}
            </div>
          )}
          <p className="text-[11px] text-grey/70 font-mono">
            Tip: Try uploading a PDF or DOCX with clearly labeled sections (Experience, Education, Skills).
          </p>
          <Button variant="lime" size="sm" onClick={onClose}>Close</Button>
        </div>
      </Modal>
    );
  }
  const aiCount = changes.filter((c) => c.source === 'ai').length;

  return (
    <Modal isOpen onClose={onClose} maxWidth="3xl">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-lime-400/10 border border-lime-400/25 flex items-center justify-center text-lime-400 shrink-0">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight text-ivory">
                Review changes from your resume
              </h3>
              <p className="text-xs text-grey mt-1">
                Parsed from <span className="font-mono text-ivory/80">{source.fileName}</span>
                {' · '}{source.reliable ? 'extraction verified' : 'extraction unverified'}
                {' · '}{changes.length} proposed change{changes.length === 1 ? '' : 's'}.
                Nothing is applied until you accept it.
              </p>
              {/* AI enrichment disclosure */}
              {aiStatus === 'ran' && (
                <p className="text-[11px] text-periwinkle-300 mt-1 flex items-center gap-1.5">
                  <Sparkles size={11} />
                  AI enrichment found {aiCount} additional suggestion{aiCount === 1 ? '' : 's'} — every AI item
                  shows its evidence level and stays unverified until you accept it.
                </p>
              )}
              {aiStatus === 'unavailable' && (
                <p className="text-[11px] text-grey/80 mt-1">
                  AI enrichment unavailable — showing deterministic parsing only.
                </p>
              )}
              {aiStatus === 'failed' && (
                <p className="text-[11px] text-amber-400/90 mt-1">
                  AI enrichment failed — showing deterministic parsing only.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Parser notes */}
        {notes.length > 0 && (
          <div className="p-3 rounded-lg bg-ink-900/60 border border-ink-500/50 space-y-1 max-h-24 overflow-y-auto">
            {notes.slice(0, 6).map((note, i) => (
              <p key={i} className="text-[11px] text-grey font-mono truncate">
                · {note}
              </p>
            ))}
          </div>
        )}

        {/* Bulk actions */}
        <div className="flex items-center justify-between gap-3 pb-1 border-b border-ink-500/70">
          <span className="text-xs font-mono text-grey">
            {changes.length} pending{aiCount > 0 ? ` · ${aiCount} AI suggested` : ''}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="danger" size="sm" icon={<X size={13} />} onClick={rejectAllChanges}>
              Reject All
            </Button>
            <Button variant="lime" size="sm" icon={<Check size={13} />} onClick={acceptAllChanges}>
              Accept All
            </Button>
          </div>
        </div>

        {/* Change list — generated from the diff + AI enrichment */}
        <div className="space-y-3">
          {changes.map((change) => (
            <ChangeRow
              key={change.id}
              change={change}
              onAccept={() => acceptChange(change.id)}
              onReject={() => rejectChange(change.id)}
            />
          ))}
        </div>

        <p className="text-[11px] text-grey/80 font-mono text-center pt-1">
          Existing skills, their verification state and experience are always preserved.
          Omitted fields never delete profile data. AI suggestions are never auto-applied and never
          become verified skills without your explicit acceptance.
        </p>
      </div>
    </Modal>
  );
};
