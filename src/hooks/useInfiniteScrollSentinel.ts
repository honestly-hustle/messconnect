import { useEffect, useRef } from 'react';

/** Fires `onIntersect` when the returned ref's element scrolls into view — the
 * standard sentinel-div pattern for infinite scroll, without a scroll listener. */
export function useInfiniteScrollSentinel(onIntersect: () => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || !enabled) return;
    const observer = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) onIntersect(); },
      { rootMargin: '200px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [onIntersect, enabled]);

  return ref;
}
