import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { AppUser, Issue, IssueSeverity, IssueStatus, MenuItem, Suggestion, SuggestionStatus, UserRole } from '@/types';
import toast from 'react-hot-toast';

async function logAdminAction(actorId: string, action: string, targetTable: string, targetId: string, meta?: object) {
  await supabase.from('admin_logs').insert({ actor_id: actorId, action, target_table: targetTable, target_id: targetId, meta: meta ?? {} });
}

// ---------------------------------------------------------------------
// Overview stats
// ---------------------------------------------------------------------
export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => {
      const [
        { count: openIssues },
        { count: resolvedIssues },
        { count: pendingSuggestions },
        { count: totalStudents },
        { data: ratings },
      ] = await Promise.all([
        supabase.from('issues').select('*', { count: 'exact', head: true }).not('status', 'in', '(completed,rejected)'),
        supabase.from('issues').select('*', { count: 'exact', head: true }).eq('status', 'completed'),
        supabase.from('suggestions').select('*', { count: 'exact', head: true }).in('status', ['pending', 'under_review']),
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('role', 'student'),
        supabase.from('ratings').select('rating'),
      ]);
      const avgRating = ratings?.length ? ratings.reduce((s, r) => s + r.rating, 0) / ratings.length : 0;
      return {
        openIssues: openIssues ?? 0,
        resolvedIssues: resolvedIssues ?? 0,
        pendingSuggestions: pendingSuggestions ?? 0,
        totalStudents: totalStudents ?? 0,
        avgRating: Math.round(avgRating * 10) / 10,
      };
    },
  });
}

export function useRatingTrend() {
  return useQuery({
    queryKey: ['admin', 'rating-trend'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('rating, created_at, menu_days(meal, menu_date)')
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw error;
      const byDate = new Map<string, { total: number; count: number }>();
      (data ?? []).forEach((r: any) => {
        const date = r.menu_days?.menu_date ?? r.created_at.slice(0, 10);
        const entry = byDate.get(date) ?? { total: 0, count: 0 };
        entry.total += r.rating;
        entry.count += 1;
        byDate.set(date, entry);
      });
      return Array.from(byDate.entries())
        .map(([date, { total, count }]) => ({ date, avgRating: Math.round((total / count) * 10) / 10 }))
        .slice(-14);
    },
  });
}

export function useTopAndBottomDishes() {
  return useQuery({
    queryKey: ['admin', 'dish-ratings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('rating, menu_days(menu_day_items(menu_items(id, name)))');
      if (error) throw error;
      const byDish = new Map<string, { name: string; total: number; count: number }>();
      (data ?? []).forEach((r: any) => {
        const items = r.menu_days?.menu_day_items ?? [];
        items.forEach((mdi: any) => {
          const item = mdi.menu_items;
          if (!item) return;
          const entry = byDish.get(item.id) ?? { name: item.name, total: 0, count: 0 };
          entry.total += r.rating;
          entry.count += 1;
          byDish.set(item.id, entry);
        });
      });
      const list = Array.from(byDish.values())
        .map((d) => ({ name: d.name, avgRating: Math.round((d.total / d.count) * 10) / 10, count: d.count }))
        .sort((a, b) => b.avgRating - a.avgRating);
      return { top: list.slice(0, 5), bottom: list.slice(-5).reverse() };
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
      let query = supabase.from('users').select('*').order('created_at', { ascending: false }).limit(100);
      if (search.trim()) query = query.or(`name.ilike.%${search}%,roll_number.ilike.%${search}%,email.ilike.%${search}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data as AppUser[];
    },
  });
}

export function useUpdateUserRole() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: UserRole }) => {
      const { error } = await supabase.from('users').update({ role }).eq('id', userId);
      if (error) throw error;
      await logAdminAction(session!.user.id, 'user.role_changed', 'users', userId, { role });
    },
    onSuccess: () => { toast.success('Role updated'); qc.invalidateQueries({ queryKey: ['admin', 'users'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not update role'),
  });
}

export function useToggleBanUser() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, banned }: { userId: string; banned: boolean }) => {
      const { error } = await supabase.from('users').update({ is_banned: banned }).eq('id', userId);
      if (error) throw error;
      await logAdminAction(session!.user.id, banned ? 'user.banned' : 'user.unbanned', 'users', userId);
    },
    onSuccess: () => { toast.success('User updated'); qc.invalidateQueries({ queryKey: ['admin', 'users'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not update user'),
  });
}

// ---------------------------------------------------------------------
// Suggestion moderation
// ---------------------------------------------------------------------
export function useAdminSuggestions(status: SuggestionStatus | 'all' = 'all') {
  return useQuery({
    queryKey: ['admin', 'suggestions', status],
    queryFn: async () => {
      let query = supabase.from('suggestions').select('*, author:users!suggestions_created_by_fkey(id, name)').order('created_at', { ascending: false });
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
      if (status === 'implemented') patch.implemented_at = new Date().toISOString();
      const { data: suggestion, error } = await supabase.from('suggestions').update(patch).eq('id', id).select('created_by, title').single();
      if (error) throw error;
      await logAdminAction(session!.user.id, 'suggestion.status_changed', 'suggestions', id, { status });

      if (['accepted', 'rejected', 'implemented'].includes(status) && suggestion) {
        const typeMap: Record<string, string> = { accepted: 'suggestion_accepted', rejected: 'suggestion_rejected', implemented: 'suggestion_implemented' };
        await supabase.from('notifications').insert({
          user_id: suggestion.created_by,
          type: typeMap[status],
          title: `Your suggestion was ${status}`,
          body: suggestion.title,
          link_url: `/suggestions/${id}`,
        });
      }
    },
    onSuccess: () => { toast.success('Status updated'); qc.invalidateQueries({ queryKey: ['admin', 'suggestions'] }); qc.invalidateQueries({ queryKey: ['suggestions'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not update status'),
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
    onError: (e: any) => toast.error(e.message ?? 'Could not pin suggestion'),
  });
}

export function useDeleteSuggestion() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('suggestions').delete().eq('id', id);
      if (error) throw error;
      await logAdminAction(session!.user.id, 'suggestion.deleted', 'suggestions', id);
    },
    onSuccess: () => { toast.success('Suggestion deleted'); qc.invalidateQueries({ queryKey: ['admin', 'suggestions'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not delete suggestion'),
  });
}

/** Merges a duplicate suggestion into a canonical one: moves its votes over
 * (skipping any user who already voted on the target), then marks it merged. */
export function useMergeSuggestion() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ duplicateId, targetId }: { duplicateId: string; targetId: string }) => {
      const { data: dupVotes, error: votesErr } = await supabase.from('suggestion_votes').select('user_id, vote').eq('suggestion_id', duplicateId);
      if (votesErr) throw votesErr;
      for (const v of dupVotes ?? []) {
        await supabase.from('suggestion_votes').upsert(
          { suggestion_id: targetId, user_id: v.user_id, vote: v.vote },
          { onConflict: 'suggestion_id,user_id', ignoreDuplicates: true }
        );
      }
      const { error } = await supabase.from('suggestions').update({ merged_into: targetId, status: 'rejected' }).eq('id', duplicateId);
      if (error) throw error;
      await logAdminAction(session!.user.id, 'suggestion.merged', 'suggestions', duplicateId, { targetId });
    },
    onSuccess: () => { toast.success('Suggestions merged'); qc.invalidateQueries({ queryKey: ['admin', 'suggestions'] }); qc.invalidateQueries({ queryKey: ['suggestions'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not merge suggestions'),
  });
}

// ---------------------------------------------------------------------
// Issue status management
// ---------------------------------------------------------------------
export function useAdminIssues(status: IssueStatus | 'all' = 'all') {
  return useQuery({
    queryKey: ['admin', 'issues', status],
    queryFn: async () => {
      let query = supabase.from('issues').select('*, vendor:vendors(id, name), venue:venues(id, name)').order('created_at', { ascending: false });
      if (status !== 'all') query = query.eq('status', status);
      const { data, error } = await query.limit(100);
      if (error) throw error;
      return data as Issue[];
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
    onError: (e: any) => toast.error(e.message ?? 'Could not update severity'),
  });
}

export function useUpdateIssueStatus() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: IssueStatus; note?: string }) => {
      const { data: issue, error } = await supabase.from('issues').update({ status }).eq('id', id).select('reported_by, title').single();
      if (error) throw error;
      // The DB trigger already inserts a base timeline row; attach the optional note as a follow-up row.
      if (note) await supabase.from('issue_timeline').insert({ issue_id: id, status, note, changed_by: session!.user.id });
      await logAdminAction(session!.user.id, 'issue.status_changed', 'issues', id, { status });

      if (issue) {
        await supabase.from('notifications').insert({
          user_id: issue.reported_by,
          type: 'issue_status_changed',
          title: status === 'completed' ? 'Your reported issue was resolved' : `Issue update: ${status.replace(/_/g, ' ')}`,
          body: issue.title,
          link_url: `/issues/${id}`,
        });
      }
    },
    onSuccess: () => {
      toast.success('Issue status updated');
      qc.invalidateQueries({ queryKey: ['admin', 'issues'] });
      qc.invalidateQueries({ queryKey: ['issues'] });
      qc.invalidateQueries({ queryKey: ['issue-timeline'] });
    },
    onError: (e: any) => toast.error(e.message ?? 'Could not update issue'),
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
    onError: (e: any) => toast.error(e.message ?? 'Could not add dish'),
  });
}

export function useCreateMenuDay() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ date, meal, itemIds, isFestival, venueIds }: { date: string; meal: string; itemIds: string[]; isFestival: boolean; venueIds: string[] }) => {
      // Same menu, multiple physical locations: create one menu_days row per
      // selected venue (all sharing the same dish list), since ratings/QR
      // scans/counts are tracked per venue even though the food is identical.
      for (const venueId of venueIds) {
        const { data: menuDay, error } = await supabase
          .from('menu_days')
          .upsert(
            { menu_date: date, meal, is_festival: isFestival, venue_id: venueId, created_by: session!.user.id },
            { onConflict: 'menu_date,meal,venue_id' }
          )
          .select()
          .single();
        if (error) throw error;
        await supabase.from('menu_day_items').delete().eq('menu_day_id', menuDay.id);
        if (itemIds.length) {
          await supabase.from('menu_day_items').insert(itemIds.map((id) => ({ menu_day_id: menuDay.id, menu_item_id: id })));
        }
      }
    },
    onSuccess: () => { toast.success('Menu saved'); qc.invalidateQueries({ queryKey: ['menu'] }); qc.invalidateQueries({ queryKey: ['admin', 'menu-days'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not save menu'),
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
        .order('menu_date', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((d: any) => ({ ...d, items: (d.menu_day_items ?? []).map((mdi: any) => mdi.menu_items) }));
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
      const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateAnnouncement() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { title: string; body: string; is_highlighted: boolean; event_date?: string | null; starts_at?: string; ends_at?: string | null }) => {
      const { data: announcement, error } = await supabase
        .from('announcements')
        .insert({
          title: input.title,
          body: input.body,
          is_highlighted: input.is_highlighted,
          event_date: input.event_date || null,
          starts_at: input.starts_at || new Date().toISOString(),
          ends_at: input.ends_at || null,
          created_by: session!.user.id,
        })
        .select()
        .single();
      if (error) throw error;

      // Fan out a realtime notification to every student.
      const { data: students } = await supabase.from('users').select('id').eq('role', 'student');
      if (students?.length) {
        await supabase.from('notifications').insert(
          students.map((s) => ({
            user_id: s.id,
            type: 'announcement',
            title: input.title,
            body: input.body,
          }))
        );
      }
      return announcement;
    },
    onSuccess: () => { toast.success('Announcement published'); qc.invalidateQueries({ queryKey: ['admin', 'announcements'] }); qc.invalidateQueries({ queryKey: ['announcements'] }); },
    onError: (e: any) => toast.error(e.message ?? 'Could not publish announcement'),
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
    onError: (e: any) => toast.error(e.message ?? 'Could not delete announcement'),
  });
}

// ---------------------------------------------------------------------
// Polls
// ---------------------------------------------------------------------
export function useAdminPolls() {
  return useQuery({
    queryKey: ['admin', 'polls'],
    queryFn: async () => {
      const { data, error } = await supabase.from('polls').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data;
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
    onError: (e: any) => toast.error(e.message ?? 'Could not create poll'),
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
    onError: (e: any) => toast.error(e.message ?? 'Could not delete poll'),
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
    onError: (e: any) => toast.error(e.message ?? 'Could not generate report — is the weekly-report function deployed?'),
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

const METRIC_TABLE: Record<VenueMetric, { table: string; dateCol: string; venueJoin: 'direct' | 'via_menu_day' }> = {
  issues: { table: 'issues', dateCol: 'created_at', venueJoin: 'direct' },
  suggestions: { table: 'suggestions', dateCol: 'created_at', venueJoin: 'direct' },
  ratings: { table: 'ratings', dateCol: 'created_at', venueJoin: 'via_menu_day' },
};

export function useVenueDailyCounts(metric: VenueMetric, days: number) {
  return useQuery({
    queryKey: ['admin', 'venue-daily-counts', metric, days],
    queryFn: async () => {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      const { data: venues } = await supabase.from('venues').select('id, name').order('name');
      const venueNameById = new Map((venues ?? []).map((v) => [v.id, v.name]));

      const config = METRIC_TABLE[metric];
      let rows: { created_at: string; venue_id: string | null }[] = [];

      if (config.venueJoin === 'direct') {
        const { data, error } = await supabase.from(config.table).select('created_at, venue_id').gte('created_at', since);
        if (error) throw error;
        rows = (data ?? []) as any;
      } else {
        // ratings don't carry venue_id directly — it lives on the menu_day they belong to.
        const { data, error } = await supabase
          .from('ratings')
          .select('created_at, menu_days(venue_id)')
          .gte('created_at', since);
        if (error) throw error;
        rows = (data ?? []).map((r: any) => ({ created_at: r.created_at, venue_id: r.menu_days?.venue_id ?? null }));
      }

      const byDate = new Map<string, Record<string, number>>();
      rows.forEach((r) => {
        const day = r.created_at.slice(0, 10);
        const venueName = r.venue_id ? venueNameById.get(r.venue_id) ?? 'Unknown venue' : 'Not venue-specific';
        const dayEntry = byDate.get(day) ?? {};
        dayEntry[venueName] = (dayEntry[venueName] ?? 0) + 1;
        byDate.set(day, dayEntry);
      });

      const result: VenueDailyCount[] = Array.from(byDate.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, counts]) => ({ date, ...counts }));

      const venueNames = [...new Set(rows.map((r) => (r.venue_id ? venueNameById.get(r.venue_id) ?? 'Unknown venue' : 'Not venue-specific')))];

      return { data: result, venueNames };
    },
  });
}

// ---------------------------------------------------------------------
// CSV export (client-side, no extra dependency)
// ---------------------------------------------------------------------
export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) { toast.error('Nothing to export'); return; }
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
