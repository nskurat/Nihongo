import { LESSON_RANGES } from '../../grammar-app/src/utils/lessonRanges';
import tags from '../../grammar-app/src/data/tag-taxonomy.json';

/**
 * Content rules the zod schema cannot express, used by scripts/validate-content.ts.
 * Each returns the problems found, in words; all of them are errors.
 */

export type ContentRow = Record<string, unknown> & { uid: string; section: string };
type Compound = { word: string; reading: string | null; meaning: string | null };

const KNOWN_TAGS = new Set(Object.values(tags.facets).flatMap((facet) => Object.keys(facet.tags)));

const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const KANA = /[ぁ-ゖー]/;
const KANJI = /[\u3400-\u9fff々]/;

/** True when the kana of `word` appear in `reading` in order, with something read for each run of kanji. */
export function readingFits(word: string, reading: string): boolean {
  const pattern = toHiragana(word.replace(/[\u3400-\u9fff々〆ヶ％0-9０-９A-Za-zＡ-Ｚａ-ｚ]+/g, '\u0000'))
    .split('')
    .map((c) => (c === '\u0000' ? '.+' : KANA.test(c) ? c : ''))
    .join('');
  const plain = toHiragana(reading).split('').filter((c) => KANA.test(c)).join('');
  return new RegExp(`^${pattern}$`).test(plain);
}

const PAIRS: Record<string, string> = { '(': ')', '[': ']', '（': '）', '［': '］', '「': '」', '『': '』', '【': '】' };
const CLOSERS = new Set(Object.values(PAIRS));

export function bracketsBalance(text: string): boolean {
  const open: string[] = [];
  for (const c of text) {
    if (PAIRS[c]) open.push(PAIRS[c]);
    else if (CLOSERS.has(c) && open.pop() !== c) return false;
  }
  return open.length === 0;
}

function textProblems(value: unknown, path: string): string[] {
  if (typeof value === 'string') {
    if (value.trim() === '') return [`${path} is blank`];
    return value === value.trim() ? [] : [`${path} has spaces around it`];
  }
  if (Array.isArray(value)) return value.flatMap((v, i) => textProblems(v, `${path}[${i}]`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => textProblems(v, path ? `${path}.${k}` : k));
  return [];
}

function referenceProblems(row: ContentRow): string[] {
  const text = JSON.stringify(row);
  return [...text.matchAll(/\b(N[1-5]) Lessons? (\d+)/g)]
    .filter(([, level, n]) => Number(n) < 1 || Number(n) > LESSON_RANGES[level as keyof typeof LESSON_RANGES].max)
    .map(([ref]) => `refers to ${ref}, which does not exist`);
}

export function rowProblems(row: ContentRow): string[] {
  const problems = [...textProblems(row, ''), ...referenceProblems(row)];
  const short = ['title', 'meaning', 'structure', 'word', 'reading'];
  for (const field of short) {
    const value = row[field];
    if (typeof value === 'string' && !bracketsBalance(value)) problems.push(`${field} has an unmatched bracket: ${value}`);
  }
  if (Boolean(row.exampleJp) !== Boolean(row.exampleEn)) problems.push('has only half of its example');

  if (row.section === 'grammar') {
    for (const field of ['title', 'meaning', 'structure', 'summary']) {
      const value = row[field];
      if (typeof value === 'string' && /N[1-5]/.test(value)) problems.push(`${field} uses N1, N2… for nouns, which reads as a JLPT level: ${value}`);
    }
    for (const tag of (row.tags as string[] | undefined) ?? []) if (!KNOWN_TAGS.has(tag)) problems.push(`unknown tag ${tag}`);
  }
  if (row.section === 'vocab') {
    const reading = String(row.reading);
    if (KANJI.test(reading)) problems.push(`reading has kanji: ${reading}`);
    else if (!readingFits(String(row.word), reading)) {
      problems.push(`reading ${reading} does not fit ${String(row.word)}`);
    }
  }
  if (row.section === 'kanji') {
    for (const on of (row.onyomi as string[] | undefined) ?? []) if (/[ぁ-ゖ]/.test(on)) problems.push(`onyomi in hiragana: ${on}`);
    for (const kun of (row.kunyomi as string[] | undefined) ?? []) if (/[ァ-ヶ]/.test(kun)) problems.push(`kunyomi in katakana: ${kun}`);
    for (const { word, reading, meaning } of (row.compounds as Compound[] | undefined) ?? []) {
      if (!word.includes(String(row.kanji))) problems.push(`compound ${word} does not contain the kanji`);
      if (reading && (KANJI.test(reading) || !readingFits(word, reading))) problems.push(`reading ${reading} does not fit ${word}`);
      if (meaning && !bracketsBalance(meaning)) problems.push(`compound ${word} has an unmatched bracket: ${meaning}`);
    }
  }
  return problems;
}

export function lessonProblems(data: Record<string, ContentRow[]>, range: { min: number; max: number }): string[] {
  const problems: string[] = [];
  for (let n = range.min; n <= range.max; n++) if (!data[n]?.length) problems.push(`lesson ${n} is missing or empty`);
  const kanji = new Map<string, string>();
  for (const [lesson, rows] of Object.entries(data)) {
    const words = new Map<string, string>();
    for (const row of rows) {
      const key = row.section === 'vocab' ? `${String(row.word)}【${String(row.reading)}】` : null;
      if (key && words.has(key)) problems.push(`lesson ${lesson} lists ${key} twice (${words.get(key)}, ${row.uid})`);
      if (key) words.set(key, row.uid);
      if (row.section !== 'kanji') continue;
      const char = String(row.kanji);
      if (kanji.has(char)) problems.push(`${char} is listed twice (${kanji.get(char)}, ${row.uid})`);
      kanji.set(char, row.uid);
    }
  }
  return problems;
}
