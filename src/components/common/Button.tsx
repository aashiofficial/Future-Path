import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'emerald' | 'lime';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'secondary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled,
  className = '',
  ...props
}) => {
  const baseClasses = 'inline-flex items-center justify-center font-medium transition-all duration-150 rounded-lg focus:outline-none focus:ring-2 focus:ring-zinc-600 focus:ring-offset-2 focus:ring-offset-[#09090b] disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const sizeClasses = {
    xs: 'text-xs px-2.5 py-1 gap-1.5',
    sm: 'text-xs px-3 py-1.5 gap-2',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-sm px-5 py-2.5 gap-2.5 font-semibold',
  }[size];

  const variantClasses = {
    primary: 'bg-ivory text-ink-900 hover:bg-ivory/90 active:bg-ivory shadow-sm',
    emerald: 'bg-lime-400 text-ink-900 hover:bg-lime-300 active:bg-lime-200 font-semibold shadow-sm shadow-glow-lime',
    lime: 'bg-lime-400 text-ink-900 hover:bg-lime-300 active:bg-lime-200 font-semibold shadow-sm shadow-glow-lime',
    secondary: 'bg-ink-800 text-ivory hover:bg-ink-700 border border-ink-600 hover:border-ink-500 active:bg-ink-700/80',
    outline: 'bg-transparent text-ivory/80 hover:bg-ink-700/60 border border-ink-500/70 hover:border-ink-400 active:bg-ink-700',
    ghost: 'bg-transparent text-grey hover:text-ivory hover:bg-ink-700/60 active:bg-ink-700',
    danger: 'bg-coral/10 text-coral border border-coral/30 hover:bg-coral/20 active:bg-coral/30',
  }[variant];

  return (
    <button
      disabled={disabled || loading}
      className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
      {...props}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        <>
          {icon && iconPosition === 'left' && <span className="shrink-0">{icon}</span>}
          <span>{children}</span>
          {icon && iconPosition === 'right' && <span className="shrink-0">{icon}</span>}
        </>
      )}
    </button>
  );
};
