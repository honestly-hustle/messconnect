-- =====================================================================
-- MessConnect — Enable Realtime on notifications
-- =====================================================================
-- Supabase only streams postgres_changes for tables explicitly added to
-- the `supabase_realtime` publication. Without this, useNotifications'
-- realtime subscription silently receives nothing.
-- =====================================================================

alter publication supabase_realtime add table public.notifications;
