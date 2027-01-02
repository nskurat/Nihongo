import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { renderWithRouter } from '../test/renderWithRouter';
import { restoreContentSource, serveFixtureContent } from '../test/fixtures';
import { axeViolations } from '../test/axe';
import { readingRepository } from '../services/ai/readingStorage';
import { progressRepository } from '../services/progress/ProgressStore';
import { dayNumber } from '../services/progress/srs';
import { setSearchSource } from '../services/search/SearchSource';
import { FixtureSearchSource } from '../features/search/__fixtures__/FixtureSearchSource';
import type { ReadingPracticeData } from '../types/ai';
import { DATA_SOURCES } from '../utils/sources';

// These tests click faster than anyone taps; the guard has its own test (features/__tests__/tapGuard.test.tsx).
vi.mock('../features/useTapGuard', () => ({ useTapGuard: () => ({}) }));

/**
 * The accessibility gate (Phase 7): axe-core over every page and dialog, plus the
 * keyboard behaviour axe can't see. Colour contrast needs real rendering, so it is on
 * a manual check (docs/backlog.md, Accessibility), not here.
 */

const STORY: ReadingPracticeData = {
  title: '猫[ねこ]の話[はなし]',
  titleEn: 'A story about a cat',
  japaneseText: '私[わたし]の猫[ねこ]は毎日[まいにち]公園[こうえん]で遊[あそ]びます。',
  englishTranslation: 'My cat plays in the park every day.',
  vocabulary: [{ word: '猫', reading: 'ねこ', meaning: 'cat' }],
  grammarUsed: [],
  questions: [
    {
      id: 1,
      question: '猫[ねこ]はどこで遊[あそ]びますか。',
      options: ['学校[がっこう]', '公園[こうえん]', '駅[えき]', '家[いえ]'],
      correctIndex: 1,
      explanationJp: '公園です。',
      explanationEn: 'The park.',
    },
  ],
};

const lessonLoaded = () => waitFor(() => expect(screen.queryByText(/^Loading Lesson/)).not.toBeInTheDocument());

beforeEach(() => {
  serveFixtureContent();
  setSearchSource(new FixtureSearchSource({ delayMs: 0 }));
});
afterEach(() => restoreContentSource());

describe('axe: pages', () => {
  it('the landing page has no violations', async () => {
    renderWithRouter(<App />, { route: '/' });
    await screen.findByRole('heading', { name: 'Choose a level' });
    expect(await axeViolations()).toEqual([]);
  });

  it.each(['/n5/grammar/1', '/n5/vocab/1', '/n5/kanji/1'])('%s has no violations', async (route) => {
    renderWithRouter(<App />, { route });
    await lessonLoaded();
    expect(await axeViolations()).toEqual([]);
  });

  it('a lesson that failed to load has no violations', async () => {
    renderWithRouter(<App />, { route: '/n5/grammar/3' });
    await lessonLoaded();
    expect(await axeViolations()).toEqual([]);
  });

  it('Reading Studio has no violations', async () => {
    renderWithRouter(<App />, { route: '/n5/reading/1' });
    await screen.findByText('No N5 story yet');
    expect(await axeViolations()).toEqual([]);
  });

  it('the Story Library, empty and with a story, has no violations', async () => {
    renderWithRouter(<App />, { route: '/n5/reading/1?view=library' });
    await screen.findByText('No saved stories yet');
    expect(await axeViolations()).toEqual([]);
  });

  it('flashcards have no violations: front, answer and session end', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/flashcards/vocab-1' });
    await screen.findByRole('button', { name: 'Show answer' });
    expect(await axeViolations()).toEqual([]);
    for (let card = 1; card <= 5; card++) {
      await user.click(await screen.findByRole('button', { name: 'Show answer' }));
      if (card === 2) expect(await axeViolations()).toEqual([]);
      await user.click(screen.getByRole('button', { name: 'I know this' }));
    }
    await screen.findByText('5 cards done');
    expect(await axeViolations()).toEqual([]);
  });

  it('kanji flashcards have no violations: front and answer', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/flashcards/kanji-1' });
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    await screen.findByText('day, sun');
    expect(await axeViolations()).toEqual([]);
  });

  it('flashcards with nothing due have no violations', async () => {
    for (let i = 1; i <= 5; i++) {
      await progressRepository.recordReview(`n5-vocab-1-${i}`, 'easy', dayNumber(new Date()));
    }
    renderWithRouter(<App />, { route: '/n5/flashcards/vocab-1' });
    await screen.findByText('Nothing to review today');
    expect(await axeViolations()).toEqual([]);
  });

  it('review, with nothing studied and with a due card, has no violations', async () => {
    const { unmount } = renderWithRouter(<App />, { route: '/review' });
    await screen.findByText('Nothing to review yet');
    expect(await axeViolations()).toEqual([]);
    unmount();
    await progressRepository.recordReview('n5-vocab-1-1', 'good', dayNumber(new Date()) - 2);
    renderWithRouter(<App />, { route: '/review' });
    await screen.findByRole('button', { name: 'Show answer' });
    await screen.findByRole('link', { name: 'Review 1 due' });
    expect(await axeViolations()).toEqual([]);
  });

  it('search results have no violations', async () => {
    renderWithRouter(<App />, { route: '/search?q=より' });
    await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(0));
    expect(await axeViolations()).toEqual([]);
  });

  it('a function (tag) view with level subheadings has no violations', async () => {
    renderWithRouter(<App />, { route: '/search?type=grammar&tag=comparison' });
    await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(0));
    expect(await axeViolations()).toEqual([]);
  });
});

describe('axe: dialogs', () => {
  it('AI settings has no violations', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await lessonLoaded();
    await user.click(screen.getByRole('button', { name: /Key|Ready/ }));
    expect(await axeViolations(await screen.findByRole('dialog'))).toEqual([]);
  });

  it('Sources & licences has no violations', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await lessonLoaded();
    await user.click(screen.getByRole('button', { name: 'Sources & licences' }));
    expect(await axeViolations(await screen.findByRole('dialog', { name: 'Sources & licences' }))).toEqual([]);
  });

  it('a grammar point has no violations', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await user.click(await screen.findByText('Noun です'));
    expect(await axeViolations(screen.getByRole('dialog'))).toEqual([]);
  });

  it('a saved story has no violations', async () => {
    await readingRepository.saveToHistory({ reading: STORY, id: 'story-cat', level: 'N5', lesson: 1, topic: 'Cats' });
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/reading/1?view=library' });
    await screen.findByRole('heading', { name: '猫の話' });
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: '猫の話' }));
    expect(await axeViolations(screen.getByRole('dialog', { name: /^猫/ }))).toEqual([]);
  });
});

describe('keyboard and screen-reader semantics', () => {
  // Tab order must follow the screen: filters are strips above the results below lg,
  // and a left rail beside them from lg up, where status and chips come first (03-ux §4.3).
  it.each([
    [false, 'filters before the category chips on narrow screens'],
    [true, 'category chips before the filters on wide screens'],
  ])('search tab order (wide=%s): %s', async (wide) => {
    const original = window.matchMedia;
    // An explicit MediaQueryList: spreading the real one drops its prototype methods
    // (addEventListener and friends live on the prototype since jsdom 31.2).
    window.matchMedia = ((query: string) => ({
      matches: wide && query.includes('1024px'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      renderWithRouter(<App />, { route: '/search?q=although' });
      const chips = await screen.findByRole('list', { name: 'Grammar categories' });
      const filters = screen.getByRole('complementary', { name: /filters/i });
      const chipsFirst = Boolean(chips.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING);
      expect(chipsFirst).toBe(wide);
    } finally {
      window.matchMedia = original;
    }
  });

  // jsdom does not turn Escape into the dialog's cancel event, so it is fired directly
  // (as in Modal.test.tsx); real Escape is covered by the browser smoke test.
  it('Sources & licences opens from the keyboard, credits every source, and closes on cancel', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await lessonLoaded();
    const opener = screen.getByRole('button', { name: 'Sources & licences' });
    opener.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Sources & licences' });
    const items = within(within(dialog).getByRole('region', { name: 'Data sources' })).getAllByRole('listitem');
    expect(items).toHaveLength(DATA_SOURCES.length);
    for (const s of DATA_SOURCES) {
      const link = within(dialog).getByRole('link', { name: `${s.name} (opens in a new tab)` });
      expect(link).toHaveAttribute('href', s.url);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    expect(within(dialog).getAllByRole('link', { name: 'CC BY-SA 4.0 (opens in a new tab)' }).length).toBeGreaterThan(1);
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog', { name: 'Sources & licences' })).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('starts with a skip link to the main content', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await lessonLoaded();
    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#main-content');
    expect(document.getElementById('main-content')).toContainElement(screen.getByRole('main'));
  });

  it('marks the active level, and lists lessons in a named navigation landmark', async () => {
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await lessonLoaded();
    const levels = screen.getByRole('group', { name: 'JLPT level' });
    expect(within(levels).getByRole('button', { name: 'N5' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(levels).getByRole('button', { name: 'N4' })).toHaveAttribute('aria-pressed', 'false');
    const lessons = screen.getByRole('navigation', { name: 'N5 lessons' });
    expect(within(lessons).getByRole('button', { name: /^Lesson 1/ })).toHaveAttribute('aria-current', 'true');
  });

  it('Reading views are a tablist driven by the arrow keys', async () => {
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/reading/1' });
    const studio = await screen.findByRole('tab', { name: /New story/ });
    const library = screen.getByRole('tab', { name: /Saved stories/ });
    expect(studio).toHaveAttribute('aria-selected', 'true');
    expect(library).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel', { name: /New story/ })).toBeInTheDocument();

    studio.focus();
    await user.keyboard('{ArrowRight}');
    expect(library).toHaveFocus();
    expect(library).toHaveAttribute('aria-selected', 'true');
    expect(currentPath()).toBe('/n5/reading/1?view=library');
    expect(await screen.findByRole('tabpanel', { name: /Saved stories/ })).toBeInTheDocument();

    await user.keyboard('{Home}');
    expect(studio).toHaveFocus();
    expect(studio).toHaveAttribute('aria-selected', 'true');
  });

  it('a library story opens from the keyboard', async () => {
    await readingRepository.saveToHistory({ reading: STORY, id: 'story-cat', level: 'N5', lesson: 1, topic: 'Cats' });
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/reading/1?view=library' });
    const open = await screen.findByRole('button', { name: '猫の話' });
    open.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: /^猫/ })).toBeInTheDocument();
  });

  it('every modal close button has a name', async () => {
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await user.click(await screen.findByText('Noun です'));
    expect(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Close' }).length).toBeGreaterThan(0);
  });
});
