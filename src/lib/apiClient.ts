/**
 * Backend API client — auth + profile persistence.
 *
 * All calls go to the FastAPI backend (same origin via the Vite dev proxy).
 * The JWT access token is stored in localStorage and sent as a Bearer header.
 * The browser never sees the Supabase service role key.
 */

const API_BASE = ''; // same-origin; Vite proxies /api to the backend

const TOKEN_KEY = 'fp_access_token';
const REFRESH_KEY = 'fp_refresh_token';
const USER_KEY = 'fp_user_id';

export interface AuthUser {
  user_id: string;
  email: string;
  /** Name captured at signup (from Supabase user metadata); may be empty. */
  full_name?: string;
}

export interface SessionInfo {
  user_id: string;
  email: string;
  full_name?: string;
  access_token: string;
  refresh_token: string;
  expires_at: number | null;
}

function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUserId(): string | null {
  return localStorage.getItem(USER_KEY);
}

export function isTokenPresent(): boolean {
  return Boolean(getToken());
}

function storeSession(session: { access_token: string; refresh_token?: string; user_id: string }) {
  localStorage.setItem(TOKEN_KEY, session.access_token);
  if (session.refresh_token) localStorage.setItem(REFRESH_KEY, session.refresh_token);
  localStorage.setItem(USER_KEY, session.user_id);
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/api${path}`, { ...options, headers });
  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    const detail = (body as { detail?: string }).detail ?? `Request failed (${res.status})`;
    throw new Error(detail);
  }
  return body as T;
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export async function signup(email: string, password: string, fullName: string): Promise<{ session: SessionInfo | null; emailConfirmed: boolean }> {
  const data = await apiFetch<{
    user_id: string;
    email: string;
    full_name?: string;
    session: { access_token: string; refresh_token: string; expires_at: number | null } | null;
    email_confirmed: boolean;
  }>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ email, password, full_name: fullName }),
  });

  if (data.session) {
    storeSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token, user_id: data.user_id });
    return {
      session: { user_id: data.user_id, email: data.email, full_name: data.full_name, ...data.session },
      emailConfirmed: true,
    };
  }
  return { session: null, emailConfirmed: false };
}

export async function login(email: string, password: string): Promise<SessionInfo> {
  const data = await apiFetch<{
    user_id: string;
    email: string;
    full_name?: string;
    access_token: string;
    refresh_token: string;
    expires_at: number | null;
  }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  storeSession({ access_token: data.access_token, refresh_token: data.refresh_token, user_id: data.user_id });
  return { user_id: data.user_id, email: data.email, full_name: data.full_name, access_token: data.access_token, refresh_token: data.refresh_token, expires_at: data.expires_at };
}

export async function verifySession(): Promise<AuthUser | null> {
  if (!getToken()) return null;
  try {
    const data = await apiFetch<{ user_id: string; email?: string; full_name?: string }>('/auth/me');
    return {
      user_id: data.user_id,
      email: data.email || localStorage.getItem('fp_email') || '',
      full_name: data.full_name || '',
    };
  } catch {
    clearSession();
    return null;
  }
}

export async function logout(): Promise<void> {
  clearSession();
}

/* ------------------------------------------------------------------ */
/* Profile persistence                                                 */
/* ------------------------------------------------------------------ */

export interface ProfileRow {
  id: string;
  user_id: string;
  full_name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  github: string;
  linkedin: string;
  portfolio: string;
  summary: string;
  skills: unknown[];
  experience: unknown[];
  education: unknown[];
  projects: unknown[];
  target_roles: string[];
  expected_salary_range: string;
  preferred_work_type: string;
  resume_file_name: string | null;
  resume_uploaded_at: string | null;
  last_parsed_notes: string[] | null;
  profile_completeness: number;
  roadmap_progress: Record<string, boolean> | null;
  created_at: string;
  updated_at: string;
}

export async function fetchProfile(): Promise<ProfileRow | null> {
  try {
    return await apiFetch<ProfileRow>('/profiles/me');
  } catch (err) {
    if (err instanceof Error && (err.message.includes('not found') || err.message.includes('(404)'))) return null;
    throw err;
  }
}

/** Create the profile, or update it if it already exists (409 = duplicate). */
export async function createProfile(profile: Partial<ProfileRow>): Promise<ProfileRow> {
  try {
    return await apiFetch<ProfileRow>('/profiles', {
      method: 'POST',
      body: JSON.stringify(profile),
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('already exists')) {
      return updateProfile(profile);
    }
    throw err;
  }
}

export async function updateProfile(profile: Partial<ProfileRow>): Promise<ProfileRow> {
  return apiFetch<ProfileRow>('/profiles/me', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
}

/* ------------------------------------------------------------------ */
/* Applications + saved analyses persistence                           */
/* ------------------------------------------------------------------ */

/** ApplicationItem as stored in the cloud (camelCase, mirrors the frontend type). */
export interface ApplicationRow {
  id: string;
  jobId: string;
  company: string;
  role: string;
  location: string;
  salaryRange?: string | null;
  stage: string;
  appliedDate?: string | null;
  lastUpdated: string;
  notes: string;
  atsScoreAtApplication: number;
  matchScoreAtApplication?: number | null;
  resumeVersionUsed?: string | null;
  applicationMethod?: string | null;
  browserAgentReady: boolean;
  browserAgentStatus?: string | null;
  outcomeFeedback?: Record<string, unknown> | null;
}

export async function fetchApplications(): Promise<ApplicationRow[]> {
  const data = await apiFetch<{ applications: ApplicationRow[] }>('/applications');
  return data.applications;
}

export async function syncApplications(applications: ApplicationRow[]): Promise<void> {
  await apiFetch('/applications', {
    method: 'PUT',
    body: JSON.stringify({ applications }),
  });
}

export interface SavedAnalysisRow {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  matchScore: number;
  atsScore: number;
  result: Record<string, unknown>;
}

export async function fetchAnalyses(): Promise<SavedAnalysisRow[]> {
  const data = await apiFetch<{ analyses: SavedAnalysisRow[] }>('/analyses');
  return data.analyses;
}

export async function syncAnalyses(analyses: SavedAnalysisRow[]): Promise<void> {
  await apiFetch('/analyses', {
    method: 'PUT',
    body: JSON.stringify({ analyses }),
  });
}
