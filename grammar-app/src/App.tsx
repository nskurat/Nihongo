import { lazy, Suspense, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import Header from './components/common/Header';
import ErrorBoundary from './components/common/ErrorBoundary';
import GrammarSection from './features/grammar/GrammarSection';
import VocabSection from './features/vocab/VocabSection';
import KanjiSection from './features/kanji/KanjiSection';

import { useAiUiStore } from './store/useAiStore';
import { SectionType } from './types/japanese';
import { parseLevel, clampLessonForLevel, canonicalLessonPath } from './utils/levels';
import { parseLegacyUrl } from './utils/legacyUrl';
import { CUSTOM_QUIZ_PATH, FLASHCARDS, QUIZ, REVIEW_PATH } from './utils/decks';

// Pages and dialogs that most visits never open are their own chunks: lesson pages pay nothing for them.
const HomePage = lazy(() => import('./features/home/HomePage'));
const SearchPage = lazy(() => import('./features/search/SearchPage'));
const ReadingSection = lazy(() => import('./features/reading/ReadingSection'));
const AiSettingsModal = lazy(() => import('./components/common/AiSettingsModal'));
const FlashcardsPage = lazy(() => import('./features/flashcards/FlashcardsPage'));
const QuizPage = lazy(() => import('./features/quiz/QuizPage'));
const QuizSetupPage = lazy(() => import('./features/quiz/QuizSetupPage'));
const CustomQuizPage = lazy(() => import('./features/quiz/CustomQuizPage'));
const ReviewPage = lazy(() => import('./features/flashcards/ReviewPage'));
const SourcesModal = lazy(() => import('./components/common/SourcesModal'));

// Wrap the route contents to extract URL params and sync with UI
function ContentWrapper() {
  const { level, section, lesson } = useParams<{ level: string; section: string; lesson?: string }>();

  const location = useLocation();

  // Bad or legacy spellings (/n9/..., /n3/grammar/99, /N4/kanji/30, /n2/foo/1) are
  // replaced with the URL of what is actually rendered, keeping query, hash and state.
  const canonical = canonicalLessonPath(level, section, lesson);
  if (location.pathname.replace(/\/+$/, '') !== canonical) {
    return (
      <Navigate to={{ pathname: canonical, search: location.search, hash: location.hash }} state={location.state} replace />
    );
  }

  const parsedLevel = parseLevel(level);
  const parsedSection = (section?.toLowerCase() || 'grammar') as SectionType;
  const parsedLesson = clampLessonForLevel(parsedLevel, parseInt(lesson || '', 10));

  // We use this component to render the appropriate section based on the URL
  return (
    <>
      {parsedSection === 'grammar' && (
        <GrammarSection activeLevel={parsedLevel} activeLesson={parsedLesson} />
      )}
      {parsedSection === 'vocab' && (
        <VocabSection activeLevel={parsedLevel} activeLesson={parsedLesson} />
      )}
      {parsedSection === 'kanji' && (
        <KanjiSection activeLevel={parsedLevel} activeLesson={parsedLesson} />
      )}
      {parsedSection === 'reading' && (
        <Suspense fallback={<div className="max-w-6xl mx-auto p-6" aria-busy="true" />}>
          <ReadingSection activeLevel={parsedLevel} />
        </Suspense>
      )}
    </>
  );
}

// The root and every unmatched path: the landing page, unless the address carries the
// ?level=&section=&lesson= params or #section shortcut from before the router existed.
function Landing() {
  const location = useLocation();
  const target = parseLegacyUrl(location.search, location.hash);
  if (target) return <Navigate to={`/${target.level.toLowerCase()}/${target.section}/${target.lesson}`} replace />;
  if (location.pathname !== '/') return <Navigate to="/" replace />;
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto p-6" aria-busy="true" />}>
      <HomePage />
    </Suspense>
  );
}

export default function App() {
  const { showKeyModal, setShowKeyModal, apiError } = useAiUiStore();
  const { pathname } = useLocation();
  const [showSources, setShowSources] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col justify-between">
      <div>
        {/* First tab stop: jumps past the header's level, section and search controls. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-white focus:text-indigo-700 focus:font-semibold focus:shadow-lg"
        >
          Skip to content
        </a>
        <Header />

        <div id="main-content" tabIndex={-1} className="outline-none">
          {/* A crashed page keeps the header usable; navigating anywhere clears it. */}
          <ErrorBoundary resetKey={pathname}>
            <Routes>
              {/* Declared explicitly: a one-segment path would otherwise open the landing page. */}
              <Route
                path="/search"
                element={
                  <Suspense fallback={<div className="max-w-6xl mx-auto p-6" aria-busy="true" />}>
                    <SearchPage />
                  </Suspense>
                }
              />
              <Route
                path={REVIEW_PATH}
                element={
                  <Suspense fallback={<div className="max-w-xl mx-auto p-6" aria-busy="true" />}>
                    <ReviewPage />
                  </Suspense>
                }
              />
              <Route
                path={CUSTOM_QUIZ_PATH}
                element={
                  <Suspense fallback={<div className="max-w-xl mx-auto p-6" aria-busy="true" />}>
                    <QuizSetupPage />
                  </Suspense>
                }
              />
              <Route
                path={`${CUSTOM_QUIZ_PATH}/run`}
                element={
                  <Suspense fallback={<div className="max-w-xl mx-auto p-6" aria-busy="true" />}>
                    <CustomQuizPage />
                  </Suspense>
                }
              />
              <Route
                path={`/:level/${FLASHCARDS}/:deck`}
                element={
                  <Suspense fallback={<div className="max-w-xl mx-auto p-6" aria-busy="true" />}>
                    <FlashcardsPage />
                  </Suspense>
                }
              />
              <Route
                path={`/:level/${QUIZ}/:deck`}
                element={
                  <Suspense fallback={<div className="max-w-xl mx-auto p-6" aria-busy="true" />}>
                    <QuizPage />
                  </Suspense>
                }
              />
              <Route path="/:level/:section/:lesson" element={<ContentWrapper />} />
              <Route path="/:level/:section" element={<ContentWrapper />} />
              <Route path="*" element={<Landing />} />
            </Routes>
          </ErrorBoundary>
        </div>
      </div>

      <footer className="mt-12 py-6 border-t border-slate-200 bg-white/50 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>Japanese Study Portal • JLPT N5–N1</span>
          <button
            type="button"
            onClick={() => setShowSources(true)}
            className="font-medium text-slate-600 underline decoration-slate-300 underline-offset-2 hover:text-indigo-700 hover:decoration-indigo-700 cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
          >
            Sources &amp; licences
          </button>
          <span>Interactive Grammar, Vocabulary & Kanji Reference</span>
        </div>
      </footer>

      {/* Outside the page's boundary: a dialog that fails to load must not take the app down. */}
      <ErrorBoundary resetKey={`${pathname} ${showKeyModal} ${showSources}`}>
        <Suspense fallback={null}>
          {showSources && <SourcesModal isOpen onClose={() => setShowSources(false)} />}
          {showKeyModal && (
            <AiSettingsModal isOpen onClose={() => setShowKeyModal(false)} initialError={apiError} />
          )}
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
