import type { VocabItem } from '../../types/japanese';
import type { FormKind } from './question';

/** Verb and adjective forms, with the mistakes learners make when they pick the wrong rule. Pure. */

type WordClass = 'godan' | 'ichidan' | 'suru' | 'kuru' | 'adjective' | 'ii';

export interface InflectedWord {
  item: VocabItem;
  class: WordClass;
  /** Dictionary form, as written and in kana. 来る is written in kana, because its kanji hides the change. */
  word: string;
  reading: string;
  forms: FormKind[];
}

const VERB_FORMS: FormKind[] = ['te-form', 'ta-form', 'nai-form', 'dictionary-form'];
const ADJECTIVE_FORMS: FormKind[] = ['adjective-negative', 'adjective-past'];

const A = 'わかがさたなばまらざだ';
const I = 'いきぎしちにびみりじぢ';
const U = 'うくぐすつぬぶむるずづ';
const E = 'えけげせてねべめれぜで';
const KANA = /^[ぁ-んァ-ヶー]+$/;
const CLEAN = /^[ぁ-んァ-ヶー\u3400-\u9fff々]+$/;

/** Words whose forms break the rules below (いらっしゃいます), or that are themselves a form (住んでいます). */
const IRREGULAR = /(いらっしゃ|^お|くださ|下さ|なさ|おっしゃ|ござ|存じ)[いり]?(ます|る)$|[てで](い|お)ます$/;
/** Spelled with fewer kana than is usual (落ちる, 楽しむ), so their forms would look wrong. */
const SHORT_SPELLING = new Set(['落る', '終る', '曲る', '決る', '集る', '楽む', '落す', '起す', '明い']);
/** いい changes as よい. かわいい is not one of these. */
const II = /^(いい|ちょうどいい|かっこいい)$|[がの]いい$/;

const last = (text: string) => text[text.length - 1];
const swap = (text: string, from: string, to: string) => text.slice(0, -1) + to[from.indexOf(last(text))];

/** The dictionary form of a word listed in its ます form; null when it isn't one the class can have. */
function toDictionary(text: string, kind: WordClass): string | null {
  const stem = text.endsWith('ます') ? text.slice(0, -2) : null;
  if (kind === 'suru') return stem === null ? text : `${stem.slice(0, -1)}する`;
  if (kind === 'kuru') return stem === null ? text : `${stem.slice(0, -1)}くる`;
  if (kind === 'ichidan') return stem === null ? text : `${stem}る`;
  if (kind === 'godan' && stem !== null) return I.includes(last(stem)) ? swap(stem, I, U) : null;
  return text;
}

function classOf({ word, reading, pos }: VocabItem): WordClass | null {
  if (pos === 'verb-godan') return 'godan';
  if (pos === 'verb-ichidan') return 'ichidan';
  if (pos === 'i-adjective') return II.test(word) ? 'ii' : 'adjective';
  if (pos !== 'verb-irregular') return null;
  if (/(します|する)$/.test(word)) return 'suru';
  return /(きます|くる)$/.test(reading) ? 'kuru' : null;
}

/** null for a word that has no forms, or whose forms the rules can't make safely. */
export function inflect(item: VocabItem): InflectedWord | null {
  const kind = classOf(item);
  const spoken = item.reading.replace(/\s+/g, '');
  const written = kind === 'kuru' ? spoken : item.word.replace(/\s+/g, '');
  if (!kind || !CLEAN.test(written) || !KANA.test(spoken) || IRREGULAR.test(written) || SHORT_SPELLING.has(written)) return null;
  const word = toDictionary(written, kind);
  const reading = toDictionary(spoken, kind);
  if (!word || !reading) return null;
  if (kind === 'adjective' || kind === 'ii') return last(word) === 'い' ? { item, class: kind, word, reading, forms: ADJECTIVE_FORMS } : null;
  if (!U.includes(last(reading)) || (kind === 'ichidan' && !(I + E).includes(reading.at(-2) ?? ''))) return null;
  // The negative of ある is ない, which no rule gives.
  return { item, class: kind, word, reading, forms: VERB_FORMS.filter((f) => f !== 'nai-form' || reading !== 'ある') };
}

/** て- and た-forms of a godan verb end in the same sounds. */
function godanTe(text: string): string {
  const stem = text.slice(0, -1);
  if (/(行|い)く$/.test(text)) return `${stem}って`;
  return stem + { う: 'って', つ: 'って', る: 'って', む: 'んで', ぶ: 'んで', ぬ: 'んで', く: 'いて', ぐ: 'いで', す: 'して' }[last(text)]!;
}

function teForm(text: string, kind: WordClass): string {
  if (kind === 'godan') return godanTe(text);
  if (kind === 'suru') return `${text.slice(0, -2)}して`;
  if (kind === 'kuru') return `${text.slice(0, -2)}きて`;
  return `${text.slice(0, -1)}て`;
}

const toTa = (te: string) => te.slice(0, -1) + (last(te) === 'て' ? 'た' : 'だ');

/** The polite form, which a question about the dictionary form starts from. */
export function masuForm(text: string, kind: WordClass): string {
  if (kind === 'godan') return `${swap(text, U, I)}ます`;
  if (kind === 'suru') return `${text.slice(0, -2)}します`;
  if (kind === 'kuru') return `${text.slice(0, -2)}きます`;
  return `${text.slice(0, -1)}ます`;
}

export function rightForm(text: string, kind: WordClass, form: FormKind): string {
  const stem = text.slice(0, -1);
  const yoi = `${text.slice(0, -2)}よ`;
  switch (form) {
    case 'te-form': return teForm(text, kind);
    case 'ta-form': return toTa(teForm(text, kind));
    case 'dictionary-form': return text;
    case 'adjective-negative': return `${kind === 'ii' ? yoi : stem}くない`;
    case 'adjective-past': return `${kind === 'ii' ? yoi : stem}かった`;
    default:
      if (kind === 'godan') return `${swap(text, U, A)}ない`;
      if (kind === 'suru') return `${text.slice(0, -2)}しない`;
      if (kind === 'kuru') return `${text.slice(0, -2)}こない`;
      return `${stem}ない`;
  }
}

/** Forms made with the wrong rule: 飲みて, 食べって, 高いかった. The likeliest mistakes come first. */
export function wrongForms(text: string, kind: WordClass, form: FormKind): string[] {
  const stem = text.slice(0, -1);
  const before = text.slice(0, -2);
  const each = (base: string, ...ends: string[]) => ends.map((e) => base + e);
  const make = (): string[] => {
    switch (form) {
      case 'te-form':
      case 'ta-form': {
        const te =
          kind === 'godan'
            ? [`${last(text) === 'す' ? text : swap(text, U, I)}て`, ...each(stem, ...({ う: ['いで'], む: ['んて'], ぶ: ['んて'], ぬ: ['んて'], く: ['いで'], ぐ: ['いて'] }[last(text)] ?? []), 'って', 'いて', 'んで')]
            : kind === 'suru' ? each(before, 'すて', 'しって', 'すって')
            : kind === 'kuru' ? each(before, 'きって', 'くて', 'くって')
            : each(stem, 'って', 'りて', 'んで');
        return form === 'te-form' ? te : te.map(toTa);
      }
      case 'nai-form':
        if (kind === 'godan') return [`${swap(text, U, I)}ない`, `${text}ない`, last(text) === 'う' ? `${stem}あない` : `${stem}ない`];
        if (kind === 'suru') return each(before, 'さない', 'すない', 'するない');
        if (kind === 'kuru') return each(before, 'きない', 'くない', 'くるない');
        return each(stem, 'らない', 'るない', 'りない');
      case 'dictionary-form':
        if (kind === 'godan')
          // 死ぬる is an old form of 死ぬ, so ぬ gets another ending.
          return [`${swap(text, U, I)}る`, last(text) === 'ぬ' ? `${stem}む` : `${text}る`, ...each(stem, ...(last(text) === 'る' ? ['う', 'す'] : last(text) === 'う' ? ['る', 'す'] : ['る', 'う']))];
        if (kind === 'suru') return each(before, 'しる', 'さる', 'すう');
        if (kind === 'kuru') return each(before, 'きる', 'こる', 'くう');
        return [
          ...(stem.length > 1 && I.includes(last(stem)) && last(stem) !== 'じ' ? [swap(stem, I, U)] : []),
          ...(stem.length > 1 && E.includes(last(stem)) ? [swap(stem, E, U)] : []),
          ...each(stem, 'う', 'す', 'むる'),
        ];
      case 'adjective-negative':
        return kind === 'ii' ? each(before, 'いくない', 'いいくない', 'いいない') : each(stem, 'いくない', 'いない', 'けない');
      case 'adjective-past':
        return kind === 'ii' ? each(before, 'いかった', 'いいかった', 'いいだった') : each(stem, 'いかった', 'いだった', 'った');
    }
  };
  const right = rightForm(text, kind, form);
  return [...new Set(make())].filter((w) => w !== right);
}
