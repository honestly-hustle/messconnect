import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { supabase } from '@/lib/supabase';
import { showError } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import type { Issue, IssueTimelineEntry, MealType } from '@/types';

const PAGE_SIZE = 15;
export const ISSUE_COLUMNS =
  'id, title, description, category, photo_url, location, meal, severity, status, created_at, vendor:vendors(id, name), venue:venues(id, name)';

export type IssueFilter = 'open' | 'resolved' | 'all';

export function useIssues(filter: IssueFilter = 'open') {
  return useInfiniteQuery({
    queryKey: ['issues', filter],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const from = pageParam * PAGE_SIZE;
      let query = supabase.from('issues').select(ISSUE_COLUMNS);
      if (filter === 'open') query = query.not('status', 'in', '(completed,rejected)');
      if (filter === 'resolved') query = query.eq('status', 'completed');
      const { data, error } = await query.order('created_at', { ascending: false }).order('id').range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return data as unknown as Issue[];
    },
    getNextPageParam: (lastPage, allPages) => (lastPage.length === PAGE_SIZE ? allPages.length : undefined),
  });
}

export function useOpenIssuesCount() {
  return useQuery({
    queryKey: ['issues', 'open-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('issues')
        .select('id', { count: 'exact', head: true })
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
      const { data, error } = await supabase.from('issues').select(ISSUE_COLUMNS).eq('id', id!).maybeSingle();
      if (error) throw error;
      return data as unknown as Issue | null;
    },
  });
}

export function useIssueTimeline(issueId: string | undefined) {
  return useQuery({
    queryKey: ['issue-timeline', issueId],
    enabled: !!issueId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('issue_timeline')
        .select('id, issue_id, status, note, created_at')
        .eq('issue_id', issueId!)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as IssueTimelineEntry[];
    },
  });
}

export interface NewIssueInput {
  title: string;
  description: string;
  category: string;
  meal: MealType | null;
  vendor_id: string | null;
  venue_id: string | null;
  photo: File | null;
}

/** Severity is not sent on purpose: the committee sets it, new issues start at "medium". */
export function useReportIssue() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ photo, ...input }: NewIssueInput) => {
      const photo_url = photo ? await uploadIssuePhoto(photo) : null;
      const { error } = await supabase.from('issues').insert({
        ...input, title: input.title.trim(), description: input.description.trim() || null, photo_url, reported_by: session!.user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Issue reported. The committee has been notified.');
      qc.invalidateQueries({ queryKey: ['issues'] });
      qc.invalidateQueries({ queryKey: ['my-activity'] });
    },
    onError: showError('Could not report the issue'),
  });
}

/** Shrinks to at most 1600px JPEG. Phone photos are 5–10 MB, painful on mess Wi-Fi. */
async function compressPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob) throw new Error();
    return blob;
  } catch {
    throw new Error('That photo could not be read. Try a JPG or PNG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function uploadIssuePhoto(file: File) {
  const blob = await compressPhoto(file);
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('issue-photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return supabase.storage.from('issue-photos').getPublicUrl(path).data.publicUrl;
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
    onError: showError('Could not delete the issue'),
  });
}
