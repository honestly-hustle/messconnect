-- =====================================================================
-- MessConnect — Announcement scheduling
-- =====================================================================
-- event_date: when the announced thing actually happens (e.g. "Pizza
-- Night" on a specific Friday), separate from when it was posted
-- (created_at already covers that).
--
-- starts_at / ends_at: the window during which the announcement should
-- actually be shown to students. Defaults to "starts now, no end date"
-- so existing behavior doesn't change for announcements already posted.
-- =====================================================================

alter table public.announcements add column event_date date;
alter table public.announcements add column starts_at timestamptz not null default now();
alter table public.announcements add column ends_at timestamptz;

create index idx_announcements_active_window on public.announcements(starts_at, ends_at);
