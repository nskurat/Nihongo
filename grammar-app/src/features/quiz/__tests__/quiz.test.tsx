import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../../services/progress/ProgressStore';
import { dayNumber } from '../../../services/progress/srs';
import { axeViolations } from '../../../test/axe';
import { FIXTURE_CONTENT, restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { mockSpeech } from '../../../test/mockSpeech';
import { renderWithRouter } from '../../../test/renderWithRouter';
import type { VocabItem } from '../../../types/japanese';

const QUIZ = '/n5/quiz/vocab-1';
const WORDS: VocabItem[] = [
  ['犬', 'いぬ', 'dog'], ['猫', 'ねこ', 'cat'], ['鳥', 'とり', 'bird'], ['馬', 'うま', 'horse'],
].map(([word, reading, meaning], i) => ({
  uid: `n5-vocab-1-${i + 1}`, level: 'N5', section: 'vocab', lesson: 1, word, reading, pos: 'noun', meaning,
}));
const serve = (words: VocabItem[]) =>
  serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: { 1: words } } });

const today = () => dayNumber(new Date());
const main = () => within(screen.getByRole('main'));
const options = () => within(screen.getByRole('list', { name: /What does this mean|Which word means this/ })).getAllByRole('button');

/** The word asked about, and its options split into the right one and the others. */
function read() {
  const prompt = screen.getByText(/What does this mean|Which word means this/).nextElementSibling!.textContent;
  const word = WORDS.find((w) => prompt === w.word || prompt === w.meaning)!;
  const isRight = (b: HTMLElement) => [word.word, word.meaning].some((t) => within(b).queryByText(t));
  return { word, right: options().find(isRight)!, wrong: options().find((b) => !isRight(b))! };
}

const open = async (route = QUIZ) => {
  const result = renderWithRouter(<App />, { route });
  await screen.findByText(/1 \/ 4/);
  return { user: userEvent.setup(), ...result };
};

beforeEach(() => {
  serve(WORDS);
  setProgressStore(new LocalStorageProgressStore());
});
afterEach(() => {
  restoreContentSource();
  vi.unstubAllGlobals();
});

describe('word quiz', () => {
  it('opens from the lesson, keeps its tab active and has no axe violations at any step', async () => {
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/vocab/1' });
    await user.click(await screen.findByRole('link', { name: 'Quiz' }));
    expect(currentPath()).toBe(QUIZ);
    await screen.findByText(/1 \/ 4/);
    expect(within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Vocabulary' }))
      .toHaveAttribute('aria-current', 'page');
    expect(await axeViolations()).toEqual([]);
    await user.click(read().wrong);
    expect(await axeViolations()).toEqual([]);
    for (let i = 1; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
      await user.click(read().right);
    }
    await user.click(screen.getByRole('button', { name: 'See result' }));
    expect(await axeViolations()).toEqual([]);
  });

  it('says right or wrong in words, shows the reading and moves focus to Next, then to the question', async () => {
    mockSpeech();
    const { user } = await open();
    const { word, wrong, right } = read();
    expect(main().queryByText(word.reading)).not.toBeInTheDocument();
    await user.click(wrong);
    expect(screen.getByRole('status')).toHaveTextContent(`Not quite${word.word}${word.reading}`);
    expect(right).toHaveAccessibleName(/^Correct answer:/);
    expect(wrong).toHaveAccessibleName(/^Your answer:/);
    expect(wrong).toBeDisabled();
    expect(screen.getByRole('button', { name: `Play audio: ${word.word}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(screen.getByText(/2 \/ 4/)).toBeInTheDocument();
    expect(document.activeElement).toContainElement(screen.getByText(/What does this mean|Which word means this/));
    await user.keyboard(String(options().indexOf(read().right) + 1));
    expect(screen.getByRole('status')).toHaveTextContent(/^Correct/);
  });

  it('ends with the score and links to missed words, and starts a new quiz', async () => {
    const { user, currentPath } = await open();
    const missed = read().word;
    await user.click(read().wrong);
    for (let i = 1; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
      await user.click(read().right);
    }
    await user.click(screen.getByRole('button', { name: 'See result' }));
    expect(screen.getByText('3 of 4 correct')).toBeInTheDocument();
    expect(screen.queryByText(/today's Review/)).not.toBeInTheDocument();
    expect(main().getAllByRole('listitem')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'New quiz' }));
    expect(screen.getByText(/1 \/ 4/)).toBeInTheDocument();

    for (let i = 1; i <= 4; i++) {
      await user.click(read().word.uid === missed.uid ? read().wrong : read().right);
      await user.click(screen.getByRole('button', { name: /Next|See result/ }));
    }
    await user.click(main().getByRole('link', { name: new RegExp(missed.meaning) }));
    expect(currentPath()).toMatch(/^\/n5\/vocab\/1/);
  });

  it('a wrong answer brings a studied word back today; a right one changes nothing', async () => {
    for (const w of WORDS) await progressRepository.recordReview(w.uid, 'easy', today());
    const before = await progressRepository.getLevel('N5');
    const { user } = await open();
    const missed = read().word.uid;
    await user.click(read().wrong);
    await waitFor(async () =>
      expect(await progressRepository.getLevel('N5')).toEqual({ ...before, [missed]: { ...before[missed], due: today() } })
    );
    for (let i = 1; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
      await user.click(read().right);
    }
    await user.click(screen.getByRole('button', { name: 'See result' }));
    expect(screen.getByText("1 missed word added to today's Review.")).toBeInTheDocument();
    expect(Object.values(await progressRepository.getLevel('N5')).filter((c) => c.due === today())).toHaveLength(1);
  });

  it('a wrong answer does not put a new word into review', async () => {
    const { user } = await open();
    await user.click(read().wrong);
    expect(await progressRepository.getAll()).toEqual({});
  });

  it('says so when the lesson has too few words', async () => {
    serve(WORDS.slice(0, 2));
    renderWithRouter(<App />, { route: QUIZ });
    expect(await screen.findByText('This lesson has too few words for a quiz')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New quiz' })).not.toBeInTheDocument();
  });

  it.each([
    ['/n5/quiz/vocab-99', '/n5/vocab/1'],
    ['/n5/quiz/kanji-1', '/n5/kanji/1'],
    ['/N5/quiz/vocab-1', QUIZ],
  ])('%s goes to %s', async (from, to) => {
    const { currentPath } = renderWithRouter(<App />, { route: from });
    await waitFor(() => expect(currentPath()).toBe(to));
  });
});
