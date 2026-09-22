import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  hoverable?: boolean;
  active?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  onClick,
  hoverable = false,
  active = false,
}) => {
  const baseClasses = 'bg-zinc-900/60 border rounded-xl p-5 backdrop-blur-sm transition-all duration-150';
  const borderClass = active
    ? 'border-emerald-500/50 bg-zinc-900/90 shadow-sm shadow-emerald-500/5'
    : 'border-zinc-800/80';
  const hoverClasses = hoverable
    ? 'hover:border-zinc-700 hover:bg-zinc-900/90 cursor-pointer'
    : '';

  return (
    <div
      onClick={onClick}
      className={`${baseClasses} ${borderClass} ${hoverClasses} ${className}`}
    >
      {children}
    </div>
  );
};
