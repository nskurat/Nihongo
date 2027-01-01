import { useEffect, useState } from 'react';
import { progressRepository } from '../../services/progress/ProgressStore';
import { dayNumber } from '../../services/progress/srs';
import type { Question } from '../../services/quiz/question';
import { vocabQuiz } from '../../services/quiz/formQuestions';
import { grammarQuiz } from '../../services/quiz/grammarQuestions';
import { kanjiQuestions } from '../../services/quiz/kanjiQuestions';
import { mixLevels } from '../../services/quiz/mixLevels';
import { KanjiReadings, kanjiReadings } from '../../services/quiz/readings';
import type { Uid } from '../../types/content';
import type { GrammarItem, KanjiItem, LevelType, VocabItem } from '../../types/japanese';
import type { QuizPart } from '../../utils/customQuiz';
import type { LevelSpan, QuizSection } from '../../utils/decks';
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

interface LevelItems {
  span: LevelSpan;
  /** The level's whole section, in lesson order. */
  items: QuizItem[];
}

interface PartContent {
  section: QuizSection;
  levels: LevelItems[];
  /** Not needed, so not loaded, for grammar. */
  readings: KanjiReadings;
}

/** The section's cards at each level, and the readings of every kanji taught up to the hardest of them. */
async function loadPart({ section, spans }: QuizPart): Promise<PartContent> {
  const all = Object.keys(LESSON_RANGES) as LevelType[];
  const hardest = Math.max(...spans.map((s) => all.indexOf(s.level)));
  const upToHere = section === 'grammar' ? [] : all.slice(0, hardest + 1).filter((l) => isSectionAvailable(l, 'kanji'));
  const [levels, kanji] = await Promise.all([
    Promise.all(spans.map(async (span) => ({ span, items: await loadSection<QuizItem>(span.level, section) }))),
    Promise.all(upToHere.map((l) => loadSection<KanjiItem>(l, 'kanji'))),
  ]);
  return { section, levels, readings: kanjiReadings(kanji.flat()) };
}

function askLevel({ section, readings }: PartContent, { span, items }: LevelItems, mix: QuizItem[], onlyChosen: boolean): Question[] {
  if (section === 'grammar') return grammarQuiz(items as GrammarItem[], span, Math.random, !onlyChosen);
  if (section === 'vocab') return vocabQuiz(items as VocabItem[], span, readings, Math.random, mix as VocabItem[], !onlyChosen);
  const kanji = items as KanjiItem[];
  return kanjiQuestions(kanji.filter((k) => k.lesson >= span.from && k.lesson <= span.to), kanji, readings, Math.random);
}

const wordsOf = ({ section, levels }: PartContent): VocabItem[] =>
  section === 'vocab' ? (levels.flatMap((l) => l.items) as VocabItem[]) : [];

function askPart(part: PartContent, onlyChosen: boolean): Question[] {
  const { levels } = part;
  const mix = levels.length === 1 ? levels[0].items : levels.flatMap((l) => l.items);
  const quizzes = levels.map((l) => askLevel(part, l, mix, onlyChosen));
  return quizzes.length === 1 ? quizzes[0] : mixLevels(quizzes, wordsOf(part), Math.random);
}

/** Sections share the questions evenly, and within each of them so do its levels. */
function start(parts: PartContent[], onlyChosen: boolean): Quiz {
  const quizzes = parts.map((part) => askPart(part, onlyChosen));
  return { ...EMPTY, questions: quizzes.length === 1 ? quizzes[0] : mixLevels(quizzes, parts.flatMap(wordsOf), Math.random) };
}

/** A quiz on one or more lessons, levels and sections. Other parts start a new quiz. */
export function useQuiz(parts: QuizPart[], onlyChosen: boolean) {
  const wanted = JSON.stringify(parts);
  const [loaded, setLoaded] = useState<{ key: string; content: PartContent[] | null } | null>(null);
  const [quiz, setQuiz] = useState<Quiz>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    Promise.all((JSON.parse(wanted) as QuizPart[]).map(loadPart)).then(
      (content) => {
        if (cancelled) return;
        setLoaded({ key: wanted, content });
        setQuiz(start(content, onlyChosen));
      },
      () => {
        if (!cancelled) setLoaded({ key: wanted, content: null });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [wanted, onlyChosen]);

  // While other levels download, or when they can't be, the last quiz is no longer the one asked for.
  const loading = loaded?.key !== wanted;
  const content = loading ? null : loaded.content;
  const question: Question | undefined = content ? quiz.questions[quiz.index] : undefined;
  const find = (uid: Uid) => content?.flatMap((p) => p.levels.flatMap((l) => l.items)).find((card) => card.uid === uid);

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
    loading,
    failed: !loading && !content,
    question,
    /** What the question is about: a quiz can span several lessons, and grammar and verb forms also ask about earlier ones. */
    asked: question && find(question.uid),
    chosen: quiz.chosen,
    position: content ? quiz.index + 1 : 1,
    total: quiz.questions.length,
    missed: quiz.missed.map(find).filter((card) => card !== undefined),
    toReview: quiz.toReview.length,
    choose,
    next: () => setQuiz((q) => ({ ...q, index: q.index + 1, chosen: null })),
    restart: () => content && setQuiz(start(content, onlyChosen)),
  };
}
