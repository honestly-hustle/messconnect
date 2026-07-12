-- =====================================================================
-- MessConnect — Core Schema Migration
-- =====================================================================
-- Run against a fresh Supabase project (Supabase Auth already provides
-- auth.users; this migration builds the app schema on top of it).
-- =====================================================================

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm"; -- for fuzzy duplicate-suggestion search

-- ---------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------
create type user_role as enum ('student', 'committee', 'admin');
create type meal_type as enum ('breakfast', 'lunch', 'snacks', 'dinner');
create type suggestion_category as enum (
  'food_breakfast', 'food_lunch', 'food_dinner', 'food_snacks',
  'facilities_cleanliness', 'facilities_staff', 'facilities_infrastructure',
  'facilities_water', 'other'
);
create type suggestion_status as enum (
  'pending', 'under_review', 'accepted', 'rejected', 'implemented'
);
create type issue_severity as enum ('low', 'medium', 'high', 'critical');
create type issue_status as enum (
  'reported', 'verified', 'committee_reviewing',
  'vendor_contacted', 'fix_in_progress', 'completed', 'rejected'
);
create type vote_type as enum ('up', 'down');
create type notification_type as enum (
  'suggestion_accepted', 'suggestion_rejected', 'suggestion_implemented',
  'issue_status_changed', 'announcement', 'poll_ending_soon',
  'special_menu', 'comment_reply', 'mention', 'vote_milestone', 'badge_earned'
);

-- ---------------------------------------------------------------------
-- USERS  (extends auth.users)
-- ---------------------------------------------------------------------
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text not null,
  roll_number text unique not null,
  hostel text,
  year smallint check (year between 1 and 6),
  branch text,
  avatar_url text,
  role user_role not null default 'student',
  is_banned boolean not null default false,
  points integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_users_role on public.users(role);
create index idx_users_roll on public.users(roll_number);

-- ---------------------------------------------------------------------
-- CATEGORIES (admin-editable taxonomy, separate from the enum so new
-- categories can be added without a migration)
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  kind text not null check (kind in ('suggestion', 'issue')),
  color text not null default '#2563EB',
  icon text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- MENU
-- ---------------------------------------------------------------------
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  photo_url text,
  nutrition jsonb, -- { calories, protein, carbs, fat }
  is_special boolean not null default false,
  tags text[] default '{}',
  created_at timestamptz not null default now()
);

create table public.menu_days (
  id uuid primary key default gen_random_uuid(),
  menu_date date not null,
  meal meal_type not null,
  is_available boolean not null default true,
  is_festival boolean not null default false,
  qr_token uuid not null default gen_random_uuid(), -- printed on physical QR code
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  unique (menu_date, meal)
);
create index idx_menu_days_date on public.menu_days(menu_date);
create unique index idx_menu_days_qr on public.menu_days(qr_token);

create table public.menu_day_items (
  menu_day_id uuid references public.menu_days(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete cascade,
  primary key (menu_day_id, menu_item_id)
);

create table public.favorites (
  user_id uuid references public.users(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, menu_item_id)
);

-- ---------------------------------------------------------------------
-- RATINGS  (one rating per student per meal per day)
-- ---------------------------------------------------------------------
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  menu_day_id uuid not null references public.menu_days(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (user_id, menu_day_id)
);
create index idx_ratings_menu_day on public.ratings(menu_day_id);

-- Tracks which student scanned which meal's QR (gate for "who can rate")
create table public.meal_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  menu_day_id uuid not null references public.menu_days(id) on delete cascade,
  scanned_at timestamptz not null default now(),
  unique (user_id, menu_day_id)
);

-- ---------------------------------------------------------------------
-- SUGGESTIONS
-- ---------------------------------------------------------------------
create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category suggestion_category not null default 'other',
  status suggestion_status not null default 'pending',
  created_by uuid not null references public.users(id) on delete cascade,
  upvote_count integer not null default 0,
  downvote_count integer not null default 0,
  comment_count integer not null default 0,
  is_pinned boolean not null default false,
  merged_into uuid references public.suggestions(id),
  implemented_at timestamptz,
  ai_sentiment text, -- 'positive' | 'neutral' | 'negative'
  ai_category_confidence numeric,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_suggestions_status on public.suggestions(status);
create index idx_suggestions_category on public.suggestions(category);
create index idx_suggestions_created_by on public.suggestions(created_by);
create index idx_suggestions_title_trgm on public.suggestions using gin (title gin_trgm_ops);
create index idx_suggestions_search on public.suggestions using gin (search_vector);

create or replace function public.suggestions_search_vector_update() returns trigger as $$
begin
  new.search_vector := to_tsvector('english', coalesce(new.title,'') || ' ' || coalesce(new.description,''));
  return new;
end;
$$ language plpgsql;

create trigger trg_suggestions_search
before insert or update on public.suggestions
for each row execute function public.suggestions_search_vector_update();

create table public.suggestion_votes (
  id uuid primary key default gen_random_uuid(),
  suggestion_id uuid not null references public.suggestions(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  vote vote_type not null,
  created_at timestamptz not null default now(),
  unique (suggestion_id, user_id) -- prevents duplicate voting; flip vote via update
);
create index idx_suggestion_votes_suggestion on public.suggestion_votes(suggestion_id);

create table public.bookmarks (
  user_id uuid references public.users(id) on delete cascade,
  suggestion_id uuid references public.suggestions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, suggestion_id)
);

-- ---------------------------------------------------------------------
-- ISSUES + TIMELINE
-- ---------------------------------------------------------------------
create table public.issues (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text not null,
  photo_url text,
  location text,
  meal meal_type,
  is_anonymous boolean not null default false,
  severity issue_severity not null default 'medium',
  status issue_status not null default 'reported',
  reported_by uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_issues_status on public.issues(status);
create index idx_issues_severity on public.issues(severity);
create index idx_issues_reported_by on public.issues(reported_by);

create table public.issue_timeline (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.issues(id) on delete cascade,
  status issue_status not null,
  note text,
  changed_by uuid references public.users(id),
  created_at timestamptz not null default now()
);
create index idx_issue_timeline_issue on public.issue_timeline(issue_id);

-- ---------------------------------------------------------------------
-- COMMENTS  (polymorphic: attaches to a suggestion OR an issue)
-- ---------------------------------------------------------------------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  suggestion_id uuid references public.suggestions(id) on delete cascade,
  issue_id uuid references public.issues(id) on delete cascade,
  parent_comment_id uuid references public.comments(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  content text not null,
  is_pinned boolean not null default false,
  like_count integer not null default 0,
  mentioned_user_ids uuid[] default '{}',
  created_at timestamptz not null default now(),
  check (
    (suggestion_id is not null and issue_id is null) or
    (suggestion_id is null and issue_id is not null)
  )
);
create index idx_comments_suggestion on public.comments(suggestion_id);
create index idx_comments_issue on public.comments(issue_id);

create table public.comment_likes (
  comment_id uuid references public.comments(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

-- ---------------------------------------------------------------------
-- ANNOUNCEMENTS
-- ---------------------------------------------------------------------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  is_highlighted boolean not null default false,
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- POLLS
-- ---------------------------------------------------------------------
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  options text[] not null, -- ['Butter Paneer','Pav Bhaji',...]
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default now()
);

create table public.poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  option_index smallint not null,
  created_at timestamptz not null default now(),
  unique (poll_id, user_id) -- one vote per student
);

-- ---------------------------------------------------------------------
-- NOTIFICATIONS
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type notification_type not null,
  title text not null,
  body text,
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index idx_notifications_user on public.notifications(user_id, is_read);

-- ---------------------------------------------------------------------
-- ACHIEVEMENTS / BADGES
-- ---------------------------------------------------------------------
create table public.badges (
  id uuid primary key default gen_random_uuid(),
  code text unique not null, -- 'first_suggestion','top_contributor',...
  name text not null,
  description text,
  icon text
);

create table public.user_badges (
  user_id uuid references public.users(id) on delete cascade,
  badge_id uuid references public.badges(id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

-- ---------------------------------------------------------------------
-- ATTACHMENTS  (generic file references, e.g. multiple issue photos)
-- ---------------------------------------------------------------------
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null check (owner_type in ('issue', 'suggestion', 'menu_item')),
  owner_id uuid not null,
  storage_path text not null,
  uploaded_by uuid references public.users(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- ADMIN LOGS  (audit trail for committee/admin actions)
-- ---------------------------------------------------------------------
create table public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id),
  action text not null, -- e.g. 'issue.status_changed', 'suggestion.merged', 'user.banned'
  target_table text,
  target_id uuid,
  meta jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- TRIGGERS: keep vote/comment counters in sync
-- ---------------------------------------------------------------------
create or replace function public.recalc_suggestion_votes() returns trigger as $$
begin
  update public.suggestions s set
    upvote_count = (select count(*) from public.suggestion_votes v where v.suggestion_id = s.id and v.vote = 'up'),
    downvote_count = (select count(*) from public.suggestion_votes v where v.suggestion_id = s.id and v.vote = 'down')
  where s.id = coalesce(new.suggestion_id, old.suggestion_id);
  return null;
end;
$$ language plpgsql;

create trigger trg_suggestion_votes_ins after insert or update or delete
on public.suggestion_votes for each row execute function public.recalc_suggestion_votes();

create or replace function public.recalc_comment_count() returns trigger as $$
begin
  if new.suggestion_id is not null then
    update public.suggestions set comment_count = comment_count + 1 where id = new.suggestion_id;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_comments_count after insert
on public.comments for each row execute function public.recalc_comment_count();

create or replace function public.touch_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_suggestions_touch before update on public.suggestions
for each row execute function public.touch_updated_at();
create trigger trg_issues_touch before update on public.issues
for each row execute function public.touch_updated_at();
create trigger trg_users_touch before update on public.users
for each row execute function public.touch_updated_at();

-- Auto-append a timeline row whenever an issue's status changes
create or replace function public.issue_status_change_log() returns trigger as $$
begin
  if (tg_op = 'INSERT') or (new.status is distinct from old.status) then
    insert into public.issue_timeline (issue_id, status, changed_by)
    values (new.id, new.status, new.reported_by);
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_issue_status_log after insert or update of status
on public.issues for each row execute function public.issue_status_change_log();
