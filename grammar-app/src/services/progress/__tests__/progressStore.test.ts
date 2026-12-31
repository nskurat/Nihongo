import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalStorageProgressStore, progressKey } from '../ProgressStore';

const DAY = 20_000;
const UID = 'n5-vocab-1-1';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('LocalStorageProgressStore', () => {
  it('saves a review under its level and reads it back', async () => {
    const storage = memoryStorage();
    const result = await new LocalStorageProgressStore(storage).recordReview(UID, 'good', DAY);
    expect(result).toMatchObject({ previous: null, saved: true, current: { due: DAY + 2 } });
    expect([...storage.data.keys()]).toEqual(['nihongo_progress_n5']);
    const reopened = new LocalStorageProgressStore(storage);
    expect(await reopened.getLevel('N5')).toEqual({ [UID]: result.current });
    expect(await reopened.getLevel('N4')).toEqual({});
  });

  it('restores the record as it was, or removes it if the card was new', async () => {
    const store = new LocalStorageProgressStore(memoryStorage());
    const first = await store.recordReview(UID, 'good', DAY);
    const second = await store.recordReview(UID, 'again', DAY + 2);
    expect(second.previous).toEqual(first.current);
    expect(await store.restore(UID, second.previous)).toBe(true);
    expect(await store.getLevel('N5')).toEqual({ [UID]: first.current });
    await store.restore(UID, first.previous);
    expect(await store.getLevel('N5')).toEqual({});
  });

  it('keeps reviews made in another tab', async () => {
    const storage = memoryStorage();
    const [a, b] = [new LocalStorageProgressStore(storage), new LocalStorageProgressStore(storage)];
    await a.recordReview('n5-vocab-1-1', 'good', DAY);
    await b.recordReview('n5-vocab-1-2', 'good', DAY);
    await a.recordReview('n5-vocab-1-3', 'good', DAY);
    expect(Object.keys(await b.getLevel('N5'))).toHaveLength(3);
  });

  it('drops damaged data without throwing', async () => {
    const storage = memoryStorage();
    const store = new LocalStorageProgressStore(storage);
    const { current } = await store.recordReview(UID, 'good', DAY);
    storage.setItem(progressKey('N5'), JSON.stringify({ version: 1, cards: { [UID]: current, x: { due: 'soon' } } }));
    expect(await store.getLevel('N5')).toEqual({ [UID]: current });
    storage.setItem(progressKey('N5'), '{oops');
    expect(await store.getLevel('N5')).toEqual({});
  });

  it.each([
    ['full', { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } }],
    ['blocked', null],
  ])('with storage %s, reports it and keeps reviews for the session', async (_name, storage) => {
    const store = new LocalStorageProgressStore(storage);
    const { current, saved } = await store.recordReview(UID, 'good', DAY);
    expect(saved).toBe(false);
    expect(await store.getLevel('N5')).toEqual({ [UID]: current });
  });
});
