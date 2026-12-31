import { useEffect, useState } from 'react';
import { progressRepository } from '../../services/progress/ProgressStore';
import { dayNumber } from '../../services/progress/srs';
import type { Question } from '../../services/quiz/question';
import { kanjiQuestions } from '../../services/quiz/kanjiQuestions';
import { KanjiReadings, kanjiReadings } from '../../services/quiz/readings';
import { wordQuestions } from '../../services/quiz/wordQuestions';
import type { Uid } from '../../types/content';
import type { KanjiItem, LevelType, VocabItem } from '../../types/japanese';
import type { Deck, DeckSection } from '../../utils/decks';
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

interface QuizContent {
  /** Every card of the level's section, in lesson order. */
  level: StudyCard[];
  readings: KanjiReadings;
}

/** The section's cards, and the readings of every kanji taught up to this level. */
async function loadContent(level: LevelType, section: DeckSection): Promise<QuizContent> {
  const levels = Object.keys(LESSON_RANGES) as LevelType[];
  const upToHere = levels.slice(0, levels.indexOf(level) + 1).filter((l) => isSectionAvailable(l, 'kanji'));
  const [cards, ...kanji] = await Promise.all([
    loadSection(level, section),
    ...upToHere.map((l) => loadSection(l, 'kanji')),
  ]);
  return { level: cards, readings: kanjiReadings(kanji.flat() as KanjiItem[]) };
}

function start({ level, readings }: QuizContent, { section, lesson }: Deck): Quiz {
  const cards = level.filter((card) => card.lesson === lesson);
  const questions =
    section === 'kanji'
      ? kanjiQuestions(cards as KanjiItem[], level as KanjiItem[], readings, Math.random)
      : wordQuestions(cards as VocabItem[], level as VocabItem[], readings, Math.random);
  return { ...EMPTY, questions };
}

/** A quiz on one lesson. Mount once per lesson. */
export function useQuiz(level: LevelType, { section, lesson }: Deck) {
  const [content, setContent] = useState<QuizContent | null>(null);
  const [failed, setFailed] = useState(false);
  const [quiz, setQuiz] = useState<Quiz>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    loadContent(level, section).then(
      (loaded) => {
        if (cancelled) return;
        setContent(loaded);
        setQuiz(start(loaded, { section, lesson }));
      },
      () => {
        if (!cancelled) setFailed(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [level, section, lesson]);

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
    chosen: quiz.chosen,
    position: quiz.index + 1,
    total: quiz.questions.length,
    missed: quiz.missed.map(find).filter((card) => card !== undefined),
    toReview: quiz.toReview.length,
    choose,
    next: () => setQuiz((q) => ({ ...q, index: q.index + 1, chosen: null })),
    restart: () => content && setQuiz(start(content, { section, lesson })),
  };
}
