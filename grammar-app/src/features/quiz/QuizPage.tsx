import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { parseQuizChoice, parseQuizDeck, quizPath, QuizSection } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';
import LessonQuiz from './LessonQuiz';

const SECTIONS: QuizSection[] = ['grammar', 'vocab', 'kanji'];

/** `/:level/quiz/:deck`, with `?lessons=` or `?levels=` for more than one lesson. A deck the level doesn't have goes to that section's first lesson. */
export default function QuizPage() {
  const params = useParams<{ level: string; deck: string }>();
  const [search] = useSearchParams();
  const level = parseLevel(params.level);
  const deck = parseQuizDeck(level, params.deck);
  if (!deck) {
    const section = SECTIONS.find((s) => params.deck?.startsWith(s)) ?? 'vocab';
    return <Navigate to={`/${level.toLowerCase()}/${section}/1`} replace />;
  }
  const choice = parseQuizChoice(level, deck, search);
  if (params.level !== level.toLowerCase()) return <Navigate to={quizPath(level, deck, choice)} replace />;
  // The choice is not in the key: changing it keeps the focus on the control that was pressed.
  return <LessonQuiz key={quizPath(level, deck)} level={level} deck={deck} choice={choice} />;
}
