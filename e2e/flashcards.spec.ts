import type { Page } from '@playwright/test';
import { doubleTap, expect, expectNoSidewaysScroll, expectReadableContrast, lessonItems, scrollY, tapGuardOver, test } from './fixtures';

// The first N5 lesson whose first word is not written the way it is read, so the front of
// the card has a reading to hide.
const lesson = Array.from({ length: 25 }, (_, i) => i + 1).find((n) => {
  const [first] = lessonItems('n5', 'vocab', n);
  return first.word !== first.reading;
})!;
const words = lessonItems('n5', 'vocab', lesson);
const DECK = `n5/flashcards/vocab-${lesson}`;
/** New cards in one session (NEW_PER_SESSION in services/progress/session.ts). */
const SESSION = 10;

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const word = (page: Page, index: number) => page.getByRole('main').getByText(words[index].word, { exact: true });
const position = (page: Page, n: number, total: number) => page.getByText(`Card ${n} / ${total}`, { exact: true });

async function answer(page: Page, grade: 'Again' | 'Got it') {
  // By keyboard, which is never held up after a change.
  await button(page, 'Show answer').press('Enter');
  await button(page, grade).press('Enter');
}

test('Study opens the deck at the top, with the answer hidden', async ({ page }) => {
  await page.goto(`n5/vocab/${lesson}`);
  const study = page.getByRole('link', { name: 'Study', exact: true });
  await expect(study).toBeVisible();
  // Scroll as far as "Study" stays reachable below the sticky header.
  await study.evaluate((link) => {
    const header = document.querySelector('header')!.getBoundingClientRect().height;
    window.scrollTo(0, link.getBoundingClientRect().top - header - 8);
  });
  expect(await scrollY(page)).toBeGreaterThan(0);
  await study.click();

  await expect(page).toHaveURL(new RegExp(`/Nihongo/${DECK}$`));
  await expect(word(page, 0)).toBeVisible();
  expect(await scrollY(page)).toBe(0);

  const { reading, meaning } = words[0];
  const main = page.getByRole('main');
  await expect(main).not.toContainText(reading);
  await expect(main).not.toContainText(meaning);
  await expect(button(page, 'Show answer')).toBeInViewport({ ratio: 1 });

  await tapGuardOver(page);
  await button(page, 'Show answer').click();
  await expect(main).toContainText(reading);
  await expect(main).toContainText(meaning);
  for (const grade of ['Again', 'Got it', 'I know this']) {
    await expect(button(page, grade)).toBeInViewport({ ratio: 1 });
  }
  expect(await scrollY(page)).toBe(0);
  await expectNoSidewaysScroll(page);
  await expectReadableContrast(page);
});

test('a session: Again returns, Undo works, and it ends', async ({ page }) => {
  await page.goto(DECK);
  await answer(page, 'Got it');
  await expect(position(page, 2, SESSION)).toBeVisible();

  await button(page, 'Undo').click();
  await expect(position(page, 1, SESSION)).toBeVisible();
  await expect(word(page, 0)).toBeVisible();

  await answer(page, 'Again');
  await expect(word(page, 1)).toBeVisible();
  // The card comes back within the session, so every one of the ten still has to be passed.
  let returned = false;
  for (let done = 1; done <= SESSION; done++) {
    await expect(position(page, done, SESSION)).toBeVisible();
    returned ||= await word(page, 0).isVisible();
    await answer(page, 'Got it');
  }
  expect(returned, 'the card marked "Again" was shown again').toBe(true);
  await expect(page.getByText(`${SESSION} cards done`)).toBeVisible();
  await expect(page.getByRole('link', { name: `Back to Lesson ${lesson}` })).toBeVisible();
});

test('a double tap on "Show answer" does not grade the card', async ({ page }) => {
  await page.goto(DECK);
  for (const gap of [60, 150, 250]) {
    await expect(button(page, 'Show answer')).toBeVisible();
    await tapGuardOver(page);
    await doubleTap(page, button(page, 'Show answer'), gap);
    await expect(button(page, 'Got it')).toBeVisible();
    await expect(position(page, 1, SESSION)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('nihongo_progress_n5'))).toBeNull();
    await page.reload();
  }
  await expect(button(page, 'Show answer')).toBeVisible();
  await tapGuardOver(page);
  await button(page, 'Show answer').click();
  await tapGuardOver(page);
  await button(page, 'Got it').click();
  await expect(position(page, 2, SESSION)).toBeVisible();
});

test('grades are kept after a reload', async ({ page }) => {
  await page.goto(DECK);
  await answer(page, 'Got it');
  await expect(position(page, 2, SESSION)).toBeVisible();

  await page.reload();
  await expect(position(page, 1, SESSION - 1)).toBeVisible();
  await expect(word(page, 1)).toBeVisible();
});

test('the keyboard reveals and grades', async ({ page }) => {
  await page.goto(DECK);
  await expect(button(page, 'Show answer')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(button(page, 'Got it')).toBeVisible();
  await page.keyboard.press('1');
  await expect(word(page, 1)).toBeVisible();
  await expect(position(page, 1, SESSION)).toBeVisible();

  await page.keyboard.press('Space');
  await expect(button(page, 'Got it')).toBeVisible();
  await page.keyboard.press('2');
  await expect(position(page, 2, SESSION)).toBeVisible();
});

test('due cards appear in Review, and the header count drops after grading', async ({ page }) => {
  const [first, second] = words;
  // Overdue since 1970, so no date arithmetic is needed. Records as in services/progress/.
  const record = { last: 0, stability: 2, difficulty: 5, reps: 1, lapses: 0 };
  const cards = { [first.uid]: { ...record, due: 1 }, [second.uid]: { ...record, due: 2 } };
  await page.addInitScript((saved) => {
    // Runs on every page load: later loads must keep what the test has graded.
    if (!localStorage.getItem('nihongo_progress_n5')) localStorage.setItem('nihongo_progress_n5', saved);
  }, JSON.stringify({ version: 1, cards }));

  await page.goto(`n5/vocab/${lesson}`);
  await page.getByRole('link', { name: 'Review 2 due' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/review$/);
  await expect(position(page, 1, 2)).toBeVisible();
  await expect(word(page, 0)).toBeVisible();
  await answer(page, 'Got it');
  await expect(word(page, 1)).toBeVisible();

  // Phones hide the header while studying, so the count is read back on the landing page.
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Review 1 due' })).toBeVisible();
});
