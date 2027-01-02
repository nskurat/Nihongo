import type { KanjiItem } from '../../types/japanese';
import { OPTIONS, Random, shuffle } from './question';

/** "How is this read?": taking words apart into kanji and kana, and finding wrong readings that are safe. Pure. */

const KANJI_RUN = /[\u3400-\u9fff々]+/g;
const KANA = /^[ぁ-ゖー]+$/;
const VOICED = 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ';
const PLAIN = 'かきくけこさしすせそたちつてとはひふへほはひふへほ';

const toHiragana = (text: string): string =>
  text.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));

/** Without voicing marks: つれ and づれ are the same reading, changed by the word before it. */
const unvoiced = (text: string): string => text.replace(/./g, (ch) => (VOICED.includes(ch) ? PLAIN[VOICED.indexOf(ch)] : ch));

/** Each kanji's readings, as every form it takes at the start or in the middle of a word. */
export type KanjiReadings = Map<string, string[]>;

export function kanjiReadings(kanji: KanjiItem[]): KanjiReadings {
  const map: KanjiReadings = new Map();
  for (const { kanji: character, onyomi = [], kunyomi = [] } of kanji) {
    const forms = new Set<string>();
    for (const raw of [...onyomi, ...kunyomi]) {
      const reading = unvoiced(toHiragana(raw)).replace(/[^ぁ-ゖー・]/g, '');
      const [stem] = reading.split('・');
      for (const form of [stem, reading.replace('・', '')]) {
        if (!form) continue;
        forms.add(form);
        // がく + こう is read がっこう.
        if (form.length > 1 && /[きくちつ]$/.test(form)) forms.add(`${form.slice(0, -1)}っ`);
      }
    }
    map.set(character, [...(map.get(character) ?? []), ...forms]);
  }
  return map;
}

/** Whether the kanji's own readings, put together, give this one: it may then be right too. */
function couldBeRead(kanji: string[], reading: string, readings: KanjiReadings): boolean {
  if (kanji.length === 0) return reading === '';
  const [first, ...rest] = kanji;
  return (readings.get(first) ?? []).some(
    (form) => reading.startsWith(form) && couldBeRead(rest, reading.slice(form.length), readings)
  );
}

/** A word whose kanji stand together: 食べます is 食 read た, followed by べます. */
export interface ReadWord {
  word: string;
  reading: string;
  kanji: string[];
  /** The part of the reading that belongs to the kanji. */
  core: string;
  before: string;
  after: string;
}

/** null when the word has no kanji, has them in several places, is written with 〜, or its reading is not plain kana. */
export function takeApart(word: string, reading: string | null): ReadWord | null {
  const runs = [...word.matchAll(KANJI_RUN)];
  // 〜げんか [夫婦〜]: the kanji are in the example, not in the word itself.
  if (!reading || runs.length !== 1 || /[〜～]/.test(word)) return null;
  const [run] = runs;
  const before = word.slice(0, run.index);
  const after = word.slice(run.index + run[0].length);
  if (!reading.startsWith(before) || !reading.endsWith(after)) return null;
  const core = reading.slice(before.length, reading.length - after.length);
  return KANA.test(core) ? { word, reading, kanji: [...run[0]], core, before, after } : null;
}

/** Kana that follow whole words (散歩する, 静かな): what stands before them is a reading of its own. */
const WHOLE_BEFORE = /^(する|します|な|の)?$/;
const withoutNote = (after: string): string => after.replace(/\s*[[［].*$/, '');
const isWhole = (w: ReadWord): boolean => w.before === '' && WHOLE_BEFORE.test(withoutNote(w.after));

/** How easily one reading is taken for the other; a little chance keeps the choice from repeating. */
function likeness(a: ReadWord, b: ReadWord, random: Random): number {
  return (
    -2 * Math.abs(a.core.length - b.core.length) +
    (a.core[0] === b.core[0] ? 1 : 0) +
    (a.core.at(-1) === b.core.at(-1) ? 1 : 0) +
    (b.kanji.some((k) => a.kanji.includes(k)) ? 2 : 0) +
    (a.after === b.after ? 3 : 0) +
    2 * random()
  );
}

/**
 * Three wrong readings for the word, taken from others with as many kanji and set into its own kana
 * (食べます: たべます, のべます), so the kana never give the answer away. A word without kana of its own
 * takes them only from whole words: だい, cut from 大きい, is no reading for 大人.
 * null when that can't be done safely.
 */
export function wrongReadings(
  answer: ReadWord,
  level: ReadWord[],
  readings: KanjiReadings,
  random: Random
): string[] | null {
  // Without a kanji's readings there is no telling whether another one would be right as well.
  if (answer.kanji.some((k) => k !== '々' && !readings.has(k))) return null;
  const alsoRight = new Set(level.filter((w) => w.word === answer.word).map((w) => w.core));
  const kanji = answer.kanji.map((k, i) => (k === '々' && i > 0 ? answer.kanji[i - 1] : k));
  const scored = new Map<string, number>();
  for (const other of level) {
    if (other.kanji.length !== answer.kanji.length || alsoRight.has(other.core) || scored.has(other.core)) continue;
    if (isWhole(answer) && !isWhole(other)) continue;
    scored.set(other.core, likeness(answer, other, random));
  }
  const wrong: string[] = [];
  for (const [core] of shuffle([...scored], random).sort((a, b) => b[1] - a[1])) {
    if (couldBeRead(kanji, unvoiced(core), readings)) continue;
    wrong.push(answer.before + core + answer.after);
    if (wrong.length === OPTIONS - 1) return wrong;
  }
  return null;
}

/** Four readings in random order; null when three safe wrong ones can't be found. */
export function readingOptions(
  answer: ReadWord,
  level: ReadWord[],
  readings: KanjiReadings,
  random: Random
): { options: string[]; correct: number } | null {
  const wrong = wrongReadings(answer, level, readings, random);
  if (!wrong) return null;
  const options = shuffle([answer.reading, ...wrong], random);
  return { options, correct: options.indexOf(answer.reading) };
}
