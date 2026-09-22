import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  trend?: {
    positive: boolean;
    text: string;
  };
  onClick?: () => void;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon,
  trend,
  onClick,
  className = '',
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-4 flex flex-col justify-between transition-all hover:border-zinc-700/80 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-grey tracking-wide uppercase">{label}</span>
        <div className="p-2 rounded-lg bg-ink-700/60 text-ivory/80 border border-ink-500/40">
          {icon}
        </div>
      </div>
      <div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-ivory font-mono">{value}</span>
          {trend && (
            <span
              className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                trend.positive
                  ? 'bg-lime-400/10 text-lime-400 border border-lime-400/20'
                  : 'bg-ink-700 text-grey'
              }`}
            >
              {trend.text}
            </span>
          )}
        </div>
        {sublabel && <p className="text-xs text-grey mt-1">{sublabel}</p>}
      </div>
    </div>
  );
};
