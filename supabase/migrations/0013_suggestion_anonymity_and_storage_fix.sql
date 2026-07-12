-- =====================================================================
-- MessConnect — Suggestion anonymity + Storage upload fix
-- =====================================================================
-- Anonymity moves from issues to suggestions (per committee feedback):
-- students can now post a suggestion anonymously; issue reports no
-- longer expose that option in the UI (see app code — the `is_anonymous`
-- column stays on `issues` for historical rows, it's just not settable
-- from the report form anymore).
-- =====================================================================

alter table public.suggestions add column is_anonymous boolean not null default false;

-- ---------------------------------------------------------------------
-- Storage policies for the `issue-photos` bucket
-- ---------------------------------------------------------------------
-- Root cause of "image upload isn't working": marking a bucket "Public"
-- in the Supabase dashboard only grants public READ access. It does NOT
-- grant authenticated users permission to INSERT (upload) objects — that
-- still requires explicit Row Level Security policies on storage.objects,
-- which were never created. Every upload attempt was being silently
-- rejected by RLS. This adds the three policies actually needed:
-- read (public), insert (own folder only), delete (own folder only —
-- needed for the "remove/replace before submitting" flow).
--
-- The app uploads to a path shaped like `${userId}/${filename}` (see
-- uploadIssuePhoto in src/hooks/useIssues.ts), so `(storage.foldername(name))[1]`
-- — the first path segment — is always the uploader's own user id.
-- =====================================================================

create policy "issue_photos_read_all"
on storage.objects for select
using (bucket_id = 'issue-photos');

create policy "issue_photos_insert_own"
on storage.objects for insert
with check (bucket_id = 'issue-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "issue_photos_delete_own"
on storage.objects for delete
using (bucket_id = 'issue-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- Missing delete policy for issues
-- ---------------------------------------------------------------------
-- There was no DELETE policy on public.issues at all — students could
-- never delete their own report, and even staff deletes would have been
-- silently blocked by RLS. Mirrors the existing update policy: an owner
-- can delete while it's still freshly "reported" (before the committee
-- has started acting on it); staff can delete anytime.
create policy "issues_delete_own_open_or_staff" on public.issues
  for delete using ((auth.uid() = reported_by and status = 'reported') or public.is_staff());
