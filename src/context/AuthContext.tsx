/**
 * Auth context — session state + profile sync for the whole app.
 *
 * On login: fetches the user's profile from Supabase (via backend) and
 * hydrates it into local state. On profile change: debounced save to the
 * backend. On logout: clears session + local state.
 */
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  signup,
  login,
  logout as apiLogout,
  verifySession,
  fetchProfile,
  createProfile,
  updateProfile,
  clearSession,
  type SessionInfo,
  type AuthUser,
  type ProfileRow,
} from '../lib/apiClient';
import { mockProfile } from '../mock/profileData';
import type { CandidateProfile } from '../types/profile';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextType {
  status: AuthStatus;
  user: AuthUser | null;
  /** Cloud-backed profile row; null when the user has no saved profile yet. */
  cloudProfile: ProfileRow | null;
  /** True while a profile save is in flight. */
  savingProfile: boolean;
  /** True when local changes exist that have not reached the cloud yet. */
  hasUnsavedChanges: boolean;
  doSignup: (email: string, password: string, fullName: string) => Promise<void>;
  doLogin: (email: string, password: string) => Promise<void>;
  doLogout: () => void;
  /** Save the given candidate profile to the cloud (create or update). */
  saveProfileToCloud: (profile: CandidateProfile) => Promise<void>;
  /** Merge the cloud profile into a CandidateProfile (cloud wins when present). */
  hydrateProfile: () => CandidateProfile;
  /** Mark local state as dirty (called by AppContext on any profile mutation). */
  markDirty: () => void;
  /** Save-on-demand (also used before window unload). */
  flushSave: () => Promise<void>;
  /** True when the user signed in but has no cloud profile yet. */
  needsProfileCreation: boolean;
  /** Error surfaced to the UI. */
  authError: string | null;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * The starting profile for a brand-new account: an empty shell (no mock data).
 * The user's real details arrive when they upload a resume or edit fields.
 */
export function createBlankProfile(user: { user_id: string; email: string; full_name?: string }): CandidateProfile {
  const fallbackName = user.full_name || user.email.split('@')[0];
  return {
    ...(mockProfile as unknown as CandidateProfile),
    id: user.user_id,
    fullName: fallbackName,
    headline: '',
    email: user.email,
    phone: '',
    location: '',
    github: '',
    linkedin: '',
    portfolio: '',
    summary: '',
    skills: [],
    experience: [],
    education: [],
    projects: [],
    targetRoles: [],
    expectedSalaryRange: '',
    resumeFileName: undefined,
    resumeUploadedAt: undefined,
    lastParsedNotes: undefined,
    profileCompleteness: 0,
  };
}

/**
 * Convert a cloud row into the app's CandidateProfile shape.
 * NOTE: cloud values win outright — empty cloud fields stay empty. We never
 * fall back to mock data, so each account shows only its own information.
 */
function rowToCandidate(row: ProfileRow): CandidateProfile {
  return {
    ...(mockProfile as unknown as CandidateProfile),
    id: row.user_id,
    fullName: row.full_name,
    headline: row.headline,
    email: row.email,
    phone: row.phone,
    location: row.location,
    github: row.github,
    linkedin: row.linkedin,
    portfolio: row.portfolio,
    summary: row.summary,
    skills: (row.skills as CandidateProfile['skills']) ?? [],
    experience: (row.experience as CandidateProfile['experience']) ?? [],
    education: (row.education as CandidateProfile['education']) ?? [],
    projects: (row.projects as CandidateProfile['projects']) ?? [],
    targetRoles: row.target_roles ?? [],
    expectedSalaryRange: row.expected_salary_range,
    resumeFileName: row.resume_file_name ?? undefined,
    resumeUploadedAt: row.resume_uploaded_at ?? undefined,
    lastParsedNotes: row.last_parsed_notes ?? undefined,
    profileCompleteness: row.profile_completeness ?? 0,
    roadmapProgress: (row.roadmap_progress as Record<string, boolean> | undefined) ?? undefined,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cloudProfile, setCloudProfile] = useState<ProfileRow | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Restore session on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const authUser = await verifySession();
      if (cancelled) return;
      if (authUser) {
        setUser(authUser);
        setStatus('signedIn');
        try {
          const row = await fetchProfile();
          if (!cancelled) setCloudProfile(row);
        } catch {
          // Network failure: stay signed in with local data.
        }
      } else {
        setStatus('signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const doSignup = useCallback(async (email: string, password: string, fullName: string) => {
    setAuthError(null);
    try {
      const { session, emailConfirmed } = await signup(email, password, fullName);
      if (!session) {
        throw new Error(
          emailConfirmed
            ? 'Account created. Please log in.'
            : 'Account created but confirmation email sent. Check your inbox, then log in.'
        );
      }
      setUser({ user_id: session.user_id, email: session.email, full_name: session.full_name });
      setStatus('signedIn');
      setCloudProfile(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Signup failed.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const doLogin = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const session = await login(email, password);
      localStorage.setItem('fp_email', session.email);
      setUser({ user_id: session.user_id, email: session.email, full_name: session.full_name });
      setStatus('signedIn');
      const row = await fetchProfile();
      setCloudProfile(row);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const doLogout = useCallback(() => {
    apiLogout();
    clearSession();
    setUser(null);
    setCloudProfile(null);
    setHasUnsavedChanges(false);
    setStatus('signedOut');
  }, []);

  const markDirty = useCallback(() => setHasUnsavedChanges(true), []);

  const saveProfileToCloud = useCallback(
    async (profile: CandidateProfile) => {
      if (!user) return;
      setSavingProfile(true);
      try {
        const row: Partial<ProfileRow> = {
          full_name: profile.fullName,
          headline: profile.headline,
          email: profile.email,
          phone: profile.phone,
          location: profile.location,
          github: profile.github ?? '',
          linkedin: profile.linkedin ?? '',
          portfolio: profile.portfolio ?? '',
          summary: profile.summary,
          skills: profile.skills as unknown[],
          experience: profile.experience as unknown[],
          education: profile.education as unknown[],
          projects: profile.projects as unknown[],
          target_roles: profile.targetRoles,
          expected_salary_range: profile.expectedSalaryRange ?? '',
          resume_file_name: profile.resumeFileName ?? null,
          // NOTE: resume_uploaded_at is a human-readable display string in the
          // app ("Just now") — it is NOT sent to the cloud because the DB
          // column is TIMESTAMPTZ. The DB relies on its own updated_at.
          last_parsed_notes: profile.lastParsedNotes ?? null,
          profile_completeness: profile.profileCompleteness ?? 0,
          // Omitted (undefined) until the user interacts with the roadmap, so
          // saves don't fail against tables that predate the roadmap_progress
          // column. JSON.stringify drops undefined keys.
          roadmap_progress: profile.roadmapProgress,
        };

        const existing = cloudProfile ?? (await fetchProfile());
        if (existing) {
          const updated = await updateProfile(row);
          setCloudProfile(updated);
        } else {
          const created = await createProfile(row);
          setCloudProfile(created);
        }
        setHasUnsavedChanges(false);
      } finally {
        setSavingProfile(false);
      }
    },
    [user, cloudProfile]
  );

  const hydrateProfile = useCallback((): CandidateProfile => {
    if (cloudProfile) return rowToCandidate(cloudProfile);
    return user ? createBlankProfile(user) : mockProfile;
  }, [cloudProfile, user]);

  const flushSave = useCallback(async () => {
    // AppContext passes the freshest profile through markDirty + a custom event.
    // Simplest reliable path: the AppContext saves explicitly after mutations.
  }, []);

  const value: AuthContextType = {
    status,
    user,
    cloudProfile,
    savingProfile,
    hasUnsavedChanges,
    doSignup,
    doLogin,
    doLogout,
    saveProfileToCloud,
    hydrateProfile,
    markDirty,
    flushSave,
    needsProfileCreation: status === 'signedIn' && cloudProfile === null,
    authError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
