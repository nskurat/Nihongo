import { describe, expect, it } from 'vitest';
import { applyPatch, mergePatches, type LessonFile } from '../../../../scripts/lib/contentPatch';

const file = (): LessonFile => ({
  '1': [
    {
      uid: 'n5-grammar-1-1',
      level: 'N5',
      section: 'grammar',
      lesson: 1,
      title: 'N は N です',
      meaning: 'N is N',
      examples: [{ jp: '私は学生です。', en: 'I am a student.' }],
      tags: ['copula'],
    },
  ],
});

describe('applyPatch', () => {
  it('changes only the given fields and reports old and new values', () => {
    const data = file();
    const { changed, errors } = applyPatch([data], { 'n5-grammar-1-1': { meaning: 'A is B' } });
    expect(errors).toEqual([]);
    expect(changed).toEqual(['n5-grammar-1-1 meaning: "N is N" -> "A is B"']);
    expect(data['1'][0]).toEqual({ ...file()['1'][0], meaning: 'A is B' });
  });

  it('changes nothing the second time', () => {
    const data = file();
    const patch = { 'n5-grammar-1-1': { meaning: 'A is B' } };
    applyPatch([data], patch);
    expect(applyPatch([data], patch).changed).toEqual([]);
  });

  it.each([
    [{ 'n5-grammar-9-9': { meaning: 'x' } }, 'n5-grammar-9-9: no such row'],
    [{ 'n5-grammar-1-1': { lesson: 2 } }, 'n5-grammar-1-1: lesson may not be patched'],
    [{ 'n5-grammar-1-1': { meanning: 'x' } }, 'n5-grammar-1-1: meanning is not a field of this row'],
    [{ 'n5-grammar-1-1': { meaning: ' ' } }, 'n5-grammar-1-1: meaning must be non-empty text'],
    [{ 'n5-grammar-1-1': { examples: [{ jp: '本です。' }] } }, 'n5-grammar-1-1: examples must be a full list of { jp, en }'],
  ])('rejects %j', (patch, error) => {
    expect(applyPatch([file()], patch).errors).toEqual([error]);
  });
});

describe('mergePatches', () => {
  it('refuses two patches for the same row', () => {
    expect(() => mergePatches([{ a: { meaning: 'x' } }, { a: { meaning: 'y' } }])).toThrow('a is in more than one patch');
  });
});
