# Grid – Local Map Ranking Tool

Grid is a self-hosted local SEO tool that runs **map-grid rank tracking** for a business across a configurable geographic grid (e.g. 5×5, 7×7, 9×9). For each point in the grid it queries Google Maps results via the [DataForSEO](https://dataforseo.com/) SERP API and stores the rankings in Supabase, giving you a heatmap of how visible a business is at different physical locations.

Built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS 4**, **shadcn/ui**, **Supabase**, and the **Google Maps JavaScript API**.

---

## Features

- Create grids of arbitrary size and radius around any business location
- Track multiple keywords per grid
- Visualise rank heatmaps on an interactive Google Map
- Compare scans over time
- Queue-based scanning that respects DataForSEO rate limits
- Polls long-running SERP tasks automatically (Standard queue)

---

## Prerequisites

Before you start you will need:

1. **Node.js 20+** and **npm** (or pnpm/yarn). Check with `node -v`.
2. A **Supabase** account (free tier is fine) — https://supabase.com
3. A **DataForSEO** account with API credit — https://dataforseo.com
4. A **Google Cloud** account with billing enabled — https://console.cloud.google.com

---

## 1. Clone and install

```bash
git clone https://github.com/<your-username>/grid.git
cd grid
npm install
```

> Grid is a Node.js project, so dependencies live in `package.json` (no `requirements.txt`). `npm install` reads it and installs everything pinned in `package-lock.json`.

---

## 2. Get your API keys

### 2a. Supabase

1. Go to https://supabase.com and create a new project. Pick a strong database password and save it somewhere safe.
2. Wait for the project to finish provisioning (~1 minute).
3. In the dashboard go to **Project Settings → API Keys**.
4. Copy:
   - **Project URL** (from the **API** tab) → `SUPABASE_URL`
   - **Secret key** (starts with `sb_secret_...`) → `SUPABASE_SECRET_KEY`
     - If you don't see one, click **"Reveal"** or **"Create secret key"**.
     - Older projects may still show a `service_role` JWT instead — that also works, paste it into `SUPABASE_SECRET_KEY`. Supabase is migrating everyone to the new `sb_secret_...` format.

> ⚠️ The secret key grants **full database access and bypasses Row Level Security**. Grid only uses it from server-side API routes — it is **never** sent to the browser. Treat it like a database password: keep it in `.env.local` and never commit it. The publishable key (`sb_publishable_...`) is *not* used by Grid because the browser never talks to Supabase directly.

### 2b. DataForSEO

1. Sign up at https://dataforseo.com and add some credit (Grid uses the Google Maps SERP Standard queue, which is around **$0.0006 per 100-result task**).
2. Go to **Dashboard → API Access**.
3. Copy your **login (email)** and **password (API password – not your account password)**:
   - `DATAFORSEO_LOGIN`
   - `DATAFORSEO_PASSWORD`

### 2c. Google Maps API key

1. Open https://console.cloud.google.com and create a new project (or pick an existing one).
2. Enable **billing** on the project (required by Google — there's a generous free tier).
3. Go to **APIs & Services → Library** and enable:
   - **Maps JavaScript API**
   - **Places API**
4. Go to **APIs & Services → Credentials → Create Credentials → API key**.
5. Copy the key → `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.
6. Click the new key and add restrictions:
   - **Application restrictions:** HTTP referrers → add `http://localhost:3000/*` for local dev, plus your production domain.
   - **API restrictions:** restrict to *Maps JavaScript API* and *Places API*.

---

## 3. Configure environment variables

Copy the example file and fill in the values you collected above:

```bash
cp .env.example .env.local
```

Open `.env.local` in your editor and paste in your keys. `.env.local` is in `.gitignore` and will never be committed.

---

## 4. Set up the Supabase database

Grid ships with SQL migrations in `supabase/migrations/`. You have two options.

### Option A — Quickest: paste into the SQL Editor

1. In your Supabase project, open **SQL Editor → New query**.
2. Open `supabase/combined_migrations.sql` from this repo.
3. Paste the entire contents into the SQL editor and click **Run**.

That single file applies all four migrations (`001`–`004`) in order and creates every table, index, and row-level-security policy the app needs — including the deny-all RLS lockdown in `004` that makes the database secure by default.

### Option B — Recommended: Supabase CLI

If you want a reproducible setup that tracks migrations properly:

```bash
# Install the CLI (macOS)
brew install supabase/tap/supabase

# Log in and link to your remote project
supabase login
supabase link --project-ref <your-project-ref>   # the ref is the subdomain in your Supabase URL

# Push every migration in supabase/migrations to the remote database
supabase db push
```

You can verify the schema by going to **Table Editor** in the Supabase dashboard — you should see the tables `grids`, `scans`, `scan_results`, `scan_tasks`, and `job_queue`.

---

## 5. Run the app

```bash
npm run dev
```

Open http://localhost:3000 — you should see the Grid dashboard.

To build for production:

```bash
npm run build
npm start
```

---

## How it works (quick tour)

- **`src/app/dashboard`** — UI to create grids, kick off scans, view heatmaps.
- **`src/app/api/grids`** — REST endpoints for CRUD on grids.
- **`src/app/api/scans`** — Endpoints to start scans and poll DataForSEO for results.
- **`src/lib/scan-poller.ts`** — Polls DataForSEO Standard-queue tasks and writes rankings back to `scan_results`.
- **`supabase/migrations/`** — Schema in numbered SQL files. `003_add_task_tracking_and_queue.sql` adds the FIFO `job_queue` so we never exceed DataForSEO's 2000 calls/min limit.

DataForSEO calls go through `/serp/google/maps/task_post` with `location_coordinate: "lat,lng,17z"` and `depth: 100`, then the poller fetches results when each task completes.

---

## Troubleshooting

- **Map is grey / "For development purposes only"** — Your Google Maps key is missing, the wrong APIs are enabled, or billing isn't enabled on the Google Cloud project.
- **Scans stay "pending" forever** — Check your DataForSEO credentials and that your account has credit. The poller marks tasks as failed after 45 minutes.
- **`relation "grids" does not exist`** — Migrations weren't applied. Re-run the SQL from `supabase/combined_migrations.sql`.
- **Supabase requests return empty arrays / "permission denied for table grids"** — You're probably using the wrong key. Grid requires the **secret key** (`sb_secret_...`) in `SUPABASE_SECRET_KEY`, not the publishable key. The database has deny-all RLS policies, so only the secret key works. Check Supabase Dashboard → Project Settings → API Keys → reveal/create a secret key.
- **`SUPABASE_SECRET_KEY is not set` warning in the terminal** — Add it to `.env.local`. Restart `npm run dev` after editing env vars.
- **Trailing slash on the URL** — Make sure `SUPABASE_URL` has no trailing `/`.

---

## Security model

Grid is designed to be **secure by default** for self-hosted use. The architecture:

- The **browser never talks to Supabase directly.** All database access goes through Next.js API routes in `src/app/api/**`.
- Server-side routes use the **`SUPABASE_SECRET_KEY`** (Supabase's new `sb_secret_...` key, replacing the legacy `service_role` JWT), which lives only in `.env.local` and is never sent to the browser (note the deliberate absence of a `NEXT_PUBLIC_` prefix).
- Row Level Security is **enabled on every table** with explicit **deny-all policies** for the `anon` and `authenticated` roles (see `supabase/migrations/004_tighten_rls.sql`). The secret key uses the `service_role` and bypasses RLS, so the app works; everyone else gets nothing.
- This means **even if someone discovers your Supabase project URL, they cannot read or write any data** without the secret key.

### Per-secret notes

- **Never commit `.env.local`.** It's gitignored.
- `SUPABASE_SECRET_KEY` — full DB access (`sb_secret_...`). Server-only. Treat as a password.
- `DATAFORSEO_PASSWORD` — server-only API credential.
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` — ships to the browser by design. Protect it with HTTP referrer + API restrictions in the Google Cloud Console.

### If you want to add multi-user support

Grid is built as a single-user self-hosted tool. If you want to deploy it publicly with logins, you'll need to: (a) add Supabase Auth, (b) add `user_id uuid references auth.users` to `grids` and `scans`, (c) replace the deny-all policies in migration `004` with `auth.uid() = user_id`-based policies, and (d) switch the server client from the secret key to a per-request authenticated client using the publishable key + user JWT. That work is **not** included.

---

## License

MIT — do whatever you like, no warranty.
