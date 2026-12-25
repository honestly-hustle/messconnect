import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Megaphone, MessageCircle, Vote, AtSign, CheckCircle2, ThumbsUp } from 'lucide-react';
import { timeAgo } from '@/lib/format';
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
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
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
        type="button"
        className="btn-icon relative"
        aria-expanded={open}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-600 px-1 text-[11px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

        {open && (
          <div className="card fixed inset-x-3 top-[4.5rem] z-40 animate-sheet-in overflow-hidden shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
            <div className="flex items-center justify-between border-b border-ink-100 p-3 dark:border-ink-800">
              <h2 className="font-display text-sm font-semibold">Notifications</h2>
              {unreadCount > 0 && (
                <button onClick={() => markAllRead.mutate()} className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline dark:text-primary-300">
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {isLoading && <div className="skeleton m-3 h-12" />}
              {!isLoading && !notifications?.length && (
                <p className="muted p-6 text-center text-sm">You're all caught up.</p>
              )}
              {notifications?.map((n) => {
                const Icon = TYPE_ICON[n.type] ?? Bell;
                return (
                  <button
                    key={n.id}
                    onClick={() => handleClick(n)}
                    className={`flex w-full gap-3 border-b border-ink-50 p-3 text-left text-sm transition hover:bg-ink-50 dark:border-ink-800/60 dark:hover:bg-ink-800/60 ${
                      !n.is_read ? 'bg-primary-50/60 dark:bg-primary-400/10' : ''
                    }`}
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-200">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate ${!n.is_read ? 'font-semibold' : ''}`}>{n.title}</span>
                      {n.body && <span className="muted mt-0.5 block truncate text-xs">{n.body}</span>}
                      <span className="muted mt-0.5 block text-xs">{timeAgo(n.created_at)}</span>
                    </span>
                    {!n.is_read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-600" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
    </div>
  );
}
