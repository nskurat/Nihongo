import { useEffect, useState } from 'react';
import { progressRepository } from '../../services/progress/ProgressStore';
import { dayNumber } from '../../services/progress/srs';
import type { Question } from '../../services/quiz/question';
import { vocabQuiz } from '../../services/quiz/formQuestions';
import { grammarQuiz } from '../../services/quiz/grammarQuestions';
import { kanjiQuestions } from '../../services/quiz/kanjiQuestions';
import { KanjiReadings, kanjiReadings } from '../../services/quiz/readings';
import type { Uid } from '../../types/content';
import type { GrammarItem, KanjiItem, LevelType, VocabItem } from '../../types/japanese';
import type { LessonSpan, QuizSection } from '../../utils/decks';
import { isSectionAvailable, LESSON_RANGES } from '../../utils/levels';
import { loadSection, StudyCard } from '../flashcards/loadDeck';

interface Quiz {
  questions: Question[];
  index: number;
  /** The option picked for the question on screen; null until answered. */
  chosen: number | null;
  missed: Uid[];
  /** Missed cards that are waiting in Review. */
  toReview: Uid[];
}

const EMPTY: Quiz = { questions: [], index: 0, chosen: null, missed: [], toReview: [] };

export type QuizItem = StudyCard | GrammarItem;

interface QuizContent {
  /** Everything in the level's section, in lesson order. */
  level: QuizItem[];
  /** Not needed, so not loaded, for grammar. */
  readings: KanjiReadings;
}

/** The section's cards, and the readings of every kanji taught up to this level. */
async function loadContent(level: LevelType, section: QuizSection): Promise<QuizContent> {
  if (section === 'grammar') return { level: await loadSection<GrammarItem>(level, section), readings: kanjiReadings([]) };
  const levels = Object.keys(LESSON_RANGES) as LevelType[];
  const upToHere = levels.slice(0, levels.indexOf(level) + 1).filter((l) => isSectionAvailable(l, 'kanji'));
  const [cards, ...kanji] = await Promise.all([
    loadSection(level, section),
    ...upToHere.map((l) => loadSection(l, 'kanji')),
  ]);
  return { level: cards, readings: kanjiReadings(kanji.flat() as KanjiItem[]) };
}

function start({ level, readings }: QuizContent, section: QuizSection, span: LessonSpan): Quiz {
  if (section === 'grammar') return { ...EMPTY, questions: grammarQuiz(level as GrammarItem[], span, Math.random) };
  const cards = level.filter((card) => card.lesson >= span.from && card.lesson <= span.to);
  const questions =
    section === 'kanji'
      ? kanjiQuestions(cards as KanjiItem[], level as KanjiItem[], readings, Math.random)
      : vocabQuiz(level as VocabItem[], span, readings, Math.random);
  return { ...EMPTY, questions };
}

/** A quiz on one or more lessons of a section. Other lessons start a new quiz; mount once per section. */
export function useQuiz(level: LevelType, section: QuizSection, { from, to }: LessonSpan) {
  const [content, setContent] = useState<QuizContent | null>(null);
  const [failed, setFailed] = useState(false);
  const [quiz, setQuiz] = useState<Quiz>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    loadContent(level, section).then(
      (loaded) => {
        if (cancelled) return;
        setContent(loaded);
        setQuiz(start(loaded, section, { from, to }));
      },
      () => {
        if (!cancelled) setFailed(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [level, section, from, to]);

  const question: Question | undefined = quiz.questions[quiz.index];
  const find = (uid: Uid) => content?.level.find((card) => card.uid === uid);

  const choose = (option: number) => {
    if (!question || quiz.chosen !== null) return;
    const right = option === question.correct;
    setQuiz({ ...quiz, chosen: option, missed: right ? quiz.missed : [...quiz.missed, question.uid] });
    if (right) return;
    const { uid } = question;
    void progressRepository.makeDue(uid, dayNumber(new Date())).then((waiting) => {
      if (waiting) setQuiz((q) => (q.missed.includes(uid) ? { ...q, toReview: [...q.toReview, uid] } : q));
    });
  };

  return {
    loading: !content && !failed,
    failed,
    question,
    /** The lesson the question's item is from: a quiz can span several, and grammar and verb forms also ask about earlier ones. */
    askedLesson: question && find(question.uid)?.lesson,
    chosen: quiz.chosen,
    position: quiz.index + 1,
    total: quiz.questions.length,
    missed: quiz.missed.map(find).filter((card) => card !== undefined),
    toReview: quiz.toReview.length,
    choose,
    next: () => setQuiz((q) => ({ ...q, index: q.index + 1, chosen: null })),
    restart: () => content && setQuiz(start(content, section, { from, to })),
  };
}
