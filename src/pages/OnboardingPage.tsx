import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { returnPath } from '@/lib/returnPath';
import { FullPageSpinner } from '@/components/ui/Page';
import Logo from '@/components/ui/Logo';
import ProfileForm from '@/components/ui/ProfileForm';

export default function OnboardingPage() {
  const { session, loading, needsOnboarding, signOut } = useAuth();

  if (loading) return <FullPageSpinner />;
  if (!session) return <Navigate to="/login" replace />;
  // Also the way out after saving: the profile exists, so this redirects.
  if (!needsOnboarding) return <Navigate to={returnPath()} replace />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <Logo />
      <h1 className="mt-8 text-3xl font-bold tracking-tight">One quick step</h1>
      <p className="muted mb-6 mt-1 text-sm">
        Other students see only your name, next to what you post. The committee can see the rest.
      </p>
      <ProfileForm submitLabel="Go to today's menu" onSaved={() => {}} />
      <p className="muted mt-6 text-center text-sm">
        Signed in as {session.user.email}. <button type="button" className="link" onClick={signOut}>Not you?</button>
      </p>
    </div>
  );
}
