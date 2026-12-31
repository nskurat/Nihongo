import { describe, expect, it } from 'vitest';
import type { VocabItem } from '../../types/japanese';
import n5 from '../../data/n5/vocab.json';
import n4 from '../../data/n4/vocab.json';
import { irregularDictionaryForm, posLabel, posShortLabel } from '../pos';

describe('posLabel', () => {
  it('labels single values and ／ pairs, passing unknown text through', () => {
    expect(posLabel('verb-godan')).toBe('Verb (Group I, godan)');
    expect(posLabel('verb-ichidan / verb-godan')).toBe('Verb (Group II, ichidan) / Verb (Group I, godan)');
    expect(posLabel('na-adjective')).toBe('な-adjective');
    expect(posLabel('something else')).toBe('something else');
  });
});

describe('posShortLabel', () => {
  it('names only the verb group and leaves other types as they are', () => {
    expect(posShortLabel('verb-godan')).toBe('Verb · Group I');
    expect(posShortLabel('verb-irregular')).toBe('Verb · Group III');
    expect(posShortLabel('verb-ichidan / verb-godan')).toBe('Verb · Group II / Group I');
    expect(posShortLabel('na-adjective / i-adjective')).toBe('な-adjective / い-adjective');
    expect(posShortLabel('noun', true)).toBe('Noun · する verb');
    expect(posShortLabel('na-adjective', true)).toBe('な-adjective · する verb');
    expect(posShortLabel('noun')).toBe('Noun');
  });
});

describe('irregularDictionaryForm', () => {
  it('is given for the honorific verbs only', () => {
    const rows = [n5, n4].flatMap((data) => Object.values(data).flat()) as unknown as VocabItem[];
    const shown = rows.map(irregularDictionaryForm).filter(Boolean);
    expect(shown.sort()).toEqual(['いらっしゃる', 'おっしゃる', 'くださる', 'なさる'].sort());
  });
});
