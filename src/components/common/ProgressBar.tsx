import React from 'react';interface ProgressBarProps {
  value: number; // 0 - 100
  size?: 'sm' | 'md' | 'lg';
  variant?: 'emerald' | 'amber' | 'sky' | 'purple' | 'dynamic' | 'lime' | 'periwinkle';
  showLabel?: boolean;
  className?: string;
}
export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  size = 'md',
  variant = 'dynamic',
  showLabel = false,
  className = '',
}) => {
  const clampedValue = Math.min(100, Math.max(0, value));

  let color = 'bg-lime-400';
  if (variant === 'dynamic') {
    if (clampedValue >= 85) color = 'bg-lime-400';
    else if (clampedValue >= 65) color = 'bg-amber-400';
    else color = 'bg-periwinkle-300';
  } else if (variant === 'emerald' || variant === 'lime') {
    color = 'bg-lime-400';
  } else if (variant === 'amber') {
    color = 'bg-amber-400';
  } else if (variant === 'sky' || variant === 'periwinkle' || variant === 'purple') {
    color = 'bg-periwinkle-300';
  }

  const heightClasses = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  }[size];

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="flex justify-between items-center text-xs text-zinc-400 mb-1.5 font-mono">
          <span>Progress</span>
          <span className="font-semibold text-zinc-200">{clampedValue}%</span>
        </div>
      )}
      <div className={`w-full bg-zinc-800/80 rounded-full overflow-hidden ${heightClasses}`}>
        <div
          className={`${heightClasses} ${color} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${clampedValue}%` }}
        />
      </div>
    </div>
  );
};
