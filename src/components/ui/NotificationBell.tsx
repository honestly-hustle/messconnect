import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Megaphone, Award, MessageCircle, Vote, AtSign, CheckCircle2, ThumbsUp } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from '@/hooks/useNotifications';
import type { AppNotification } from '@/types';

const TYPE_ICON: Record<string, typeof Bell> = {
  suggestion_accepted: ThumbsUp,
  suggestion_rejected: ThumbsUp,
  suggestion_implemented: CheckCircle2,
  issue_status_changed: CheckCircle2,
  announcement: Megaphone,
  poll_ending_soon: Vote,
  special_menu: Megaphone,
  comment_reply: MessageCircle,
  mention: AtSign,
  vote_milestone: ThumbsUp,
  badge_earned: Award,
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data: notifications, isLoading } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const unreadCount = notifications?.filter((n) => !n.is_read).length ?? 0;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleClick(n: AppNotification) {
    if (!n.is_read) markRead.mutate(n.id);
    if (n.link_url) navigate(n.link_url);
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="card absolute right-0 top-full z-40 mt-2 w-80 max-w-[90vw] overflow-hidden p-0"
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-3 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold">Notifications</h3>
              {unreadCount > 0 && (
                <button onClick={() => markAllRead.mutate()} className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline">
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {isLoading && <div className="skeleton m-3 h-12" />}
              {!isLoading && !notifications?.length && (
                <p className="p-6 text-center text-sm text-slate-400">You're all caught up.</p>
              )}
              {notifications?.map((n) => {
                const Icon = TYPE_ICON[n.type] ?? Bell;
                return (
                  <button
                    key={n.id}
                    onClick={() => handleClick(n)}
                    className={`flex w-full gap-3 border-b border-slate-50 p-3 text-left text-sm transition hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/60 ${
                      !n.is_read ? 'bg-primary-50/50 dark:bg-primary-600/5' : ''
                    }`}
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-600/10">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${!n.is_read ? 'font-semibold' : ''}`}>{n.title}</span>
                      {n.body && <span className="mt-0.5 block truncate text-xs text-slate-500">{n.body}</span>}
                      <span className="mt-0.5 block text-[11px] text-slate-400">{new Date(n.created_at).toLocaleString()}</span>
                    </span>
                    {!n.is_read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-600" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
