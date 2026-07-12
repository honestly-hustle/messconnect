import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, MessageSquareText, AlertTriangle, UtensilsCrossed, Megaphone, Vote, Users, FileText, MapPin, Settings } from 'lucide-react';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/suggestions', label: 'Suggestions', icon: MessageSquareText },
  { to: '/admin/issues', label: 'Issues', icon: AlertTriangle },
  { to: '/admin/menu', label: 'Menu', icon: UtensilsCrossed },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/admin/polls', label: 'Polls', icon: Vote },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/venues', label: 'Venue Activity', icon: MapPin },
  { to: '/admin/reports', label: 'Reports', icon: FileText },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function AdminLayout() {
  return (
    <div className="grid gap-6 md:grid-cols-[200px_1fr]">
      <nav className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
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
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
