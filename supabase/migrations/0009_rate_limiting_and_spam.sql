-- =====================================================================
-- MessConnect — Rate limiting, banned-user enforcement, spam heuristics
-- =====================================================================
-- Called out in the original spec's Security section but never actually
-- implemented in earlier phases. This closes that gap at the database
-- layer (not just the UI), so it holds even if someone bypasses the app
-- and hits the API directly.
--
-- Design notes:
-- - Limits are enforced with BEFORE INSERT triggers that raise a plain
--   RAISE EXCEPTION with a human-readable message. Supabase/PostgREST
--   surfaces that text verbatim as error.message on the client, so the
--   existing toast.error(e.message ?? ...) handlers throughout the app
--   already display it correctly — no frontend changes needed.
-- - Banned users are blocked from every write path here, not just hidden
--   in the UI, closing a gap where RLS allowed a banned user to keep
--   inserting suggestions/issues/comments/votes as long as they still
--   owned the row (is_banned was never checked on write, only enforced
--   on their own profile updates in 0002).
-- =====================================================================

create or replace function public.is_current_user_banned() returns boolean as $$
  select coalesce((select is_banned from public.users where id = auth.uid()), false);
$$ language sql stable security definer;

create or replace function public.block_if_banned() returns trigger as $$
begin
  if public.is_current_user_banned() then
    raise exception 'Your account has been suspended by the mess committee.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger block_banned_suggestions before insert on public.suggestions for each row execute function public.block_if_banned();
create trigger block_banned_issues before insert on public.issues for each row execute function public.block_if_banned();
create trigger block_banned_comments before insert on public.comments for each row execute function public.block_if_banned();
create trigger block_banned_votes before insert on public.suggestion_votes for each row execute function public.block_if_banned();
create trigger block_banned_poll_votes before insert on public.poll_votes for each row execute function public.block_if_banned();
create trigger block_banned_ratings before insert on public.ratings for each row execute function public.block_if_banned();

-- ---------------------------------------------------------------------
-- Rate limits (rolling 1-hour windows, generous enough not to bother a
-- genuine student but tight enough to blunt a scripted flood)
-- ---------------------------------------------------------------------
create or replace function public.trg_rate_limit_suggestions() returns trigger as $$
declare v_count integer;
begin
  select count(*) into v_count from public.suggestions where created_by = new.created_by and created_at > now() - interval '1 hour';
  if v_count >= 5 then
    raise exception 'You''ve posted 5 suggestions in the last hour. Please wait a bit before posting more.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger rate_limit_suggestions before insert on public.suggestions for each row execute function public.trg_rate_limit_suggestions();

create or replace function public.trg_rate_limit_issues() returns trigger as $$
declare v_count integer;
begin
  select count(*) into v_count from public.issues where reported_by = new.reported_by and created_at > now() - interval '1 hour';
  if v_count >= 10 then
    raise exception 'You''ve reported 10 issues in the last hour. Please wait a bit before reporting more.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger rate_limit_issues before insert on public.issues for each row execute function public.trg_rate_limit_issues();

create or replace function public.trg_rate_limit_comments() returns trigger as $$
declare v_count integer;
begin
  select count(*) into v_count from public.comments where user_id = new.user_id and created_at > now() - interval '1 hour';
  if v_count >= 30 then
    raise exception 'You''re commenting too quickly. Please slow down a little.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger rate_limit_comments before insert on public.comments for each row execute function public.trg_rate_limit_comments();

create or replace function public.trg_rate_limit_votes() returns trigger as $$
declare v_count integer;
begin
  select count(*) into v_count from public.suggestion_votes where user_id = new.user_id and created_at > now() - interval '1 hour';
  if v_count >= 200 then
    raise exception 'Unusual voting activity detected. Please try again later.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger rate_limit_votes before insert on public.suggestion_votes for each row execute function public.trg_rate_limit_votes();

-- ---------------------------------------------------------------------
-- Basic spam heuristics
-- ---------------------------------------------------------------------
-- Rejects near-empty submissions, keyboard-mash/repeated-character spam
-- (e.g. "aaaaaaaaaa" or "!!!!!!!!!!"), and accidental double-submits
-- (identical title from the same student within 2 minutes — the classic
-- symptom of an impatient double-click, not malicious intent, so this
-- is a friendly guard rather than a moderation action).
create or replace function public.trg_reject_spammy_suggestion() returns trigger as $$
declare v_recent_duplicate boolean;
begin
  if length(trim(new.title)) < 3 then
    raise exception 'Please write a more descriptive title.';
  end if;

  if new.title ~* '^(.)\1{4,}$' then
    raise exception 'That title doesn''t look like a real suggestion — please rephrase it.';
  end if;

  select exists(
    select 1 from public.suggestions
    where created_by = new.created_by
      and title = new.title
      and created_at > now() - interval '2 minutes'
  ) into v_recent_duplicate;
  if v_recent_duplicate then
    raise exception 'You just posted this — check your suggestions list before posting again.';
  end if;

  return new;
end;
$$ language plpgsql;

create trigger reject_spammy_suggestion before insert on public.suggestions for each row execute function public.trg_reject_spammy_suggestion();

create or replace function public.trg_reject_spammy_issue() returns trigger as $$
begin
  if length(trim(new.title)) < 3 then
    raise exception 'Please write a more descriptive title.';
  end if;
  if new.title ~* '^(.)\1{4,}$' then
    raise exception 'That title doesn''t look like a real report — please rephrase it.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger reject_spammy_issue before insert on public.issues for each row execute function public.trg_reject_spammy_issue();
