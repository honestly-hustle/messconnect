import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isConfigured = !!supabaseUrl && !!supabaseAnonKey;

/** AI reports and tagging need the Edge Functions deployed; off unless asked for. */
export const AI_ENABLED = import.meta.env.VITE_ENABLE_AI === 'true';

/**
 * A failed login comes back as an error in the URL. Read it before the client
 * below starts, because the client clears it.
 */
export const authRedirectError = (() => {
  const read = (s: string) => new URLSearchParams(s.replace(/^[#?]/, '')).get('error_description');
  return read(window.location.hash) ?? read(window.location.search);
})();

export const supabase = createClient(supabaseUrl || 'http://localhost', supabaseAnonKey || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Only this domain can sign in. The database enforces the same rule (migration 0014). */
export const ALLOWED_EMAIL_DOMAIN = '@sst.scaler.com';

export function isCollegeEmail(email: string) {
  const value = email.trim().toLowerCase();
  return value.endsWith(ALLOWED_EMAIL_DOMAIN) && value.indexOf('@') === value.length - ALLOWED_EMAIL_DOMAIN.length && value.indexOf('@') > 0;
}

/** Name and roll number as far as a college address gives them away: `name.25bcs10001@…`. */
export function profileFromEmail(email: string) {
  const [local] = email.toLowerCase().split('@');
  const roll = local.match(/\.(\d{2}[a-z]+\d+)$/)?.[1] ?? null;
  const name = (roll ? local.slice(0, -roll.length - 1) : local)
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
  return { name, rollNumber: roll?.toUpperCase() ?? null };
}

/** Which sign-in methods are switched on in the Supabase project. */
export async function fetchLoginMethods(): Promise<{ google: boolean; email: boolean }> {
  const res = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey! } });
  if (!res.ok) throw new Error('Could not load sign-in options');
  const { external } = await res.json();
  return { google: !!external?.google, email: !!external?.email };
}
