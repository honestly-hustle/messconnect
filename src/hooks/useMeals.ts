import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { MenuDay, MenuItem, Rating } from '@/types';
import toast from 'react-hot-toast';

/** Figures out "which meal is it right now" for the default dashboard view. */
export function currentMealSlot(): 'breakfast' | 'lunch' | 'snacks' | 'dinner' {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'snacks';
  return 'dinner';
}

export function useTodayMenu() {
  return useQuery({
    queryKey: ['menu', 'today'],
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from('menu_days')
        .select('*, menu_day_items(menu_items(*))')
        .eq('menu_date', today);
      if (error) throw error;
      return (data ?? []).map((d: any) => ({
        ...d,
        items: (d.menu_day_items ?? []).map((mdi: any) => mdi.menu_items) as MenuItem[],
      })) as MenuDay[];
    },
  });
}

/** Reads ?qr=<token> from the URL (what the physical QR code links to) and
 * resolves it to a specific menu_day + registers the scan for that student. */
export function useQrMealDetection() {
  const [params] = useSearchParams();
  const { session } = useAuth();
  const [resolvedMenuDay, setResolvedMenuDay] = useState<MenuDay | null>(null);
  const qrToken = params.get('qr');

  useEffect(() => {
    if (!qrToken || !session) return;
    (async () => {
      const { data: menuDay, error } = await supabase
        .from('menu_days')
        .select('*, menu_day_items(menu_items(*))')
        .eq('qr_token', qrToken)
        .maybeSingle();
      if (error || !menuDay) {
        toast.error('This QR code is invalid or expired.');
        return;
      }
      await supabase.from('meal_scans').upsert({ user_id: session.user.id, menu_day_id: menuDay.id });
      setResolvedMenuDay({
        ...menuDay,
        items: (menuDay.menu_day_items ?? []).map((mdi: any) => mdi.menu_items),
      });
    })();
  }, [qrToken, session]);

  return resolvedMenuDay;
}

export function useMyRatingFor(menuDayId: string | undefined) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['rating', menuDayId, session?.user.id],
    enabled: !!menuDayId && !!session,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ratings')
        .select('*')
        .eq('menu_day_id', menuDayId!)
        .eq('user_id', session!.user.id)
        .maybeSingle();
      if (error) throw error;
      return data as Rating | null;
    },
  });
}

/** Registers a "scan" without an actual QR code — used when a student taps a
 * meal directly on the dashboard header instead of scanning the physical
 * code. Satisfies the same one-scan-per-meal RLS gate (`ratings_insert_own_if_scanned`)
 * the QR flow relies on, so rating stays consistent regardless of entry point. */
export function useRegisterMealScan() {
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (menuDayId: string) => {
      const { error } = await supabase.from('meal_scans').upsert({ user_id: session!.user.id, menu_day_id: menuDayId });
      if (error) throw error;
    },
  });
}

export function useSubmitRating() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ menuDayId, rating, comment }: { menuDayId: string; rating: number; comment?: string }) => {
      const { error } = await supabase.from('ratings').insert({
        user_id: session!.user.id,
        menu_day_id: menuDayId,
        rating,
        comment: comment || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Thanks for rating today\'s meal!');
      qc.invalidateQueries({ queryKey: ['rating'] });
    },
    onError: (e: any) => toast.error(e.message ?? 'Could not submit rating'),
  });
}
