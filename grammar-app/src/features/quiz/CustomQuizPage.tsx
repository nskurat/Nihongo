import { Navigate, useSearchParams } from 'react-router-dom';
import { parseCustomQuiz, quizParts, setupPath, spansTitle } from '../../utils/customQuiz';
import { CUSTOM_QUIZ_PATH } from '../../utils/decks';
import { NAMES } from './names';
import QuizScreen from './QuizScreen';

/** `/quiz/run?…`: the quiz put together on `/quiz`. An address with nothing to ask goes back there. */
export default function CustomQuizPage() {
  const [search] = useSearchParams();
  const quiz = parseCustomQuiz(search);
  const parts = quiz ? quizParts(quiz) : [];
  if (!quiz || parts.length === 0) return <Navigate to={quiz ? setupPath(quiz) : CUSTOM_QUIZ_PATH} replace />;
  return (
    <QuizScreen
      key={setupPath(quiz)}
      parts={parts}
      onlyChosen
      count={quiz.count}
      title={`${parts.map((p) => NAMES[p.section].title).join(', ')}, ${spansTitle(quiz.spans)}`}
      back={{ to: setupPath(quiz), label: 'Quiz setup' }}
      source={(item) => `${item.level} Lesson ${item.lesson}`}
      failed={{ title: "Couldn't load this quiz", hint: '' }}
      tooFew="These lessons have too little for a quiz"
      showLevel
    />
  );
}
