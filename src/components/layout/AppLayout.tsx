import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, MessageSquareText, AlertTriangle, User, Moon, Sun, Plus, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDarkMode } from '@/hooks/useDarkMode';
import NotificationBell from '@/components/ui/NotificationBell';
import { useState } from 'react';
import NewSuggestionModal from '@/components/suggestions/NewSuggestionModal';

interface NavItem { to: string; label: string; icon: typeof Home; end?: boolean }

const baseNavItems: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/suggestions', label: 'Suggestions', icon: MessageSquareText },
  { to: '/issues', label: 'Issues', icon: AlertTriangle },
  { to: '/profile', label: 'Profile', icon: User },
];

const desktopExtraItems: NavItem[] = [
  { to: '/impact', label: 'You Said, We Did', icon: Sparkles },
];

export default function AppLayout() {
  const { profile } = useAuth();
  const { isDark, toggle } = useDarkMode();
  const navigate = useNavigate();
  const [showNewSuggestion, setShowNewSuggestion] = useState(false);
  const isStaff = profile?.role === 'committee' || profile?.role === 'admin';
  const adminItem: NavItem[] = isStaff ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck }] : [];
  const mobileNavItems = [...baseNavItems, ...adminItem];
  const desktopNavItems = [...baseNavItems, ...desktopExtraItems, ...adminItem];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <button onClick={() => navigate('/')} className="flex items-center gap-2 font-display text-lg font-bold text-primary-600">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-600 text-sm text-white">MC</span>
            MessConnect
          </button>

          <div className="hidden flex-1 max-w-md mx-6 md:block">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-9"
                placeholder="Search suggestions, issues, announcements…"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(`/suggestions?q=${encodeURIComponent((e.target as HTMLInputElement).value)}`);
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={toggle} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Toggle dark mode">
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <NotificationBell />
            <button onClick={() => navigate('/profile')} className="flex items-center gap-2">
              <img
                src={profile?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${profile?.name ?? 'U'}`}
                alt={profile?.name}
                className="h-8 w-8 rounded-full border border-slate-200 object-cover dark:border-slate-700"
              />
            </button>
          </div>
        </div>

        {/* Desktop nav */}
        <nav className="hidden max-w-6xl mx-auto gap-1 px-4 pb-2 md:flex">
          {desktopNavItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-primary-50 text-primary-700 dark:bg-primary-600/10 dark:text-primary-400'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-4 md:pb-10">
        <Outlet />
      </main>

      {/* Floating action button */}
      <button
        onClick={() => setShowNewSuggestion(true)}
        className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary-600 text-white shadow-lg shadow-primary-600/30 transition active:scale-95 md:bottom-8 md:right-8"
        aria-label="New suggestion"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex border-t border-slate-100 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 md:hidden">
        {mobileNavItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs ${
                isActive ? 'text-primary-600' : 'text-slate-400'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
      </nav>

      {showNewSuggestion && <NewSuggestionModal onClose={() => setShowNewSuggestion(false)} />}
    </div>
  );
}
