import { useState } from 'react';
import { Download } from 'lucide-react';
import { exportToCsv, useAdminUsers, useToggleBanUser, useUpdateUserRole } from '@/hooks/useAdmin';
import { useDebounced } from '@/hooks/useDebounced';
import { useAuth } from '@/contexts/AuthContext';
import Avatar from '@/components/ui/Avatar';
import { ErrorState, PageHeader, Skeletons } from '@/components/ui/Page';
import type { UserRole } from '@/types';

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'committee', label: 'Committee' },
  { value: 'admin', label: 'Admin' },
];

export default function AdminUsersPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [search, setSearch] = useState('');
  const { data: users, isPending, isError, refetch } = useAdminUsers(useDebounced(search));
  const updateRole = useUpdateUserRole();
  const toggleBan = useToggleBanUser();

  function handleExport() {
    exportToCsv('students.csv', (users ?? []).map((u) => ({
      name: u.name, roll_number: u.roll_number ?? '', email: u.email, hostel: u.hostel ?? '', year: u.year ?? '', branch: u.branch ?? '', role: u.role, suspended: u.is_banned,
    })));
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Students" hint={isAdmin ? 'Committee members can run this area. Only admins can change roles.' : 'Only admins can change roles.'}>
        <button type="button" onClick={handleExport} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>
      </PageHeader>
      <input type="search" className="input" placeholder="Search by name, roll number or email" aria-label="Search students" value={search} onChange={(e) => setSearch(e.target.value)} />
      {isPending && <Skeletons count={5} className="h-16" />}
      {isError && <ErrorState what="students" onRetry={refetch} />}
      {users && !users.length && <p className="muted text-sm">Nobody matches that search.</p>}
      {!!users?.length && (
        <ul className="card divide-y divide-ink-100 dark:divide-ink-800">
          {users.map((u) => {
            const isSelf = u.id === profile?.id;
            const canSuspend = !isSelf && (isAdmin || u.role === 'student');
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-3 p-4">
                <Avatar name={u.name} />
                <div className="min-w-0 flex-1 basis-48 text-sm">
                  <p className="font-medium">{u.name}{isSelf && ' (you)'} {u.is_banned && <span className="badge ml-1 bg-danger-50 text-danger-700 dark:bg-danger-500/15 dark:text-danger-300">Suspended</span>}</p>
                  <p className="muted truncate">{[u.roll_number, u.email].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="flex gap-2">
                  <select aria-label={`Role of ${u.name}`} className="input w-auto disabled:opacity-60" disabled={!isAdmin || isSelf} value={u.role}
                    onChange={(e) => {
                      const role = e.target.value as UserRole;
                      if (role === 'admin' && !confirm(`Make ${u.name} an admin? They will be able to change everyone's role.`)) return;
                      updateRole.mutate({ userId: u.id, role });
                    }}>
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                  {canSuspend && (
                    <button type="button" className="btn-secondary" onClick={() => { if (u.is_banned || confirm(`Suspend ${u.name}? They lose access until you lift it.`)) toggleBan.mutate({ userId: u.id, banned: !u.is_banned }); }}>
                      {u.is_banned ? 'Lift suspension' : 'Suspend'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {users?.length === 200 && <p className="muted text-sm">Showing the newest 200. Search to find someone else.</p>}
    </div>
  );
}
