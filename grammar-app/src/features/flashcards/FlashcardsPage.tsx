import { useCallback } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import type { LevelType } from '../../types/japanese';
import { DeckSection, deckPath, parseDeck, quizPath } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';
import { loadLesson } from './loadDeck';
import StudySession from './StudySession';

const NAMES: Record<DeckSection, { title: string; empty: string }> = {
  vocab: { title: 'vocabulary', empty: 'This lesson has no words yet' },
  kanji: { title: 'kanji', empty: 'This lesson has no kanji yet' },
};

/** `/:level/flashcards/:deck`. A deck the level doesn't have goes to that section's first lesson. */
export default function FlashcardsPage() {
  const params = useParams<{ level: string; deck: string }>();
  const level = parseLevel(params.level);
  const deck = parseDeck(level, params.deck);
  if (!deck) {
    const section = params.deck?.startsWith('kanji') ? 'kanji' : 'vocab';
    return <Navigate to={`/${level.toLowerCase()}/${section}/1`} replace />;
  }
  if (params.level !== level.toLowerCase()) return <Navigate to={deckPath(level, deck)} replace />;
  return <LessonSession key={deckPath(level, deck)} level={level} section={deck.section} lesson={deck.lesson} />;
}

function LessonSession({ level, section, lesson }: { level: LevelType; section: DeckSection; lesson: number }) {
  const load = useCallback(() => loadLesson(level, { section, lesson }), [level, section, lesson]);
  const names = NAMES[section];
  return (
    <StudySession
      load={load}
      title={`Flashcards: ${level} ${names.title}, Lesson ${lesson}`}
      back={{ to: `/${level.toLowerCase()}/${section}/${lesson}`, label: `Lesson ${lesson}` }}
      next={[{ to: quizPath(level, { section, lesson }), label: 'Quiz on this lesson' }]}
      empty={<p className="text-lg font-bold text-slate-800">{names.empty}</p>}
    />
  );
}
