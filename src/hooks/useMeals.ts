import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { supabase } from '@/lib/supabase';
import { localDate } from '@/lib/format';
import { showError } from '@/lib/toast';
import { useAuth } from '@/contexts/AuthContext';
import type { MealType, MenuDay, Rating } from '@/types';

export const MEALS: { key: MealType; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'snacks', label: 'Snacks' },
  { key: 'dinner', label: 'Dinner' },
];
export const mealLabel = (meal: MealType) => MEALS.find((m) => m.key === meal)!.label;

/** Which meal the dashboard opens on. */
export function currentMealSlot(): MealType {
  const hour = new Date().getHours();
  if (hour < 10) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'snacks';
  return 'dinner';
}

/** True while a meal of today is still ahead, so it can't be rated yet. */
export function isUpcomingMeal(meal: MealType) {
  const order = MEALS.map((m) => m.key);
  return order.indexOf(meal) > order.indexOf(currentMealSlot());
}

const MENU_COLUMNS = '*, venue:venues(id, name), menu_day_items(menu_items(*))';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toMenuDay(row: any): MenuDay {
  const { menu_day_items, ...day } = row;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { ...day, items: (menu_day_items ?? []).map((i: any) => i.menu_items).filter(Boolean) };
}

export function useTodayMenu() {
  const today = localDate();
  return useQuery({
    queryKey: ['menu', today],
    queryFn: async () => {
      const { data, error } = await supabase.from('menu_days').select(MENU_COLUMNS).eq('menu_date', today);
      if (error) throw error;
      return data.map(toMenuDay);
    },
  });
}

/** Resolves ?qr=<token>, the link behind a printed QR code, to its meal. */
export function useQrMenuDay() {
  const [params] = useSearchParams();
  const token = params.get('qr');
  return useQuery({
    queryKey: ['menu', 'qr', token],
    enabled: !!token,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from('menu_days').select(MENU_COLUMNS).eq('qr_token', token!).maybeSingle();
      if (error || !data) throw new Error('This QR code is invalid or expired.');
      return toMenuDay(data);
    },
  });
}

export function useMyRatingFor(menuDayId: string | undefined) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['rating', 'mine', menuDayId],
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

export function useRatingSummary(menuDayId: string | undefined) {
  return useQuery({
    queryKey: ['rating', 'summary', menuDayId],
    enabled: !!menuDayId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('meal_rating_summary', { p_menu_day_ids: [menuDayId] });
      if (error) throw error;
      return ((data as { avg_rating: number; rating_count: number }[])[0] ?? null);
    },
  });
}

export function useSubmitRating() {
  const { session } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ menuDayId, rating, comment }: { menuDayId: string; rating: number; comment: string }) => {
      const user_id = session!.user.id;
      // The database only accepts a rating for a meal with a check-in (from the QR code or this tap).
      const { error: scanError } = await supabase
        .from('meal_scans')
        .upsert({ user_id, menu_day_id: menuDayId }, { onConflict: 'user_id,menu_day_id', ignoreDuplicates: true });
      if (scanError) throw scanError;
      const { error } = await supabase.from('ratings').insert({ user_id, menu_day_id: menuDayId, rating, comment: comment.trim() || null });
      if (error) throw error.code === '23505' ? new Error('You already rated this meal.') : error;
    },
    onSuccess: () => toast.success('Thanks for rating!'),
    onError: showError('Could not save your rating'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['rating'] });
      qc.invalidateQueries({ queryKey: ['my-activity', 'stats'] });
    },
  });
}
