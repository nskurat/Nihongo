import { useEffect, useState } from 'react';
import { progressRepository } from '../../services/progress/ProgressStore';
import { dayNumber } from '../../services/progress/srs';
import type { Question } from '../../services/quiz/question';
import { wordQuestions } from '../../services/quiz/wordQuestions';
import type { Uid } from '../../types/content';
import type { LevelType, VocabItem } from '../../types/japanese';
import { loadSection } from '../flashcards/loadDeck';

interface Quiz {
  questions: Question[];
  index: number;
  /** The option picked for the question on screen; null until answered. */
  chosen: number | null;
  missed: Uid[];
  /** Missed words that are waiting in Review. */
  toReview: Uid[];
}

const EMPTY: Quiz = { questions: [], index: 0, chosen: null, missed: [], toReview: [] };

const start = (level: VocabItem[], lesson: number): Quiz => ({
  ...EMPTY,
  questions: wordQuestions(level.filter((w) => w.lesson === lesson), level, Math.random),
});

/** A quiz on one vocabulary lesson. Mount once per lesson. */
export function useQuiz(level: LevelType, lesson: number) {
  const [words, setWords] = useState<VocabItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [quiz, setQuiz] = useState<Quiz>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    loadSection(level, 'vocab').then(
      (cards) => {
        if (cancelled) return;
        const all = cards as VocabItem[];
        setWords(all);
        setQuiz(start(all, lesson));
      },
      () => {
        if (!cancelled) setFailed(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [level, lesson]);

  const question: Question | undefined = quiz.questions[quiz.index];
  const find = (uid: Uid) => words?.find((w) => w.uid === uid);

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
    loading: !words && !failed,
    failed,
    question,
    /** The word the question is about. */
    word: question && find(question.uid),
    chosen: quiz.chosen,
    position: quiz.index + 1,
    total: quiz.questions.length,
    missed: quiz.missed.map(find).filter((w) => w !== undefined),
    toReview: quiz.toReview.length,
    choose,
    next: () => setQuiz((q) => ({ ...q, index: q.index + 1, chosen: null })),
    restart: () => words && setQuiz(start(words, lesson)),
  };
}
