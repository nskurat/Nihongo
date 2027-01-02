import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../../App';
import { contentRepository } from '../../../services/content/StaticContentSource';
import { LocalStorageProgressStore, progressRepository, setProgressStore } from '../../../services/progress/ProgressStore';
import { dayNumber } from '../../../services/progress/srs';
import { axeViolations } from '../../../test/axe';
import { FIXTURE_CONTENT, restoreContentSource, serveFixtureContent } from '../../../test/fixtures';
import { mockSpeech } from '../../../test/mockSpeech';
import { renderWithRouter } from '../../../test/renderWithRouter';
import type { GrammarItem, KanjiItem, VocabItem } from '../../../types/japanese';

// These tests click faster than anyone taps; the guard has its own test (features/__tests__/tapGuard.test.tsx).
vi.mock('../../useTapGuard', () => ({ useTapGuard: () => ({}) }));

const QUIZ = '/n5/quiz/vocab-1';
const WORDS: VocabItem[] = [
  ['犬', 'いぬ', 'dog'], ['猫', 'ねこ', 'cat'], ['鳥', 'とり', 'bird'], ['馬', 'うま', 'horse'],
].map(([word, reading, meaning], i) => ({
  uid: `n5-vocab-1-${i + 1}`, level: 'N5', section: 'vocab', lesson: 1, word, reading, pos: 'noun', meaning,
}));
const KANJI: KanjiItem[] = WORDS.map(({ word, reading, meaning }, i) => ({
  uid: `n5-kanji-1-${i + 1}`, level: 'N5', section: 'kanji', lesson: 1, kanji: word, meaning, kunyomi: [reading], strokes: 4,
}));
const serve = (words: VocabItem[]) =>
  serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: { 1: words }, kanji: {} } });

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
  vi.restoreAllMocks();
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

  it('widens to earlier lessons or the whole level, keeps focus on the choice and hides it once under way', async () => {
    const lessons = Object.fromEntries(WORDS.map((w, i) => [i + 1, [{ ...w, uid: `n5-vocab-${i + 1}-1`, lesson: i + 1 } as VocabItem]]));
    serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: lessons, kanji: {} } });
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/quiz/vocab-3' });
    expect(await screen.findByText(/1 \/ 1$/)).toBeInTheDocument();
    const picker = () => within(screen.getByRole('navigation', { name: 'Lessons in this quiz' }));
    expect(picker().getByRole('link', { name: 'This lesson' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText(/^From Lesson/)).not.toBeInTheDocument();

    await user.click(picker().getByRole('link', { name: 'Lessons 1–3' }));
    expect(currentPath()).toBe('/n5/quiz/vocab-3?lessons=to-here');
    expect(await screen.findByText(/1 \/ 3$/)).toBeInTheDocument();
    expect(picker().getByRole('link', { name: 'Lessons 1–3' })).toHaveFocus();
    expect(screen.getByText(/^From Lesson [123]$/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(picker().getByRole('link', { name: 'All of N5' }));
    expect(currentPath()).toBe('/n5/quiz/vocab-3?lessons=level');
    expect(await screen.findByText(/1 \/ 4$/)).toBeInTheDocument();
    await user.click(read().right);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.queryByRole('navigation', { name: 'Lessons in this quiz' })).not.toBeInTheDocument();
    for (let i = 2; i <= 4; i++) {
      await user.click(read().right);
      await user.click(screen.getByRole('button', { name: /Next|See result/ }));
    }
    expect(screen.getByText('4 of 4 correct')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Lesson 3' })).toBeInTheDocument();
    await user.click(picker().getByRole('link', { name: 'This lesson' }));
    expect(await screen.findByText(/1 \/ 1$/)).toBeInTheDocument();
  });

  it('mixes levels: starts with a neighbour, adds and removes others, and says where each word is from', async () => {
    const at = (level: 'N5' | 'N4' | 'N3', mark: string) => ({
      vocab: { 1: WORDS.map((w, i) => ({ ...w, uid: `${level.toLowerCase()}-vocab-1-${i + 1}`, level, word: w.word + mark, reading: w.reading + mark }) as VocabItem) },
      kanji: {},
    });
    const { N5, N4, N3 } = FIXTURE_CONTENT;
    serveFixtureContent({
      ...FIXTURE_CONTENT, N5: { ...N5, ...at('N5', '') }, N4: { ...N4, ...at('N4', '子') }, N3: { ...N3, ...at('N3', '色') },
    });
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: QUIZ });
    await user.click(await screen.findByRole('link', { name: 'Mix levels' }));
    expect(currentPath()).toBe(`${QUIZ}?levels=n5-n4`);
    expect(await screen.findByText(/1 \/ 8$/)).toBeInTheDocument();
    expect(screen.getByText(/^From N[54] Lesson 1$/)).toBeInTheDocument();
    const toggle = (name: string) => within(screen.getByRole('group', { name: 'Levels to mix' })).getByRole('button', { name });
    expect(['N5', 'N4', 'N3'].map((l) => toggle(l).getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false']);
    expect(await axeViolations()).toEqual([]);

    await user.click(toggle('N3'));
    expect(currentPath()).toBe(`${QUIZ}?levels=n5-n4-n3`);
    expect(await screen.findByText(/1 \/ 10$/)).toBeInTheDocument();
    expect(toggle('N3')).toHaveFocus();
    await user.click(toggle('N4'));
    expect(currentPath()).toBe(`${QUIZ}?levels=n5-n3`);
    // The lesson's own level and the last other one can't be taken out.
    for (const level of ['N5', 'N3']) {
      expect(toggle(level)).toHaveAttribute('aria-disabled', 'true');
      await user.click(toggle(level));
      expect(currentPath()).toBe(`${QUIZ}?levels=n5-n3`);
    }
    expect(screen.getByRole('group', { name: 'Levels to mix' })).toHaveAccessibleDescription(
      'Whole levels: N5 and at least one more.'
    );
    expect(screen.getByText('New quiz: vocabulary, all of N5, N3, 8 questions.')).toBeInTheDocument();

    // Two quick presses both count, though the address follows later.
    act(() => toggle('N4').click());
    act(() => toggle('N3').click());
    await waitFor(() => expect(currentPath()).toBe(`${QUIZ}?levels=n5-n4`));
    await user.click(toggle('N3'));
    await user.click(toggle('N4'));

    // A look at another choice keeps the mix.
    await user.click(screen.getByRole('link', { name: 'All of N5' }));
    expect(screen.queryByRole('group', { name: 'Levels to mix' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Mix levels' }));
    expect(currentPath()).toBe(`${QUIZ}?levels=n5-n3`);
  });

  it('a level that fails to load hides the old quiz and leaves the choices', async () => {
    const { user } = await open();
    const getItems = contentRepository.getItems.bind(contentRepository);
    vi.spyOn(contentRepository, 'getItems').mockImplementation((level, ...rest) =>
      level === 'N4' ? Promise.reject(new Error('offline')) : getItems(level, ...rest)
    );
    vi.spyOn(contentRepository, 'listLessons').mockResolvedValue([{ lesson: 1, count: 4 }]);
    await user.click(screen.getByRole('link', { name: 'Mix levels' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load these levels");
    expect(main().queryByRole('list')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('link', { name: 'This lesson' }));
    expect(await screen.findByText(/1 \/ 4$/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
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
    expect(screen.getByText("1 missed card added to today's Review.")).toBeInTheDocument();
    expect(Object.values(await progressRepository.getLevel('N5')).filter((c) => c.due === today())).toHaveLength(1);
  });

  it('a wrong answer does not put a new word into review', async () => {
    const { user } = await open();
    await user.click(read().wrong);
    expect(await progressRepository.getAll()).toEqual({});
  });

  it('practises the missed questions until all are right, then adds them to Review', async () => {
    await progressRepository.recordReview(WORDS[0].uid, 'easy', today());
    const studied = (await progressRepository.getLevel('N5'))[WORDS[0].uid];
    const { user } = await open();
    const answerAll = async (n: number, wrong: string[]) => {
      for (let i = 1; i <= n; i++) {
        const q = read();
        await user.click(wrong.includes(q.word.uid) ? q.wrong : q.right);
        await user.click(screen.getByRole('button', { name: i === n ? 'See result' : 'Next' }));
      }
    };
    const [a, b, c] = WORDS.map((w) => w.uid);
    await answerAll(4, [a, b, c]);
    expect(screen.getByText("1 missed card added to today's Review.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add 2 missed cards to Review' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Practise these 3 again' }));
    expect(screen.getByText(/1 \/ 3$/)).toHaveTextContent('Practice: Question 1 / 3');
    expect(screen.queryByRole('navigation', { name: 'Lessons in this quiz' })).not.toBeInTheDocument();
    await answerAll(3, [b]);
    expect(screen.getByText('2 of 3 correct')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Practise this one again' }));
    await answerAll(1, []);
    expect(screen.getByText('1 of 1 correct')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Practise/ })).not.toBeInTheDocument();

    // Words answered right in practice were still missed in the quiz.
    await user.click(screen.getByRole('button', { name: 'Add 2 missed cards to Review' }));
    const note = await screen.findByText("3 missed cards added to today's Review.");
    expect(note).toHaveFocus();
    expect(screen.queryByRole('button', { name: /to Review$/ })).not.toBeInTheDocument();
    const cards = await progressRepository.getLevel('N5');
    expect(Object.keys(cards).sort()).toEqual([a, b, c]);
    expect(Object.values(cards).every((card) => card.due === today())).toBe(true);
    expect(cards[a]).toEqual({ ...studied, due: today() });

    await user.click(screen.getByRole('button', { name: 'New quiz' }));
    expect(screen.getByText(/1 \/ 4$/)).not.toHaveTextContent('Practice');
    await answerAll(4, []);
    expect(screen.queryByText(/Review\.$/)).not.toBeInTheDocument();
  });

  it('says so when added cards could not be saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setProgressStore(new LocalStorageProgressStore(null));
    const { user } = await open();
    await user.click(read().wrong);
    for (let i = 1; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
      await user.click(read().right);
    }
    await user.click(screen.getByRole('button', { name: 'See result' }));
    await user.click(screen.getByRole('button', { name: 'Add 1 missed card to Review' }));
    expect(await screen.findByText(/isn't saving progress/)).toBeInTheDocument();
  });

  it('says so when the lesson has too few words', async () => {
    serve(WORDS.slice(0, 2));
    renderWithRouter(<App />, { route: QUIZ });
    expect(await screen.findByText('This lesson has too few words for a quiz')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New quiz' })).not.toBeInTheDocument();
  });

  it('asks how a word is read, in kana that fits it', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: { 1: WORDS }, kanji: { 1: KANJI } } });
    const { user } = await open();
    expect(screen.getByText('How is this read?')).toBeInTheDocument();
    const list = within(screen.getByRole('list', { name: 'How is this read?' }));
    expect(list.getAllByRole('button').map((b) => b.textContent!.slice(1)).sort()).toEqual(['いぬ', 'うま', 'とり', 'ねこ']);
    await user.click(list.getAllByRole('button')[0]);
    const asked = WORDS.find((w) => screen.getByRole('status').textContent!.includes(w.word))!;
    expect(screen.getByRole('status')).toHaveTextContent(`${asked.word}${asked.reading}${asked.meaning}`);
  });

  it('quizzes a kanji lesson, links missed kanji and has no axe violations', async () => {
    mockSpeech();
    serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, kanji: { 1: KANJI } } });
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/kanji/1' });
    await user.click(await screen.findByRole('link', { name: 'Quiz' }));
    expect(currentPath()).toBe('/n5/quiz/kanji-1');
    // These kanji have no example words, so only meanings can be asked.
    await screen.findByText('What does this kanji mean?');
    const kanji = KANJI.find((k) => main().queryByText(k.kanji))!;
    const wrong = within(screen.getByRole('list', { name: 'What does this kanji mean?' }))
      .getAllByRole('button').find((b) => !b.textContent!.includes(kanji.meaning))!;
    await user.click(wrong);
    expect(await axeViolations()).toEqual([]);
    expect(screen.queryByRole('button', { name: /Play audio/ })).not.toBeInTheDocument();
    for (let i = 1; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
      const asked = KANJI.find((k) => main().queryByText(k.kanji))!;
      await user.click(screen.getByRole('button', { name: asked.meaning }));
    }
    await user.click(screen.getByRole('button', { name: 'See result' }));
    expect(screen.getByText('3 of 4 correct')).toBeInTheDocument();
    await user.click(main().getByRole('link', { name: new RegExp(kanji.meaning) }));
    expect(currentPath()).toMatch(/^\/n5\/kanji\/1/);
  });

  it('quizzes a grammar lesson, filled up from earlier ones, and links missed patterns', async () => {
    mockSpeech();
    const POINTS: GrammarItem[] = [
      ['に比べて', 'compared with', 'comparison', '兄に比べて、背が低い。'],
      ['にとって', 'for someone', 'viewpoint-standpoint', '私にとって、大切だ。'],
      ['によると', 'according to', 'hearsay', '新聞によると、雨だ。'],
      ['を込めて', 'filled with', 'emotion-expression', '心を込めて、作った。'],
    ].map(([title, meaning, tag, jp], i) => ({
      uid: `n3-grammar-${i ? 1 : 2}-${i + 1}`, level: 'N3', section: 'grammar', lesson: i ? 1 : 2, title: `〜${title}`, meaning,
      structure: 'N', explanation: '', tags: [tag], examples: [{ jp, en: `English: ${meaning}` }],
    }));
    const grammar = { 1: POINTS.slice(1), 2: POINTS.slice(0, 1) };
    serveFixtureContent({ ...FIXTURE_CONTENT, N3: { grammar: { 24: [], ...grammar } } });
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n3/grammar/2' });
    await user.click(await screen.findByRole('link', { name: 'Quiz' }));
    expect(currentPath()).toBe('/n3/quiz/grammar-2');
    expect(await screen.findByText('English: compared with')).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Grammar' }))
      .toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText(/^From Lesson/)).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'にとって' }));
    expect(screen.getByRole('status')).toHaveTextContent('Not quite〜に比べてcompared with');
    expect(screen.getByRole('button', { name: 'Play audio: 兄に比べて、背が低い。' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    for (let i = 1; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
      expect(screen.getByText('From Lesson 1')).toBeInTheDocument();
      const asked = POINTS.find((p) => main().queryByText(`English: ${p.meaning}`))!;
      await user.click(screen.getByRole('button', { name: asked.title.slice(1) }));
    }
    await user.click(screen.getByRole('button', { name: 'See result' }));
    expect(screen.getByText('3 of 4 correct')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Practise this one again' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /to Review$/ })).not.toBeInTheDocument();
    await user.click(main().getByRole('link', { name: /compared with/ }));
    expect(currentPath()).toMatch(/^\/n3\/grammar\/2/);
  });

  it('asks for a verb form, showing how the verb is read and what it means', async () => {
    mockSpeech();
    const verb: VocabItem = {
      uid: 'n5-vocab-14-1', level: 'N5', section: 'vocab', lesson: 14, word: '飲みます', reading: 'のみます', pos: 'verb-godan', meaning: 'to drink',
    };
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, vocab: { 14: [verb] }, kanji: {} } });
    const user = userEvent.setup();
    renderWithRouter(<App />, { route: '/n5/quiz/vocab-14' });
    expect(await screen.findByText('Which is the て-form?')).toBeInTheDocument();
    expect(main().getByText('のみます')).toBeInTheDocument();
    expect(main().getByText('to drink')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: '飲んで' }));
    expect(screen.getByRole('status')).toHaveTextContent('Correct飲んでのんで');
    expect(screen.getByRole('button', { name: 'Play audio: 飲んで' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('asks the hand-written questions of an N5 grammar lesson', async () => {
    const point: GrammarItem = {
      uid: 'n5-grammar-1-1', level: 'N5', section: 'grammar', lesson: 1, title: 'Aは Bです', meaning: 'A is B', structure: 'N1は N2です',
      explanation: '', examples: [{ jp: 'わたしはアンナです。', en: "I'm Anna." }],
      quiz: [{ sentence: 'わたし【は】アンナです。', wrong: ['を', 'に', 'へ'] }],
    };
    serveFixtureContent({ ...FIXTURE_CONTENT, N5: { ...FIXTURE_CONTENT.N5, grammar: { 1: [point], 2: [] } } });
    const user = userEvent.setup();
    const { currentPath } = renderWithRouter(<App />, { route: '/n5/grammar/1' });
    await user.click(await main().findByRole('link', { name: 'Quiz' }));
    expect(currentPath()).toBe('/n5/quiz/grammar-1');
    expect(await screen.findByText("I'm Anna.")).toBeInTheDocument();
    expect(main().queryByText(/【/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'は' }));
    expect(screen.getByRole('status')).toHaveTextContent('CorrectAは BですA is B');
    expect(await axeViolations()).toEqual([]);
  });

  it.each([
    ['/n5/quiz/grammar-99', '/n5/grammar/1'],
    ['/n5/quiz/vocab-99', '/n5/vocab/1'],
    ['/n5/quiz/kanji-99', '/n5/kanji/1'],
    ['/N5/quiz/vocab-1', QUIZ],
    ['/N5/quiz/vocab-3?lessons=level', '/n5/quiz/vocab-3?lessons=level'],
  ])('%s goes to %s', async (from, to) => {
    const { currentPath } = renderWithRouter(<App />, { route: from });
    await waitFor(() => expect(currentPath()).toBe(to));
  });
});
