import { describe, expect, it } from 'vitest';
import { deckPath, parseDeck, parseQuizDeck, quizPath } from '../decks';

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

  it('has grammar quizzes from N3 up, and no grammar flashcards', () => {
    const deck = { section: 'grammar', lesson: 3 } as const;
    expect(quizPath('N3', deck)).toBe('/n3/quiz/grammar-3');
    for (const level of ['N3', 'N2', 'N1'] as const) expect(parseQuizDeck(level, 'grammar-3')).toEqual(deck);
    for (const level of ['N5', 'N4'] as const) expect(parseQuizDeck(level, 'grammar-3')).toBeNull();
    expect(parseQuizDeck('N5', 'vocab-3')).toEqual({ section: 'vocab', lesson: 3 });
    expect(parseDeck('N3', 'grammar-3')).toBeNull();
  });

  it.each([undefined, '', 'vocab', 'vocab-0', 'vocab-03', 'vocab-x', 'grammar-1', 'vocab-1-2'])('rejects %s', (raw) => {
    expect(parseDeck('N5', raw)).toBeNull();
  });
});
