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
