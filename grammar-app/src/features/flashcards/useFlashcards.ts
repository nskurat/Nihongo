import { useCallback, useEffect, useRef, useState } from 'react';
import { ContentError } from '../../services/content/ContentSource';
import { LevelProgress, progressRepository } from '../../services/progress/ProgressStore';
import { CardProgress, dayNumber, Grade } from '../../services/progress/srs';
import { answer, countNew, nextDue, Session, startSession } from '../../services/progress/session';
import type { Uid } from '../../types/content';
import type { StudyDeck } from './loadDeck';

interface LastGrade {
  uid: Uid;
  previous: CardProgress | null;
  session: Session;
}

const today = () => dayNumber(new Date());

/** One study session over the deck `load` returns. `load` must keep its identity between renders. */
export function useFlashcards(load: () => Promise<StudyDeck>) {
  const [loaded, setLoaded] = useState<StudyDeck | null>(null);
  const [error, setError] = useState<ContentError | null>(null);
  const [progress, setProgress] = useState<LevelProgress>({});
  const [session, setSession] = useState<Session>({ queue: [], done: [] });
  /** Counts every change of what is on screen, also when "Again" shows the same card. */
  const [turn, setTurn] = useState(0);
  const [lastGrade, setLastGrade] = useState<LastGrade | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // A second tap before the first is stored must not grade the next card.
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    load().then(
      (deck) => {
        if (cancelled) return;
        setLoaded(deck);
        setProgress(deck.progress);
        setSession(startSession([...deck.items.keys()], deck.progress, today()));
      },
      (err: unknown) => {
        if (!cancelled) setError(err instanceof ContentError ? err : new ContentError('load-failed', err));
      }
    );
    return () => {
      cancelled = true;
    };
  }, [load]);

  const uid = session.queue[0];

  const grade = useCallback(
    async (g: Grade) => {
      if (busy.current || !uid) return;
      busy.current = true;
      try {
        const result = await progressRepository.recordReview(uid, g, today());
        setProgress((p) => ({ ...p, [uid]: result.current }));
        setSaveFailed(!result.saved);
        setLastGrade({ uid, previous: result.previous, session });
        setSession(answer(session, g));
        setTurn((t) => t + 1);
      } finally {
        busy.current = false;
      }
    },
    [uid, session]
  );

  const undo = useCallback(async () => {
    if (busy.current || !lastGrade) return;
    busy.current = true;
    try {
      const { uid: undone, previous } = lastGrade;
      setSaveFailed(!(await progressRepository.restore(undone, previous)));
      setProgress((p) => {
        const next = { ...p };
        if (previous) next[undone] = previous;
        else delete next[undone];
        return next;
      });
      setSession(lastGrade.session);
      setTurn((t) => t + 1);
      setLastGrade(null);
    } finally {
      busy.current = false;
    }
  }, [lastGrade]);

  const deckUids = loaded ? [...loaded.items.keys()] : [];

  const startNext = () => {
    setLastGrade(null);
    setSession(startSession(deckUids, progress, today()));
    setTurn((t) => t + 1);
  };

  // A lesson looks ahead within itself, a review across everything studied.
  const due = nextDue(loaded?.lookAhead === 'all' ? Object.keys(progress) : deckUids, progress);
  return {
    loading: !loaded && !error,
    error,
    item: uid ? loaded?.items.get(uid) : undefined,
    isNew: !!uid && !progress[uid],
    hasTwin: !!uid && !!loaded?.twins.has(uid),
    position: session.done.length + 1,
    total: session.done.length + session.queue.length,
    doneCount: session.done.length,
    dueTomorrow: session.done.filter((id) => progress[id]?.due === today() + 1).length,
    /** Days until the deck's next due card; null when nothing has been studied. */
    nextDueIn: due === null ? null : due - today(),
    deckSize: deckUids.length,
    newLeft: countNew(deckUids, progress),
    turn,
    canUndo: !!lastGrade,
    saveFailed,
    grade,
    undo,
    startNext,
  };
}
