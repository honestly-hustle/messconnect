-- =====================================================================
-- MessConnect — Seed Data (dev/demo only, safe to skip in production)
-- =====================================================================

insert into public.categories (name, kind, color, icon) values
  ('Breakfast', 'suggestion', '#F59E0B', 'coffee'),
  ('Lunch', 'suggestion', '#22C55E', 'utensils'),
  ('Dinner', 'suggestion', '#2563EB', 'moon'),
  ('Snacks', 'suggestion', '#F59E0B', 'cookie'),
  ('Cleanliness', 'suggestion', '#22C55E', 'sparkles'),
  ('Staff', 'suggestion', '#2563EB', 'users'),
  ('Infrastructure', 'suggestion', '#EF4444', 'hammer'),
  ('Water', 'suggestion', '#2563EB', 'droplet'),
  ('Other', 'suggestion', '#6B7280', 'more-horizontal'),
  ('Dirty Tables', 'issue', '#EF4444', 'alert-triangle'),
  ('Cold Food', 'issue', '#EF4444', 'thermometer'),
  ('No Water', 'issue', '#EF4444', 'droplet-off'),
  ('Broken AC', 'issue', '#EF4444', 'wind'),
  ('Missing Spoons', 'issue', '#F59E0B', 'utensils'),
  ('Low Quantity', 'issue', '#F59E0B', 'scale'),
  ('Bad Taste', 'issue', '#F59E0B', 'frown'),
  ('Long Queues', 'issue', '#F59E0B', 'clock'),
  ('Broken QR', 'issue', '#EF4444', 'qr-code');

insert into public.badges (code, name, description, icon) values
  ('first_suggestion', 'First Suggestion', 'Submitted your first suggestion', 'lightbulb'),
  ('top_contributor', 'Top Contributor', 'One of the top 10 contributors this month', 'trophy'),
  ('hundred_votes', '100 Votes', 'Cast 100 votes on suggestions', 'thumbs-up'),
  ('fifty_ratings', '50 Ratings', 'Rated 50 meals', 'star'),
  ('helpful_reporter', 'Helpful Reporter', 'Reported 10 verified issues', 'shield-check'),
  ('implemented_suggestion', 'Idea Implemented', 'Had a suggestion implemented by the committee', 'check-circle');

insert into public.menu_items (name, description, is_special, tags) values
  ('Pav Bhaji', 'Spiced mashed vegetable curry with buttered pav', false, array['vegetarian']),
  ('Butter Paneer', 'Paneer in a rich tomato-butter gravy', false, array['vegetarian']),
  ('Chole Bhature', 'Spiced chickpeas with fried bread', false, array['vegetarian']),
  ('Rajma Chawal', 'Kidney bean curry with steamed rice', false, array['vegetarian']),
  ('Veg Fried Rice', 'Wok-tossed rice with mixed vegetables', false, array['vegetarian']),
  ('Masala Dosa', 'Crisp rice crepe with spiced potato filling', false, array['vegetarian', 'south-indian']);

-- Example current-week menu (adjust dates for local testing)
insert into public.menu_days (menu_date, meal) values
  (current_date, 'breakfast'),
  (current_date, 'lunch'),
  (current_date, 'snacks'),
  (current_date, 'dinner');
