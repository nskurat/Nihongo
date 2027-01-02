import type { Level, Uid } from '../../types/content';
import { LESSON_RANGES } from '../../utils/levels';
import { moveProgress, PROGRESS_VERSION } from './movedUids';
import { CardProgress, Grade, isDue, review } from './srs';

/** Review records by item uid. An item never studied has no entry. */
export type LevelProgress = Record<Uid, CardProgress>;

export interface ReviewResult {
  /** The record before this review, for undo; null when the card was new. */
  previous: CardProgress | null;
  current: CardProgress;
  /** False when the browser refused the write; the review then lasts until the page closes. */
  saved: boolean;
}

/**
 * Where review progress lives. Same shape as services/ai/readingStorage.ts: a new backend is
 * one subclass plus one `setProgressStore` call.
 */
export abstract class BaseProgressStore {
  abstract getLevel(level: Level): Promise<LevelProgress>;
  abstract recordReview(uid: Uid, grade: Grade, today: number): Promise<ReviewResult>;
  /** Puts a record back as it was (null: never studied). Resolves to whether it was saved. */
  abstract restore(uid: Uid, record: CardProgress | null): Promise<boolean>;
  /** Writes many records at once, of any level, over the ones there. Resolves to whether all were saved. */
  abstract putRecords(records: LevelProgress): Promise<boolean>;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

const FIELDS = ['due', 'last', 'stability', 'difficulty', 'reps', 'lapses'] as const;

export const progressKey = (level: string): string => `nihongo_progress_${level.toLowerCase()}`;
const keyOfUid = (uid: Uid): string => progressKey(uid.split('-')[0]);

export function isCardProgress(value: unknown): value is CardProgress {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return FIELDS.every((f) => Number.isFinite(record[f])) && (record.stability as number) > 0;
}

/**
 * Unreadable data counts as no progress; a single damaged record is dropped on its own. Progress
 * from before a uid change is read under today's uids, and saved that way by the next write.
 */
function parseCards(raw: string | null): LevelProgress {
  if (!raw) return {};
  try {
    const { cards, version } = (JSON.parse(raw) ?? {}) as { cards?: unknown; version?: unknown };
    if (typeof cards !== 'object' || cards === null) return {};
    const good = Object.fromEntries(Object.entries(cards).filter((e): e is [string, CardProgress] => isCardProgress(e[1])));
    return moveProgress(good, typeof version === 'number' ? version : 1);
  } catch (e) {
    console.error('ProgressStore: unreadable progress', e);
    return {};
  }
}

/** Reading `window.localStorage` itself throws when the browser blocks site data. */
function browserStorage(): KeyValueStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * One localStorage key per level. Every write re-reads its key first, so two open tabs
 * don't undo each other's reviews.
 */
export class LocalStorageProgressStore extends BaseProgressStore {
  /** Levels whose last write failed: kept here so the session can go on. */
  private unsaved = new Map<string, string>();

  constructor(private storage: KeyValueStorage | null = browserStorage()) {
    super();
  }

  private read(key: string): LevelProgress {
    try {
      return parseCards(this.unsaved.get(key) ?? this.storage?.getItem(key) ?? null);
    } catch (e) {
      console.error('ProgressStore: failed to read progress', e);
      return {};
    }
  }

  private write(key: string, cards: LevelProgress): boolean {
    const raw = JSON.stringify({ version: PROGRESS_VERSION, cards });
    try {
      if (!this.storage) throw new Error('storage is not available');
      this.storage.setItem(key, raw);
      this.unsaved.delete(key);
      return true;
    } catch (e) {
      console.error('ProgressStore: failed to save progress', e);
      this.unsaved.set(key, raw);
      return false;
    }
  }

  async getLevel(level: Level): Promise<LevelProgress> {
    return this.read(progressKey(level));
  }

  async recordReview(uid: Uid, grade: Grade, today: number): Promise<ReviewResult> {
    const key = keyOfUid(uid);
    const cards = this.read(key);
    const previous = cards[uid] ?? null;
    const current = review(previous, grade, today);
    return { previous, current, saved: this.write(key, { ...cards, [uid]: current }) };
  }

  async restore(uid: Uid, record: CardProgress | null): Promise<boolean> {
    const key = keyOfUid(uid);
    const cards = { ...this.read(key) };
    if (record) cards[uid] = record;
    else delete cards[uid];
    return this.write(key, cards);
  }

  async putRecords(records: LevelProgress): Promise<boolean> {
    const byKey = new Map<string, LevelProgress>();
    for (const [uid, record] of Object.entries(records)) {
      const key = keyOfUid(uid);
      if (!byKey.has(key)) byKey.set(key, {});
      byKey.get(key)![uid] = record;
    }
    const saved = [...byKey].map(([key, cards]) => this.write(key, { ...this.read(key), ...cards }));
    return saved.every(Boolean);
  }
}

let currentStore: BaseProgressStore = new LocalStorageProgressStore();

/** Swap the progress backend. */
export function setProgressStore(store: BaseProgressStore): void {
  currentStore = store;
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Calls `listener` after every change made in this tab. Returns the unsubscribe function. */
export function subscribeProgress(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const progressRepository = {
  getLevel: (level: Level) => currentStore.getLevel(level),
  /** Every level's records in one map; uids are unique across levels. */
  async getAll(): Promise<LevelProgress> {
    const levels = Object.keys(LESSON_RANGES) as Level[];
    return Object.assign({}, ...(await Promise.all(levels.map((level) => currentStore.getLevel(level)))));
  },
  async recordReview(uid: Uid, grade: Grade, today: number): Promise<ReviewResult> {
    const result = await currentStore.recordReview(uid, grade, today);
    notify();
    return result;
  },
  async restore(uid: Uid, record: CardProgress | null): Promise<boolean> {
    const saved = await currentStore.restore(uid, record);
    notify();
    return saved;
  },
  /**
   * After a wrong quiz answer: a card already in review becomes due today, its memory estimate
   * unchanged. Resolves to whether the card is now waiting in Review; a card never studied is not.
   */
  async makeDue(uid: Uid, today: number): Promise<boolean> {
    const record = (await currentStore.getLevel(uid.split('-')[0].toUpperCase() as Level))[uid];
    if (!record) return false;
    if (isDue(record, today)) return true;
    return progressRepository.putRecords({ [uid]: { ...record, due: today } });
  },
  /**
   * Starts reviewing cards missed in a quiz, as if each was marked "Again" today. A card already in
   * review is left as it is. Resolves to whether all were saved.
   */
  async addMissed(uids: Uid[], today: number): Promise<boolean> {
    const studied = await progressRepository.getAll();
    const fresh = uids.filter((uid) => !studied[uid]);
    return progressRepository.putRecords(Object.fromEntries(fresh.map((uid) => [uid, review(null, 'again', today)])));
  },
  async putRecords(records: LevelProgress): Promise<boolean> {
    const saved = await currentStore.putRecords(records);
    notify();
    return saved;
  },
};
