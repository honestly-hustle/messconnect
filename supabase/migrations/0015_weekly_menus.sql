-- One uploaded file (PDF, photo or Word) is the menu for a whole week.
-- Safe to run more than once.

create table if not exists public.weekly_menus (
  id uuid primary key default gen_random_uuid(),
  week_start date not null check (extract(isodow from week_start) = 1),
  venue_id uuid not null references public.venues(id) on delete cascade,
  file_path text not null,
  file_name text not null check (char_length(file_name) between 1 and 200),
  -- Page images shown in the app. Empty for Word files, which can only be opened.
  pages text[] not null default '{}',
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (week_start, venue_id)
);

alter table public.weekly_menus enable row level security;
revoke all on public.weekly_menus from anon, authenticated;
grant select on public.weekly_menus to authenticated;
drop policy if exists member_read on public.weekly_menus;
create policy member_read on public.weekly_menus for select to authenticated using ((select public.is_member()));

-- Publishing also creates the week's meals: ratings and QR codes hang off menu_days.
create or replace function public.admin_save_week_menu(
  p_week_start date, p_file_path text, p_file_name text, p_pages text[], p_venue_ids uuid[]
) returns void as $$
declare v_path text;
begin
  perform public.require_staff();
  if coalesce(cardinality(p_venue_ids), 0) = 0 then raise exception 'Pick at least one venue.'; end if;
  if extract(isodow from p_week_start) <> 1 then raise exception 'A menu week starts on a Monday.'; end if;
  if coalesce(cardinality(p_pages), 0) > 12 then raise exception 'That menu has too many pages.'; end if;
  foreach v_path in array array_append(coalesce(p_pages, '{}'), p_file_path) loop
    if v_path is null or v_path !~ '^[0-9a-f-]{36}\.(pdf|jpg|doc|docx)$' then raise exception 'That file could not be saved.'; end if;
  end loop;

  insert into public.weekly_menus (week_start, venue_id, file_path, file_name, pages, created_by)
  select distinct p_week_start, v, p_file_path, left(p_file_name, 200), coalesce(p_pages, '{}'), auth.uid() from unnest(p_venue_ids) v
  on conflict (week_start, venue_id) do update set
    file_path = excluded.file_path, file_name = excluded.file_name, pages = excluded.pages,
    created_by = excluded.created_by, created_at = now();

  insert into public.menu_days (menu_date, meal, venue_id, created_by)
  select p_week_start + d, m, v, auth.uid()
  from generate_series(0, 6) d, unnest(enum_range(null::public.meal_type)) m, (select distinct unnest(p_venue_ids) v) x
  on conflict (menu_date, meal, venue_id) do nothing;
end;
$$ language plpgsql security definer set search_path = '';

-- Removes the file from the app. Meals that already have dishes, check-ins or ratings are kept.
create or replace function public.admin_delete_week_menu(p_ids uuid[]) returns void as $$
begin
  perform public.require_staff();
  delete from public.menu_days d using public.weekly_menus w
  where w.id = any (p_ids) and d.venue_id = w.venue_id and d.menu_date between w.week_start and w.week_start + 6
    and not exists (select 1 from public.menu_day_items i where i.menu_day_id = d.id)
    and not exists (select 1 from public.meal_scans s where s.menu_day_id = d.id)
    and not exists (select 1 from public.ratings r where r.menu_day_id = d.id);
  delete from public.weekly_menus where id = any (p_ids);
end;
$$ language plpgsql security definer set search_path = '';

revoke execute on function public.admin_save_week_menu(date, text, text, text[], uuid[]), public.admin_delete_week_menu(uuid[]) from public, anon;
grant execute on function public.admin_save_week_menu(date, text, text, text[], uuid[]), public.admin_delete_week_menu(uuid[]) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menus', 'menus', true, 15728640, array['application/pdf', 'image/jpeg', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "menus_staff_insert" on storage.objects;
create policy "menus_staff_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'menus' and (select public.is_staff()));
