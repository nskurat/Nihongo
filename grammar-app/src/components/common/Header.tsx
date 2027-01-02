import { useEffect, useRef } from 'react';
import { Eye, EyeOff, GraduationCap, Bot, Layers, ListChecks } from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { getActiveProviderId, getProvider, getStoredApiKey } from '../../services/ai/registry';
import { LevelType, SectionType } from '../../types/japanese';
import { DEFAULT_LAST_LESSON, startLesson, useAppStore } from '../../store/useAppStore';
import { useAiUiStore } from '../../store/useAiStore';
import { parseLevel, getDefaultLesson, clampLessonForLevel, isSectionAvailable } from '../../utils/levels';
import { SECTIONS } from '../../utils/sections';
import { CUSTOM_QUIZ_PATH, FLASHCARDS, parseDeck, parseQuizDeck, QUIZ, REVIEW_PATH } from '../../utils/decks';
import { useDueCount } from './useDueCount';
import HeaderSearch, { MobileSearchButton, type SearchEntryState } from './HeaderSearch';
import { isSearchPath, SEARCH_PATH } from '../../features/search/searchUrl';
import { prefetchSearchIndex } from '../../features/search/searchClient';
import { searchNav } from '../../features/search/searchUiStore';
import { MD_QUERY, useMediaQuery } from '../../features/search/useMediaQuery';

const LESSON_SECTIONS = ['grammar', 'vocab', 'kanji', 'reading'];

const PILL_LINK =
  'flex items-center gap-1.5 bg-indigo-500 hover:bg-indigo-700 transition-colors px-3 max-[379px]:px-2 py-1.5 max-md:min-h-10 rounded-full text-xs font-medium border border-indigo-400 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  
  const { showTranslations, setShowTranslations, lastLesson, setLastLesson } = useAppStore();
  const { setShowKeyModal } = useAiUiStore();
  const onSearch = isSearchPath(location.pathname);
  const onReview = location.pathname.replace(/\/+$/, '') === REVIEW_PATH;
  const onHome = location.pathname === '/';
  const onQuizSetup = location.pathname.replace(/\/+$/, '') === CUSTOM_QUIZ_PATH;
  const onCustomQuiz = !onQuizSetup && location.pathname.startsWith(`${CUSTOM_QUIZ_PATH}/`);
  /** Pages where no level is the current one, so none is highlighted. */
  const noLevel = onHome || onQuizSetup || onCustomQuiz;
  /** Pages without a level and lesson in their path. */
  const outsideLessons = onSearch || onReview || noLevel;
  const dueCount = useDueCount();
  const isDesktop = useMediaQuery(MD_QUERY);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Extract route parameters directly from location.pathname
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const rawLevel = pathSegments[0]?.toUpperCase();
  // Flashcards and quizzes belong to a lesson: its section and number stand in for the deck's.
  const onDeck = [FLASHCARDS, QUIZ].includes(pathSegments[1]?.toLowerCase());
  const parse = pathSegments[1]?.toLowerCase() === QUIZ ? parseQuizDeck : parseDeck;
  const deck = onDeck ? parse(parseLevel(rawLevel), pathSegments[2]) : null;
  const rawSection = onDeck ? (deck?.section ?? 'vocab') : pathSegments[1]?.toLowerCase();
  const rawLesson = onDeck ? deck && String(deck.lesson) : pathSegments[2];

  // On these pages there is no lesson in the path: the last visited lesson stands in (its level
  // is the ranking level the badge shows, and the pills/tabs navigate relative to it).
  // For a new visitor that is N5, except on /search, which ranks for the stored level and says so.
  const standIn = onSearch ? lastLesson : startLesson(lastLesson);
  const activeLevel: LevelType = outsideLessons ? standIn.level : parseLevel(rawLevel);
  const activeSection: SectionType = outsideLessons
    ? standIn.section
    : ((LESSON_SECTIONS.includes(rawSection) ? rawSection : 'grammar') as SectionType);
  const activeLesson = outsideLessons ? String(standIn.lesson) : rawLesson || String(getDefaultLesson(activeLevel));
  const isLessonRoute = !outsideLessons && /^n[1-5]$/i.test(rawLevel ?? '') && LESSON_SECTIONS.includes(rawSection);

  useEffect(() => {
    if (!isLessonRoute) return;
    const lesson = clampLessonForLevel(activeLevel, parseInt(activeLesson, 10));
    // The default stands for "nothing opened yet", so opening that very lesson is saved too.
    if (lastLesson === DEFAULT_LAST_LESSON || lastLesson.level !== activeLevel || lastLesson.section !== activeSection || lastLesson.lesson !== lesson) {
      setLastLesson({ level: activeLevel, section: activeSection, lesson });
    }
  }, [isLessonRoute, activeLevel, activeSection, activeLesson, lastLesson, setLastLesson]);

  const openSearch = () => {
    // Focus synchronously inside the tap so iOS opens the keyboard, then route.
    searchInputRef.current?.focus();
    prefetchSearchIndex(lastLesson.level);
    if (searchNav.entering) return;
    searchNav.entering = true;
    const entry: SearchEntryState = { searchEntry: true };
    navigate(SEARCH_PATH, { state: entry });
  };

  const levels: Array<{ id: LevelType; label: string; desc: string }> = (
    [
      { id: 'N5', label: 'JLPT N5', desc: 'Beginner I' },
      { id: 'N4', label: 'JLPT N4', desc: 'Beginner II' },
      { id: 'N3', label: 'JLPT N3', desc: 'Intermediate I' },
      { id: 'N2', label: 'JLPT N2', desc: 'Upper Intermediate' },
      { id: 'N1', label: 'JLPT N1', desc: 'Advanced' },
    ] as const
  ).map((lvl) => ({
    ...lvl,
    desc: isSectionAvailable(lvl.id, 'vocab') ? lvl.desc : `${lvl.desc} (grammar only)`,
  }));

  const sections = SECTIONS.filter((sec) => isSectionAvailable(activeLevel, sec.id));

  const provider = getProvider(getActiveProviderId());
  const hasKey = !provider.requiresKey || !!getStoredApiKey(provider.id);

  const handleLevelChange = (newLevel: LevelType) => {
    // When switching levels, default to their starting lesson if current isn't valid for new level
    const newLesson = clampLessonForLevel(newLevel, parseInt(activeLesson, 10));
    const newSection = isSectionAvailable(newLevel, activeSection) ? activeSection : 'grammar';

    // Reading's Story Library stays open across a level switch; its filter is dropped so it
    // follows the new level.
    const keepLibrary =
      newSection === 'reading' && new URLSearchParams(location.search).get('view') === 'library';

    navigate(`/${newLevel.toLowerCase()}/${newSection}/${newLesson}${keepLibrary ? '?view=library' : ''}`);
  };

  const handleSectionChange = (newSection: SectionType) => {
    navigate(`/${activeLevel.toLowerCase()}/${newSection}/${activeLesson}`);
  };

  return (
    // A card needs the whole phone screen; the page has its own way back. Elsewhere phones keep only
    // the section tabs while scrolling: the negative offset is the height of the rows above them.
    <header
      className={`bg-indigo-600 text-white shadow-lg sticky top-0 z-20 ${
        onDeck || onReview || onCustomQuiz ? 'max-md:hidden' : ''
      } ${onSearch ? '' : 'max-md:-top-[11.125rem] max-md:has-[:focus-visible]:top-0'}`}
    >
      {/* Top Banner */}
      <div
        className={`max-w-6xl mx-auto px-4 py-3 md:py-4 flex flex-col md:flex-row justify-between items-center gap-3 border-b border-indigo-500/50 ${
          onSearch ? 'max-md:hidden' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center gap-3 max-md:w-full">
            <Link
              to="/"
              aria-label="Japanese Study Guide home"
              aria-current={onHome ? 'page' : undefined}
              className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-sm border border-white/20">
                <GraduationCap size={24} className="text-indigo-100" />
              </div>
              <div>
                <h1 className="text-xl max-[379px]:text-base font-bold tracking-tight whitespace-nowrap flex items-center gap-2">
                  Japanese Study Guide{' '}
                  {!noLevel && (
                    <span className="max-md:hidden text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-500 border border-indigo-400/80">{activeLevel}</span>
                  )}
                </h1>
                <p className="text-indigo-200 text-xs font-medium max-md:hidden">
                  JLPT N5–N1 Interactive Reference & AI Practice
                </p>
              </div>
            </Link>
            <div className="ml-auto md:hidden">
              <MobileSearchButton onOpen={openSearch} />
            </div>
          </div>

          {/* Level Switcher (Pill Selector) */}
          <div
            role="group"
            aria-label="JLPT level"
            className="flex items-center bg-indigo-800/60 p-1 rounded-xl border border-indigo-400/30 max-md:w-full"
          >
            {levels.map((lvl) => (
              <button
                key={lvl.id}
                onClick={() => handleLevelChange(lvl.id)}
                aria-pressed={!noLevel && activeLevel === lvl.id}
                className={`px-3 py-1 max-md:min-h-10 max-md:flex-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  !noLevel && activeLevel === lvl.id
                    ? 'bg-white text-indigo-700 shadow-md transform scale-105'
                    : 'text-indigo-200 hover:text-white hover:bg-white/10'
                }`}
                title={lvl.desc}
              >
                {lvl.id}
              </button>
            ))}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 max-[379px]:gap-1.5 w-full md:w-auto justify-end">
          <Link
            to={REVIEW_PATH}
            aria-current={onReview ? 'page' : undefined}
            aria-label={dueCount > 0 ? `Review ${dueCount} due` : undefined}
            className={PILL_LINK}
          >
            <Layers size={14} aria-hidden="true" className="max-[379px]:hidden" />
            <span>Review</span>
            {dueCount > 0 && (
              <span className="px-1.5 rounded-full bg-white text-indigo-700 font-bold">
                {dueCount}
              </span>
            )}
          </Link>
          <Link
            to={CUSTOM_QUIZ_PATH}
            // Lesson pages have their own "Quiz".
            aria-label="Make a quiz"
            aria-current={onQuizSetup ? 'page' : undefined}
            className={`${PILL_LINK} max-md:mr-auto`}
          >
            <ListChecks size={14} aria-hidden="true" className="max-[379px]:hidden" />
            <span>Quiz</span>
          </Link>
          <button
            onClick={() => setShowKeyModal(true)}
            aria-label={hasKey ? `${provider.name} Ready` : `Set ${provider.name} Key`}
            className={`flex items-center justify-center gap-1.5 px-3 max-[379px]:px-2 py-1.5 max-md:min-h-10 max-md:min-w-10 rounded-full text-xs font-medium border shadow-sm transition-all cursor-pointer ${
              hasKey
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400'
                : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border-amber-400'
            }`}
            title="Configure AI Provider & API Keys"
          >
            <Bot size={14} aria-hidden="true" />
            <span className="max-md:hidden">{hasKey ? `${provider.name} Ready` : `Set ${provider.name} Key`}</span>
            {/* Phones have room for the icon only; its colour says whether there is a key. */}
          </button>

          <button
            onClick={() => setShowTranslations(!showTranslations)}
            aria-label={showTranslations ? 'Hide English' : 'Show English'}
            className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-700 transition-colors px-3 max-[379px]:px-2 py-1.5 max-md:min-h-10 rounded-full text-xs font-medium border border-indigo-400 shadow-sm cursor-pointer"
          >
            {showTranslations ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
            <span>
              {showTranslations ? 'Hide ' : 'Show '}
              <span className="md:hidden">EN</span>
              <span className="max-md:hidden">English</span>
            </span>
          </button>
        </div>
      </div>

      {/* Sub-Header Section Navigation Tabs */}
      <div className="max-w-6xl mx-auto px-4 flex items-center gap-3">
        {/* pr-px: Safari rounds the scrolling edge to a whole pixel, which would trim the last tab. */}
        <nav
          aria-label="Sections"
          className={`flex gap-1 max-[379px]:gap-0 max-[379px]:-mx-2 overflow-x-auto scrollbar-none min-w-0 pr-px ${onSearch ? 'max-md:hidden' : ''}`}
        >
        {sections.map((sec) => {
          const Icon = sec.icon;
          const isActive = !outsideLessons && activeSection === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => handleSectionChange(sec.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex items-center gap-2 px-5 max-lg:px-3 max-[379px]:px-1.5 py-2.5 font-semibold text-sm max-[379px]:text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-white text-white bg-white/10 rounded-t-lg'
                  : 'border-transparent text-indigo-200 hover:text-white hover:bg-white/5 rounded-t-lg'
              }`}
            >
              <Icon size={16} aria-hidden="true" className="max-md:hidden" />
              <span>
                {sec.id === 'reading' ? <>Reading<span className="max-lg:sr-only"> Practice</span></> : sec.label}
              </span>
            </button>
          );
        })}
        </nav>
        <HeaderSearch onSearch={onSearch} isDesktop={isDesktop} inputRef={searchInputRef} />
      </div>
    </header>
  );
}
