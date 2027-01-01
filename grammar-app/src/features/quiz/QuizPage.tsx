import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { parseQuizDeck, parseQuizScope, quizPath, QuizSection, SCOPE_PARAM } from '../../utils/decks';
import { parseLevel } from '../../utils/levels';
import QuizRunner from './QuizRunner';

const SECTIONS: QuizSection[] = ['grammar', 'vocab', 'kanji'];

/** `/:level/quiz/:deck`, with `?lessons=` for more than one lesson. A deck the level doesn't have goes to that section's first lesson. */
export default function QuizPage() {
  const params = useParams<{ level: string; deck: string }>();
  const [search] = useSearchParams();
  const level = parseLevel(params.level);
  const deck = parseQuizDeck(level, params.deck);
  if (!deck) {
    const section = SECTIONS.find((s) => params.deck?.startsWith(s)) ?? 'vocab';
    return <Navigate to={`/${level.toLowerCase()}/${section}/1`} replace />;
  }
  const scope = parseQuizScope(level, deck.lesson, search.get(SCOPE_PARAM));
  if (params.level !== level.toLowerCase()) return <Navigate to={quizPath(level, deck, scope)} replace />;
  // The scope is not in the key: changing it keeps the focus on the link that was pressed.
  return <QuizRunner key={quizPath(level, deck)} level={level} deck={deck} scope={scope} />;
}
