-- =====================================================================
-- MessConnect — Leaderboard view
-- =====================================================================
-- Scores students on: accepted/implemented suggestions, resolved issue
-- reports, comment activity, and upvotes received on their suggestions
-- (community validation — deliberately NOT votes they cast themselves,
-- so the score can't be gamed by mass-upvoting your own stuff via alts).
-- =====================================================================

create or replace view public.leaderboard
with (security_invoker = true) as
with suggestion_stats as (
  select
    created_by as user_id,
    count(*) filter (where status in ('accepted', 'implemented')) as accepted_suggestions,
    count(*) filter (where status = 'implemented') as implemented_suggestions,
    coalesce(sum(upvote_count), 0) as upvotes_received
  from public.suggestions
  group by created_by
),
comment_stats as (
  select user_id, count(*) as comments_count
  from public.comments
  group by user_id
),
issue_stats as (
  select reported_by as user_id, count(*) filter (where status = 'completed') as resolved_issues
  from public.issues
  group by reported_by
)
select
  u.id,
  u.name,
  u.avatar_url,
  u.hostel,
  u.branch,
  coalesce(ss.accepted_suggestions, 0) as accepted_suggestions,
  coalesce(ss.implemented_suggestions, 0) as implemented_suggestions,
  coalesce(ss.upvotes_received, 0) as upvotes_received,
  coalesce(cs.comments_count, 0) as comments_count,
  coalesce(iss.resolved_issues, 0) as resolved_issues,
  (
    coalesce(ss.accepted_suggestions, 0) * 10
    + coalesce(ss.implemented_suggestions, 0) * 15
    + coalesce(iss.resolved_issues, 0) * 5
    + coalesce(cs.comments_count, 0) * 1
    + coalesce(ss.upvotes_received, 0) * 1
  ) as score
from public.users u
left join suggestion_stats ss on ss.user_id = u.id
left join comment_stats cs on cs.user_id = u.id
left join issue_stats iss on iss.user_id = u.id
where u.role = 'student' and u.is_banned = false;

grant select on public.leaderboard to authenticated, anon;
