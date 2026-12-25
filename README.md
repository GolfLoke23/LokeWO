# FITNESS OS

Personal training web app: React + TypeScript, Supabase (auth + Postgres with row level security), no chart or UI libraries.

## Run
    npm install
    npm run build        # output: dist/index.html (one self-contained file)

The build connects to the `fitness-os` Supabase project by default (publishable key, safe in the browser; schema already applied).
Build with `FOS_SUPABASE_URL= FOS_SUPABASE_ANON_KEY=` (empty) for a device-only version.

## Cloud accounts (Supabase)
1. Create a project at supabase.com.
2. SQL Editor: run `supabase/schema.sql` once.
3. Authentication > URL Configuration: set Site URL to your deployed address.
4. Deploy (Vercel) with env vars `FOS_SUPABASE_URL` and `FOS_SUPABASE_ANON_KEY` (publishable/anon key, never the secret key).
   Alternative: leave them unset and paste both in the app under Profile > Cloud sync.

## Optional AI coach
Add `ANTHROPIC_API_KEY` in Vercel (server only; API use is billed). It needs both Supabase env vars.
Signed-in users' questions plus their goals and last 40 sessions are then sent to Anthropic.
Without the key, the coach uses built-in rules in the browser. Anyone who can create an account can use the key,
so turn off new sign-ups in Supabase after creating yours.

## Layout
    src/lib      types, storage + Supabase client, statistics, coach rules
    src/pages    screens
    src/ui.tsx   shared components and charts
    supabase     database schema and security policies
    api/coach.js optional server function

The previous app (Level Up) is kept in the branch `level-up-backup`. Apple Health import: `supabase/health.sql`.
