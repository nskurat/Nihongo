import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../../services/progress/ProgressStore';
import { dayNumber } from '../../../services/progress/srs';
import { useAppStore } from '../../../store/useAppStore';
import { FIXTURE_CONTENT, restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { mockSpeech } from '../../../test/mockSpeech';
import { renderWithRouter } from '../../../test/renderWithRouter';
import type { VocabItem } from '../../../types/japanese';

// These tests click faster than anyone taps; the guard has its own test (features/__tests__/tapGuard.test.tsx).
vi.mock('../../useTapGuard', () => ({ useTapGuard: () => ({}) }));

const DECK = '/n5/flashcards/vocab-1';
const word = (n: number, w: string, reading: string, extra: Partial<VocabItem> = {}): VocabItem => ({
  uid: `n5-vocab-1-${n}`, level: 'N5', section: 'vocab', lesson: 1, word: w, reading, meaning: `meaning ${n}`, ...extra,
});
const serveWords = (words: VocabItem[]) =>
  serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: { 1: words } } });

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const main = () => within(screen.getByRole('main'));
const open = async (route = DECK) => {
  const result = renderWithRouter(<App />, { route });
  await screen.findByRole('button', { name: 'Show answer' });
  return result;
};
const gradeCard = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(await screen.findByRole('button', { name: 'Show answer' }));
  await user.click(button(name));
};

beforeEach(() => {
  serveFixtureContent();
  setProgressStore(new LocalStorageProgressStore());
  useAppStore.setState({ showTranslations: true });
});
afterEach(() => {
  restoreContentSource();
  vi.unstubAllGlobals();
});

describe('flashcards', () => {
  it('opens from the lesson and shows ten new words in lesson order', async () => {
    serveWords(Array.from({ length: 12 }, (_, i) => word(i + 1, `語${i + 1}`, `ご${i + 1}`)));
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/vocab/1' });
    await user.click(await screen.findByRole('link', { name: 'Study' }));
    expect(currentPath()).toBe(DECK);
    expect(await screen.findByText('語1')).toBeInTheDocument();
    expect(main().getByText(/1 \/ 10/)).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Vocabulary' }))
      .toHaveAttribute('aria-current', 'page');
  });

  it('hides reading, meaning and audio until the answer is shown', async () => {
    mockSpeech();
    const user = userEvent.setup();
    await open();
    expect(main().getByText('学生')).toBeInTheDocument();
    expect(main().queryByText('がくせい')).not.toBeInTheDocument();
    expect(main().queryByText('student')).not.toBeInTheDocument();
    expect(main().queryByRole('button', { name: /audio/ })).not.toBeInTheDocument();
    await user.click(button('Show answer'));
    expect(main().getByText('がくせい')).toBeInTheDocument();
    expect(main().getByText('student')).toBeInTheDocument();
    expect(button('Play audio: 学生')).toBeInTheDocument();
  });

  it('offers audio on the front of a kana-only word', async () => {
    mockSpeech();
    serveWords([word(1, 'わたし', 'わたし')]);
    await open();
    expect(button('Play audio: わたし')).toBeInTheDocument();
  });

  it('tells words with the same spelling apart on the front', async () => {
    serveWords([
      word(1, '止める', 'とめる', { exampleJp: '車を止める。' }),
      word(2, '止める', 'やめる'),
    ]);
    const user = userEvent.setup();
    await open();
    expect(main().getByText('車を止める。')).toBeInTheDocument();
    await gradeCard(user, 'Got it');
    expect(await screen.findByText('Another word is written the same way.')).toBeInTheDocument();
  });

  it('"Hide English" hides only the example translation', async () => {
    useAppStore.setState({ showTranslations: false });
    serveWords([word(1, '本', 'ほん', { exampleJp: '本です。', exampleEn: 'It is a book.' })]);
    const user = userEvent.setup();
    await open();
    await user.click(button('Show answer'));
    expect(main().getByText('meaning 1')).toBeInTheDocument();
    expect(main().queryByText('It is a book.')).not.toBeInTheDocument();
  });

  it('brings "Again" back in the session, then sums up', async () => {
    const user = userEvent.setup();
    await open();
    await gradeCard(user, 'Again');
    for (let i = 0; i < 4; i++) await gradeCard(user, 'Got it');
    expect(main().getByText('学生')).toBeInTheDocument();
    await user.click(button('Show answer'));
    expect(screen.queryByRole('button', { name: 'I know this' })).not.toBeInTheDocument();
    await user.click(button('Got it'));
    expect(await screen.findByText('5 cards done')).toBeInTheDocument();
    expect(screen.getByText('1 to see again tomorrow.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /more new/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Lesson 1' })).toHaveAttribute('href', '/n5/vocab/1');
  });

  it('offers the next new words after a batch', async () => {
    serveWords(Array.from({ length: 12 }, (_, i) => word(i + 1, `語${i + 1}`, `ご${i + 1}`)));
    const user = userEvent.setup();
    await open();
    for (let i = 0; i < 10; i++) await gradeCard(user, 'I know this');
    await user.click(await screen.findByRole('button', { name: 'Study 2 more new cards' }));
    expect(main().getByText('語11')).toBeInTheDocument();
    expect(main().getByText(/1 \/ 2/)).toBeInTheDocument();
  });

  it('keeps grades over a refresh and asks only "Again" cards again', async () => {
    const user = userEvent.setup();
    const { unmount } = await open();
    await gradeCard(user, 'Again');
    await gradeCard(user, 'Got it');
    await screen.findByText('起きます');
    unmount();
    setProgressStore(new LocalStorageProgressStore());
    await open();
    expect(main().getByText('学生')).toBeInTheDocument();
    expect(main().getByText(/1 \/ 4/)).toBeInTheDocument();
  });

  it('says when the next review is if nothing is due', async () => {
    for (let i = 1; i <= 5; i++) {
      await progressRepository.recordReview(`n5-vocab-1-${i}`, 'easy', dayNumber(new Date()));
    }
    renderWithRouter(<App />, { route: DECK });
    expect(await screen.findByText('Nothing to review today')).toBeInTheDocument();
    expect(screen.getByText('Next review: in 8 days.')).toBeInTheDocument();
  });

  it('undo returns to the card and restores its record', async () => {
    const user = userEvent.setup();
    await open();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    await gradeCard(user, 'Got it');
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(await screen.findByText('学生')).toBeInTheDocument();
    expect(await progressRepository.getLevel('N5')).toEqual({});
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('works from the keyboard and moves focus to the card', async () => {
    const user = userEvent.setup();
    await open();
    expect(document.body).toHaveFocus();
    await user.keyboard('2');
    expect(main().getByText('学生')).toBeInTheDocument();
    await user.keyboard(' ');
    const answerPanel = (await screen.findByText('student')).closest('[tabindex="-1"]');
    expect(answerPanel).toHaveFocus();
    await user.keyboard('2');
    expect((await screen.findByText('先生')).closest('[tabindex="-1"]')).toHaveFocus();
    expect(main().queryByText('teacher')).not.toBeInTheDocument();
  });

  it('leaves the keys alone while another control has focus', async () => {
    const user = userEvent.setup();
    await open();
    screen.getByRole('link', { name: 'Lesson 1' }).focus();
    await user.keyboard(' ');
    expect(button('Show answer')).toBeInTheDocument();
  });

  it('warns when progress cannot be saved, and goes on', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setProgressStore(new LocalStorageProgressStore(null));
    const user = userEvent.setup();
    await open();
    await gradeCard(user, 'Got it');
    expect(await screen.findByRole('alert')).toHaveTextContent(/not being saved/);
    expect(screen.getByText('先生')).toBeInTheDocument();
  });

  it.each([
    ['/n5/flashcards/vocab-99', '/n5/vocab/1'],
    ['/n5/flashcards/grammar-1', '/n5/vocab/1'],
    ['/n5/flashcards/kanji-99', '/n5/kanji/1'],
    ['/N5/flashcards/vocab-1', DECK],
  ])('%s redirects to %s', async (route, target) => {
    const { currentPath } = renderWithRouter(<App />, { route });
    await waitFor(() => expect(currentPath()).toBe(target));
    await screen.findAllByText(target.includes('kanji') ? '日' : '学生');
  });
});

describe('kanji flashcards', () => {
  it('opens from a kanji lesson and shows meaning, readings and words only on the answer', async () => {
    mockSpeech();
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/kanji/1' });
    await user.click(await screen.findByRole('link', { name: 'Study' }));
    expect(currentPath()).toBe('/n5/flashcards/kanji-1');
    expect(await screen.findByText('Recall its meaning and a reading.')).toBeInTheDocument();
    expect(main().getByText('日')).toBeInTheDocument();
    for (const hidden of ['day, sun', 'ニチ', 'ひ', '日本']) expect(main().queryByText(hidden)).not.toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Kanji' }))
      .toHaveAttribute('aria-current', 'page');

    await user.click(button('Show answer'));
    for (const shown of ['day, sun', 'ニチ', 'ひ', '日本', 'Japan']) expect(main().getByText(shown)).toBeInTheDocument();
    expect(button('Play audio: 日本')).toBeInTheDocument();
    await user.click(button('Got it'));
    // 本 has no readings, and its only word has neither reading nor meaning.
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    expect(main().getByText('book, origin')).toBeInTheDocument();
    expect(main().queryByText('On')).not.toBeInTheDocument();
    await user.click(button('Got it'));
    expect(await screen.findByText('2 cards done')).toBeInTheDocument();
    expect(Object.keys(await progressRepository.getLevel('N5'))).toEqual(['n5-kanji-1-1', 'n5-kanji-1-2']);
  });
});
