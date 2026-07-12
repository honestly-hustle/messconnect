-- =====================================================================
-- MessConnect — Vendors and Venues
-- =====================================================================
-- Vendors: the 3 outside catering/supply vendors students may want to
-- direct a suggestion or complaint at. Optional on both tables — not
-- every suggestion/issue is vendor-specific (e.g. "add more seating"
-- isn't anyone's fault).
--
-- Venues: the 4 physical dining locations. Same menu everywhere, so
-- venue lives on menu_days (which location served this meal instance)
-- and on issues (where the problem happened) so admin can break down
-- activity by location. Suggestions can optionally reference a venue
-- too (e.g. "Venue 3 needs more fans") but it's not required.
-- =====================================================================

create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.suggestions add column vendor_id uuid references public.vendors(id);
alter table public.suggestions add column venue_id uuid references public.venues(id);
alter table public.issues add column vendor_id uuid references public.vendors(id);
alter table public.issues add column venue_id uuid references public.venues(id);
alter table public.menu_days add column venue_id uuid references public.venues(id);

create index idx_suggestions_vendor on public.suggestions(vendor_id);
create index idx_suggestions_venue on public.suggestions(venue_id);
create index idx_issues_vendor on public.issues(vendor_id);
create index idx_issues_venue on public.issues(venue_id);
create index idx_menu_days_venue on public.menu_days(venue_id);

-- A given meal slot now exists once per venue per day, not once total.
alter table public.menu_days drop constraint menu_days_menu_date_meal_key;
alter table public.menu_days add constraint menu_days_menu_date_meal_venue_key unique (menu_date, meal, venue_id);

-- ---------------------------------------------------------------------
-- RLS: read for everyone, write for staff only
-- ---------------------------------------------------------------------
alter table public.vendors enable row level security;
alter table public.venues enable row level security;

create policy "vendors_read_all" on public.vendors for select using (true);
create policy "vendors_write_staff" on public.vendors for all using (public.is_staff());

create policy "venues_read_all" on public.venues for select using (true);
create policy "venues_write_staff" on public.venues for all using (public.is_staff());

-- ---------------------------------------------------------------------
-- Seed starting data — rename these to your real vendor/venue names
-- from Admin → Settings once the app is running (no SQL needed after this).
-- ---------------------------------------------------------------------
insert into public.vendors (name) values ('Vendor 1'), ('Vendor 2'), ('Vendor 3');
insert into public.venues (name) values ('Venue 1'), ('Venue 2'), ('Venue 3'), ('Venue 4');
