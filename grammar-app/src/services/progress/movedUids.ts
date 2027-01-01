import type { LevelProgress } from './ProgressStore';

/** The uid changes since each saved format: version n progress goes through every entry from n on. */
const MOVES: Readonly<Record<number, Readonly<Record<string, string>>>> = {
  // 2027-01: 円い and 丸い were one word listed twice in N5 Lesson 10; the last row (不味い) took the
  // freed place (scripts/merge-duplicate-vocab.ts).
  1: { 'n5-vocab-10-32': 'n5-vocab-10-15', 'n5-vocab-10-52': 'n5-vocab-10-32' },
};

/** Version of the saved progress and of the backup file. A change that moves uids adds one. */
export const PROGRESS_VERSION = 2;

/** Progress saved under an older version, by today's uids. Of two records of one word, the more recent review stays. */
export function moveProgress(cards: LevelProgress, version: number): LevelProgress {
  let current = cards;
  for (let v = version; v < PROGRESS_VERSION; v++) {
    const moved: LevelProgress = {};
    for (const [uid, record] of Object.entries(current)) {
      const to = MOVES[v]?.[uid] ?? uid;
      if (!moved[to] || record.last > moved[to].last) moved[to] = record;
    }
    current = moved;
  }
  return current;
}
