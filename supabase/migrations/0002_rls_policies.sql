-- =====================================================================
-- MessConnect — Row Level Security
-- =====================================================================

alter table public.users enable row level security;
alter table public.menu_items enable row level security;
alter table public.menu_days enable row level security;
alter table public.menu_day_items enable row level security;
alter table public.favorites enable row level security;
alter table public.ratings enable row level security;
alter table public.meal_scans enable row level security;
alter table public.suggestions enable row level security;
alter table public.suggestion_votes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.issues enable row level security;
alter table public.issue_timeline enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.announcements enable row level security;
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;
alter table public.notifications enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.attachments enable row level security;
alter table public.admin_logs enable row level security;
alter table public.categories enable row level security;

-- ---------------------------------------------------------------------
-- Helper: current user's role, without recursive RLS lookups
-- ---------------------------------------------------------------------
create or replace function public.current_user_role() returns user_role as $$
  select role from public.users where id = auth.uid();
$$ language sql stable security definer;

create or replace function public.is_staff() returns boolean as $$
  select public.current_user_role() in ('committee', 'admin');
$$ language sql stable security definer;

create or replace function public.is_admin() returns boolean as $$
  select public.current_user_role() = 'admin';
$$ language sql stable security definer;

-- ---------------------------------------------------------------------
-- USERS
-- ---------------------------------------------------------------------
create policy "users_select_all" on public.users
  for select using (true); -- profiles are visible college-wide (leaderboard, comments)

create policy "users_update_self" on public.users
  for update using (auth.uid() = id and is_banned = false)
  with check (auth.uid() = id);

create policy "users_update_staff" on public.users
  for update using (public.is_staff());

create policy "users_insert_self" on public.users
  for insert with check (auth.uid() = id);

-- ---------------------------------------------------------------------
-- CATEGORIES / MENU (read: everyone; write: staff)
-- ---------------------------------------------------------------------
create policy "categories_read" on public.categories for select using (true);
create policy "categories_write" on public.categories for all using (public.is_staff());

create policy "menu_items_read" on public.menu_items for select using (true);
create policy "menu_items_write" on public.menu_items for all using (public.is_staff());

create policy "menu_days_read" on public.menu_days for select using (true);
create policy "menu_days_write" on public.menu_days for all using (public.is_staff());

create policy "menu_day_items_read" on public.menu_day_items for select using (true);
create policy "menu_day_items_write" on public.menu_day_items for all using (public.is_staff());

create policy "favorites_owner" on public.favorites for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- RATINGS  — a student may only insert a rating for a meal they scanned,
-- and only once (enforced also by the unique constraint).
-- ---------------------------------------------------------------------
create policy "ratings_read_own_or_staff" on public.ratings
  for select using (auth.uid() = user_id or public.is_staff());

create policy "ratings_insert_own_if_scanned" on public.ratings
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.meal_scans ms
      where ms.user_id = auth.uid() and ms.menu_day_id = ratings.menu_day_id
    )
  );

create policy "meal_scans_owner" on public.meal_scans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- SUGGESTIONS
-- ---------------------------------------------------------------------
create policy "suggestions_read_all" on public.suggestions for select using (true);

create policy "suggestions_insert_own" on public.suggestions
  for insert with check (auth.uid() = created_by);

create policy "suggestions_update_own_pending" on public.suggestions
  for update using (auth.uid() = created_by and status = 'pending')
  with check (auth.uid() = created_by);

create policy "suggestions_update_staff" on public.suggestions
  for update using (public.is_staff());

create policy "suggestions_delete_staff_or_owner" on public.suggestions
  for delete using (public.is_staff() or auth.uid() = created_by);

create policy "suggestion_votes_read" on public.suggestion_votes for select using (true);

create policy "suggestion_votes_owner" on public.suggestion_votes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "bookmarks_owner" on public.bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- ISSUES  (anonymous flag hides identity in the UI layer, not the DB —
-- staff can always see reporter for accountability; the app must
-- respect is_anonymous when rendering to other students)
-- ---------------------------------------------------------------------
create policy "issues_read_all" on public.issues for select using (true);

create policy "issues_insert_own" on public.issues
  for insert with check (auth.uid() = reported_by);

create policy "issues_update_staff" on public.issues
  for update using (public.is_staff());

create policy "issues_update_own_open" on public.issues
  for update using (auth.uid() = reported_by and status = 'reported')
  with check (auth.uid() = reported_by);

create policy "issue_timeline_read" on public.issue_timeline for select using (true);
create policy "issue_timeline_write_staff" on public.issue_timeline
  for insert with check (public.is_staff());

-- ---------------------------------------------------------------------
-- COMMENTS
-- ---------------------------------------------------------------------
create policy "comments_read_all" on public.comments for select using (true);

create policy "comments_insert_own" on public.comments
  for insert with check (auth.uid() = user_id);

create policy "comments_update_own" on public.comments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "comments_update_pin_staff" on public.comments
  for update using (public.is_staff());

create policy "comments_delete_own_or_staff" on public.comments
  for delete using (auth.uid() = user_id or public.is_staff());

create policy "comment_likes_read" on public.comment_likes for select using (true);
create policy "comment_likes_owner" on public.comment_likes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- ANNOUNCEMENTS / POLLS
-- ---------------------------------------------------------------------
create policy "announcements_read_all" on public.announcements for select using (true);
create policy "announcements_write_staff" on public.announcements for all using (public.is_staff());

create policy "polls_read_all" on public.polls for select using (true);
create policy "polls_write_staff" on public.polls for all using (public.is_staff());

create policy "poll_votes_read" on public.poll_votes for select using (true);
create policy "poll_votes_owner_insert" on public.poll_votes
  for insert with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- NOTIFICATIONS  (strictly private)
-- ---------------------------------------------------------------------
create policy "notifications_owner" on public.notifications
  for select using (auth.uid() = user_id);
create policy "notifications_update_own" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications_insert_system" on public.notifications
  for insert with check (public.is_staff() or auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- BADGES
-- ---------------------------------------------------------------------
create policy "badges_read_all" on public.badges for select using (true);
create policy "badges_write_staff" on public.badges for all using (public.is_staff());

create policy "user_badges_read_all" on public.user_badges for select using (true);
create policy "user_badges_write_staff" on public.user_badges for all using (public.is_staff());

-- ---------------------------------------------------------------------
-- ATTACHMENTS
-- ---------------------------------------------------------------------
create policy "attachments_read_all" on public.attachments for select using (true);
create policy "attachments_insert_own" on public.attachments
  for insert with check (auth.uid() = uploaded_by);

-- ---------------------------------------------------------------------
-- ADMIN LOGS  (admin-only, write via service role / staff actions)
-- ---------------------------------------------------------------------
create policy "admin_logs_read_admin" on public.admin_logs for select using (public.is_admin());
create policy "admin_logs_insert_staff" on public.admin_logs for insert with check (public.is_staff());
