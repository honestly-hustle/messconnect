import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Home, Lightbulb, Wrench, User, Moon, Sun, Plus, Search, ShieldCheck, CheckCheck, ChevronRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDarkMode } from '@/hooks/useDarkMode';
import { clearReturnPath } from '@/lib/returnPath';
import NotificationBell from '@/components/ui/NotificationBell';
import NewSuggestionModal from '@/components/suggestions/NewSuggestionModal';
import ReportIssueModal from '@/components/issues/ReportIssueModal';
import Modal from '@/components/ui/Modal';
import Avatar from '@/components/ui/Avatar';
import Logo from '@/components/ui/Logo';
import { Skeletons } from '@/components/ui/Page';

interface NavItem { to: string; label: string; icon: typeof Home; end?: boolean }

const HOME: NavItem = { to: '/', label: 'Home', icon: Home, end: true };
const SUGGESTIONS: NavItem = { to: '/suggestions', label: 'Suggestions', icon: Lightbulb };
const ISSUES: NavItem = { to: '/issues', label: 'Issues', icon: Wrench };
const PROFILE: NavItem = { to: '/profile', label: 'Profile', icon: User };
const IMPACT: NavItem = { to: '/impact', label: 'You said, we did', icon: CheckCheck };
const ADMIN: NavItem = { to: '/admin', label: 'Committee', icon: ShieldCheck };

type Sheet = 'choose' | 'suggest' | 'report' | null;

export default function AppLayout() {
  const { profile, isStaff } = useAuth();
  const { isDark, toggle } = useDarkMode();
  const { pathname } = useLocation();
  const [sheet, setSheet] = useState<Sheet>(null);
  const close = () => setSheet(null);

  useEffect(() => { clearReturnPath(); }, []);
  // Braces matter: newer browsers return a promise from scrollTo, which React would treat as a cleanup function.
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  const sidebar = [HOME, SUGGESTIONS, ISSUES, IMPACT, PROFILE, ...(isStaff ? [ADMIN] : [])];

  return (
    <div className="min-h-dvh md:pl-60">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-ink-900">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-ink-200/80 bg-white p-4 dark:border-ink-800 dark:bg-ink-900 md:flex">
        <Link to="/" className="mb-6 rounded-lg px-2 pt-1"><Logo /></Link>
        <nav aria-label="Main" className="space-y-1">
          {sidebar.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary-50 text-primary-700 dark:bg-primary-400/15 dark:text-primary-200'
                    : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100'
                }`
              }
            >
              <Icon className="h-5 w-5" /> {label}
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={() => setSheet('choose')} className="btn-primary mt-6"><Plus className="h-4 w-4" /> New post</button>
      </aside>

      <header className="sticky top-0 z-20 border-b border-ink-200/80 bg-ink-50/95 backdrop-blur dark:border-ink-800 dark:bg-ink-950/95">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 md:px-8">
          <Link to="/" className="mr-auto rounded-lg md:hidden"><Logo /></Link>
          <SearchBox className="mr-auto hidden w-full max-w-sm md:block" />
          <Link to="/suggestions?focus=1" className="btn-icon md:hidden" aria-label="Search suggestions"><Search className="h-5 w-5" /></Link>
          <button type="button" onClick={toggle} className="btn-icon" aria-label={isDark ? 'Use light theme' : 'Use dark theme'}>
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <NotificationBell />
          {isStaff && <Link to="/admin" className="btn-icon md:hidden" aria-label="Committee area"><ShieldCheck className="h-5 w-5" /></Link>}
          <Link to="/profile" aria-label="Your profile" className="ml-1 hidden rounded-full md:block"><Avatar name={profile?.name} /></Link>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-5xl px-4 pb-28 pt-6 md:px-8 md:pb-16 md:pt-8">
        <Suspense fallback={<Skeletons />}><Outlet /></Suspense>
      </main>

      {/* Mobile bottom bar */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-ink-800 dark:bg-ink-900 md:hidden">
        <TabLink {...HOME} />
        <TabLink {...SUGGESTIONS} label="Ideas" />
        <div className="flex items-center justify-center">
          <button type="button" onClick={() => setSheet('choose')} aria-label="New post" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 text-white active:bg-primary-700 dark:bg-primary-300 dark:text-primary-950">
            <Plus className="h-6 w-6" />
          </button>
        </div>
        <TabLink {...ISSUES} />
        <TabLink {...PROFILE} />
      </nav>

      {sheet === 'choose' && (
        <Modal title="What's on your mind?" onClose={close}>
          <div className="space-y-3 pt-2">
            <Choice icon={Lightbulb} title="Suggest something" hint="A dish, a timing, a better setup. Others can vote on it." onClick={() => setSheet('suggest')} />
            <Choice icon={Wrench} title="Report an issue" hint="Something is wrong right now. Add a photo and track the fix." onClick={() => setSheet('report')} />
          </div>
        </Modal>
      )}
      {sheet === 'suggest' && <NewSuggestionModal onClose={close} />}
      {sheet === 'report' && <ReportIssueModal onClose={close} />}
    </div>
  );
}

function SearchBox({ className }: { className: string }) {
  const navigate = useNavigate();
  return (
    <form
      role="search"
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get('q')).trim();
        navigate(q ? `/suggestions?q=${encodeURIComponent(q)}` : '/suggestions');
      }}
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      <input name="q" type="search" className="input pl-10" placeholder="Search suggestions" aria-label="Search suggestions" />
    </form>
  );
}

function TabLink({ to, label, icon: Icon, end }: NavItem) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${isActive ? 'text-primary-600 dark:text-primary-300' : 'text-ink-500 dark:text-ink-400'}`
      }
    >
      <Icon className="h-5 w-5" /> {label}
    </NavLink>
  );
}

function Choice({ icon: Icon, title, hint, onClick }: { icon: typeof Home; title: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-4 rounded-2xl border border-ink-200 p-4 text-left transition-colors hover:border-primary-400 hover:bg-primary-50 dark:border-ink-700 dark:hover:bg-primary-400/10">
      <Icon className="h-6 w-6 shrink-0 text-primary-600 dark:text-primary-300" />
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="muted block text-sm">{hint}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" />
    </button>
  );
}
