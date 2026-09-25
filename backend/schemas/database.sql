-- FuturePath Database Schema
-- Run this whole file in Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- It is idempotent: safe to run once or re-run later without errors.

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- PROFILES TABLE
-- One row per user, stores the full candidate profile.
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Identity
  full_name TEXT NOT NULL DEFAULT '',
  headline TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',

  -- Links
  github TEXT NOT NULL DEFAULT '',
  linkedin TEXT NOT NULL DEFAULT '',
  portfolio TEXT NOT NULL DEFAULT '',

  -- Summary
  summary TEXT NOT NULL DEFAULT '',

  -- Skills (stored as JSONB array)
  skills JSONB NOT NULL DEFAULT '[]',

  -- Experience (stored as JSONB array)
  experience JSONB NOT NULL DEFAULT '[]',

  -- Education (stored as JSONB array)
  education JSONB NOT NULL DEFAULT '[]',

  -- Projects (stored as JSONB array)
  projects JSONB NOT NULL DEFAULT '[]',

  -- Preferences
  target_roles JSONB NOT NULL DEFAULT '[]',
  expected_salary_range TEXT NOT NULL DEFAULT '',
  preferred_work_type TEXT NOT NULL DEFAULT '',

  -- Resume metadata
  resume_file_name TEXT,
  resume_uploaded_at TIMESTAMPTZ,
  last_parsed_notes JSONB,

  -- Profile completeness (derived, stored for quick access)
  profile_completeness INTEGER NOT NULL DEFAULT 0,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Roadmap task completion map (taskId -> completed), synced from the app.
-- ADD COLUMN IF NOT EXISTS upgrades existing profiles tables in place.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS roadmap_progress JSONB NOT NULL DEFAULT '{}';

-- ============================================================
-- Row Level Security (RLS)
-- Users can only read/write their own profile.
-- ============================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Policies are created only when missing, so re-running is safe.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can read own profile') THEN
    CREATE POLICY "Users can read own profile" ON profiles FOR SELECT USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can insert own profile') THEN
    CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can update own profile') THEN
    CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can delete own profile') THEN
    CREATE POLICY "Users can delete own profile" ON profiles FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

-- ============================================================
-- Auto-update updated_at timestamp
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- Index for fast lookups
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);

-- ============================================================
-- Applications — the candidate's tracked job pipeline
-- ============================================================
CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,               -- the frontend's ApplicationItem.id
  job_id TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  salary_range TEXT,
  stage TEXT NOT NULL DEFAULT 'SAVED',   -- SAVED|APPLIED|INTERVIEWING|OFFER|REJECTED
  applied_date TEXT,
  last_updated TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  ats_score_at_application INTEGER NOT NULL DEFAULT 0,
  match_score_at_application INTEGER,
  resume_version_used TEXT,
  application_method TEXT,
  browser_agent_ready BOOLEAN NOT NULL DEFAULT FALSE,
  browser_agent_status TEXT,
  outcome_feedback JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, client_id)
);

ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'applications' AND policyname = 'Users can read own applications') THEN
    CREATE POLICY "Users can read own applications" ON applications FOR SELECT USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'applications' AND policyname = 'Users can insert own applications') THEN
    CREATE POLICY "Users can insert own applications" ON applications FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'applications' AND policyname = 'Users can update own applications') THEN
    CREATE POLICY "Users can update own applications" ON applications FOR UPDATE USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'applications' AND policyname = 'Users can delete own applications') THEN
    CREATE POLICY "Users can delete own applications" ON applications FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_applications_user_id ON applications(user_id);

DROP TRIGGER IF EXISTS update_applications_updated_at ON applications;
CREATE TRIGGER update_applications_updated_at
  BEFORE UPDATE ON applications
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- Saved job analyses — persisted analysis results (refresh-safe)
-- ============================================================
CREATE TABLE IF NOT EXISTS job_analyses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,               -- the frontend's JobAnalysisResult id
  job_id TEXT NOT NULL DEFAULT '',
  job_title TEXT NOT NULL DEFAULT '',
  company TEXT NOT NULL DEFAULT '',
  match_score INTEGER NOT NULL DEFAULT 0,
  ats_score INTEGER NOT NULL DEFAULT 0,
  result JSONB NOT NULL DEFAULT '{}',    -- full JobAnalysisResult + AI insight
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, client_id)
);

ALTER TABLE job_analyses ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'job_analyses' AND policyname = 'Users can read own job analyses') THEN
    CREATE POLICY "Users can read own job analyses" ON job_analyses FOR SELECT USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'job_analyses' AND policyname = 'Users can insert own job analyses') THEN
    CREATE POLICY "Users can insert own job analyses" ON job_analyses FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'job_analyses' AND policyname = 'Users can update own job analyses') THEN
    CREATE POLICY "Users can update own job analyses" ON job_analyses FOR UPDATE USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'job_analyses' AND policyname = 'Users can delete own job analyses') THEN
    CREATE POLICY "Users can delete own job analyses" ON job_analyses FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_job_analyses_user_id ON job_analyses(user_id);

DROP TRIGGER IF EXISTS update_job_analyses_updated_at ON job_analyses;
CREATE TRIGGER update_job_analyses_updated_at
  BEFORE UPDATE ON job_analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
