import { contentRepository } from '../../services/content/StaticContentSource';
import { LevelProgress, progressRepository } from '../../services/progress/ProgressStore';
import { dueUids } from '../../services/progress/session';
import { dayNumber } from '../../services/progress/srs';
import type { StudyItem, Uid } from '../../types/content';
import type { KanjiItem, LevelType, VocabItem } from '../../types/japanese';
import type { Deck, DeckSection, QuizSection } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';

export type StudyCard = VocabItem | KanjiItem;

export const isKanji = (card: StudyCard): card is KanjiItem => card.section === 'kanji';

export interface StudyDeck {
  items: Map<Uid, StudyCard>;
  /** Cards whose spelling another word of the level shares (止める: とめる, やめる). */
  twins: Set<Uid>;
  progress: LevelProgress;
  /** Where the next review is looked up: in this deck, or in everything studied. */
  lookAhead: 'deck' | 'all';
}

const front = (card: StudyCard): string => (isKanji(card) ? card.kanji : card.word);

/** Every card of one section of a level, in lesson order. */
export async function loadSection<T extends StudyItem = StudyCard>(level: LevelType, section: QuizSection): Promise<T[]> {
  const lessons = await contentRepository.listLessons(level, section);
  return (
    await Promise.all(lessons.map((l) => contentRepository.getItems<T>(level, section, l.lesson)))
  ).flat();
}

/** The wanted cards of one section, in lesson order, with the ones another card is spelled like. */
function pick(cards: StudyCard[], wanted: (card: StudyCard) => boolean): Pick<StudyDeck, 'items' | 'twins'> {
  const spellings = new Map<string, number>();
  for (const card of cards) spellings.set(front(card), (spellings.get(front(card)) ?? 0) + 1);
  const items = cards.filter(wanted);
  return {
    items: new Map(items.map((i) => [i.uid, i])),
    twins: new Set(items.filter((i) => spellings.get(front(i))! > 1).map((i) => i.uid)),
  };
}

export async function loadLesson(level: LevelType, { section, lesson }: Deck): Promise<StudyDeck> {
  const [cards, progress] = await Promise.all([loadSection(level, section), progressRepository.getLevel(level)]);
  return { ...pick(cards, (i) => i.lesson === lesson), progress, lookAhead: 'deck' };
}

/** Everything due today at any level. Only sections with something due are downloaded. */
export async function loadReview(): Promise<StudyDeck> {
  const progress = await progressRepository.getAll();
  const due = new Set(dueUids(progress, dayNumber(new Date())));
  const sections = new Set([...due].map((uid) => uid.split('-').slice(0, 2).join('-')));
  const parts = await Promise.all(
    [...sections].map(async (key) => {
      const [level, section] = key.split('-');
      return pick(await loadSection(parseLevel(level), section as DeckSection), (i) => due.has(i.uid));
    })
  );
  return {
    items: new Map(parts.flatMap((p) => [...p.items])),
    twins: new Set(parts.flatMap((p) => [...p.twins])),
    progress,
    lookAhead: 'all',
  };
}
