import { createClient } from '@supabase/supabase-js';

// IMPORTANT: This client is intended for SERVER-SIDE use only (Next.js API
// routes and server utilities under `src/lib`). It uses the service-role key
// which bypasses Row Level Security. NEVER import this module from a Client
// Component or anywhere that ships to the browser.
//
// The database is locked down with deny-all RLS policies for the anon and
// authenticated roles (see migration 004_tighten_rls.sql). The service-role
// key MUST stay on the server.

const supabaseUrl =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://placeholder-url.supabase.co';

// Supabase introduced new API key formats (`sb_publishable_...` and
// `sb_secret_...`) that replace the legacy JWT-format anon/service_role keys.
// `sb_secret_...` maps to the service_role role and bypasses RLS — that's
// what we need on the server. We accept several env var names so existing
// setups and the new naming both work.
const secretKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  // Legacy fallbacks — these don't bypass RLS, so writes will fail. Warn below.
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'placeholder-key';

if (
  typeof window !== 'undefined' &&
  process.env.NODE_ENV !== 'production'
) {
  // This should never happen — log loudly if it does so the developer notices.
  console.error(
    '[supabase] src/lib/supabase.ts was imported in the browser. ' +
      'This module is server-only. Move the import into an API route.'
  );
}

if (
  !process.env.SUPABASE_SECRET_KEY &&
  !process.env.SUPABASE_SERVICE_ROLE_KEY &&
  process.env.NODE_ENV !== 'test'
) {
  console.warn(
    '[supabase] SUPABASE_SECRET_KEY is not set. Falling back to a ' +
      'publishable/anon key — database access will fail because RLS is ' +
      'locked down. Set SUPABASE_SECRET_KEY (starts with `sb_secret_...`) ' +
      'in .env.local.'
  );
}

export const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
