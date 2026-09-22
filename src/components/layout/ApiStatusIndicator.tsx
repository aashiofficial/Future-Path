import React, { useEffect, useState } from 'react';

type ApiStatus = 'checking' | 'online' | 'offline';

/** Header chip that pings the FastAPI backend health endpoint via the Vite proxy. */
export const ApiStatusIndicator: React.FC = () => {
  const [status, setStatus] = useState<ApiStatus>('checking');

  const check = async () => {
    setStatus('checking');
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = (await res.json()) as { status?: string };
      setStatus(data.status === 'ok' ? 'online' : 'offline');
    } catch {
      setStatus('offline');
    }
  };

  useEffect(() => {
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  const dotClass =
    status === 'online'
      ? 'bg-lime-400'
      : status === 'offline'
      ? 'bg-coral'
      : 'bg-ink-500';

  const label =
    status === 'online' ? 'Online' : status === 'offline' ? 'Offline' : 'Checking…';

  return (
    <button
      onClick={check}
      title="FastAPI backend status — click to re-check"
      className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-ink-800 border border-ink-500 hover:border-ink-400 cursor-pointer transition-colors"
    >
      <span className={`w-2 h-2 rounded-full ${dotClass} ${status !== 'offline' ? 'animate-pulse-lime' : ''}`} />
      <span className="text-xs text-grey">
        API: <strong className={status === 'online' ? 'text-lime-400 font-mono' : status === 'offline' ? 'text-coral font-mono' : 'text-ivory/80 font-mono'}>{label}</strong>
      </span>
    </button>
  );
};