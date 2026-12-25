import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MailCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ALLOWED_EMAIL_DOMAIN, authRedirectError, fetchLoginMethods, isCollegeEmail } from '@/lib/supabase';
import { returnPath } from '@/lib/returnPath';
import { FullPageSpinner } from '@/components/ui/Page';
import Logo from '@/components/ui/Logo';

export default function LoginPage() {
  const { session, loading, signInWithGoogle, signInWithEmail } = useAuth();
  const { data: methods, isPending } = useQuery({ queryKey: ['login-methods'], queryFn: fetchLoginMethods, staleTime: Infinity });
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading || isPending) return <FullPageSpinner />;
  if (session) return <Navigate to={returnPath()} replace />;

  // If the settings request failed, offer both and let the attempt explain itself.
  const google = methods?.google ?? true;
  const emailLink = methods?.email ?? true;

  async function handleGoogle() {
    setBusy(true);
    await signInWithGoogle();
    setBusy(false);
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!isCollegeEmail(email)) {
      setEmailError(`Use your ${ALLOWED_EMAIL_DOMAIN} address.`);
      return;
    }
    setBusy(true);
    if (await signInWithEmail(email)) setSentTo(email.trim());
    setBusy(false);
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="flex flex-col justify-between gap-10 bg-primary-900 p-6 text-white sm:p-10 lg:p-14">
        <Logo />
        <div>
          <h1 className="max-w-lg text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">What's in the mess today?</h1>
          <p className="mt-4 max-w-md text-primary-100">
            See the menu, rate what you ate, vote on what should change, and follow every complaint until it's fixed.
          </p>
        </div>
        <p className="hidden text-sm text-primary-200 lg:block">For students of Scaler School of Technology</p>
      </div>

      <div className="flex items-start justify-center p-6 pt-10 sm:p-10 lg:items-center">
        <div className="w-full max-w-sm">
          {sentTo ? (
            <div>
              <MailCheck className="h-8 w-8 text-success-600 dark:text-success-300" />
              <h2 className="mt-4 text-2xl font-bold">Check your inbox</h2>
              <p className="muted mt-2 text-sm">
                We sent a sign-in link to <strong className="text-ink-900 dark:text-ink-100">{sentTo}</strong>. It can take a minute, and may land in spam.
              </p>
              <button type="button" className="btn-secondary mt-6" onClick={() => setSentTo('')}>Use a different email</button>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-bold">Sign in</h2>
              <p className="muted mt-1 text-sm">Use your {ALLOWED_EMAIL_DOMAIN} account.</p>

              {authRedirectError && (
                <p role="alert" className="mt-5 rounded-xl bg-danger-50 p-3 text-sm text-danger-700 dark:bg-danger-500/15 dark:text-danger-300">
                  {/database error|scaler\.com/i.test(authRedirectError)
                    ? `That account can't sign in. MessConnect only accepts ${ALLOWED_EMAIL_DOMAIN} accounts.`
                    : /expired|invalid/i.test(authRedirectError)
                      ? 'That sign-in link has expired or was already used. Please request a new one.'
                      : /external code|user profile from external/i.test(authRedirectError)
                        ? "Google sign-in isn't working right now. Please try again later or tell the mess committee."
                        : authRedirectError}
                </p>
              )}

              {google && (
                <button type="button" onClick={handleGoogle} disabled={busy} className="btn-secondary mt-6 w-full"><GoogleMark /> Continue with Google</button>
              )}
              {google && emailLink && (
                <div className="muted my-5 flex items-center gap-3 text-sm">
                  <span className="h-px flex-1 bg-ink-200 dark:bg-ink-800" />or<span className="h-px flex-1 bg-ink-200 dark:bg-ink-800" />
                </div>
              )}
              {emailLink && (
                <form onSubmit={handleEmail} noValidate className={google ? '' : 'mt-6'}>
                  <label htmlFor="email" className="label">College email</label>
                  <input
                    id="email" type="email" autoComplete="email" inputMode="email" className="input"
                    placeholder={`name${ALLOWED_EMAIL_DOMAIN}`} value={email}
                    aria-invalid={!!emailError} aria-describedby={emailError ? 'email-error' : undefined}
                    onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
                  />
                  {emailError && <p id="email-error" role="alert" className="mt-1.5 text-sm text-danger-600 dark:text-danger-300">{emailError}</p>}
                  <button type="submit" disabled={busy} className="btn-primary mt-3 w-full">{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
                </form>
              )}
            </>
          )}
          <p className="muted mt-8 text-sm"><a href="/privacy.html" className="underline">Privacy policy</a></p>
        </div>
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
