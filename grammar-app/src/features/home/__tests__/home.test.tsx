import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../../services/progress/ProgressStore';
import { dayNumber } from '../../../services/progress/srs';
import { DEFAULT_LAST_LESSON, useAppStore } from '../../../store/useAppStore';
import { restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { renderWithRouter } from '../../../test/renderWithRouter';

const main = async () => within(await screen.findByRole('main'));

beforeEach(() => {
  serveFixtureContent();
  setProgressStore(new LocalStorageProgressStore());
  useAppStore.setState({ lastLesson: DEFAULT_LAST_LESSON });
});
afterEach(() => restoreContentSource());

describe('landing page', () => {
  it('sends a new visitor to the first lesson and links every level', async () => {
    renderWithRouter(<App />, { route: '/' });
    const page = await main();
    expect(page.getByRole('link', { name: 'Start with N5, Lesson 1' })).toHaveAttribute('href', '/n5/grammar/1');
    expect(page.getByRole('link', { name: 'N1 Kanji' })).toHaveAttribute('href', '/n1/kanji/1');
    expect(page.queryByRole('link', { name: /card/ })).not.toBeInTheDocument();
    const levels = screen.getByRole('group', { name: 'JLPT level' });
    expect(within(levels).queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('takes a returning learner back to their lesson and their due cards', async () => {
    useAppStore.setState({ lastLesson: { level: 'N2', section: 'vocab', lesson: 7 } });
    await progressRepository.recordReview('n5-vocab-1-1', 'good', dayNumber(new Date()) - 5);
    renderWithRouter(<App />, { route: '/' });
    const page = await main();
    expect(page.getByRole('link', { name: 'Continue N2 Vocabulary, Lesson 7' })).toHaveAttribute('href', '/n2/vocab/7');
    expect(await page.findByRole('link', { name: 'Review 1 card' })).toHaveAttribute('href', '/review');
  });

  it('remembers even the default lesson once it was opened', async () => {
    const { currentPath } = renderWithRouter(<App />, { route: '/n3/grammar/1' });
    await userEvent.click(screen.getByRole('link', { name: 'Japanese Study Guide home' }));
    expect(currentPath()).toBe('/');
    expect((await main()).getByRole('link', { name: 'Continue N3 Grammar, Lesson 1' })).toBeInTheDocument();
  });

  it.each([
    ['/?level=n4&section=vocab&lesson=3', '/n4/vocab/3'],
    ['/#kanji', '/n3/kanji/1'],
    ['/#main-content', '/'],
    ['/nonsense', '/'],
  ])('opens %s at %s', (route, expected) => {
    const { currentPath } = renderWithRouter(<App />, { route });
    expect(currentPath().split(/[?#]/)[0]).toBe(expected);
  });
});
