import { describe, expect, it } from 'vitest';
import type { LevelType } from '../../types/japanese';
import { deckPath, defaultMix, parseDeck, parseQuizChoice, parseQuizDeck, QuizDeck, quizPath, quizScopes, quizSpans } from '../decks';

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

  const DECK = { section: 'vocab', lesson: 3 } as const;
  const parse = (query: string, deck: QuizDeck = DECK, level: LevelType = 'N5') => parseQuizChoice(level, deck, new URLSearchParams(query));

  it.each([
    ['', 'lesson', ['N5'], [{ level: 'N5', from: 3, to: 3 }]],
    ['?lessons=to-here', 'to-here', ['N5'], [{ level: 'N5', from: 1, to: 3 }]],
    ['?lessons=level', 'level', ['N5'], [{ level: 'N5', from: 1, to: 25 }]],
    ['?levels=n5-n3', 'mix', ['N5', 'N3'], [{ level: 'N5', from: 1, to: 25 }, { level: 'N3', from: 1, to: 24 }]],
  ] as const)('a quiz choice round-trips: "%s"', (query, scope, levels, spans) => {
    expect(parse(query)).toEqual({ scope, levels });
    expect(quizPath('N5', DECK, parse(query))).toBe(`/n5/quiz/vocab-3${query}`);
    expect(quizSpans(3, parse(query))).toEqual(spans);
  });

  it('reads anything else as the lesson, and a mix always has its own level', () => {
    for (const query of ['?lessons=', '?lessons=all', '?lessons=mix', '?levels=', '?levels=n5', '?levels=n9']) {
      expect(parse(query)).toEqual({ scope: 'lesson', levels: ['N5'] });
    }
    expect(parse('?levels=N1-n4-n4').levels).toEqual(['N5', 'N4', 'N1']);
    expect(parse('?levels=n5-n4', { section: 'grammar', lesson: 3 }, 'N3').scope).toBe('lesson');
  });

  it('leaves out "up to here" where it would repeat another choice', () => {
    expect(quizScopes('N5', 3)).toEqual(['lesson', 'to-here', 'level', 'mix']);
    for (const lesson of [1, 25]) expect(quizScopes('N5', lesson)).toEqual(['lesson', 'level', 'mix']);
    expect(parse('?lessons=to-here', { section: 'vocab', lesson: 1 }).scope).toBe('lesson');
  });

  it('starts a mix with the level before', () => {
    expect(defaultMix('N3', 'vocab')).toEqual(['N4', 'N3']);
    expect(defaultMix('N5', 'kanji')).toEqual(['N5', 'N4']);
    expect(defaultMix('N3', 'grammar')).toEqual(['N3', 'N2']);
    expect(defaultMix('N1', 'grammar')).toEqual(['N2', 'N1']);
  });

  it.each([undefined, '', 'vocab', 'vocab-0', 'vocab-03', 'vocab-x', 'grammar-1', 'vocab-1-2'])('rejects %s', (raw) => {
    expect(parseDeck('N5', raw)).toBeNull();
  });
});
