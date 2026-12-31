/**
 * Display labels for the closed vocab part-of-speech set (scripts/lib/vocabPos.ts). Verbs
 * name both the textbook group and the dictionary term learners meet elsewhere.
 */
const LABELS: Record<string, string> = {
  noun: 'Noun',
  pronoun: 'Pronoun',
  interrogative: 'Question word',
  'verb-godan': 'Verb (Group I, godan)',
  'verb-ichidan': 'Verb (Group II, ichidan)',
  'verb-irregular': 'Verb (Group III, irregular)',
  'i-adjective': 'い-adjective',
  'na-adjective': 'な-adjective',
  adverb: 'Adverb',
  determiner: 'Determiner',
  particle: 'Particle',
  conjunction: 'Conjunction',
  interjection: 'Interjection',
  prefix: 'Prefix',
  suffix: 'Suffix',
  expression: 'Expression',
  pattern: 'Grammar pattern',
};

/** `verb-godan / verb-ichidan` → `Verb (Group I, godan) / Verb (Group II, ichidan)`; unknown values pass through. */
export function posLabel(pos: string): string {
  return pos
    .split(' / ')
    .map((p) => LABELS[p] ?? p)
    .join(' / ');
}

export const isVerb = (pos: string): boolean => pos.startsWith('verb-');

/**
 * The short form for vocab cards: `verb-godan / verb-ichidan` → `Verb · Group I / Group II`,
 * a noun that takes する → `Noun · する verb`.
 */
export function posShortLabel(pos: string, suru = false): string {
  const label = posLabel(pos);
  if (suru) return `${label} · する verb`;
  if (!isVerb(pos)) return label;
  return `Verb · ${label.replace(/Verb \((Group I+), \w+\)/g, '$1')}`;
}

/**
 * The dictionary form, only where group + ます form would give the wrong one: the honorific
 * Group I verbs (いらっしゃいます → いらっしゃる, not いらっしゃう).
 */
export function irregularDictionaryForm(item: { word: string; pos?: string; lemma?: string }): string | null {
  const irregular = item.pos === 'verb-godan' && item.word.endsWith('います') && item.lemma?.endsWith('る');
  return irregular ? item.lemma! : null;
}
