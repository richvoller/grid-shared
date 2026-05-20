-- Create tables for Grid Management System

-- 1. Grids Table
CREATE TABLE grids (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    keywords TEXT[] NOT NULL,
    radius_meters INTEGER NOT NULL,
    grid_size INTEGER NOT NULL, -- e.g., 5 for 5x5, 7 for 7x7
    center_lat DOUBLE PRECISION NOT NULL,
    center_lng DOUBLE PRECISION NOT NULL,
    points JSONB NOT NULL, -- Array of {lat, lng, label, active}
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 2. Scans Table
CREATE TABLE scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grid_id UUID REFERENCES grids(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMP WITH TIME ZONE,
    visibility_score DOUBLE PRECISION,
    error_message TEXT
);

-- 3. Scan Results Table
CREATE TABLE scan_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    point_index INTEGER NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    rankings JSONB NOT NULL, -- Array of {position, business_name, review_score, review_count, category, url, place_id}
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Indexes for performance
CREATE INDEX idx_scans_grid_id ON scans(grid_id);
CREATE INDEX idx_scan_results_scan_id ON scan_results(scan_id);

-- Row Level Security (RLS)
ALTER TABLE grids ENABLE ROW LEVEL SECURITY;
ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_results ENABLE ROW LEVEL SECURITY;

-- Note: In a real app with users, we would add user_id to grids and restrict access.
-- For now, we'll allow all access for development purposes.
CREATE POLICY "Allow all access to grids" ON grids FOR ALL USING (true);
CREATE POLICY "Allow all access to scans" ON scans FOR ALL USING (true);
CREATE POLICY "Allow all access to scan_results" ON scan_results FOR ALL USING (true);
-- Add columns to support the new scheduling and Google Places features

ALTER TABLE grids
ADD COLUMN IF NOT EXISTS place_id TEXT,
ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '{}'::jsonb;
-- Track individual DataForSEO task IDs so we can poll for results
CREATE TABLE scan_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    dataforseo_task_id TEXT NOT NULL,
    keyword TEXT NOT NULL,
    point_index INTEGER NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    result_count INTEGER,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_scan_tasks_scan_id ON scan_tasks(scan_id);
CREATE INDEX idx_scan_tasks_status ON scan_tasks(status);
CREATE INDEX idx_scan_tasks_dataforseo_id ON scan_tasks(dataforseo_task_id);

-- Job queue table for managing concurrent scan requests
CREATE TABLE job_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
    grid_id UUID REFERENCES grids(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
    priority INTEGER NOT NULL DEFAULT 0,
    payload JSONB NOT NULL, -- { keywords, points, gridId }
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_job_queue_status ON job_queue(status);
CREATE INDEX idx_job_queue_created_at ON job_queue(created_at);

-- Add keyword column to scan_results so we can store results per keyword per point
ALTER TABLE scan_results ADD COLUMN IF NOT EXISTS keyword TEXT;

-- RLS policies
ALTER TABLE scan_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all access to scan_tasks" ON scan_tasks FOR ALL USING (true);
CREATE POLICY "Allow all access to job_queue" ON job_queue FOR ALL USING (true);
-- ---------------------------------------------------------------------------
-- 004_tighten_rls.sql
--
-- Secure-by-default lockdown. The application only talks to Supabase from
-- server-side Next.js API routes using the SECRET key (sb_secret_..., which
-- replaces the legacy service_role JWT). That key uses the service_role
-- and bypasses RLS. The browser never receives a Supabase key. Therefore
-- every other role (anon, authenticated) should be denied all access at the
-- database layer.
--
-- This migration drops the permissive "Allow all access" policies created in
-- 001 and 003 and replaces them with deny-all policies. With RLS enabled and
-- no permissive policy matching, requests from the anon role return zero rows
-- and writes fail — which is exactly what we want.
-- ---------------------------------------------------------------------------

-- Drop permissive policies from migration 001
DROP POLICY IF EXISTS "Allow all access to grids" ON grids;
DROP POLICY IF EXISTS "Allow all access to scans" ON scans;
DROP POLICY IF EXISTS "Allow all access to scan_results" ON scan_results;

-- Drop permissive policies from migration 003
DROP POLICY IF EXISTS "Allow all access to scan_tasks" ON scan_tasks;
DROP POLICY IF EXISTS "Allow all access to job_queue" ON job_queue;

-- Ensure RLS is enabled on every table (idempotent).
ALTER TABLE grids         ENABLE ROW LEVEL SECURITY;
ALTER TABLE scans         ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_results  ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_tasks    ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_queue     ENABLE ROW LEVEL SECURITY;

-- Explicit deny-all policies for the anon and authenticated roles. The
-- service_role bypasses RLS entirely, so the server-side app keeps working.
-- Having explicit policies (vs. relying on "no policy = deny") makes intent
-- obvious to anyone reading the schema.
CREATE POLICY "Deny anon access to grids"
    ON grids FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny anon access to scans"
    ON scans FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny anon access to scan_results"
    ON scan_results FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny anon access to scan_tasks"
    ON scan_tasks FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE POLICY "Deny anon access to job_queue"
    ON job_queue FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
-- ---------------------------------------------------------------------------
-- 005_prevent_duplicate_active_scans.sql
--
-- Prevent two concurrent POST /api/scans calls from creating duplicate
-- in-flight scans for the same grid. The application-level check has a
-- TOCTOU race; this partial unique index makes the database the single
-- source of truth.
--
-- A grid may have at most ONE row in scans with status pending/processing
-- at any time. Completed/failed scans are unconstrained (history).
-- ---------------------------------------------------------------------------

CREATE UNIQUE INDEX IF NOT EXISTS uniq_scans_active_per_grid
    ON scans (grid_id)
    WHERE status IN ('pending', 'processing');
