import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { supabase } from '@/lib/supabase';
import { weekStart } from '@/lib/format';
import { compressPhoto } from '@/lib/image';
import { showError } from '@/lib/toast';
import type { WeekMenu } from '@/types';

const BUCKET = 'menus';
const MAX_FILE_MB = 15;
const WORD_TYPES: Record<string, string> = {
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export const MENU_FILE_ACCEPT = '.pdf,.doc,.docx,image/*';

export const menuFileUrl = (path: string) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
/** Saves under the name it was uploaded with, instead of a random one. */
export const menuDownloadUrl = (m: WeekMenu) => supabase.storage.from(BUCKET).getPublicUrl(m.file_path, { download: m.file_name }).data.publicUrl;

/** This week's menus and any later ones already uploaded. */
export function useWeekMenus() {
  const from = weekStart();
  return useQuery({
    queryKey: ['week-menus', from],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('weekly_menus')
        .select('id, week_start, venue_id, file_path, file_name, pages, created_at, venue:venues(id, name)')
        .gte('week_start', from)
        .order('week_start');
      if (error) throw error;
      return data as unknown as WeekMenu[];
    },
  });
}

export type MenuFileKind = 'pdf' | 'word' | 'photos';

/** One PDF, one Word file, or one or more photos. Throws a message for the committee otherwise. */
export function menuFileKind(files: File[]): MenuFileKind {
  if (!files.length) throw new Error('Choose a file first.');
  if (files.some((f) => f.size > MAX_FILE_MB * 1024 * 1024)) throw new Error(`Files can be up to ${MAX_FILE_MB} MB.`);
  if (files.every((f) => f.type.startsWith('image/'))) {
    if (files.length > 12) throw new Error('You can add up to 12 photos.');
    return 'photos';
  }
  if (files.length > 1) throw new Error('Upload one PDF or Word file, or only photos.');
  const ext = extension(files[0]);
  if (ext === 'pdf') return 'pdf';
  if (ext in WORD_TYPES) return 'word';
  throw new Error('Use a PDF, a Word file or a photo.');
}

const extension = (f: File) => f.name.split('.').pop()!.toLowerCase();

async function upload(blob: Blob, ext: string, contentType: string) {
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType, cacheControl: '31536000' });
  if (error) throw error;
  return path;
}
const uploadImages = (images: Blob[]) => Promise.all(images.map((b) => upload(b, 'jpg', 'image/jpeg')));

export function usePublishWeekMenu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ week, files, venueIds }: { week: string; files: File[]; venueIds: string[] }) => {
      const kind = menuFileKind(files);
      let pages: string[] = [];
      let filePath: string;
      if (kind === 'photos') {
        pages = await uploadImages(await Promise.all(files.map((f) => compressPhoto(f, 2400))));
        filePath = pages[0];
      } else if (kind === 'pdf') {
        const { pdfToImages } = await import('@/lib/pdf');
        pages = await uploadImages(await pdfToImages(files[0]));
        filePath = await upload(files[0], 'pdf', 'application/pdf');
      } else {
        const ext = extension(files[0]);
        filePath = await upload(files[0], ext, WORD_TYPES[ext]);
      }
      const { error } = await supabase.rpc('admin_save_week_menu', {
        p_week_start: week, p_file_path: filePath, p_file_name: files[0].name, p_pages: pages, p_venue_ids: venueIds,
      });
      if (error) throw error;
    },
    onSuccess: () => toast.success('Menu published'),
    onError: showError('Could not publish the menu'),
    onSettled: () => { qc.invalidateQueries({ queryKey: ['week-menus'] }); qc.invalidateQueries({ queryKey: ['menu'] }); },
  });
}

export function useDeleteWeekMenu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.rpc('admin_delete_week_menu', { p_ids: ids });
      if (error) throw error;
    },
    onSuccess: () => toast.success('Menu removed'),
    onError: showError('Could not remove the menu'),
    onSettled: () => { qc.invalidateQueries({ queryKey: ['week-menus'] }); qc.invalidateQueries({ queryKey: ['menu'] }); },
  });
}
