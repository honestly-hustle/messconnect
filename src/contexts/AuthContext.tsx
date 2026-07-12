import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, isCollegeEmail } from '@/lib/supabase';
import type { AppUser } from '@/types';
import toast from 'react-hot-toast';

interface AuthContextValue {
  session: Session | null;
  profile: AppUser | null;
  loading: boolean;
  needsOnboarding: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string) => Promise<void>;
  completeOnboarding: (data: Partial<AppUser>) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase.from('users').select('*').eq('id', userId).maybeSingle();
    if (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to load profile', error);
    }
    setProfile(data ?? null);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) loadProfile(data.session.user.id).finally(() => setLoading(false));
      else setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) loadProfile(newSession.user.id);
      else setProfile(null);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: { hd: 'youtcollege.edu' }, // restricts Google account picker to college workspace, if applicable
      },
    });
    if (error) toast.error(error.message);
  }

  async function signInWithEmail(email: string) {
    if (!isCollegeEmail(email)) {
      toast.error('Please use your official college email address.');
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) toast.error(error.message);
    else toast.success('Check your inbox for a magic sign-in link.');
  }

  async function completeOnboarding(data: Partial<AppUser>) {
    if (!session) return;
    const { error } = await supabase.from('users').upsert({
      id: session.user.id,
      email: session.user.email,
      ...data,
    });
    if (error) {
      toast.error('Could not save your profile: ' + error.message);
      return;
    }
    await loadProfile(session.user.id);
    toast.success('Welcome to MessConnect!');
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  const needsOnboarding = !!session && !profile;

  return (
    <AuthContext.Provider
      value={{ session, profile, loading, needsOnboarding, signInWithGoogle, signInWithEmail, completeOnboarding, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
