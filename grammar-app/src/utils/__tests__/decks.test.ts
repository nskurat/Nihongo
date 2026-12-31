import { describe, expect, it } from 'vitest';
import { deckPath, parseDeck } from '../decks';

describe('decks', () => {
  it('round-trips a lesson deck', () => {
    expect(deckPath('N5', { section: 'vocab', lesson: 3 })).toBe('/n5/flashcards/vocab-3');
    expect(parseDeck('N5', 'vocab-3')).toEqual({ section: 'vocab', lesson: 3 });
    expect(parseDeck('N5', 'kanji-25')).toEqual({ section: 'kanji', lesson: 25 });
  });

  it("knows each level's last lesson", () => {
    expect(parseDeck('N1', 'vocab-32')).not.toBeNull();
    expect(parseDeck('N5', 'vocab-32')).toBeNull();
  });

  it.each([undefined, '', 'vocab', 'vocab-0', 'vocab-03', 'vocab-x', 'grammar-1', 'vocab-1-2'])('rejects %s', (raw) => {
    expect(parseDeck('N5', raw)).toBeNull();
  });
});
