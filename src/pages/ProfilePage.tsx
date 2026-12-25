import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, ChevronRight, LogOut, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useMyStats } from '@/hooks/useActivity';
import Avatar from '@/components/ui/Avatar';
import Modal from '@/components/ui/Modal';
import MyActivityFeed from '@/components/ui/MyActivityFeed';
import ProfileForm from '@/components/ui/ProfileForm';

export default function ProfilePage() {
  const { profile, signOut } = useAuth();
  const { data: stats } = useMyStats();
  const [editing, setEditing] = useState(false);

  if (!profile) return null;

  const details = [profile.roll_number, profile.year && `Year ${profile.year}`, profile.branch, profile.hostel].filter(Boolean).join(' · ');

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={profile.name} className="h-16 w-16 text-2xl" />
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="break-words text-2xl font-bold">{profile.name}</h1>
          <p className="muted text-sm">{details}</p>
          <p className="muted truncate text-sm">{profile.email}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setEditing(true)} className="btn-secondary"><Pencil className="h-4 w-4" /> Edit</button>
          <button type="button" onClick={signOut} className="btn-secondary"><LogOut className="h-4 w-4" /> Sign out</button>
        </div>
      </div>

      <dl className="card grid grid-cols-2 gap-y-5 p-5 sm:grid-cols-4">
        <Stat label="Meals rated" value={stats?.ratings} />
        <Stat label="Votes given" value={stats?.votes} />
        <Stat label="Suggestions" value={stats?.suggestions} />
        <Stat label="Issues reported" value={stats?.issues} />
      </dl>

      <Link to="/impact" className="card flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-ink-50 dark:hover:bg-ink-800/50 md:hidden">
        <CheckCheck className="h-5 w-5 text-success-600 dark:text-success-300" /> You said, we did <ChevronRight className="ml-auto h-5 w-5 text-ink-400" />
      </Link>

      <section>
        <h2 className="mb-3 text-xl font-bold">Your posts</h2>
        <MyActivityFeed limit={50} />
      </section>

      {editing && (
        <Modal title="Edit profile" onClose={() => setEditing(false)}>
          <ProfileForm submitLabel="Save changes" onSaved={() => { toast.success('Profile saved'); setEditing(false); }} />
        </Modal>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="muted text-sm">{label}</dt>
      <dd className="font-display text-3xl font-bold tabular-nums">{value ?? '–'}</dd>
    </div>
  );
}
