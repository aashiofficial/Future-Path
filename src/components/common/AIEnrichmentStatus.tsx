import React from 'react';
import { Sparkles, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Badge } from './Badge';

/**
 * Subtle AI-enrichment status indicator (spec §12).
 *
 * Four honest states — no AI branding beyond a small badge:
 *   enhanced       AI enrichment ran alongside the deterministic engine
 *   deterministic  pure deterministic analysis (the default, always correct)
 *   unavailable    no provider configured — deterministic only
 *   failed         provider errored/invalid — deterministic results shown
 */
export type AIStatusTone = 'enhanced' | 'deterministic' | 'unavailable' | 'failed';

const META: Record<
  AIStatusTone,
  { label: string; variant: 'periwinkle' | 'zinc' | 'amber'; icon: React.ReactNode }
> = {
  enhanced: { label: 'AI Enhanced', variant: 'periwinkle', icon: <Sparkles size={10} /> },
  deterministic: { label: 'Deterministic Analysis', variant: 'zinc', icon: <ShieldCheck size={10} /> },
  unavailable: { label: 'AI Unavailable — Deterministic Analysis', variant: 'zinc', icon: <ShieldCheck size={10} /> },
  failed: { label: 'AI Failed — Showing Deterministic Analysis', variant: 'amber', icon: <AlertTriangle size={10} /> },
};

export const AIEnrichmentStatus: React.FC<{ tone: AIStatusTone; className?: string }> = ({ tone, className }) => {
  const meta = META[tone];
  return (
    <span className={`inline-flex ${className ?? ''}`}>
      <Badge variant={meta.variant} size="xs">
        {meta.icon}
        {meta.label}
      </Badge>
    </span>
  );
};
