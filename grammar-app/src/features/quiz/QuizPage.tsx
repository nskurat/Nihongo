import { Navigate, useParams } from 'react-router-dom';
import { parseQuizDeck, quizPath, QuizSection } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';
import QuizRunner from './QuizRunner';

const SECTIONS: QuizSection[] = ['grammar', 'vocab', 'kanji'];

/** `/:level/quiz/:deck`. A deck the level doesn't have goes to that section's first lesson. */
export default function QuizPage() {
  const params = useParams<{ level: string; deck: string }>();
  const level = parseLevel(params.level);
  const deck = parseQuizDeck(level, params.deck);
  if (!deck) {
    const section = SECTIONS.find((s) => params.deck?.startsWith(s)) ?? 'vocab';
    return <Navigate to={`/${level.toLowerCase()}/${section}/1`} replace />;
  }
  const path = quizPath(level, deck);
  if (params.level !== level.toLowerCase()) return <Navigate to={path} replace />;
  return <QuizRunner key={path} level={level} deck={deck} />;
}
