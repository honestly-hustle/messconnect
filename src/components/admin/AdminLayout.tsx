import { Suspense, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AI_ENABLED } from '@/lib/supabase';
import { Skeletons } from '@/components/ui/Page';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/menu', label: 'Menu' },
  { to: '/admin/issues', label: 'Issues' },
  { to: '/admin/suggestions', label: 'Suggestions' },
  { to: '/admin/announcements', label: 'Announcements' },
  { to: '/admin/polls', label: 'Polls' },
  { to: '/admin/users', label: 'Students' },
  { to: '/admin/venues', label: 'Venue activity' },
  ...(AI_ENABLED ? [{ to: '/admin/reports', label: 'Reports' }] : []),
  { to: '/admin/settings', label: 'Settings' },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);

  // Keep the current tab in view on narrow screens.
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);

  return (
    <div>
      <nav ref={nav} aria-label="Committee" className="no-scrollbar -mx-4 -mt-2 mb-6 flex gap-5 overflow-x-auto border-b border-ink-200 px-4 dark:border-ink-800 md:mx-0 md:px-0">
        {ADMIN_NAV.map(({ to, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex min-h-11 shrink-0 items-center border-b-2 text-sm font-medium transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 ${
                isActive ? 'border-primary-600 text-primary-700 dark:border-primary-300 dark:text-primary-200' : 'border-transparent text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-ink-100'
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Suspense fallback={<Skeletons />}><Outlet /></Suspense>
    </div>
  );
}
