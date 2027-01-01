import { describe, expect, it } from 'vitest';
import { backupFileName, createBackup, parseBackup, planRestore } from '../backup';
import { PROGRESS_VERSION } from '../movedUids';
import { LocalStorageProgressStore } from '../ProgressStore';
import { review } from '../srs';

const DAY = 20_000;
const card = (day: number) => review(null, 'good', day);
const NOW = new Date(2026, 11, 31, 9);
const file = (over: object) => JSON.stringify({ app: 'nihongo-progress', version: 1, cards: { 'n5-vocab-1-1': card(DAY) }, ...over });

describe('backup file', () => {
  it('round-trips progress of several levels', () => {
    const cards = { 'n5-vocab-1-1': card(DAY), 'n1-kanji-32-4': card(DAY - 3) };
    expect(parseBackup(createBackup(cards, NOW))).toEqual({ createdAt: NOW.toISOString(), cards });
    expect(backupFileName(NOW)).toBe('nihongo-progress-2026-12-31.json');
  });

  it.each([
    ['text', 'hello'],
    ['null', 'null'],
    ['a list', '[]'],
    ['another JSON file', '{"cards":{}}'],
    ['no cards', file({ cards: null })],
    ['no usable card', file({ cards: { 'n5-vocab-1-1': { due: 1 } } })],
  ])('refuses %s', (_name, text) => {
    expect(parseBackup(text)).toBe('not-a-backup');
  });

  it('refuses a newer format', () => {
    expect(parseBackup(file({ version: PROGRESS_VERSION + 1 }))).toBe('newer-version');
  });

  it('reads a file from before 円い and 丸い were merged under today\'s uids', () => {
    const old = parseBackup(file({ cards: { 'n5-vocab-10-32': card(DAY), 'n5-vocab-10-52': card(DAY - 1) } }));
    expect(old).toMatchObject({ cards: { 'n5-vocab-10-15': card(DAY), 'n5-vocab-10-32': card(DAY - 1) } });
  });

  it('leaves out damaged records, unknown ids and extra fields', () => {
    const good = card(DAY);
    const cards = { 'n5-vocab-1-1': { ...good, extra: 'x' }, 'n5-vocab-1-2': { ...good, due: null }, 'n9-vocab-1-1': good, x: good };
    expect(parseBackup(file({ cards, createdAt: 'yesterday' }))).toEqual({ createdAt: null, cards: { 'n5-vocab-1-1': good } });
  });
});

describe('planRestore', () => {
  it('adds what is missing, takes the more recent review, and keeps newer ones here', () => {
    const current = { a: card(DAY), b: card(DAY), c: card(DAY), only: card(DAY) };
    const backup = { a: card(DAY + 1), b: card(DAY - 1), c: card(DAY), d: card(DAY - 9) };
    expect(planRestore(current, backup)).toEqual({
      added: 1, updated: 1, kept: 2, records: { a: backup.a, d: backup.d },
    });
  });
});

describe('putRecords', () => {
  it('writes each level and leaves other cards alone', async () => {
    const data = new Map<string, string>();
    const store = new LocalStorageProgressStore({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) });
    const { current } = await store.recordReview('n5-vocab-1-1', 'good', DAY);
    expect(await store.putRecords({ 'n5-vocab-1-2': card(DAY), 'n4-vocab-1-1': card(DAY) })).toBe(true);
    expect(await store.getLevel('N5')).toEqual({ 'n5-vocab-1-1': current, 'n5-vocab-1-2': card(DAY) });
    expect(await store.getLevel('N4')).toEqual({ 'n4-vocab-1-1': card(DAY) });
  });
});
