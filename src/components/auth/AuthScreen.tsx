/**
 * AuthScreen — sign in / create account, shown when signed out.
 * Minimal dark UI consistent with the app's ink/lime palette.
 */
import React, { useState } from 'react';
import { LogIn, UserPlus, Sparkles, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AuthScreen: React.FC = () => {
  const { doLogin, doSignup, authError } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === 'login') {
        await doLogin(email, password);
      } else {
        await doSignup(email, password, fullName);
      }
    } catch {
      // authError is surfaced by the context
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-ink-900 flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-lime-400/10 border border-lime-400/25">
            <Sparkles size={14} className="text-lime-400" />
            <span className="text-xs font-mono uppercase tracking-wider text-lime-400 font-semibold">
              FuturePath AI
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ivory">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="text-sm text-grey">
            {mode === 'login'
              ? 'Log in to load your saved candidate profile.'
              : 'Start building your AI-powered career copilot profile.'}
          </p>
        </div>

        {/* Card */}
        <form
          onSubmit={submit}
          className="p-6 rounded-2xl border border-ink-500 bg-ink-800/80 space-y-4"
        >
          {authError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-coral/10 border border-coral/30">
              <AlertTriangle size={14} className="text-coral shrink-0 mt-0.5" />
              <p className="text-xs text-coral">{authError}</p>
            </div>
          )}

          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-wider text-grey">
                Full name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full bg-ink-900 border border-ink-500 rounded-lg px-3 py-2 text-sm text-ivory placeholder-grey/60 focus:outline-none focus:border-lime-400/60"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider text-grey">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-ink-900 border border-ink-500 rounded-lg px-3 py-2 text-sm text-ivory placeholder-grey/60 focus:outline-none focus:border-lime-400/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider text-grey">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-ink-900 border border-ink-500 rounded-lg px-3 py-2 text-sm text-ivory placeholder-grey/60 focus:outline-none focus:border-lime-400/60"
            />
            {mode === 'signup' && (
              <p className="text-[10px] text-grey/70 font-mono">At least 6 characters.</p>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              busy
                ? 'bg-ink-700 text-grey cursor-not-allowed'
                : 'bg-lime-400 text-ink-900 hover:bg-lime-300 active:bg-lime-400'
            }`}
          >
            {mode === 'login' ? <LogIn size={15} /> : <UserPlus size={15} />}
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>

          <p className="text-center text-xs text-grey">
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
              className="text-lime-400 hover:text-lime-300 font-semibold"
            >
              {mode === 'login' ? 'Sign up' : 'Log in'}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
};
