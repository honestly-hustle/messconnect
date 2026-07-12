import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/components/layout/AppLayout';
import LoginPage from '@/pages/LoginPage';
import OnboardingPage from '@/pages/OnboardingPage';
import DashboardPage from '@/pages/DashboardPage';
import SuggestionBoardPage from '@/pages/SuggestionBoardPage';
import IssuesPage from '@/pages/IssuesPage';
import ProfilePage from '@/pages/ProfilePage';
import FullPageSpinner from '@/components/ui/FullPageSpinner';

// Less-frequently visited or heavier (Recharts-laden) routes are code-split
// so the initial bundle only pays for the core student flow above.
const SuggestionDetailPage = lazy(() => import('@/pages/SuggestionDetailPage'));
const IssueDetailPage = lazy(() => import('@/pages/IssueDetailPage'));
const YouSaidWeDidPage = lazy(() => import('@/pages/YouSaidWeDidPage'));
const AdminLayout = lazy(() => import('@/components/admin/AdminLayout'));
const AdminOverviewPage = lazy(() => import('@/pages/admin/AdminOverviewPage'));
const AdminSuggestionsPage = lazy(() => import('@/pages/admin/AdminSuggestionsPage'));
const AdminIssuesPage = lazy(() => import('@/pages/admin/AdminIssuesPage'));
const AdminMenuPage = lazy(() => import('@/pages/admin/AdminMenuPage'));
const AdminAnnouncementsPage = lazy(() => import('@/pages/admin/AdminAnnouncementsPage'));
const AdminPollsPage = lazy(() => import('@/pages/admin/AdminPollsPage'));
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage'));
const AdminReportsPage = lazy(() => import('@/pages/admin/AdminReportsPage'));
const AdminVenuesPage = lazy(() => import('@/pages/admin/AdminVenuesPage'));
const AdminSettingsPage = lazy(() => import('@/pages/admin/AdminSettingsPage'));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, profile, loading, needsOnboarding } = useAuth();

  if (loading) return <FullPageSpinner />;
  if (!session) return <Navigate to="/login" replace />;
  if (needsOnboarding) return <Navigate to="/onboarding" replace />;
  if (profile?.is_banned) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="text-xl font-semibold text-danger-600">Account suspended</h1>
          <p className="mt-2 text-sm text-slate-500">
            Your access has been restricted by the mess committee. Contact them directly if you think this is a mistake.
          </p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

function StaffRoute({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  if (profile && profile.role !== 'committee' && profile.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="suggestions" element={<SuggestionBoardPage />} />
          <Route path="suggestions/:id" element={<SuggestionDetailPage />} />
          <Route path="issues" element={<IssuesPage />} />
          <Route path="issues/:id" element={<IssueDetailPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="impact" element={<YouSaidWeDidPage />} />

          <Route
            path="admin"
            element={
              <StaffRoute>
                <AdminLayout />
              </StaffRoute>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="suggestions" element={<AdminSuggestionsPage />} />
            <Route path="issues" element={<AdminIssuesPage />} />
            <Route path="menu" element={<AdminMenuPage />} />
            <Route path="announcements" element={<AdminAnnouncementsPage />} />
            <Route path="polls" element={<AdminPollsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="venues" element={<AdminVenuesPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
