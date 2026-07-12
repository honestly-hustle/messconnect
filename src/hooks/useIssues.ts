import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Issue, IssueTimelineEntry, MealType } from '@/types';
import toast from 'react-hot-toast';

const PAGE_SIZE = 15;

export function useIssues() {
  return useInfiniteQuery({
    queryKey: ['issues'],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const from = pageParam * PAGE_SIZE;
      const { data, error } = await supabase
        .from('issues')
        .select('*, vendor:vendors(id, name), venue:venues(id, name)')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return data as Issue[];
    },
    getNextPageParam: (lastPage, allPages) => (lastPage.length === PAGE_SIZE ? allPages.length : undefined),
  });
}

/** Flat, uncapped count used for the dashboard's "open issues" tally — a
 * lightweight head-count query rather than pulling every row over the wire. */
export function useOpenIssuesCount() {
  return useQuery({
    queryKey: ['issues', 'open-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('issues')
        .select('*', { count: 'exact', head: true })
        .not('status', 'in', '(completed,rejected)');
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export function useIssue(id: string | undefined) {
  return useQuery({
    queryKey: ['issue', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('issues').select('*').eq('id', id).single();
      if (error) throw error;
      return data as Issue;
    },
  });
}

export function useIssueTimeline(issueId: string | undefined) {
  return useQuery({
    queryKey: ['issue-timeline', issueId],
    enabled: !!issueId,
    queryFn: async () => {
      const { data, error } = await supabase.from('issue_timeline').select('*').eq('issue_id', issueId).order('created_at', { ascending: true });
      if (error) throw error;
      return data as IssueTimelineEntry[];
    },
  });
}

export interface NewIssueInput {
  title: string;
  description: string;
  category: string;
  location: string;
  meal: MealType | null;
  photo_url?: string | null;
  vendor_id?: string | null;
  venue_id?: string | null;
}

export function useReportIssue() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewIssueInput) => {
      // Severity is intentionally not student-settable — see ReportIssueModal.
      // Everyone would just pick "critical"; the committee triages severity
      // themselves from the admin issues console instead.
      // Anonymity moved to suggestions only (per committee feedback) — issue
      // reports always carry the reporter's identity now.
      const { error } = await supabase.from('issues').insert({ ...input, severity: 'medium', is_anonymous: false, reported_by: session!.user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Issue reported. The committee has been notified.');
      qc.invalidateQueries({ queryKey: ['issues'] });
    },
    onError: (e: any) => toast.error(e.message ?? 'Could not report issue'),
  });
}

/** Uploads a photo to the `issue-photos` Supabase Storage bucket and returns its public URL. */
export async function uploadIssuePhoto(file: File, userId: string) {
  const path = `${userId}/${Date.now()}-${file.name}`;
  const { error } = await supabase.storage.from('issue-photos').upload(path, file);
  if (error) throw error;
  const { data } = supabase.storage.from('issue-photos').getPublicUrl(path);
  return data.publicUrl;
}

export function useDeleteIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (issueId: string) => {
      const { error } = await supabase.from('issues').delete().eq('id', issueId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Issue deleted');
      qc.invalidateQueries({ queryKey: ['issues'] });
      qc.invalidateQueries({ queryKey: ['my-activity'] });
    },
    onError: (e: any) => toast.error(e.message ?? 'Could not delete issue'),
  });
}
