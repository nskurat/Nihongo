import type { Uid } from '../../types/content';
import type { LevelProgress } from './ProgressStore';
import { Grade, isDue } from './srs';

/** New cards a session introduces, so a 196-word lesson is never one sitting. */
export const NEW_PER_SESSION = 10;
/** Cards shown before one marked "Again" comes back. */
const AGAIN_GAP = 5;

export interface Session {
  /** Cards still to answer; the first one is on screen. */
  queue: Uid[];
  /** Cards finished, in order. */
  done: Uid[];
}

/**
 * What to study now: due cards, longest overdue first, then new ones in deck order.
 * New cards already started today count towards the batch, so reopening a half-finished
 * session continues it, while reopening a finished one starts the next ten.
 */
export function startSession(deck: Uid[], progress: LevelProgress, today: number): Session {
  const due = deck
    .filter((uid) => progress[uid] && isDue(progress[uid], today))
    .sort((a, b) => progress[a].due - progress[b].due);
  const startedToday = deck.filter((uid) => progress[uid]?.reps === 1 && progress[uid].last === today).length;
  const fresh = deck.filter((uid) => !progress[uid]).slice(0, NEW_PER_SESSION - (startedToday % NEW_PER_SESSION));
  return { queue: [...due, ...fresh], done: [] };
}

/** "Again" puts the current card back a few places later; any other grade finishes it. */
export function answer({ queue, done }: Session, grade: Grade): Session {
  const [current, ...rest] = queue;
  if (grade !== 'again') return { queue: rest, done: [...done, current] };
  return { queue: [...rest.slice(0, AGAIN_GAP), current, ...rest.slice(AGAIN_GAP)], done };
}

export const dueUids = (progress: LevelProgress, today: number): Uid[] =>
  Object.keys(progress).filter((uid) => isDue(progress[uid], today));

export const countNew = (deck: Uid[], progress: LevelProgress): number => deck.filter((uid) => !progress[uid]).length;

/** The next day anything in the deck is due, or null when nothing has been studied. */
export function nextDue(deck: Uid[], progress: LevelProgress): number | null {
  const days = deck.flatMap((uid) => (progress[uid] ? [progress[uid].due] : []));
  return days.length ? Math.min(...days) : null;
}
