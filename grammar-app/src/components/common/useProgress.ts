import { useEffect, useState } from 'react';

const load = () =>
  Promise.all([
    import('../../services/progress/ProgressStore'),
    import('../../services/progress/session'),
    import('../../services/progress/srs'),
    import('../../services/progress/lessonProgress'),
  ]).then(([store, session, srs, lessons]) => ({ ...store, ...session, ...srs, ...lessons }));

export type ProgressCode = Awaited<ReturnType<typeof load>>;

/**
 * Something worked out from the saved review progress; null until it is known. The progress code
 * is imported on demand, so this adds almost nothing to the initial load. Reads again after every
 * review and when the tab is shown again, which may be another day.
 * `read` must keep its identity between renders.
 */
export function useProgress<T>(read: (code: ProgressCode) => Promise<T>): T | null {
  const [state, setState] = useState<{ read: typeof read; value: T } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    let refresh = () => {};
    const onVisible = () => {
      if (!document.hidden) refresh();
    };

    load().then(
      (code) => {
        if (cancelled) return;
        refresh = () => {
          void read(code).then((value) => {
            if (!cancelled) setState({ read, value });
          });
        };
        unsubscribe = code.subscribeProgress(refresh);
        refresh();
      },
      // Offline or a stale deploy: the page works, only its progress is missing.
      () => {}
    );
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [read]);

  // A value read for something else (the lesson list of another level) is never shown.
  return state?.read === read ? state.value : null;
}
