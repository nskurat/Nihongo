import { contentRepository } from '../../services/content/StaticContentSource';
import { LevelProgress, progressRepository } from '../../services/progress/ProgressStore';
import { dueUids } from '../../services/progress/session';
import { dayNumber } from '../../services/progress/srs';
import type { Uid } from '../../types/content';
import type { LevelType, VocabItem } from '../../types/japanese';
import type { Deck } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';

export interface StudyDeck {
  items: Map<Uid, VocabItem>;
  /** Cards whose spelling another word of the level shares (止める: とめる, やめる). */
  twins: Set<Uid>;
  progress: LevelProgress;
  /** Where the next review is looked up: in this deck, or in everything studied. */
  lookAhead: 'deck' | 'all';
}

async function loadLevelWords(level: LevelType): Promise<VocabItem[]> {
  const lessons = await contentRepository.listLessons(level, 'vocab');
  return (
    await Promise.all(lessons.map((l) => contentRepository.getItems<VocabItem>(level, 'vocab', l.lesson)))
  ).flat();
}

/** The wanted words of one level, in lesson order, with the ones another word is spelled like. */
function pick(words: VocabItem[], wanted: (item: VocabItem) => boolean): Pick<StudyDeck, 'items' | 'twins'> {
  const spellings = new Map<string, number>();
  for (const { word } of words) spellings.set(word, (spellings.get(word) ?? 0) + 1);
  const items = words.filter(wanted);
  return {
    items: new Map(items.map((i) => [i.uid, i])),
    twins: new Set(items.filter((i) => spellings.get(i.word)! > 1).map((i) => i.uid)),
  };
}

export async function loadLesson(level: LevelType, { lesson }: Deck): Promise<StudyDeck> {
  const [words, progress] = await Promise.all([loadLevelWords(level), progressRepository.getLevel(level)]);
  return { ...pick(words, (i) => i.lesson === lesson), progress, lookAhead: 'deck' };
}

/** Everything due today at any level. Only levels with something due are downloaded. */
export async function loadReview(): Promise<StudyDeck> {
  const progress = await progressRepository.getAll();
  const due = new Set(dueUids(progress, dayNumber(new Date())));
  const levels = [...new Set([...due].map((uid) => parseLevel(uid.split('-')[0])))];
  const parts = await Promise.all(
    levels.map(async (level) => pick(await loadLevelWords(level), (i) => due.has(i.uid)))
  );
  return {
    items: new Map(parts.flatMap((p) => [...p.items])),
    twins: new Set(parts.flatMap((p) => [...p.twins])),
    progress,
    lookAhead: 'all',
  };
}
