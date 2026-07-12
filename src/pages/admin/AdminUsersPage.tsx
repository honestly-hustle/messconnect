import { useState } from 'react';
import { Download, ShieldCheck, ShieldOff } from 'lucide-react';
import { useAdminUsers, useUpdateUserRole, useToggleBanUser, exportToCsv } from '@/hooks/useAdmin';
import type { UserRole } from '@/types';

const ROLES: UserRole[] = ['student', 'committee', 'admin'];

export default function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const { data: users, isLoading } = useAdminUsers(search);
  const updateRole = useUpdateUserRole();
  const toggleBan = useToggleBanUser();

  function handleExport() {
    exportToCsv(
      'users.csv',
      (users ?? []).map((u) => ({
        name: u.name, roll_number: u.roll_number, email: u.email,
        hostel: u.hostel ?? '', year: u.year ?? '', branch: u.branch ?? '',
        role: u.role, is_banned: u.is_banned, points: u.points,
      }))
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold">Users</h1>
          <p className="text-sm text-slate-500">Manage roles and moderate accounts.</p>
        </div>
        <button onClick={handleExport} className="btn-secondary"><Download className="h-4 w-4" /> Export CSV</button>
      </div>

      <input className="input" placeholder="Search by name, roll number, or email…" value={search} onChange={(e) => setSearch(e.target.value)} />

      {isLoading && <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="skeleton h-14 w-full" />)}</div>}

      <div className="card divide-y divide-slate-100 dark:divide-slate-800">
        {users?.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex items-center gap-3">
              <img src={u.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${u.name}`} className="h-9 w-9 rounded-full" />
              <div>
                <p className="text-sm font-medium">{u.name} {u.is_banned && <span className="ml-1 text-xs text-danger-600">(banned)</span>}</p>
                <p className="text-xs text-slate-400">{u.roll_number} · {u.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                className="input w-auto py-1.5 text-xs"
                value={u.role}
                onChange={(e) => updateRole.mutate({ userId: u.id, role: e.target.value as UserRole })}
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <button
                onClick={() => toggleBan.mutate({ userId: u.id, banned: !u.is_banned })}
                className={`btn-secondary px-2 py-1.5 ${u.is_banned ? 'text-success-600' : 'text-danger-600'}`}
                title={u.is_banned ? 'Unban' : 'Ban'}
              >
                {u.is_banned ? <ShieldCheck className="h-4 w-4" /> : <ShieldOff className="h-4 w-4" />}
              </button>
            </div>
          </div>
        ))}
        {!isLoading && !users?.length && <p className="p-6 text-center text-sm text-slate-400">No users found.</p>}
      </div>
    </div>
  );
}
