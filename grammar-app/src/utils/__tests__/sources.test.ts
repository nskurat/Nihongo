import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_LICENCES, DATA_SOURCES } from '../sources';

const readme = readFileSync(resolve(__dirname, '../../../../scripts/sources/README.md'), 'utf-8');

describe('DATA_SOURCES', () => {
  it('names each source once, with a licence and links', () => {
    expect(new Set(DATA_SOURCES.map((s) => s.name)).size).toBe(DATA_SOURCES.length);
    for (const s of DATA_SOURCES) {
      for (const field of [s.name, s.author, s.usedFor, s.licence]) expect(field.trim()).not.toBe('');
      expect(s.url).toMatch(/^https?:\/\//);
      expect(s.licenceUrl).toMatch(/^https?:\/\//);
    }
  });

  it('matches scripts/sources/README.md: every source link is recorded there', () => {
    for (const s of DATA_SOURCES) expect(readme, s.name).toContain(s.url);
  });

  it('credits the share-alike sources that make the content CC BY-SA', () => {
    const shareAlike = DATA_SOURCES.filter((s) => s.licence === 'CC BY-SA 4.0').map((s) => s.name);
    expect(shareAlike).toEqual(expect.arrayContaining(['JMdict', 'KANJIDIC2 and KRADFILE', 'kanjium']));
    expect(APP_LICENCES.content.licence).toBe('CC BY-SA 4.0');
    expect(APP_LICENCES.code.licence).toBe('MIT');
  });
});
