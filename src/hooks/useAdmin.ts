import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { ISSUE_COLUMNS } from '@/hooks/useIssues';
import { toMenuDay } from '@/hooks/useMeals';
import { withResults } from '@/hooks/usePolls';
import { SUGGESTION_COLUMNS } from '@/hooks/useSuggestions';
import { showError } from '@/lib/toast';
import type {
  Announcement, AppUser, Issue, IssueSeverity, IssueStatus, MealType, MenuItem, Poll, Suggestion, SuggestionStatus, UserRole,
} from '@/types';
import toast from 'react-hot-toast';

async function logAdminAction(actorId: string, action: string, targetTable: string, targetId: string, meta?: object) {
  await supabase.from('admin_logs').insert({ actor_id: actorId, action, target_table: targetTable, target_id: targetId, meta: meta ?? {} });
}

// ---------------------------------------------------------------------
// Overview stats (added up in the database: the API returns at most 1000 rows)
// ---------------------------------------------------------------------
export interface AdminOverview {
  openIssues: number;
  resolvedIssues: number;
  pendingSuggestions: number;
  totalStudents: number;
  avgRating: number | null;
  trend: { date: string; avgRating: number; count: number }[];
  dishes: { name: string; avgRating: number; count: number }[];
}

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_overview');
      if (error) throw error;
      return data as AdminOverview;
    },
  });
}

export interface MealFeedback {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  menu_days: { meal: MealType; menu_date: string; venue: { name: string } | null } | null;
}

export function useMealFeedback() {
  return useQuery({
    queryKey: ['admin', 'meal-feedback'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('id, rating, comment, created_at, menu_days(meal, menu_date, venue:venues(name))')
        .not('comment', 'is', null)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as unknown as MealFeedback[];
    },
  });
}

/** Names behind suggestions or issues, for staff only. */
export function usePostAuthors(ids: string[]) {
  return useQuery({
    queryKey: ['admin', 'post-authors', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_post_authors', { p_ids: ids });
      if (error) throw error;
      const rows = data as { post_id: string; name: string; roll_number: string | null }[];
      return Object.fromEntries(rows.map((r) => [r.post_id, r]));
    },
  });
}

// ---------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------
export function useAdminUsers(search = '') {
  return useQuery({
    queryKey: ['admin', 'users', search],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_users', { p_search: search });
      if (error) throw error;
      return data as AppUser[];
    },
  });
}

export function useUpdateUserRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: UserRole }) => {
      const { error } = await supabase.rpc('admin_set_role', { p_user_id: userId, p_role: role });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Role updated'); qc.invalidateQueries({ queryKey: ['admin', 'users'] }); },
    onError: showError('Could not update role'),
  });
}

export function useToggleBanUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, banned }: { userId: string; banned: boolean }) => {
      const { error } = await supabase.rpc('admin_set_banned', { p_user_id: userId, p_banned: banned });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('User updated'); qc.invalidateQueries({ queryKey: ['admin', 'users'] }); },
    onError: showError('Could not update user'),
  });
}

// ---------------------------------------------------------------------
// Suggestion moderation
// ---------------------------------------------------------------------
export function useAdminSuggestions(status: SuggestionStatus | 'all' = 'all') {
  return useQuery({
    queryKey: ['admin', 'suggestions', status],
    queryFn: async () => {
      let query = supabase.from('suggestions').select(SUGGESTION_COLUMNS).order('created_at', { ascending: false });
      if (status !== 'all') query = query.eq('status', status);
      const { data, error } = await query.limit(100);
      if (error) throw error;
      return data as unknown as Suggestion[];
    },
  });
}

export function useUpdateSuggestionStatus() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: SuggestionStatus }) => {
      const patch: Record<string, unknown> = { status };
      patch.implemented_at = status === 'implemented' ? new Date().toISOString() : null;
      const { error } = await supabase.from('suggestions').update(patch).eq('id', id);
      if (error) throw error;
      await logAdminAction(session!.user.id, 'suggestion.status_changed', 'suggestions', id, { status });
    },
    onSuccess: () => { toast.success('Status updated'); qc.invalidateQueries({ queryKey: ['admin', 'suggestions'] }); qc.invalidateQueries({ queryKey: ['suggestions'] }); },
    onError: showError('Could not update status'),
  });
}

export function useTogglePinSuggestion() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, pinned }: { id: string; pinned: boolean }) => {
      const { error } = await supabase.from('suggestions').update({ is_pinned: pinned }).eq('id', id);
      if (error) throw error;
      await logAdminAction(session!.user.id, 'suggestion.pin_toggled', 'suggestions', id, { pinned });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'suggestions'] }); qc.invalidateQueries({ queryKey: ['suggestions'] }); },
    onError: showError('Could not pin suggestion'),
  });
}

/** Merges a duplicate into another suggestion: its votes move over and it leaves the board. */
export function useMergeSuggestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ duplicateId, targetId }: { duplicateId: string; targetId: string }) => {
      const { error } = await supabase.rpc('admin_merge_suggestion', { p_duplicate: duplicateId, p_target: targetId });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Suggestions merged'); qc.invalidateQueries({ queryKey: ['admin', 'suggestions'] }); qc.invalidateQueries({ queryKey: ['suggestions'] }); },
    onError: showError('Could not merge suggestions'),
  });
}

// ---------------------------------------------------------------------
// Issue status management
// ---------------------------------------------------------------------
export function useAdminIssues(status: IssueStatus | 'all' = 'all') {
  return useQuery({
    queryKey: ['admin', 'issues', status],
    queryFn: async () => {
      let query = supabase.from('issues').select(ISSUE_COLUMNS).order('created_at', { ascending: false });
      if (status !== 'all') query = query.eq('status', status);
      const { data, error } = await query.limit(100);
      if (error) throw error;
      return data as unknown as Issue[];
    },
  });
}

export function useUpdateIssueSeverity() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, severity }: { id: string; severity: IssueSeverity }) => {
      const { error } = await supabase.from('issues').update({ severity }).eq('id', id);
      if (error) throw error;
      await logAdminAction(session!.user.id, 'issue.severity_changed', 'issues', id, { severity });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'issues'] }); qc.invalidateQueries({ queryKey: ['issues'] }); },
    onError: showError('Could not update severity'),
  });
}

export function useUpdateIssueStatus() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: IssueStatus; note?: string }) => {
      const { error } = await supabase.from('issues').update({ status }).eq('id', id);
      if (error) throw error;
      // The DB trigger already inserts a base timeline row; attach the optional note as a follow-up row.
      if (note?.trim()) {
        const { error: noteError } = await supabase.from('issue_timeline').insert({ issue_id: id, status, note: note.trim(), changed_by: session!.user.id });
        if (noteError) throw noteError;
      }
      await logAdminAction(session!.user.id, 'issue.status_changed', 'issues', id, { status });
    },
    onSuccess: () => {
      toast.success('Issue status updated');
      qc.invalidateQueries({ queryKey: ['admin'] });
      qc.invalidateQueries({ queryKey: ['issues'] });
      qc.invalidateQueries({ queryKey: ['issue'] });
      qc.invalidateQueries({ queryKey: ['issue-timeline'] });
    },
    onError: showError('Could not update issue'),
  });
}

// ---------------------------------------------------------------------
// Menu management
// ---------------------------------------------------------------------
export function useAdminMenuItems() {
  return useQuery({
    queryKey: ['admin', 'menu-items'],
    queryFn: async () => {
      const { data, error } = await supabase.from('menu_items').select('*').order('name');
      if (error) throw error;
      return data as MenuItem[];
    },
  });
}

export function useCreateMenuItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; description: string; is_special: boolean }) => {
      const { error } = await supabase.from('menu_items').insert(input);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Dish added'); qc.invalidateQueries({ queryKey: ['admin', 'menu-items'] }); },
    onError: showError('Could not add dish'),
  });
}

export function useDeleteMenuItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('menu_items').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Dish removed'); qc.invalidateQueries({ queryKey: ['admin'] }); qc.invalidateQueries({ queryKey: ['menu'] }); },
    onError: showError('Could not remove dish'),
  });
}

export function useSaveMenu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { date: string; meal: MealType; itemIds: string[]; isFestival: boolean; venueIds: string[] }) => {
      const { error } = await supabase.rpc('admin_save_menu', {
        p_date: input.date, p_meal: input.meal, p_item_ids: input.itemIds, p_is_festival: input.isFestival, p_venue_ids: input.venueIds,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Menu saved'); qc.invalidateQueries({ queryKey: ['menu'] }); qc.invalidateQueries({ queryKey: ['admin', 'menu-days'] }); },
    onError: showError('Could not save menu'),
  });
}

export function useDeleteMenuDays() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.from('menu_days').delete().in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Menu removed'); qc.invalidateQueries({ queryKey: ['menu'] }); qc.invalidateQueries({ queryKey: ['admin', 'menu-days'] }); },
    onError: showError('Could not remove menu'),
  });
}

export function useAdminMenuDays(fromDate: string) {
  return useQuery({
    queryKey: ['admin', 'menu-days', fromDate],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('menu_days')
        .select('*, venue:venues(id, name), menu_day_items(menu_items(*))')
        .gte('menu_date', fromDate)
        .order('menu_date', { ascending: true })
        .order('meal', { ascending: true });
      if (error) throw error;
      return data.map(toMenuDay);
    },
  });
}

// ---------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------
export function useAdminAnnouncements() {
  return useQuery({
    queryKey: ['admin', 'announcements'],
    queryFn: async () => {
      const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data as Announcement[];
    },
  });
}

export function useCreateAnnouncement() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; body: string; is_highlighted: boolean; event_date?: string | null; starts_at?: string; ends_at?: string | null }) => {
      // Students are notified by a database trigger.
      const { error } = await supabase.from('announcements').insert({
        title: input.title,
        body: input.body,
        is_highlighted: input.is_highlighted,
        event_date: input.event_date || null,
        starts_at: input.starts_at || new Date().toISOString(),
        ends_at: input.ends_at || null,
        created_by: session!.user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Announcement published'); qc.invalidateQueries({ queryKey: ['admin', 'announcements'] }); qc.invalidateQueries({ queryKey: ['announcements'] }); },
    onError: showError('Could not publish announcement'),
  });
}

export function useDeleteAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('announcements').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Announcement deleted'); qc.invalidateQueries({ queryKey: ['admin', 'announcements'] }); qc.invalidateQueries({ queryKey: ['announcements'] }); },
    onError: showError('Could not delete announcement'),
  });
}

// ---------------------------------------------------------------------
// Polls
// ---------------------------------------------------------------------
export function useAdminPolls() {
  return useQuery({
    queryKey: ['admin', 'polls'],
    queryFn: async () => {
      const { data, error } = await supabase.from('polls').select('*').order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      return withResults(data as Poll[]);
    },
  });
}

export function useCreatePoll() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { question: string; options: string[]; endsAt: string }) => {
      const { error } = await supabase.from('polls').insert({
        question: input.question,
        options: input.options,
        ends_at: input.endsAt,
        created_by: session!.user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Poll created'); qc.invalidateQueries({ queryKey: ['admin', 'polls'] }); qc.invalidateQueries({ queryKey: ['polls'] }); },
    onError: showError('Could not create poll'),
  });
}

export function useDeletePoll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('polls').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Poll deleted'); qc.invalidateQueries({ queryKey: ['admin', 'polls'] }); qc.invalidateQueries({ queryKey: ['polls'] }); },
    onError: showError('Could not delete poll'),
  });
}

// ---------------------------------------------------------------------
// Weekly AI reports
// ---------------------------------------------------------------------
export interface WeeklyReportSummary {
  headline: string;
  topTopics: string[];
  topRequestedFoods: string[];
  commonComplaints: string[];
  sentimentBreakdown: { positive: number; neutral: number; negative: number };
}

export interface WeeklyReport {
  id: string;
  week_start: string;
  week_end: string;
  summary: WeeklyReportSummary;
  pdf_url: string | null;
  created_at: string;
}

export function useWeeklyReports() {
  return useQuery({
    queryKey: ['admin', 'weekly-reports'],
    queryFn: async () => {
      const { data, error } = await supabase.from('weekly_reports').select('*').order('week_start', { ascending: false });
      if (error) throw error;
      return data as WeeklyReport[];
    },
  });
}

export function useGenerateWeeklyReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (days: number = 7) => {
      const { data, error } = await supabase.functions.invoke('weekly-report', { body: { days } });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { toast.success('Report generated'); qc.invalidateQueries({ queryKey: ['admin', 'weekly-reports'] }); },
    onError: showError('Could not generate report — is the weekly-report function deployed?'),
  });
}

// ---------------------------------------------------------------------
// Venue daily counts (admin analytics)
// ---------------------------------------------------------------------
export type VenueMetric = 'issues' | 'suggestions' | 'ratings';

export interface VenueDailyCount {
  date: string;
  [venueName: string]: string | number; // one numeric key per venue name, plus "date"
}

export function useVenueDailyCounts(metric: VenueMetric, days: number) {
  return useQuery({
    queryKey: ['admin', 'venue-daily-counts', metric, days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_venue_counts', { p_metric: metric, p_days: days });
      if (error) throw error;
      const rows = data as { day: string; venue: string; total: number }[];
      const venueNames = [...new Set(rows.map((r) => r.venue))].sort();
      const byDay = new Map<string, VenueDailyCount>();
      rows.forEach((r) => {
        // Every venue gets a number so CSV rows and stacked bars line up.
        const entry = byDay.get(r.day) ?? { date: r.day, ...Object.fromEntries(venueNames.map((n) => [n, 0])) };
        entry[r.venue] = r.total;
        byDay.set(r.day, entry);
      });
      return { data: [...byDay.values()], venueNames };
    },
  });
}

// ---------------------------------------------------------------------
// CSV export (client-side, no extra dependency)
// ---------------------------------------------------------------------
export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) { toast.error('Nothing to export'); return; }
  const headers = Object.keys(rows[0]);
  // A leading = + - @ would run as a formula when the file is opened in Excel or Sheets.
  const escape = (v: unknown) => `"${String(v ?? '').replace(/^(?=[=+\-@])/, "'").replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
