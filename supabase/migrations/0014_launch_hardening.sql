-- =====================================================================
-- MessConnect — Launch hardening
-- =====================================================================
-- Fixes problems that only show up with real student accounts (staff and
-- the SQL editor bypass them), and closes several security holes:
--
--  * Reporting an issue failed for students: the timeline trigger ran with
--    the student's rights and was blocked by RLS.
--  * Votes, likes and comment counts never changed on other people's posts,
--    for the same reason.
--  * Any student could make themselves admin by updating their own row, or
--    set their own suggestion's status and vote count.
--  * Emails, roll numbers and "anonymous" authors were readable by anyone
--    holding the public anon key.
--  * The college email rule existed only in the browser.
--
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. College email rule, enforced by the database
-- ---------------------------------------------------------------------
create or replace function public.is_college_email(p_email text) returns boolean as $$
  select coalesce(lower(p_email) ~ '^[^@[:space:]]+@sst\.scaler\.com$', false);
$$ language sql immutable;

create or replace function public.enforce_college_email() returns trigger as $$
begin
  if not public.is_college_email(new.email) then
    raise exception 'Only @sst.scaler.com accounts can use MessConnect.';
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists messconnect_college_email_insert on auth.users;
create trigger messconnect_college_email_insert before insert on auth.users
for each row execute function public.enforce_college_email();

drop trigger if exists messconnect_college_email_update on auth.users;
create trigger messconnect_college_email_update before update of email on auth.users
for each row when (new.email is distinct from old.email)
execute function public.enforce_college_email();

-- ---------------------------------------------------------------------
-- 2. Who is asking? A member is a signed-in, onboarded, non-banned student.
-- ---------------------------------------------------------------------
create or replace function public.is_member() returns boolean as $$
  select exists (
    select 1 from public.users
    where id = auth.uid() and not is_banned and public.is_college_email(email)
  );
$$ language sql stable security definer set search_path = '';

create or replace function public.is_staff() returns boolean as $$
  select exists (
    select 1 from public.users
    where id = auth.uid() and not is_banned and role in ('committee', 'admin')
  );
$$ language sql stable security definer set search_path = '';

create or replace function public.is_admin() returns boolean as $$
  select exists (
    select 1 from public.users
    where id = auth.uid() and not is_banned and role = 'admin'
  );
$$ language sql stable security definer set search_path = '';

create or replace function public.require_staff() returns void as $$
begin
  if not public.is_staff() then raise exception 'Only the mess committee can do that.'; end if;
end;
$$ language plpgsql stable security definer set search_path = '';

/* "Today" in the mess, whatever timezone the server is in. */
create or replace function public.mess_today() returns date as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$ language sql stable;

-- ---------------------------------------------------------------------
-- 3. Schema changes
-- ---------------------------------------------------------------------
alter table public.users alter column roll_number drop not null;

-- author_id is the public byline: empty for anonymous posts. created_by stays
-- private (see the column grants below).
alter table public.suggestions add column if not exists author_id uuid references public.users(id) on delete cascade;
update public.suggestions set author_id = created_by where not is_anonymous and author_id is null;
create index if not exists idx_suggestions_author on public.suggestions(author_id);
create index if not exists idx_suggestions_created_at on public.suggestions(created_at desc);
create index if not exists idx_issues_created_at on public.issues(created_at desc);
create index if not exists idx_ratings_created_at on public.ratings(created_at);

alter table public.users drop constraint if exists users_name_length;
alter table public.users add constraint users_name_length check (char_length(trim(name)) between 2 and 80) not valid;
alter table public.suggestions drop constraint if exists suggestions_length;
alter table public.suggestions add constraint suggestions_length check (char_length(title) <= 120 and char_length(coalesce(description, '')) <= 2000) not valid;
alter table public.issues drop constraint if exists issues_length;
alter table public.issues add constraint issues_length check (char_length(title) <= 120 and char_length(coalesce(description, '')) <= 2000) not valid;
alter table public.comments drop constraint if exists comments_length;
alter table public.comments add constraint comments_length check (char_length(trim(content)) between 1 and 1000) not valid;
alter table public.ratings drop constraint if exists ratings_length;
alter table public.ratings add constraint ratings_length check (char_length(coalesce(comment, '')) <= 500) not valid;
alter table public.polls drop constraint if exists polls_options_count;
alter table public.polls add constraint polls_options_count check (cardinality(options) between 2 and 6) not valid;

-- Empty demo rows from 0003: they show up as an unpublished menu with no venue.
delete from public.menu_days d
where d.venue_id is null
  and not exists (select 1 from public.menu_day_items i where i.menu_day_id = d.id)
  and not exists (select 1 from public.ratings r where r.menu_day_id = d.id);

-- ---------------------------------------------------------------------
-- 4. Existing trigger functions must run with the owner's rights
-- ---------------------------------------------------------------------
create or replace function public.recalc_comment_count() returns trigger as $$
declare v_id uuid := case when tg_op = 'DELETE' then old.suggestion_id else new.suggestion_id end;
begin
  if v_id is not null then
    update public.suggestions
    set comment_count = (select count(*) from public.comments where suggestion_id = v_id)
    where id = v_id;
  end if;
  return null;
end;
$$ language plpgsql;

drop trigger if exists trg_comments_count on public.comments;
create trigger trg_comments_count after insert or delete on public.comments
for each row execute function public.recalc_comment_count();

create or replace function public.issue_status_change_log() returns trigger as $$
begin
  if (tg_op = 'INSERT') or (new.status is distinct from old.status) then
    insert into public.issue_timeline (issue_id, status, changed_by)
    values (new.id, new.status, coalesce(auth.uid(), new.reported_by));
  end if;
  return new;
end;
$$ language plpgsql;

-- Votes should not make a suggestion look "recently updated".
drop trigger if exists trg_suggestions_touch on public.suggestions;
create trigger trg_suggestions_touch before update of title, description, status, comment_count on public.suggestions
for each row execute function public.touch_updated_at();

-- Badges are no longer shown in the app, so stop sending notifications about them.
create or replace function public.award_badge(p_user_id uuid, p_badge_code text) returns void as $$
  insert into public.user_badges (user_id, badge_id)
  select p_user_id, id from public.badges where code = p_badge_code
  on conflict do nothing;
$$ language sql;

do $$
declare f text;
begin
  foreach f in array array[
    'suggestions_search_vector_update()', 'recalc_suggestion_votes()', 'recalc_comment_count()',
    'recalc_comment_likes()', 'issue_status_change_log()', 'award_badge(uuid, text)',
    'trg_award_first_suggestion()', 'trg_award_implemented_suggestion()', 'trg_award_fifty_ratings()',
    'trg_award_hundred_votes()', 'trg_award_helpful_reporter()', 'award_top_contributors()',
    'current_user_role()', 'is_current_user_banned()', 'block_if_banned()',
    'trg_rate_limit_suggestions()', 'trg_rate_limit_issues()', 'trg_rate_limit_comments()',
    'trg_rate_limit_votes()', 'trg_reject_spammy_suggestion()', 'trg_reject_spammy_issue()'
  ] loop
    execute format('alter function public.%s security definer', f);
    execute format('alter function public.%s set search_path = public', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 5. New integrity triggers
-- ---------------------------------------------------------------------
create or replace function public.set_suggestion_author() returns trigger as $$
begin
  new.created_by := coalesce(auth.uid(), new.created_by);
  new.author_id := case when new.is_anonymous then null else new.created_by end;
  return new;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists a_set_suggestion_author on public.suggestions;
create trigger a_set_suggestion_author before insert on public.suggestions
for each row execute function public.set_suggestion_author();

create or replace function public.set_issue_reporter() returns trigger as $$
begin
  new.reported_by := coalesce(auth.uid(), new.reported_by);
  return new;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists a_set_issue_reporter on public.issues;
create trigger a_set_issue_reporter before insert on public.issues
for each row execute function public.set_issue_reporter();

create or replace function public.validate_poll_vote() returns trigger as $$
declare p public.polls;
begin
  select * into p from public.polls where id = new.poll_id;
  if p.id is null or now() < p.starts_at or now() >= p.ends_at then
    raise exception 'This poll is closed.';
  end if;
  if new.option_index < 0 or new.option_index >= cardinality(p.options) then
    raise exception 'That option does not exist.';
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists validate_poll_vote on public.poll_votes;
create trigger validate_poll_vote before insert on public.poll_votes
for each row execute function public.validate_poll_vote();

create or replace function public.validate_rating() returns trigger as $$
declare v_date date;
begin
  select menu_date into v_date from public.menu_days where id = new.menu_day_id;
  if v_date > public.mess_today() then raise exception 'You can rate this meal once it has been served.'; end if;
  if v_date < public.mess_today() - 1 then raise exception 'Ratings for this meal have closed.'; end if;
  return new;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists validate_rating on public.ratings;
create trigger validate_rating before insert on public.ratings
for each row execute function public.validate_rating();

-- ---------------------------------------------------------------------
-- 6. Notifications are created by the database, not the browser
-- ---------------------------------------------------------------------
create or replace function public.notify_suggestion_status() returns trigger as $$
begin
  if new.status is not distinct from old.status or new.status not in ('accepted', 'rejected', 'implemented') then
    return null;
  end if;
  insert into public.notifications (user_id, type, title, body, link_url)
  values (
    new.created_by,
    ('suggestion_' || new.status::text)::public.notification_type,
    case when new.merged_into is not null then 'Your suggestion was merged into a similar one'
         else 'Your suggestion was ' || new.status::text end,
    new.title,
    '/suggestions/' || coalesce(new.merged_into, new.id)
  );
  return null;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists notify_suggestion_status on public.suggestions;
create trigger notify_suggestion_status after update of status on public.suggestions
for each row execute function public.notify_suggestion_status();

create or replace function public.notify_issue() returns trigger as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, type, title, body, link_url)
    select id, 'issue_status_changed', 'New issue reported', new.title, '/issues/' || new.id
    from public.users where role in ('committee', 'admin') and not is_banned and id <> new.reported_by;
  elsif new.status is distinct from old.status then
    insert into public.notifications (user_id, type, title, body, link_url)
    values (
      new.reported_by, 'issue_status_changed',
      case when new.status = 'completed' then 'Your reported issue was resolved'
           else 'Issue update: ' || replace(new.status::text, '_', ' ') end,
      new.title, '/issues/' || new.id
    );
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists notify_issue on public.issues;
create trigger notify_issue after insert or update of status on public.issues
for each row execute function public.notify_issue();

create or replace function public.notify_comment() returns trigger as $$
declare
  v_parent uuid;
  v_link text := case when new.suggestion_id is not null then '/suggestions/' || new.suggestion_id else '/issues/' || new.issue_id end;
begin
  select user_id into v_parent from public.comments where id = new.parent_comment_id;
  if v_parent is not null and v_parent <> new.user_id then
    insert into public.notifications (user_id, type, title, body, link_url)
    values (v_parent, 'comment_reply', 'Someone replied to your comment', left(new.content, 140), v_link);
  end if;

  insert into public.notifications (user_id, type, title, body, link_url)
  select id, 'mention', 'You were mentioned in a comment', left(new.content, 140), v_link
  from public.users
  where id = any (new.mentioned_user_ids) and id <> new.user_id and id is distinct from v_parent and not is_banned
  limit 10;
  return null;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists notify_comment on public.comments;
create trigger notify_comment after insert on public.comments
for each row execute function public.notify_comment();

create or replace function public.notify_announcement() returns trigger as $$
begin
  if new.starts_at <= now() + interval '1 minute' then
    insert into public.notifications (user_id, type, title, body, link_url)
    select id, 'announcement', new.title, left(new.body, 140), '/'
    from public.users where not is_banned and id <> new.created_by;
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists notify_announcement on public.announcements;
create trigger notify_announcement after insert on public.announcements
for each row execute function public.notify_announcement();

-- ---------------------------------------------------------------------
-- 7. Row policies: members only, own rows only where that matters
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  -- Rebuild every policy in the public schema from the list below.
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;

  -- Readable by every member.
  for r in select unnest(array['users', 'categories', 'menu_items', 'menu_days', 'menu_day_items', 'suggestions',
    'issues', 'issue_timeline', 'comments', 'announcements', 'polls', 'badges', 'vendors', 'venues']) as t loop
    execute format('create policy member_read on public.%I for select to authenticated using ((select public.is_member()))', r.t);
  end loop;

  -- Fully managed by staff.
  for r in select unnest(array['categories', 'menu_items', 'menu_days', 'menu_day_items', 'announcements', 'polls',
    'badges', 'vendors', 'venues', 'weekly_reports']) as t loop
    execute format('create policy staff_write on public.%I for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', r.t);
  end loop;

  -- Private to their owner.
  for r in select unnest(array['favorites', 'meal_scans', 'suggestion_votes', 'bookmarks', 'comment_likes']) as t loop
    execute format('create policy owner_all on public.%I for all to authenticated using (user_id = (select auth.uid()) and (select public.is_member())) with check (user_id = (select auth.uid()) and (select public.is_member()))', r.t);
  end loop;
end $$;

create policy ratings_read on public.ratings for select to authenticated
  using ((user_id = (select auth.uid()) and (select public.is_member())) or (select public.is_staff()));
create policy ratings_insert on public.ratings for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member()) and exists (
    select 1 from public.meal_scans ms where ms.user_id = (select auth.uid()) and ms.menu_day_id = ratings.menu_day_id
  ));

create policy suggestions_insert on public.suggestions for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.is_member()));
create policy suggestions_update on public.suggestions for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy suggestions_delete on public.suggestions for delete to authenticated
  using ((select public.is_staff()) or (created_by = (select auth.uid()) and status = 'pending' and (select public.is_member())));

create policy issues_insert on public.issues for insert to authenticated
  with check (reported_by = (select auth.uid()) and (select public.is_member()));
create policy issues_update on public.issues for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy issues_delete on public.issues for delete to authenticated
  using ((select public.is_staff()) or (reported_by = (select auth.uid()) and status = 'reported' and (select public.is_member())));
create policy issue_timeline_insert on public.issue_timeline for insert to authenticated
  with check ((select public.is_staff()) and changed_by = (select auth.uid()));

create policy comments_insert on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy comments_update on public.comments for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy comments_delete on public.comments for delete to authenticated
  using ((user_id = (select auth.uid()) and (select public.is_member())) or (select public.is_staff()));

create policy poll_votes_read on public.poll_votes for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()));
create policy poll_votes_insert on public.poll_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member()));

create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy user_badges_read on public.user_badges for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));

create policy admin_logs_read on public.admin_logs for select to authenticated using ((select public.is_admin()));
create policy admin_logs_insert on public.admin_logs for insert to authenticated
  with check ((select public.is_staff()) and actor_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 8. Column rights: what RLS alone cannot express
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

grant select (id, name, avatar_url, role) on public.users to authenticated;
grant select, insert, update, delete on public.categories, public.menu_items, public.menu_days,
  public.menu_day_items, public.announcements, public.polls, public.vendors, public.venues,
  public.weekly_reports to authenticated;
grant select, insert, update, delete on public.favorites, public.meal_scans, public.suggestion_votes,
  public.bookmarks, public.comment_likes to authenticated;
grant select on public.ratings, public.issue_timeline, public.poll_votes, public.notifications,
  public.badges, public.user_badges, public.admin_logs, public.comments to authenticated;

grant insert (user_id, menu_day_id, rating, comment) on public.ratings to authenticated;
grant insert (poll_id, user_id, option_index) on public.poll_votes to authenticated;
grant insert (issue_id, status, note, changed_by) on public.issue_timeline to authenticated;
grant insert (actor_id, action, target_table, target_id, meta) on public.admin_logs to authenticated;
grant update (is_read) on public.notifications to authenticated;

grant select (id, title, description, category, status, author_id, upvote_count, downvote_count, comment_count,
  is_pinned, is_anonymous, merged_into, implemented_at, ai_sentiment, vendor_id, venue_id, created_at, updated_at)
  on public.suggestions to authenticated;
grant insert (title, description, category, created_by, vendor_id, venue_id, is_anonymous) on public.suggestions to authenticated;
grant update (status, is_pinned, implemented_at) on public.suggestions to authenticated;
grant delete on public.suggestions to authenticated;

grant select (id, title, description, category, photo_url, location, meal, severity, status, vendor_id, venue_id, created_at, updated_at)
  on public.issues to authenticated;
grant insert (title, description, category, photo_url, location, meal, reported_by, vendor_id, venue_id) on public.issues to authenticated;
grant update (status, severity) on public.issues to authenticated;
grant delete on public.issues to authenticated;

grant insert (suggestion_id, issue_id, parent_comment_id, user_id, content, mentioned_user_ids) on public.comments to authenticated;
grant update (is_pinned) on public.comments to authenticated;
grant delete on public.comments to authenticated;

-- ---------------------------------------------------------------------
-- 9. Functions the app calls
-- ---------------------------------------------------------------------
create or replace function public.my_profile() returns setof public.users as $$
  select * from public.users where id = auth.uid();
$$ language sql stable security definer set search_path = '';

/* Creates or edits the caller's own profile. Email comes from the login, and
   the roll number too when the address carries it (name.25bcs10001@...). */
create or replace function public.save_my_profile(
  p_name text, p_roll_number text default null, p_hostel text default null, p_year int default null, p_branch text default null
) returns void as $$
declare
  v_email text;
  v_roll text;
begin
  select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if not public.is_college_email(v_email) then
    raise exception 'Sign in with your @sst.scaler.com account first.';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 80 then
    raise exception 'Please enter your full name.';
  end if;
  v_roll := coalesce(
    upper(substring(v_email from '\.([0-9]{2}[a-z]+[0-9]+)@')),
    nullif(upper(trim(p_roll_number)), '')
  );

  insert into public.users (id, email, name, roll_number, hostel, year, branch)
  values (auth.uid(), v_email, trim(p_name), v_roll, nullif(trim(p_hostel), ''), p_year, nullif(trim(p_branch), ''))
  on conflict (id) do update set
    name = excluded.name, hostel = excluded.hostel, year = excluded.year, branch = excluded.branch,
    roll_number = coalesce(public.users.roll_number, excluded.roll_number);
exception when unique_violation then
  raise exception 'That roll number is already registered. Ask the mess committee for help.';
end;
$$ language plpgsql security definer set search_path = '';

create or replace function public.my_activity(p_limit int default 8)
returns table (id uuid, kind text, title text, status text, created_at timestamptz) as $$
  select * from (
    select s.id, 'suggestion', s.title, s.status::text, s.created_at from public.suggestions s where s.created_by = auth.uid()
    union all
    select i.id, 'issue', i.title, i.status::text, i.created_at from public.issues i where i.reported_by = auth.uid()
  ) a order by 5 desc limit least(p_limit, 100);
$$ language sql stable security definer set search_path = '';

create or replace function public.my_stats() returns json as $$
  select json_build_object(
    'suggestions', (select count(*) from public.suggestions where created_by = auth.uid()),
    'votes', (select count(*) from public.suggestion_votes where user_id = auth.uid()),
    'ratings', (select count(*) from public.ratings where user_id = auth.uid()),
    'issues', (select count(*) from public.issues where reported_by = auth.uid())
  );
$$ language sql stable security definer set search_path = '';

/* Lets the app show a Delete button on the caller's own (even anonymous) post. */
create or replace function public.is_my_post(p_id uuid) returns boolean as $$
  select exists (select 1 from public.suggestions where id = p_id and created_by = auth.uid())
      or exists (select 1 from public.issues where id = p_id and reported_by = auth.uid());
$$ language sql stable security definer set search_path = '';

/* Typo-tolerant lookup behind "similar suggestions already exist". */
create or replace function public.similar_suggestions(p_title text)
returns table (id uuid, title text, upvote_count int) as $$
  select s.id, s.title, s.upvote_count from public.suggestions s
  where public.is_member() and s.merged_into is null and s.status <> 'rejected'
    and (similarity(s.title, p_title) > 0.3 or word_similarity(p_title, s.title) > 0.55)
  order by similarity(s.title, p_title) desc limit 4;
$$ language sql stable security definer set search_path = public, extensions;

create or replace function public.poll_results(p_poll_ids uuid[])
returns table (poll_id uuid, option_index int, votes bigint) as $$
  select v.poll_id, v.option_index::int, count(*) from public.poll_votes v
  where v.poll_id = any (p_poll_ids) and public.is_member()
  group by 1, 2;
$$ language sql stable security definer set search_path = '';

/* Average rating per meal, without exposing who rated what. */
create or replace function public.meal_rating_summary(p_menu_day_ids uuid[])
returns table (menu_day_id uuid, avg_rating numeric, rating_count bigint) as $$
  select r.menu_day_id, round(avg(r.rating), 1), count(*) from public.ratings r
  where r.menu_day_id = any (p_menu_day_ids) and public.is_member()
  group by 1;
$$ language sql stable security definer set search_path = '';

-- Staff only from here on ----------------------------------------------
create or replace function public.admin_users(p_search text default '') returns setof public.users as $$
begin
  perform public.require_staff();
  return query select * from public.users u
    where coalesce(trim(p_search), '') = ''
       or position(lower(trim(p_search)) in lower(u.name || ' ' || coalesce(u.roll_number, '') || ' ' || u.email)) > 0
    order by u.created_at desc limit 200;
end;
$$ language plpgsql stable security definer set search_path = '';

create or replace function public.admin_set_role(p_user_id uuid, p_role public.user_role) returns void as $$
begin
  if not public.is_admin() then raise exception 'Only admins can change roles.'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot change your own role.'; end if;
  update public.users set role = p_role where id = p_user_id;
  insert into public.admin_logs (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'user.role_changed', 'users', p_user_id, jsonb_build_object('role', p_role));
end;
$$ language plpgsql security definer set search_path = '';

create or replace function public.admin_set_banned(p_user_id uuid, p_banned boolean) returns void as $$
begin
  perform public.require_staff();
  if p_user_id = auth.uid() then raise exception 'You cannot suspend yourself.'; end if;
  if not public.is_admin() and (select role from public.users where id = p_user_id) <> 'student' then
    raise exception 'Only admins can suspend committee members.';
  end if;
  update public.users set is_banned = p_banned where id = p_user_id;
  insert into public.admin_logs (actor_id, action, target_table, target_id)
  values (auth.uid(), case when p_banned then 'user.banned' else 'user.unbanned' end, 'users', p_user_id);
end;
$$ language plpgsql security definer set search_path = '';

/* The committee can see who wrote a post, for accountability. */
create or replace function public.admin_post_authors(p_ids uuid[])
returns table (post_id uuid, name text, roll_number text) as $$
begin
  perform public.require_staff();
  return query
    select p.id, u.name, u.roll_number from (
      select s.id, s.created_by as uid from public.suggestions s where s.id = any (p_ids)
      union all
      select i.id, i.reported_by from public.issues i where i.id = any (p_ids)
    ) p join public.users u on u.id = p.uid;
end;
$$ language plpgsql stable security definer set search_path = '';

create or replace function public.admin_merge_suggestion(p_duplicate uuid, p_target uuid) returns void as $$
begin
  perform public.require_staff();
  if p_duplicate = p_target then raise exception 'Pick a different suggestion to merge into.'; end if;
  if not exists (select 1 from public.suggestions where id = p_target and merged_into is null) then
    raise exception 'That suggestion no longer exists or was merged itself.';
  end if;
  -- Straight insert: the per-student vote rate limit must not count merged votes.
  insert into public.suggestion_votes (suggestion_id, user_id, vote, created_at)
  select p_target, user_id, vote, created_at from public.suggestion_votes where suggestion_id = p_duplicate
  on conflict (suggestion_id, user_id) do nothing;
  update public.suggestions set merged_into = p_target, status = 'rejected' where id = p_duplicate;
  insert into public.admin_logs (actor_id, action, target_table, target_id, meta)
  values (auth.uid(), 'suggestion.merged', 'suggestions', p_duplicate, jsonb_build_object('targetId', p_target));
end;
$$ language plpgsql security definer set search_path = '';

/* Saves one menu for several venues in a single transaction. */
create or replace function public.admin_save_menu(
  p_date date, p_meal public.meal_type, p_item_ids uuid[], p_is_festival boolean, p_venue_ids uuid[]
) returns void as $$
declare v_venue uuid; v_day uuid;
begin
  perform public.require_staff();
  if coalesce(cardinality(p_item_ids), 0) = 0 or coalesce(cardinality(p_venue_ids), 0) = 0 then
    raise exception 'Pick at least one dish and one venue.';
  end if;
  foreach v_venue in array p_venue_ids loop
    insert into public.menu_days (menu_date, meal, is_festival, venue_id, created_by)
    values (p_date, p_meal, p_is_festival, v_venue, auth.uid())
    on conflict (menu_date, meal, venue_id) do update set is_festival = excluded.is_festival
    returning id into v_day;
    delete from public.menu_day_items where menu_day_id = v_day;
    insert into public.menu_day_items (menu_day_id, menu_item_id) select distinct v_day, unnest(p_item_ids);
  end loop;
end;
$$ language plpgsql security definer set search_path = '';

create or replace function public.admin_overview() returns json as $$
begin
  perform public.require_staff();
  return json_build_object(
    'openIssues', (select count(*) from public.issues where status not in ('completed', 'rejected')),
    'resolvedIssues', (select count(*) from public.issues where status = 'completed'),
    'pendingSuggestions', (select count(*) from public.suggestions where status in ('pending', 'under_review')),
    'totalStudents', (select count(*) from public.users where role = 'student'),
    'avgRating', (select round(avg(rating), 1) from public.ratings where created_at > now() - interval '30 days'),
    'trend', (select coalesce(json_agg(t order by t.date), '[]') from (
      select d.menu_date as date, round(avg(r.rating), 1) as "avgRating", count(*) as count
      from public.ratings r join public.menu_days d on d.id = r.menu_day_id
      where d.menu_date > public.mess_today() - 14 group by 1) t),
    'dishes', (select coalesce(json_agg(t order by t."avgRating" desc, t.count desc), '[]') from (
      select m.name, round(avg(r.rating), 1) as "avgRating", count(*) as count
      from public.ratings r
      join public.menu_day_items mdi on mdi.menu_day_id = r.menu_day_id
      join public.menu_items m on m.id = mdi.menu_item_id
      where r.created_at > now() - interval '30 days' group by m.id, m.name) t)
  );
end;
$$ language plpgsql stable security definer set search_path = '';

create or replace function public.admin_venue_counts(p_metric text, p_days int)
returns table (day date, venue text, total bigint) as $$
begin
  perform public.require_staff();
  return query
    select (x.created_at at time zone 'Asia/Kolkata')::date, coalesce(v.name, 'Not venue-specific'), count(*)
    from (
      select i.created_at, i.venue_id from public.issues i where p_metric = 'issues'
      union all
      select s.created_at, s.venue_id from public.suggestions s where p_metric = 'suggestions'
      union all
      select r.created_at, d.venue_id from public.ratings r join public.menu_days d on d.id = r.menu_day_id where p_metric = 'ratings'
    ) x left join public.venues v on v.id = x.venue_id
    where x.created_at > now() - make_interval(days => p_days)
    group by 1, 2 order by 1, 2;
end;
$$ language plpgsql stable security definer set search_path = '';

-- ---------------------------------------------------------------------
-- 10. Function rights: nothing is callable unless listed here
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

grant execute on function
  public.is_member(), public.is_staff(), public.is_admin(),
  public.my_profile(), public.save_my_profile(text, text, text, int, text),
  public.my_activity(int), public.my_stats(), public.is_my_post(uuid), public.similar_suggestions(text),
  public.poll_results(uuid[]), public.meal_rating_summary(uuid[]),
  public.admin_users(text), public.admin_set_role(uuid, public.user_role), public.admin_set_banned(uuid, boolean),
  public.admin_post_authors(uuid[]), public.admin_merge_suggestion(uuid, uuid),
  public.admin_save_menu(date, public.meal_type, uuid[], boolean, uuid[]),
  public.admin_overview(), public.admin_venue_counts(text, int)
to authenticated;

-- ---------------------------------------------------------------------
-- 11. Issue photos: create the bucket here, cap size and type
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('issue-photos', 'issue-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- File paths are random rather than per-student, so a photo's address does not
-- reveal who reported the issue.
drop policy if exists "issue_photos_read_all" on storage.objects;
drop policy if exists "issue_photos_insert_own" on storage.objects;
drop policy if exists "issue_photos_delete_own" on storage.objects;
drop policy if exists "issue_photos_member_insert" on storage.objects;
create policy "issue_photos_member_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'issue-photos' and (select public.is_member()));
