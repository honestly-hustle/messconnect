-- =====================================================================
-- MessConnect — Comment like counter
-- =====================================================================

create or replace function public.recalc_comment_likes() returns trigger as $$
begin
  update public.comments c set
    like_count = (select count(*) from public.comment_likes l where l.comment_id = c.id)
  where c.id = coalesce(new.comment_id, old.comment_id);
  return null;
end;
$$ language plpgsql;

create trigger trg_comment_likes
after insert or delete on public.comment_likes
for each row execute function public.recalc_comment_likes();
