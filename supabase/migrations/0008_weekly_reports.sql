-- =====================================================================
-- MessConnect — Weekly AI reports
-- =====================================================================

create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  week_end date not null,
  summary jsonb not null, -- { topTopics, topRequestedFoods, commonComplaints, sentimentBreakdown, headline }
  pdf_url text,
  generated_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  unique (week_start, week_end)
);

alter table public.weekly_reports enable row level security;

create policy "weekly_reports_read_staff" on public.weekly_reports for select using (public.is_staff());
create policy "weekly_reports_write_staff" on public.weekly_reports for all using (public.is_staff());
