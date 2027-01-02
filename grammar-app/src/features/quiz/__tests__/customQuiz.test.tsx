import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { DEFAULT_LAST_LESSON, useAppStore } from '../../../store/useAppStore';
import { axeViolations } from '../../../test/axe';
import { FIXTURE_CONTENT, restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { renderWithRouter } from '../../../test/renderWithRouter';
import type { KanjiItem, VocabItem } from '../../../types/japanese';

const NOUNS = [
  ['犬', 'いぬ', 'dog'], ['猫', 'ねこ', 'cat'], ['鳥', 'とり', 'bird'], ['馬', 'うま', 'horse'],
  ['山', 'やま', 'mountain'], ['川', 'かわ', 'river'], ['花', 'はな', 'flower'], ['雨', 'あめ', 'rain'],
];
/** Lesson 1 has the first four words, lesson 2 the others. */
const at = (i: number) => ({ lesson: i < 4 ? 1 : 2, n: (i % 4) + 1 });
const words = NOUNS.map(([word, reading, meaning], i) => ({
  uid: `n5-vocab-${at(i).lesson}-${at(i).n}`, level: 'N5', section: 'vocab', lesson: at(i).lesson, word, reading, pos: 'noun', meaning,
})) as VocabItem[];
const kanji = NOUNS.map(([word, reading, meaning], i) => ({
  uid: `n5-kanji-${at(i).lesson}-${at(i).n}`, level: 'N5', section: 'kanji', lesson: at(i).lesson, kanji: word, kunyomi: [reading], meaning, strokes: 4,
})) as KanjiItem[];
const byLesson = <T,>(items: T[]) => ({ 1: items.slice(0, 4), 2: items.slice(4) });

const main = async () => within(await screen.findByRole('main'));

beforeEach(() => {
  serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: byLesson(words), kanji: byLesson(kanji) } });
  useAppStore.setState({ lastLesson: DEFAULT_LAST_LESSON });
});
afterEach(() => restoreContentSource());

describe('quiz setup', () => {
  it('asks only about the chosen lessons, and goes back to its settings', async () => {
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/' });
    await user.click(within(screen.getByRole('banner')).getByRole('link', { name: 'Make a quiz' }));
    const page = await main();
    expect(await page.findByRole('button', { name: 'Vocabulary' })).toHaveAttribute('aria-pressed', 'true');
    expect(await axeViolations()).toEqual([]);

    await user.selectOptions(page.getByLabelText('N5, first lesson'), '2');
    await user.selectOptions(page.getByLabelText('N5, last lesson'), '2');
    await user.click(page.getByRole('button', { name: 'Start quiz' }));
    expect(await screen.findByText(/1 \/ 4$/)).toBeInTheDocument();
    expect(currentPath()).toBe('/quiz/run?ask=vocab&n5=2');
    expect(screen.getByText('From N5 Lesson 2')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('link', { name: 'Quiz setup' }));
    expect(currentPath()).toBe('/quiz?ask=vocab&n5=2');
    expect((await main()).getByLabelText('N5, first lesson')).toHaveValue('2');
  });

  it('says what the quiz will be, and takes a whole level in one press', async () => {
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/quiz?ask=vocab-kanji&n5=1-10&n4=3' });
    const page = await main();
    expect(await page.findByRole('status')).toHaveTextContent(
      'Up to 10 questions on vocabulary and kanji: N5 lessons 1–10, N4 lesson 3'
    );
    await user.click(page.getByRole('button', { name: 'All 25 lessons of N4' }));
    expect(currentPath()).toBe('/quiz?ask=vocab-kanji&n5=1-10&n4=1-25');
    expect(page.getByRole('status')).toHaveTextContent('N5 lessons 1–10, all of N4');
  });

  it('asks as many questions as chosen', async () => {
    const meanings = 'apple bridge candle doctor engine forest garden hammer island jacket kettle ladder mirror needle orange pencil rabbit saddle ticket umbrella violin window yogurt zebra'.split(' ');
    const more = meanings.map((meaning, i) => {
      const word = `${'あいうえおかきくけこさしすせそたちつてとなにぬね'[i]}ん`;
      return { ...words[0], uid: `n5-vocab-1-${i + 1}`, lesson: 1, word, reading: word, meaning };
    });
    serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: { 1: more }, kanji: {} } });
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/quiz?ask=vocab&n5=1' });
    const page = await main();
    expect(await page.findByRole('radio', { name: '10' })).toBeChecked();
    await user.click(page.getByRole('radio', { name: '20' }));
    expect(currentPath()).toBe('/quiz?ask=vocab&n5=1&count=20');
    await user.click(page.getByRole('button', { name: 'Start quiz' }));
    expect(await screen.findByText(/1 \/ 20$/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Quiz setup' }));
    expect((await main()).getByRole('radio', { name: '20' })).toBeChecked();
  });

  it('asks a word once when it is also a kanji', async () => {
    renderWithRouter(<App />, { route: '/quiz/run?ask=vocab-kanji&n5=1-2' });
    expect(await screen.findByText(/1 \/ 8$/)).toBeInTheDocument();
  });

  it('keeps the range in order, and a level keeps its lessons while it is off', async () => {
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/quiz?ask=kanji&n4=3-8' });
    const page = await main();
    await user.selectOptions(await page.findByLabelText('N4, first lesson'), '10');
    expect(currentPath()).toBe('/quiz?ask=kanji&n4=10');
    await user.click(page.getByRole('button', { name: 'N4' }));
    expect(screen.getByRole('status')).toHaveTextContent('Choose at least one level.');
    await user.click(page.getByRole('button', { name: 'Start quiz' }));
    expect(currentPath()).toBe('/quiz?ask=kanji');
    await user.click(page.getByRole('button', { name: 'N4' }));
    expect(currentPath()).toBe('/quiz?ask=kanji&n4=10');
  });

  it.each([
    ['/quiz/run', '/quiz'],
    ['/quiz/run?ask=grammar', '/quiz?ask=grammar'],
  ])('sends %s, which asks nothing, to the setup', async (route, expected) => {
    const { currentPath } = renderWithRouter(<App />, { route });
    await screen.findByRole('heading', { name: 'Make a quiz' });
    expect(currentPath()).toBe(expected);
  });
});
