import { expect, expectNoSidewaysScroll, expectReadableContrast, lessonItems, test } from './fixtures';

/**
 * One case per page: opened cold by its deep link, it shows its content, logs no errors
 * (checked by the `page` fixture), does not scroll sideways and has readable contrast.
 * A new page adds a line. `skip` is only for failures listed in docs/backlog.md; fixing one
 * there removes it here.
 */
const PAGES: Array<{ path: string; shows: string; skip?: 'contrast' | 'sideways scroll' }> = [
  { path: './', shows: 'Choose a level' },
  { path: 'n5/grammar/2', shows: lessonItems('n5', 'grammar', 2)[0].title, skip: 'contrast' },
  { path: 'n4/vocab/2', shows: lessonItems('n4', 'vocab', 2)[0].word, skip: 'contrast' },
  { path: 'n3/kanji/2', shows: lessonItems('n3', 'kanji', 2)[0].kanji, skip: 'contrast' },
  { path: 'n2/reading/1', shows: 'Configure Reading Material (N2)', skip: 'contrast' },
  { path: 'n1/flashcards/vocab-2', shows: lessonItems('n1', 'vocab', 2)[0].word },
  { path: 'n3/quiz/vocab-2', shows: 'Question 1 / 10' },
  { path: 'n5/quiz/kanji-2', shows: 'Question 1 / 10' },
  { path: 'n4/quiz/vocab-20', shows: 'Question 1 / 10' },
  { path: 'n1/quiz/grammar-30', shows: 'Question 1 / 10' },
  { path: 'n5/quiz/grammar-14', shows: 'Question 1 / 10' },
  { path: 'n2/quiz/vocab-12?lessons=to-here', shows: 'Question 1 / 10' },
  { path: 'n1/quiz/kanji-12?lessons=level', shows: 'Question 1 / 10' },
  { path: 'n3/quiz/vocab-12?levels=n5-n4-n3-n2-n1', shows: 'Question 1 / 10' },
  { path: 'quiz', shows: 'Make a quiz' },
  { path: 'quiz/run?ask=vocab-kanji-grammar&n5=3-8&n3=1-24', shows: 'Question 1 / 10' },
  { path: 'review', shows: 'Nothing to review yet' },
  { path: 'search?q=water', shows: '水', skip: 'sideways scroll' },
];

for (const { path, shows, skip } of PAGES) {
  test(`${path} opens from a cold link`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('main').getByText(shows, { exact: true }).first()).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(`/Nihongo/${path.replace('./', '').split('?')[0]}`);
    if (skip !== 'sideways scroll') await expectNoSidewaysScroll(page);
    if (skip !== 'contrast') await expectReadableContrast(page);
  });
}

test('an unknown deck goes to the level vocabulary', async ({ page }) => {
  await page.goto('n5/flashcards/vocab-99');
  await expect(page).toHaveURL(/\/Nihongo\/n5\/vocab\/1$/);
  await expect(page.getByRole('heading', { name: 'Lesson 1', exact: true })).toBeVisible();
});
