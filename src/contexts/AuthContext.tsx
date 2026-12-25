import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { supabase, ALLOWED_EMAIL_DOMAIN } from '@/lib/supabase';
import type { AppUser } from '@/types';

export interface ProfileInput { name: string; roll_number: string; hostel: string; year: number; branch: string }

interface AuthContextValue {
  session: Session | null;
  profile: AppUser | null;
  loading: boolean;
  /** The profile request failed. This is not the same as "has no profile yet". */
  profileError: boolean;
  retryProfile: () => void;
  needsOnboarding: boolean;
  isStaff: boolean;
  signInWithGoogle: () => Promise<void>;
  /** Resolves to true once the link is on its way. */
  signInWithEmail: (email: string) => Promise<boolean>;
  saveProfile: (data: ProfileInput) => Promise<boolean>;
  signOut: () => Promise<void>;
}

/** Server failures reach us with no readable text (the message is literally "{}"), so they get their own wording. */
function emailSignInError(error: { status?: number; message: string }) {
  if (error.status === 429) return 'Too many sign-in emails right now. Please try again in a while.';
  if (error.status === undefined || error.status === 0) return "Can't reach MessConnect. Check your connection and try again.";
  if (error.status >= 500) return "We couldn't send your sign-in email. Please try again later or tell the mess committee.";
  return error.message;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    // Fires once straight away with the stored session, then on every change.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setReady(true);
      if (event === 'SIGNED_OUT') qc.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_profile').maybeSingle();
      if (error) throw error;
      return data as AppUser | null;
    },
  });
  const profile = userId ? profileQuery.data ?? null : null;

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: { hd: ALLOWED_EMAIL_DOMAIN.slice(1), prompt: 'select_account' },
      },
    });
    if (error) toast.error(error.message);
  }

  async function signInWithEmail(email: string) {
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) toast.error(emailSignInError(error));
    return !error;
  }

  async function saveProfile(input: ProfileInput) {
    const { error } = await supabase.rpc('save_my_profile', {
      p_name: input.name, p_roll_number: input.roll_number, p_hostel: input.hostel, p_year: input.year, p_branch: input.branch,
    });
    if (error) {
      toast.error(error.message);
      return false;
    }
    await qc.invalidateQueries({ queryKey: ['profile'] });
    return true;
  }

  async function signOut() {
    // "local" signs out this device even if the network request would fail.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) toast.error(error.message);
  }

  return (
    <AuthContext.Provider
      value={{
        session, profile,
        loading: !ready || (!!userId && profileQuery.isPending),
        profileError: !!userId && profileQuery.isError && !profile,
        retryProfile: () => void profileQuery.refetch(),
        needsOnboarding: !!userId && profileQuery.isSuccess && !profile,
        isStaff: profile?.role === 'committee' || profile?.role === 'admin',
        signInWithGoogle, signInWithEmail, saveProfile, signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
