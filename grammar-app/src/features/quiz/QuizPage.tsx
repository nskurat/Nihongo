import { Navigate, useParams } from 'react-router-dom';
import { parseDeck, quizPath } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';
import QuizRunner from './QuizRunner';

/** `/:level/quiz/:deck`. A deck without a quiz goes to its lesson, an unknown one to the first lesson. */
export default function QuizPage() {
  const params = useParams<{ level: string; deck: string }>();
  const level = parseLevel(params.level);
  const deck = parseDeck(level, params.deck);
  if (deck?.section !== 'vocab') {
    const lesson = deck ? `${deck.section}/${deck.lesson}` : 'vocab/1';
    return <Navigate to={`/${level.toLowerCase()}/${lesson}`} replace />;
  }
  const path = quizPath(level, deck);
  if (params.level !== level.toLowerCase()) return <Navigate to={path} replace />;
  return <QuizRunner key={path} level={level} lesson={deck.lesson} />;
}
