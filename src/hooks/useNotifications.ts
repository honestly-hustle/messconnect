import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { AppNotification } from '@/types';
import toast from 'react-hot-toast';

export function useNotifications() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications', userId],
    enabled: !!userId,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data as AppNotification[];
    },
  });

  // Realtime: new notifications (announcements, badge unlocks, status changes, etc.)
  // land instantly without a page refresh or poll.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          const notification = payload.new as AppNotification;
          toast(notification.title, { icon: '🔔' });
          qc.setQueryData<AppNotification[]>(['notifications', userId], (prev = []) =>
            prev.some((n) => n.id === notification.id) ? prev : [notification, ...prev]
          );
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, qc]);

  return query;
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications', session?.user.id] }),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async () => {
      if (!session) return;
      const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', session.user.id).eq('is_read', false);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications', session?.user.id] }); toast.success('All caught up'); },
  });
}
