import React from 'react';
import { JobCategory } from '../../types/job';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'lime' | 'amber' | 'periwinkle' | 'mint' | 'coral' | 'zinc';
  category?: JobCategory;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}
export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  category,
  size = 'sm',
  className = '',
}) => {
  let colorClasses = 'bg-ink-700/70 text-ivory/80 border-ink-500/50';

  if (category) {
    switch (category) {
      case 'APPLY_NOW':
        colorClasses = 'bg-lime-400/10 text-lime-400 border-lime-400/30 font-semibold';
        break;
      case 'TAKE_A_CHANCE':
        colorClasses = 'bg-amber-400/10 text-amber-400 border-amber-400/30 font-semibold';
        break;
      case 'WATCHLIST':
        colorClasses = 'bg-periwinkle-300/10 text-periwinkle-300 border-periwinkle-300/30 font-semibold';
        break;
    }
  } else {
    switch (variant) {
      case 'lime':
        colorClasses = 'bg-lime-400/10 text-lime-400 border-lime-400/25';
        break;
      case 'amber':
        colorClasses = 'bg-amber-400/10 text-amber-400 border-amber-400/25';
        break;
      case 'periwinkle':
        colorClasses = 'bg-periwinkle-300/10 text-periwinkle-300 border-periwinkle-300/25';
        break;
      case 'mint':
        colorClasses = 'bg-mint/10 text-mint border-mint/25';
        break;
      case 'coral':
        colorClasses = 'bg-coral/10 text-coral border-coral/25';
        break;
      case 'zinc':
      default:
        colorClasses = 'bg-ink-700/60 text-ivory/70 border-ink-500/40';
        break;
    }
  }

  const sizeClasses = {
    xs: 'text-[11px] px-2 py-0.5',
    sm: 'text-xs px-2.5 py-1',
    md: 'text-sm px-3 py-1.5',
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border transition-colors ${sizeClasses} ${colorClasses} ${className}`}
    >
      {category === 'APPLY_NOW' && <span className="w-1.5 h-1.5 rounded-full bg-lime-400 animate-pulse-lime" />}
      {category === 'TAKE_A_CHANCE' && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
      {category === 'WATCHLIST' && <span className="w-1.5 h-1.5 rounded-full bg-periwinkle-300 animate-pulse-periwinkle" />}
      {children}
    </span>
  );
};
