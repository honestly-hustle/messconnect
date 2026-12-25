# MessConnect

The mess app for Scaler School of Technology students: today's menu, meal ratings, suggestions with voting,
issue reports with live progress, polls and announcements. The mess committee runs it from the Committee area.

Only `@sst.scaler.com` accounts can sign in. The database enforces this, not just the login page.

**Stack:** React 18, TypeScript, Vite, Tailwind, TanStack Query, Supabase (Postgres, Auth, Storage, Realtime), Netlify.

## Launch checklist

### 1. Database

Create a project at [supabase.com](https://supabase.com), then in the SQL Editor run every file in
`supabase/migrations/` **in order**, `0001` to `0014`. Or, with the Supabase CLI:

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```

```bash
npx supabase db push
```

`0014_launch_hardening.sql` holds the access rules and the email restriction. Never launch without it.
It is safe to run more than once.

### 2. Website

On Netlify choose **Add new site → Import an existing project** and pick this repository. The build settings come
from `netlify.toml`. Add two environment variables (values from Supabase → Project Settings → API), then deploy:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_ANON_KEY` | The anon (public) key. Never the service role key. |

### 3. Sign-in

In Supabase → Authentication → URL Configuration, set **Site URL** to the live address and add
`https://YOUR-SITE/**` to **Redirect URLs**.

Then turn on at least one method. The login page shows whichever are enabled.

- **Google (recommended).** In Google Cloud Console create an OAuth client of type "Web application" with the redirect
  URI `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`. Paste its ID and secret into
  Supabase → Authentication → Providers → Google.
- **Email link.** Supabase's built-in mail sender is only meant for testing and has very low limits. Add your own SMTP
  provider under Authentication → Emails before sharing the app.

### 4. First admin

Sign in to the live site once, then run this in the SQL Editor with your own address:

```sql
update public.users set role = 'admin' where email = 'name@sst.scaler.com';
```

After that, add committee members in the app under Committee → Students.

### 5. Content

In the Committee area: rename the placeholder venues and vendors (Settings), then upload this week's menu (Menu).

## Development

```bash
npm install
```

```bash
cp .env.example .env
```

Fill in `.env`, then:

```bash
npm run dev
```

`npm test`, `npm run lint` and `npm run build` should all pass before you push.

## How it fits together

```
src/
  pages/        one file per screen (pages/admin for the Committee area)
  components/   shared UI
  hooks/        all data access, one file per feature
  lib/          Supabase client, labels, dates
supabase/
  migrations/   schema, access rules, functions
  functions/    optional AI features
```

- **Access rules live in the database.** Students cannot read emails, roll numbers, other people's ratings, or who posted
  anonymously, whatever the client asks for. Some columns are not selectable at all, so `select('*')` on `users`,
  `suggestions` or `issues` fails: use the column lists in the hooks.
- **Notifications and counters** come from database triggers, never from the client.
- **Dates** follow India time (`mess_today()` in SQL, `localDate()` in the app).

| Role | Can do |
|---|---|
| Student | Rate, suggest, vote, comment, report issues |
| Committee | Also manage the menu, issues, suggestions, polls, announcements; suspend students |
| Admin | Also change roles |

## Optional extras

**Weekly menu.** The committee uploads one PDF, Word file or set of photos per week. PDFs become page images in the
browser at upload; Word files can only be opened. Publishing also creates that week's meals, so ratings keep working.

**QR codes.** Every meal of every day has its own `qr_token` in `menu_days`. A QR code pointing to
`https://YOUR-SITE/?qr=TOKEN` opens the rating form for that meal. The app does not generate the codes.

**AI reports.** `weekly-report` and `analyze-suggestion` are Supabase Edge Functions that call the Anthropic API:

```bash
npx supabase secrets set ANTHROPIC_API_KEY=your-key
```

```bash
npx supabase functions deploy weekly-report analyze-suggestion
```

Then set `VITE_ENABLE_AI=true` on Netlify and redeploy. Without this the Reports tab stays hidden.
