import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Mail } from 'lucide-react';

export default function LoginPage() {
  const { session, loading, signInWithGoogle, signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  if (loading) return null;
  if (session) return <Navigate to="/" replace />;

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    await signInWithEmail(email);
    setSending(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="mb-8 text-center">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 font-display text-xl font-bold text-white">
            MC
          </span>
          <h1 className="font-display text-2xl font-bold">MessConnect</h1>
          <p className="mt-1 text-sm text-slate-500">One place for menus, suggestions & issues.</p>
        </div>

        <div className="card p-6">
          <button onClick={signInWithGoogle} className="btn-secondary w-full">
            <img src="https://www.google.com/favicon.ico" alt="" className="h-4 w-4" />
            Continue with Google
          </button>

          <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            OR
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                placeholder="you@yourcollege.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input pl-9"
              />
            </div>
            <button type="submit" disabled={sending} className="btn-primary w-full">
              {sending ? 'Sending link…' : 'Send magic link'}
            </button>
          </form>
          <p className="mt-4 text-center text-xs text-slate-400">
            Only official college email addresses can sign in.
          </p>
        </div>
      </div>
    </div>
  );
}
