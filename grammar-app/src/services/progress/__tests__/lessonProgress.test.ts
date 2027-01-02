import { describe, expect, it } from 'vitest';
import { countByLesson } from '../lessonProgress';

const record = (due: number) => ({ due, last: 90, stability: 2, difficulty: 5, reps: 1, lapses: 0 });

describe('countByLesson', () => {
  it('counts studied and due cards of one section, lesson by lesson', () => {
    const progress = {
      'n5-vocab-1-1': record(99),
      'n5-vocab-1-2': record(100),
      'n5-vocab-1-3': record(101),
      'n5-vocab-12-1': record(105),
      'n5-kanji-1-1': record(99),
    };
    expect(countByLesson(progress, 'vocab', 100)).toEqual({ 1: { studied: 3, due: 2 }, 12: { studied: 1, due: 0 } });
    expect(countByLesson(progress, 'kanji', 100)).toEqual({ 1: { studied: 1, due: 1 } });
  });

  it('has no entry for a lesson nobody studied', () => {
    expect(countByLesson({}, 'vocab', 100)).toEqual({});
  });
});
