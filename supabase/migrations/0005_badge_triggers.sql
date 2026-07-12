-- =====================================================================
-- MessConnect — Automatic badge awarding
-- =====================================================================
-- Milestone badges are granted by triggers on the events that earn them.
-- "Top Contributor" is relative (top 10 by leaderboard score) rather than
-- a fixed threshold, so it's handled by a callable function instead of a
-- row-level trigger — see award_top_contributors() at the bottom, meant
-- to run on a monthly schedule via pg_cron (or a scheduled Edge Function
-- if pg_cron isn't available on your Supabase plan).
-- =====================================================================

create or replace function public.award_badge(p_user_id uuid, p_badge_code text) returns void as $$
declare
  v_badge_id uuid;
  v_already_has boolean;
begin
  select id into v_badge_id from public.badges where code = p_badge_code;
  if v_badge_id is null then
    return; -- badge not seeded, nothing to do
  end if;

  select exists(select 1 from public.user_badges where user_id = p_user_id and badge_id = v_badge_id) into v_already_has;
  if v_already_has then
    return;
  end if;

  insert into public.user_badges (user_id, badge_id) values (p_user_id, v_badge_id);

  insert into public.notifications (user_id, type, title, body)
  select p_user_id, 'badge_earned', 'New badge unlocked: ' || b.name, b.description
  from public.badges b where b.id = v_badge_id;
end;
$$ language plpgsql security definer;

-- ---------------------------------------------------------------------
-- First Suggestion
-- ---------------------------------------------------------------------
create or replace function public.trg_award_first_suggestion() returns trigger as $$
begin
  perform public.award_badge(new.created_by, 'first_suggestion');
  return new;
end;
$$ language plpgsql;

create trigger award_first_suggestion
after insert on public.suggestions
for each row execute function public.trg_award_first_suggestion();

-- ---------------------------------------------------------------------
-- Implemented Suggestion
-- ---------------------------------------------------------------------
create or replace function public.trg_award_implemented_suggestion() returns trigger as $$
begin
  if new.status = 'implemented' and (old.status is distinct from new.status) then
    perform public.award_badge(new.created_by, 'implemented_suggestion');
  end if;
  return new;
end;
$$ language plpgsql;

create trigger award_implemented_suggestion
after update of status on public.suggestions
for each row execute function public.trg_award_implemented_suggestion();

-- ---------------------------------------------------------------------
-- 50 Ratings
-- ---------------------------------------------------------------------
create or replace function public.trg_award_fifty_ratings() returns trigger as $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.ratings where user_id = new.user_id;
  if v_count >= 50 then
    perform public.award_badge(new.user_id, 'fifty_ratings');
  end if;
  return new;
end;
$$ language plpgsql;

create trigger award_fifty_ratings
after insert on public.ratings
for each row execute function public.trg_award_fifty_ratings();

-- ---------------------------------------------------------------------
-- 100 Votes (cast, not received — this badge rewards participation)
-- ---------------------------------------------------------------------
create or replace function public.trg_award_hundred_votes() returns trigger as $$
declare
  v_count integer;
begin
  select count(*) into v_count from public.suggestion_votes where user_id = new.user_id;
  if v_count >= 100 then
    perform public.award_badge(new.user_id, 'hundred_votes');
  end if;
  return new;
end;
$$ language plpgsql;

create trigger award_hundred_votes
after insert on public.suggestion_votes
for each row execute function public.trg_award_hundred_votes();

-- ---------------------------------------------------------------------
-- Helpful Reporter (10 of your reported issues reached "completed")
-- ---------------------------------------------------------------------
create or replace function public.trg_award_helpful_reporter() returns trigger as $$
declare
  v_count integer;
begin
  if new.status = 'completed' and (old.status is distinct from new.status) then
    select count(*) into v_count from public.issues where reported_by = new.reported_by and status = 'completed';
    if v_count >= 10 then
      perform public.award_badge(new.reported_by, 'helpful_reporter');
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger award_helpful_reporter
after update of status on public.issues
for each row execute function public.trg_award_helpful_reporter();

-- ---------------------------------------------------------------------
-- Top Contributor — top 10 by leaderboard score, re-evaluated periodically
-- ---------------------------------------------------------------------
create or replace function public.award_top_contributors() returns void as $$
declare
  r record;
begin
  for r in (select id from public.leaderboard order by score desc limit 10)
  loop
    perform public.award_badge(r.id, 'top_contributor');
  end loop;
end;
$$ language plpgsql security definer;

-- Uncomment if pg_cron is enabled on your Supabase project
-- (Database → Extensions → pg_cron), to run on the 1st of every month:
--
-- select cron.schedule(
--   'award-top-contributors-monthly',
--   '0 0 1 * *',
--   $$ select public.award_top_contributors(); $$
-- );
--
-- Otherwise, call `select public.award_top_contributors();` manually from
-- the SQL editor, or wire it to a scheduled Supabase Edge Function.
