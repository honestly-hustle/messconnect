import { Link } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import { useSuggestions } from '@/hooks/useSuggestions';
import { useOpenIssuesCount } from '@/hooks/useIssues';
import { useActivePolls } from '@/hooks/usePolls';
import { useAnnouncements } from '@/hooks/useAnnouncements';
import TodayMenu from '@/components/meals/TodayMenu';
import SuggestionCard from '@/components/suggestions/SuggestionCard';
import PollCard from '@/components/ui/PollCard';
import MyActivityFeed from '@/components/ui/MyActivityFeed';
import { EmptyState, ErrorState, Skeletons } from '@/components/ui/Page';
import { formatDay } from '@/lib/format';

export default function DashboardPage() {
  const trending = useSuggestions({ sort: 'trending' });
  const top = trending.data?.pages[0]?.filter((s) => s.status !== 'implemented' && s.status !== 'rejected').slice(0, 3);
  const { data: openIssues } = useOpenIssuesCount();
  const { data: polls } = useActivePolls();
  const { data: announcements } = useAnnouncements(3);

  return (
    <>
    <h1 className="sr-only">Home</h1>
    <div className="space-y-8">

      {announcements?.map((a) => (
        <article key={a.id} className={`rounded-2xl p-4 ${a.is_highlighted ? 'bg-warning-100 text-ink-900 dark:bg-warning-500/20 dark:text-ink-50' : 'card'}`}>
          <h2 className="font-semibold">{a.title}</h2>
          <p className="mt-0.5 whitespace-pre-line text-sm opacity-80">{a.body}</p>
          {a.event_date && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium"><Calendar className="h-4 w-4" /> {formatDay(a.event_date)}</p>}
        </article>
      ))}

      <TodayMenu />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xl font-bold">Top suggestions</h2>
            <Link to="/suggestions" className="link text-sm">See all</Link>
          </div>
          {trending.isPending && <Skeletons />}
          {trending.isError && <ErrorState what="suggestions" onRetry={trending.refetch} />}
          {top && !top.length && <EmptyState title="No suggestions yet" hint="Use the + button to post the first one." />}
          <div className="space-y-3">{top?.map((s) => <SuggestionCard key={s.id} suggestion={s} />)}</div>
        </section>

        <div className="space-y-8">
          {!!polls?.length && (
            <section>
              <h2 className="mb-3 text-xl font-bold">Vote now</h2>
              <div className="space-y-3">{polls.map((poll) => <PollCard key={poll.id} poll={poll} />)}</div>
            </section>
          )}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xl font-bold">Your posts</h2>
              {!!openIssues && <Link to="/issues" className="link text-sm">{openIssues} open issue{openIssues === 1 ? '' : 's'}</Link>}
            </div>
            <MyActivityFeed />
          </section>
        </div>
      </div>
    </div>
    </>
  );
}
