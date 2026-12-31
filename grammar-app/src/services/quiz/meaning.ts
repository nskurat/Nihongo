/** Reading the glosses of vocabulary rows, to show them as options and to tell when two mean the same. Pure. */

const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff々]/;
const PARENS = /\((?:[^()]|\([^()]*\))*\)/g;
/** Longest option that still fits a phone in two or three lines. */
const MAX_LENGTH = 60;

/** Words that say nothing about the meaning on their own. */
const FILLER = new Set(
  ('a an the to be is are of in on at by for with from up out off as and or not no it its one ones oneself somebody ' +
    'someone something sth sb etc eg ie esp do does get got make have has into over very that this so hon v t i vt vi n').split(' ')
);

/** Splits at commas, semicolons and slashes that are not inside parentheses. */
function senses(text: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,;/]/.test(ch)) parts.push('');
    else parts[parts.length - 1] += ch;
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * The meaning as a quiz shows it: without notes that quote Japanese (they give the word away), and
 * cut after a whole sense when long, so the right option is not the one with the most text.
 * '' when nothing usable is left.
 */
export function quizMeaning(meaning: string): string {
  const text = meaning
    .replace(/--.*?(--|$)/g, '')
    .replace(PARENS, (note) => (JAPANESE.test(note) ? '' : note))
    .replace(/\s+([,;.])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '');
  if (JAPANESE.test(text)) return '';
  if (text.length <= MAX_LENGTH) return text;
  let end = 0;
  let depth = 0;
  for (let i = 0; i <= MAX_LENGTH; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') depth--;
    else if (depth === 0 && /[,;]/.test(text[i])) end = i;
  }
  const cut = text.slice(0, end).replace(/[\s,;]+$/, '');
  if (cut) return cut;
  const bare = text.replace(PARENS, '').replace(/\s+/g, ' ').trim();
  return bare.length <= MAX_LENGTH ? bare : '';
}

const contentWords = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => !FILLER.has(w));

export interface MeaningKeys {
  /** Each sense in a normal form: "to refuse" and "refuse (an offer)" are the same. */
  senses: Set<string>;
  /** The first letters of every content word, so "improve" meets "improvement". */
  stems: Set<string>;
}

export function meaningKeys(meaning: string): MeaningKeys {
  const words = contentWords(meaning);
  return {
    senses: new Set(
      senses(meaning)
        .map((s) => contentWords(s.replace(PARENS, '')).join(' ') || s.toLowerCase())
    ),
    stems: new Set(words.map((w) => w.slice(0, 5))),
  };
}

export function overlaps(a: Set<string>, b: Set<string>): boolean {
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  for (const key of small) if (large.has(key)) return true;
  return false;
}
