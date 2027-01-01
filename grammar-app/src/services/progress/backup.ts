import type { Uid } from '../../types/content';
import { moveProgress, PROGRESS_VERSION } from './movedUids';
import { isCardProgress, LevelProgress } from './ProgressStore';
import type { CardProgress } from './srs';

/** The backup file: review progress only, never API keys, stories or AI notes. Pure. */

const APP = 'nihongo-progress';
const UID = /^n[1-5]-(vocab|kanji|grammar)-\d+-\d+$/;

export interface Backup {
  /** ISO time the file was made; null if the file doesn't say. */
  createdAt: string | null;
  cards: LevelProgress;
}

export type BackupError = 'not-a-backup' | 'newer-version';

export function createBackup(cards: LevelProgress, now: Date): string {
  return JSON.stringify({ app: APP, version: PROGRESS_VERSION, createdAt: now.toISOString(), cards });
}

/** `nihongo-progress-2026-12-31.json`, in local time. */
export function backupFileName(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${APP}-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`;
}

const cleanRecord = ({ due, last, stability, difficulty, reps, lapses }: CardProgress): CardProgress => ({
  due, last, stability, difficulty, reps, lapses,
});

/** Reads a backup file. Damaged records are left out; a file without a single good one is refused. */
export function parseBackup(text: string): Backup | BackupError {
  let data: Record<string, unknown>;
  try {
    data = (JSON.parse(text) ?? {}) as Record<string, unknown>;
  } catch {
    return 'not-a-backup';
  }
  if (data.app !== APP || typeof data.version !== 'number') return 'not-a-backup';
  if (data.version > PROGRESS_VERSION) return 'newer-version';
  if (typeof data.cards !== 'object' || data.cards === null) return 'not-a-backup';

  const cards = Object.fromEntries(
    Object.entries(data.cards)
      .filter((e): e is [Uid, CardProgress] => UID.test(e[0]) && isCardProgress(e[1]))
      .map(([uid, record]) => [uid, cleanRecord(record)])
  );
  if (Object.keys(cards).length === 0) return 'not-a-backup';
  const createdAt =
    typeof data.createdAt === 'string' && !Number.isNaN(Date.parse(data.createdAt)) ? data.createdAt : null;
  return { createdAt, cards: moveProgress(cards, data.version) };
}

export interface RestorePlan {
  /** Studied only in the backup. */
  added: number;
  /** Reviewed more recently in the backup. */
  updated: number;
  /** In both, and at least as recent on this device. */
  kept: number;
  /** The records to write. */
  records: LevelProgress;
}

/**
 * What restoring does: the more recent review of each card wins, and nothing is deleted. So an
 * old backup never undoes newer reviews, and two devices can be combined.
 */
export function planRestore(current: LevelProgress, backup: LevelProgress): RestorePlan {
  const plan: RestorePlan = { added: 0, updated: 0, kept: 0, records: {} };
  for (const [uid, record] of Object.entries(backup)) {
    const here = current[uid];
    if (here && here.last >= record.last) {
      plan.kept++;
      continue;
    }
    if (here) plan.updated++;
    else plan.added++;
    plan.records[uid] = record;
  }
  return plan;
}
