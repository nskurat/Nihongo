import { useCallback } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import type { LevelType } from '../../types/japanese';
import { deckPath, parseDeck } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';
import { loadLesson } from './loadDeck';
import StudySession from './StudySession';

/** `/:level/flashcards/:deck`. A deck the level doesn't have goes to its vocabulary. */
export default function FlashcardsPage() {
  const params = useParams<{ level: string; deck: string }>();
  const level = parseLevel(params.level);
  const deck = parseDeck(level, params.deck);
  if (!deck) return <Navigate to={`/${level.toLowerCase()}/vocab/1`} replace />;
  if (params.level !== level.toLowerCase()) return <Navigate to={deckPath(level, deck)} replace />;
  return <LessonSession key={deckPath(level, deck)} level={level} lesson={deck.lesson} />;
}

function LessonSession({ level, lesson }: { level: LevelType; lesson: number }) {
  const load = useCallback(() => loadLesson(level, { section: 'vocab', lesson }), [level, lesson]);
  return (
    <StudySession
      load={load}
      title={`Flashcards: ${level} vocabulary, Lesson ${lesson}`}
      back={{ to: `/${level.toLowerCase()}/vocab/${lesson}`, label: `Lesson ${lesson}` }}
      empty={<p className="text-lg font-bold text-slate-800">This lesson has no words yet</p>}
    />
  );
}
