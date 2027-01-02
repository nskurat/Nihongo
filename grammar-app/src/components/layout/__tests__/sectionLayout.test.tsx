import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link } from 'react-router-dom';
import App from '../../../App';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../../services/progress/ProgressStore';
import { dayNumber } from '../../../services/progress/srs';
import { renderWithRouter } from '../../../test/renderWithRouter';
import { FIXTURE_CONTENT, restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { BaseContentSource, ContentError } from '../../../services/content/ContentSource';
import { setContentSource } from '../../../services/content/StaticContentSource';
import { sectionTheme, sidebarHeading } from '../sectionTheme';

const NEXT_WORD = {
  uid: 'n5-vocab-2-1', level: 'N5' as const, section: 'vocab' as const, lesson: 2, word: '駅', reading: 'えき', meaning: 'station',
};

class FailingSource extends BaseContentSource {
  listLessons(): Promise<never> {
    return Promise.reject(new ContentError('load-failed', 'offline'));
  }
  getItems(): Promise<never> {
    return Promise.reject(new ContentError('load-failed', 'offline'));
  }
  getItem(): Promise<never> {
    return Promise.reject(new ContentError('load-failed', 'offline'));
  }
  search(): Promise<never> {
    return Promise.reject(new ContentError('load-failed', 'offline'));
  }
}

afterEach(() => restoreContentSource());

describe('sidebarHeading', () => {
  it('shows the lesson range once lessons are known', () => {
    expect(sidebarHeading(sectionTheme.grammar, 'N4', [1, 2, 25])).toBe('N4 Lessons (1–25)');
    expect(sidebarHeading(sectionTheme.kanji, 'N3', [3])).toBe('N3 Kanji (3–3)');
  });

  it('shows no range while the list is loading or failed (was a fake "(1–1)")', () => {
    expect(sidebarHeading(sectionTheme.vocab, 'N5', [])).toBe('N5 Vocab');
  });
});

describe('SectionLayout on a failed level', () => {
  it('shows the error panel with Retry and a heading without a range', async () => {
    setContentSource(new FailingSource());
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    expect(await screen.findByText("Couldn't load this lesson")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'N5 Lessons' })).toBeInTheDocument();
    expect(screen.queryByText(/\(1–1\)/)).not.toBeInTheDocument();
    // Nor a count of what could not be loaded.
    expect(screen.queryByText(/0 patterns/)).not.toBeInTheDocument();
  });
});

describe('moving between lessons', () => {
  const lessons = { ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: { 1: FIXTURE_CONTENT.N5.vocab[1], 2: [NEXT_WORD] } } };

  it('ends a lesson with its practice and the next lesson, opened from the top', async () => {
    serveFixtureContent(lessons);
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/vocab/1' });
    const end = within(await screen.findByRole('region', { name: 'End of Lesson 1' }));
    expect(end.getByRole('link', { name: 'Study Lesson 1' })).toHaveAttribute('href', '/n5/flashcards/vocab-1');
    expect(end.getByRole('link', { name: 'Quiz on Lesson 1' })).toHaveAttribute('href', '/n5/quiz/vocab-1');
    vi.mocked(window.scrollTo).mockClear();
    await userEvent.click(await end.findByRole('link', { name: 'Next: Lesson 2' }));
    expect(currentPath()).toBe('/n5/vocab/2');
    expect(await screen.findByText('駅')).toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
    // The last lesson has no next one.
    expect(screen.queryByRole('link', { name: /^Next/ })).not.toBeInTheDocument();
  });

  it('brings an item opened from search into view after going to the top', async () => {
    serveFixtureContent(lessons);
    renderWithRouter(
      <>
        <Link to="/n5/vocab/2?focus=n5-vocab-2-1">open</Link>
        <App />
      </>,
      { route: '/n5/vocab/1' }
    );
    await screen.findByText('学生');
    const order: string[] = [];
    vi.mocked(window.scrollTo).mockImplementation(() => void order.push('top'));
    vi.mocked(Element.prototype.scrollIntoView).mockImplementation(() => void order.push('item'));
    await userEvent.click(screen.getByRole('link', { name: 'open' }));
    await waitFor(() => expect(order).toContain('item'));
    expect(order.at(-1)).toBe('item');
  });
});

describe('progress in a lesson', () => {
  it('counts the studied and due cards of each lesson', async () => {
    serveFixtureContent();
    setProgressStore(new LocalStorageProgressStore());
    const today = dayNumber(new Date());
    await progressRepository.recordReview('n5-vocab-1-1', 'good', today - 5);
    await progressRepository.recordReview('n5-vocab-1-2', 'good', today);
    renderWithRouter(<App />, { route: '/n5/vocab/1' });
    expect(await screen.findByText('2 of 5 studied · 1 due')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lesson 1 2/5 studied' })).toBeInTheDocument();
  });

  it('says nothing about a lesson that was not studied', async () => {
    serveFixtureContent();
    setProgressStore(new LocalStorageProgressStore());
    renderWithRouter(<App />, { route: '/n5/vocab/1' });
    await screen.findByText('学生');
    expect(screen.queryByText(/studied/)).not.toBeInTheDocument();
  });
});

describe('Retry after a failed chunk', () => {
  it('reloads the page, since the browser would not re-import a failed module', async () => {
    const reload = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload });
    setContentSource(new FailingSource());
    renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
