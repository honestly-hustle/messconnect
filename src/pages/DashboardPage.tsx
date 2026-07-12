import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, MessageSquareText, AlertTriangle, Megaphone } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTodayMenu, useQrMealDetection, useMyRatingFor, useRegisterMealScan, currentMealSlot } from '@/hooks/useMeals';
import { useSuggestions } from '@/hooks/useSuggestions';
import { useOpenIssuesCount } from '@/hooks/useIssues';
import { useActivePolls } from '@/hooks/usePolls';
import { useAnnouncements } from '@/hooks/useAnnouncements';
import MealRatingModal from '@/components/meals/MealRatingModal';
import SuggestionCard from '@/components/suggestions/SuggestionCard';
import PollCard from '@/components/ui/PollCard';
import MyActivityFeed from '@/components/ui/MyActivityFeed';
import type { MealType } from '@/types';

const MEALS: { key: MealType; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'snacks', label: 'Snacks' },
  { key: 'dinner', label: 'Dinner' },
];

export default function DashboardPage() {
  const { profile } = useAuth();
  const { data: todayMenu } = useTodayMenu();
  const qrMenuDay = useQrMealDetection();
  const { data: trendingPages } = useSuggestions({ sort: 'trending' });
  const trending = trendingPages?.pages.flat();
  const { data: openIssuesCount = 0 } = useOpenIssuesCount();
  const { data: polls } = useActivePolls();
  const { data: announcements } = useAnnouncements(3);
  const [dismissedRating, setDismissedRating] = useState(false);
  const registerScan = useRegisterMealScan();

  // Tapping a meal tab lets a student rate ANY meal independently, not just
  // whichever one the QR flow (below) auto-detected — see handleTapRate.
  const [selectedMeal, setSelectedMeal] = useState<MealType>(currentMealSlot());
  const [showTapRatingModal, setShowTapRatingModal] = useState(false);
  const selectedMenuDay = todayMenu?.find((m) => m.meal === selectedMeal);
  const { data: selectedMealRating } = useMyRatingFor(selectedMenuDay?.id);

  const activeSlot = currentMealSlot();
  const activeMenuDay = qrMenuDay ?? todayMenu?.find((m) => m.meal === activeSlot);
  const { data: myRating } = useMyRatingFor(activeMenuDay?.id);

  const showRatingModal = !!qrMenuDay && !myRating && !dismissedRating;

  async function handleTapRate() {
    if (!selectedMenuDay) return;
    await registerScan.mutateAsync(selectedMenuDay.id);
    setShowTapRatingModal(true);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Hey{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''} 👋</h1>
        <p className="text-sm text-slate-500">Here's what's happening in the mess today.</p>
      </div>

      {/* Meal type header tabs — tap any meal to rate it independently */}
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {MEALS.map((m) => (
          <button
            key={m.key}
            onClick={() => setSelectedMeal(m.key)}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition ${
              selectedMeal === m.key ? 'bg-white shadow-softer dark:bg-slate-700' : 'text-slate-500'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-primary-600 to-primary-500 p-5 text-white">
          <p className="text-xs uppercase tracking-wide text-primary-100">Today's {MEALS.find((m) => m.key === selectedMeal)?.label}</p>
          <h2 className="mt-1 font-display text-xl font-bold">
            {selectedMenuDay?.items?.map((i) => i.name).join(', ') || 'Menu not published yet'}
          </h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap gap-2">
            {(selectedMenuDay?.items ?? []).map((item) => (
              <span key={item.id} className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{item.name}</span>
            ))}
          </div>
          {selectedMealRating ? (
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className={`h-4 w-4 ${selectedMealRating.rating >= n ? 'fill-warning-500 text-warning-500' : 'text-slate-300 dark:text-slate-700'}`} />
              ))}
              <span className="ml-1 text-xs text-slate-400">You rated this meal</span>
            </div>
          ) : (
            <button onClick={handleTapRate} disabled={!selectedMenuDay} className="btn-secondary py-1.5 text-xs disabled:opacity-40">
              <Star className="h-3.5 w-3.5 text-warning-500" /> Rate this meal
            </button>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <QuickAction to="/suggestions" icon={MessageSquareText} label="Suggest Item" />
        <QuickAction to="/issues" icon={AlertTriangle} label="Report Issue" />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold">Trending Suggestions</h2>
            <Link to="/suggestions" className="text-xs font-medium text-primary-600 hover:underline">See all</Link>
          </div>
          <div className="space-y-3">
            {trending?.slice(0, 3).map((s) => <SuggestionCard key={s.id} suggestion={s} />)}
            {!trending?.length && <div className="card p-6 text-center text-sm text-slate-500">No suggestions yet.</div>}
          </div>
        </div>

        <div className="space-y-4">
          <MyActivityFeed />

          <div className="card p-5">
            <div className="mb-2 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning-600" />
              <h3 className="font-display font-semibold">Open Issues</h3>
            </div>
            <p className="text-3xl font-bold">{openIssuesCount}</p>
            <Link to="/issues" className="mt-2 inline-block text-xs font-medium text-primary-600 hover:underline">View all issues</Link>
          </div>

          {polls?.map((poll) => <PollCard key={poll.id} poll={poll} />)}

          <div className="card p-5">
            <div className="mb-2 flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary-600" />
              <h3 className="font-display font-semibold">Announcements</h3>
            </div>
            {!announcements?.length && <p className="text-sm text-slate-500">No new announcements right now — check back later.</p>}
            <div className="space-y-3">
              {announcements?.map((a) => (
                <div key={a.id} className={a.is_highlighted ? 'rounded-lg bg-warning-50 p-2 dark:bg-warning-600/10' : ''}>
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-slate-500">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showRatingModal && qrMenuDay && (
        <MealRatingModal menuDay={qrMenuDay} onClose={() => setDismissedRating(true)} onSkip={() => setDismissedRating(true)} />
      )}

      {showTapRatingModal && selectedMenuDay && (
        <MealRatingModal
          menuDay={selectedMenuDay}
          onClose={() => setShowTapRatingModal(false)}
          onSkip={() => setShowTapRatingModal(false)}
        />
      )}
    </div>
  );
}

function QuickAction({ to, icon: Icon, label }: { to: string; icon: typeof Star; label: string }) {
  return (
    <Link to={to} className="card flex flex-col items-center gap-2 p-4 text-center transition hover:shadow-glow">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-600/10">
        <Icon className="h-5 w-5" />
      </span>
      <span className="text-xs font-medium">{label}</span>
    </Link>
  );
}
