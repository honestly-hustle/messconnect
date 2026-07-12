# MessConnect

A centralized platform for college mess committees: meal ratings, a suggestion board with duplicate detection, issue reporting with live status timelines, polls, announcements, and dark mode — replacing WhatsApp DMs and Google Forms.

> **Status: in progress, Phase 10 + an unreleased-notes follow-up (migration `0013`).**
>
> Migration `0013_suggestion_anonymity_and_storage_fix.sql` shipped after the Phase 10 write-up below but was never folded into it. It does three things: (1) moves the "post anonymously" option from issue reports to suggestions — issues no longer expose that toggle in the UI, though the `is_anonymous` column stays on `issues` for historical rows; (2) adds the Storage RLS policies that were actually missing for the `issue-photos` bucket (marking a bucket "Public" in the dashboard only grants public **read**, not upload — every image upload was silently failing until this migration); (3) adds a missing `DELETE` policy on `public.issues` (students previously had no way to delete their own freshly-reported issue, and even staff deletes were being blocked). **If you're running migrations for the first time, this is just `0013` in sequence. If you already have 0001–0012 applied, run `0013` on its own.**
>
> **A few things exist in the code but aren't mentioned in the app's own feature list below** — worth knowing about if you're picking this project back up:
> - **Dark mode** is fully built (`useDarkMode`, a toggle in the header, `dark:` classes throughout) but was never called out in any phase description.
> - **Merging duplicate suggestions** — Admin → Suggestions can merge one suggestion into another (`useMergeSuggestion`): votes from the duplicate are carried over to the target and the duplicate is marked `rejected` with a `merged_into` reference.
> - **An `admin_logs` table** has existed since Phase 1/2 and every admin mutation (role changes, bans, status changes, pin toggles, merges, etc.) writes to it via `logAdminAction()` — but nothing in the UI currently reads it back. It's a silent audit trail with no admin page to view it yet.
>
> **Phase 10** was a round of customization requested after the initial build — real committee feedback changing several defaults.
>
> - **Vendors & venues**: 3 vendors, 4 venues, both seeded on migration and manageable afterward from **Admin → Settings** (rename, add, deactivate — no SQL needed after the initial migration). Suggestions and issues can optionally tag a vendor and/or venue; menu days are now tracked per-venue (same menu, 4 physical locations, so ratings/counts can be broken down by where they happened).
> - **Issue severity is no longer student-selectable** — removed from the report form entirely (every student was just picking "critical"). New issues default to `medium`; the committee sets real severity from **Admin → Issues**.
> - **Leaderboard and achievements/badges removed from the UI.** In their place: a **"My Activity"** feed on both the Dashboard and Profile page, showing a student's own suggestions and issues with their current status (pending/accepted/rejected/implemented, or the issue pipeline stages) — so a student can see "did my thing get approved" without any gamification layer. (The underlying `badges`/`user_badges` tables, award triggers, and `leaderboard` view from Phase 3/4 are untouched in the database and still queryable — `useLeaderboard` also backs the "You Said, We Did" page's implemented-suggestions feed — just not surfaced as a ranked leaderboard anymore.)
> - **Announcements now have real scheduling**: an optional `event_date` (when the announced thing happens, e.g. "Pizza Night" on a specific Friday) separate from when it was posted, plus a `starts_at`/`ends_at` display window. The student-facing query now only shows announcements whose window is currently active.
> - **Admin → Venue Activity page**: pick a metric (issues / suggestions / meals rated) and a date range (7/30/90 days), see a stacked daily bar chart per venue plus per-venue totals, export to CSV.
> - **Reports are no longer hardcoded to weekly**: the `weekly-report` Edge Function accepts a `days` parameter — Admin → Reports has a Weekly / Monthly / Quarterly selector before generating. Same PDF pipeline, no new function needed.
>
> Every feature in the original spec is implemented across the phases summarized below, plus the customization rounds above.
>
> **Phase 1**: auth, schema + RLS, dashboard, QR-triggered meal rating, suggestion board, issue reporting with a live timeline.
> **Phase 2**: full admin console — analytics, suggestion/issue moderation, menu management, announcements, polls, user management, CSV export.
> **Phase 3**: leaderboard (Postgres-view scored) and "You Said, We Did".
> **Phase 4**: live notification bell (Supabase Realtime) and automatic badge-awarding triggers.
> **Phase 5**: comment reply threading + @mentions, comment likes, pinning.
> **Phase 6**: infinite scroll, lighter dashboard queries, code-splitting (~1MB → ~142KB initial JS).
> **Phase 7**: AI categorization/sentiment + weekly PDF reports via Edge Functions (⚠️ code-reviewed, not execution-tested — see below).
> **Phase 8**: rate limiting, banned-user enforcement, spam heuristics at the database layer.
> **Phase 9**: automated tests + real pagination on the PDF renderer.
> - **28 unit tests** (`npm test`), all passing, covering the logic most likely to silently break: college-email validation, meal-slot time-of-day boundaries, comment tree-building (including orphaned replies and nested threads), @mention parsing, and CSV export escaping (including the header-row escaping bug the tests themselves caught while being written).
> - **`weekly-report`'s PDF renderer paginates** — it adds new pages when content overflows instead of stopping past a fixed offset from the bottom.
> - **Optional `pg_cron` scheduling template** for `weekly-report` (`0010_schedule_weekly_report.sql`) — commented out by default since it needs your real project ref and service key filled in.
>
> **What's genuinely unverified**: the two Edge Functions (`analyze-suggestion`, `weekly-report`) run on Deno, which isn't available in the sandbox this was built in — reviewed carefully but not executed. Everything else — every migration, every React component, every hook, and the 28 tests — has been typechecked, production-built, and test-run in this environment.

---

## Tech stack

- React 18 + Vite + TypeScript + Tailwind CSS (dark mode via `darkMode: 'class'`)
- React Router, TanStack Query, Framer Motion, Recharts, Lucide Icons, react-hot-toast
- Supabase: Postgres, Auth, Storage, Realtime, Row Level Security
- Vitest + Testing Library for unit tests
- Deployed on Netlify

## Testing

```bash
npm test            # run all unit tests once
npm run test:watch  # watch mode
```

28 tests cover `isCollegeEmail`, `currentMealSlot`, comment tree-building (`buildTree`), @mention parsing (`mentions.ts`), and CSV export (`exportToCsv`). These are unit tests for pure logic, not end-to-end tests — there's no automated coverage yet for the Supabase-integrated hooks/components or the Edge Functions (see Roadmap).

## Getting started

```bash
npm install
cp .env.example .env   # then fill in your Supabase project URL + anon key
npm run dev
```

### 1. Create a Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run the migrations in `supabase/migrations/` **in order**:
   - `0001_init_schema.sql` — tables, enums, triggers
   - `0002_rls_policies.sql` — row-level security policies
   - `0003_seed_data.sql` — categories, badges, sample menu items (safe to skip in production)
   - `0004_leaderboard_view.sql` — leaderboard scoring view
   - `0005_badge_triggers.sql` — automatic badge-awarding triggers
   - `0006_enable_realtime.sql` — adds `notifications` to the Realtime publication (required for the notification bell to receive live updates)
   - `0007_comment_like_trigger.sql` — keeps `comments.like_count` in sync with `comment_likes`
   - `0008_weekly_reports.sql` — table for AI-generated weekly committee reports
   - `0009_rate_limiting_and_spam.sql` — rate limits, banned-user write blocking, basic spam heuristics
   - `0010_schedule_weekly_report.sql` — optional, inert by default; template for scheduling `weekly-report` via `pg_cron`
   - `0011_vendors_and_venues.sql` — vendors + venues tables, links them to suggestions/issues/menu days
   - `0012_announcement_scheduling.sql` — event date + display validity window on announcements
   - `0013_suggestion_anonymity_and_storage_fix.sql` — moves anonymity to suggestions, adds the Storage RLS policies `issue-photos` needed for uploads to actually work, adds the missing `issues` delete policy
3. Create a public Storage bucket named `issue-photos` (Storage → New bucket → Public — note this only grants public **read**; migration `0013` adds the insert/delete policies uploads actually need), and another named `reports` for weekly PDF reports.
4. Enable **Google** as an auth provider in Authentication → Providers if you want Google Sign-In, or leave email OTP as the only method.
5. Copy your Project URL and `anon` public key into `.env`.

### Deploying the AI Edge Functions (optional)

Two functions in `supabase/functions/` add AI categorization/sentiment and weekly PDF reports. They're optional — the rest of the app works fine without them (suggestion posting just skips the AI step silently if the function isn't deployed).

```bash
supabase functions deploy analyze-suggestion
supabase functions deploy weekly-report
supabase secrets set ANTHROPIC_API_KEY=sk-ant-your-key-here
```

`analyze-suggestion` is invoked automatically by the client after every new suggestion. `weekly-report` is invoked on demand from the admin Reports tab (Weekly / Monthly / Quarterly, via the `days` parameter) — or schedule it via `pg_cron` + `pg_net`, following the pattern documented in `0005_badge_triggers.sql` for `award_top_contributors()`.

**These two functions were written but not executed in this environment** (no Deno runtime available here) — test them with `supabase functions serve` and real data before depending on them in production.

### 2. Restrict sign-in to your college domain

Edit `src/lib/supabase.ts`:

```ts
export const ALLOWED_EMAIL_DOMAIN = '@yourcollege.edu';
```

`isCollegeEmail()` actually enforces this (case-insensitively, rejecting substrings and personal providers — see `src/lib/supabase.test.ts`) and gates the magic-link email flow. For Google Sign-In, Supabase itself doesn't restrict by domain, so also set up an [Auth Hook](https://supabase.com/docs/guides/auth/auth-hooks) or a Postgres trigger that rejects/deletes signups whose email doesn't match your domain, if you want that enforced server-side rather than just in the UI.

### 3. Wire up the QR codes

Each row in `menu_days` has a `qr_token` (UUID). Print/generate a QR code per meal that encodes:

```
https://your-deployed-app.netlify.app/?qr=<qr_token>
```

When a student scans it and opens the app, `useQrMealDetection` resolves the token, registers a `meal_scans` row (which is what gates who's allowed to rate that meal), and surfaces the rating popup if they haven't rated yet.

## Deploying to Netlify

1. Push this repo to GitHub.
2. In Netlify: **Add new site → Import an existing project**, pick the repo.
3. Build command: `npm run build`, publish directory: `dist` (already set in `netlify.toml`).
4. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Site settings → Environment variables.
5. Deploy. `netlify.toml` already includes the SPA redirect rule so client-side routing works.

## Project structure

```
supabase/
  migrations/             SQL schema, RLS policies, seed data, views, triggers (0001–0013, run in order)
  functions/
    analyze-suggestion/   Edge Function: AI category-fit + sentiment check
    weekly-report/        Edge Function: AI weekly digest + paginated PDF generation
    _shared/cors.ts       Shared CORS headers
src/
  components/
    layout/               App shell (navbar, bottom nav, FAB, dark-mode toggle)
    admin/                 Admin shell nav
    meals/                 Meal rating modal
    suggestions/           Suggestion card, new-suggestion modal (duplicate detection, anonymous posting)
    issues/                Report-issue modal (photo picker, vendor/venue tagging)
    ui/                    Shared primitives (comment thread, mention input, issue timeline, poll card,
                            notification bell, spinner)
  contexts/AuthContext.tsx Auth/session/profile state
  hooks/                   Data-fetching hooks (React Query + Supabase)
    useAdmin.ts              admin analytics, moderation, merge duplicates, CSV export, audit logging
    useLeaderboard.ts        leaderboard query (data layer only) + implemented-suggestions feed for "You Said, We Did"
    useDarkMode.ts           theme toggle, persisted to localStorage
    (plus per-resource hooks: meals, suggestions, issues, comments, activity, announcements,
     polls, notifications, vendors/venues, infinite-scroll sentinel)
  pages/                   Route-level pages (Dashboard, Suggestions, Issues, Profile, Login,
                           Onboarding, You Said We Did)
  pages/admin/             Admin console pages (overview, suggestions, issues, menu, announcements,
                           polls, users, reports, venues [analytics], settings [vendor/venue CRUD])
  types/                   Shared TypeScript types + status color/label maps
  lib/                     Supabase client + email-domain check, @mention parsing helpers
  test/                    Vitest setup
```

## Promoting a user to committee/admin

Either use the Users tab in `/admin` once you have at least one admin, or — for the very first admin — run this directly in the Supabase SQL editor:

```sql
update public.users set role = 'admin' where email = 'you@yourcollege.edu';
```

## Roles

Three roles live in `public.users.role`: `student`, `committee`, `admin`. RLS policies distinguish `is_staff()` (committee + admin) vs plain students — e.g. only staff can change an issue's status or pin a suggestion. The `/admin` console (Phase 2) lets existing admins manage this in-app; see "Promoting a user" above for the first one.

## Roadmap (beyond the original spec)

Every feature in the original brief is now built, including security, and the logic-heavy parts have unit test coverage. Ideas if you want to keep going:

- **Verify the Edge Functions**: run `supabase functions serve` locally, post a test suggestion, and confirm `analyze-suggestion` actually writes `ai_sentiment`/`ai_category_confidence`; then run `weekly-report` against real data and check the PDF renders as expected across multiple pages. This wasn't possible to test in the sandbox this was built in.
- **Schedule `weekly-report`** automatically: fill in the template in `0010_schedule_weekly_report.sql` with your project ref and service key.
- **Surface the admin audit log**: `admin_logs` has been populated since Phase 1/2 (every role change, ban, status change, pin, merge, etc. via `logAdminAction()`) but there's no admin page that reads it back yet — a simple filterable table would make it visible.
- **Tune the rate limits** once you have real usage data — 5 suggestions/hour and 200 votes/hour were chosen as reasonable defaults, not measured against actual student behavior.
- **Broaden test coverage**: the current 28 tests cover pure logic (email validation, time-of-day boundaries, tree-building, CSV escaping). The Supabase-integrated hooks, React components, and both Edge Functions have no automated coverage yet — component tests would need a mocked Supabase client; Edge Function tests would need Deno's test runner.
- **Per-venue menu differences**: the schema currently assumes identical menus across venues (one dish list applied to every selected venue in one save). If venues ever need genuinely different dishes on the same day, the Admin → Menu planner would need a per-venue item picker instead of one shared list.
- **Vendor/venue analytics in the main Overview charts**: right now vendor/venue breakdowns only live on the dedicated Venue Activity page; folding a vendor filter into the main ratings/dish charts would give a fuller picture.
