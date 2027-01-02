import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { contentRepository } from '../../../services/content/StaticContentSource';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../../services/progress/ProgressStore';
import { dayNumber } from '../../../services/progress/srs';
import { DEFAULT_LAST_LESSON, useAppStore } from '../../../store/useAppStore';
import { FIXTURE_CONTENT, restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { renderWithRouter } from '../../../test/renderWithRouter';

// These tests click faster than anyone taps; the guard has its own test (features/__tests__/tapGuard.test.tsx).
vi.mock('../../useTapGuard', () => ({ useTapGuard: () => ({}) }));

const N4_WORD = {
  uid: 'n4-vocab-2-1', level: 'N4' as const, section: 'vocab' as const, lesson: 2,
  word: '地震', reading: 'じしん', meaning: 'earthquake',
};
const today = () => dayNumber(new Date());
/** "Got it" on a new word makes it due two days later. */
const learnedDaysAgo = (uid: string, days: number) => progressRepository.recordReview(uid, 'good', today() - days);
const main = () => within(screen.getByRole('main'));

beforeEach(() => {
  serveFixtureContent({
    ...FIXTURE_CONTENT,
    N4: { ...FIXTURE_CONTENT.N4, vocab: { 2: [N4_WORD] } },
  } as typeof FIXTURE_CONTENT);
  setProgressStore(new LocalStorageProgressStore());
  useAppStore.setState({ showTranslations: true, lastLesson: DEFAULT_LAST_LESSON });
});
afterEach(() => restoreContentSource());

describe('review', () => {
  it('collects due cards of every level, longest overdue first, and nothing else', async () => {
    await learnedDaysAgo('n5-vocab-1-1', 2);
    await learnedDaysAgo('n5-vocab-1-2', 1);
    await learnedDaysAgo('n4-vocab-2-1', 5);
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/vocab/1' });
    await user.click(await screen.findByRole('link', { name: 'Review 2 due' }));
    expect(currentPath()).toBe('/review');

    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    expect(main().getByText('地震')).toBeInTheDocument();
    expect(main().getByText('N4 Lesson 2')).toBeInTheDocument();
    expect(main().getByText(/1 \/ 2/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'I know this' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Got it' }));

    expect(await screen.findByText('学生')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Review 1 due' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('button', { name: 'Show answer' }));
    await user.click(screen.getByRole('button', { name: 'Got it' }));

    expect(await screen.findByText('2 cards done')).toBeInTheDocument();
    // 先生, learned yesterday and not part of this session, is the next one.
    expect(screen.getByText('Next review: tomorrow.')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Review' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /more new/ })).not.toBeInTheDocument();
    expect(screen.getByText('All done for today')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue N5 Vocabulary, Lesson 1' })).toHaveAttribute('href', '/n5/vocab/1');
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
  });

  it('mixes words and kanji', async () => {
    await learnedDaysAgo('n5-kanji-1-1', 4);
    await learnedDaysAgo('n5-vocab-1-1', 2);
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/review' });
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    expect(main().getByText('day, sun')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Got it' }));
    expect(await screen.findByText('学生')).toBeInTheDocument();
  });

  it('downloads only levels with something due', async () => {
    await learnedDaysAgo('n4-vocab-2-1', 3);
    await learnedDaysAgo('n5-vocab-1-1', 0);
    const listLessons = vi.spyOn(contentRepository, 'listLessons');
    renderWithRouter(<App />, { route: '/review' });
    await screen.findByText('地震');
    expect(listLessons.mock.calls).toEqual([['N4', 'vocab']]);
  });

  it('explains itself when nothing was ever studied', async () => {
    renderWithRouter(<App />, { route: '/review' });
    expect(await screen.findByText('Nothing to review yet')).toBeInTheDocument();
    // A new visitor starts at N5, whatever level search ranks for.
    expect(main().getByRole('link', { name: 'Study N5 Vocabulary, Lesson 1' })).toHaveAttribute('href', '/n5/flashcards/vocab-1');
  });

  it('gives the next date when nothing is due', async () => {
    await learnedDaysAgo('n5-vocab-1-1', 0);
    renderWithRouter(<App />, { route: '/review' });
    expect(await screen.findByText('Nothing to review today')).toBeInTheDocument();
    expect(screen.getByText('Next review: in 2 days.')).toBeInTheDocument();
  });

  it('marks no section as current, and leaves the last lesson alone', async () => {
    useAppStore.setState({ lastLesson: { level: 'N4', section: 'grammar', lesson: 24 } });
    renderWithRouter(<App />, { route: '/review' });
    await screen.findByText('Nothing to review yet');
    const tabs = within(screen.getByRole('navigation', { name: 'Sections' })).getAllByRole('button');
    for (const tab of tabs) expect(tab).not.toHaveAttribute('aria-current');
    expect(useAppStore.getState().lastLesson).toEqual({ level: 'N4', section: 'grammar', lesson: 24 });
  });
});
