import { useEffect, useState } from 'react';

/**
 * How many cards are due today, over all levels. The progress code is imported on demand, so
 * the header adds almost nothing to the initial load. Recounts after every review and when
 * the tab is shown again, which may be another day.
 */
export function useDueCount(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    let recount = () => {};
    const onVisible = () => {
      if (!document.hidden) recount();
    };

    Promise.all([
      import('../../services/progress/ProgressStore'),
      import('../../services/progress/session'),
      import('../../services/progress/srs'),
    ]).then(
      ([{ progressRepository, subscribeProgress }, { dueUids }, { dayNumber }]) => {
        if (cancelled) return;
        recount = () => {
          void progressRepository.getAll().then((all) => {
            if (!cancelled) setCount(dueUids(all, dayNumber(new Date())).length);
          });
        };
        unsubscribe = subscribeProgress(recount);
        recount();
      },
      // Offline or a stale deploy: the link still works, only its number is missing.
      () => {}
    );
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return count;
}
