import { expect, lessonItems, scrollY, test } from './fixtures';

test('switches level and section', async ({ page }) => {
  await page.goto('n5/grammar/2');
  await page.getByRole('group', { name: 'JLPT level' }).getByRole('button', { name: 'N4' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/n4\/grammar\/2$/);
  await expect(page.getByText(lessonItems('n4', 'grammar', 2)[0].title, { exact: true }).first()).toBeVisible();

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Kanji' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/n4\/kanji\/2$/);
  await expect(page.getByText(lessonItems('n4', 'kanji', 2)[0].kanji, { exact: true }).first()).toBeVisible();
});

test('another lesson opens at its top, and Back returns to the old place', async ({ page }) => {
  const first = (lesson: number) => page.getByText(lessonItems('n5', 'vocab', lesson)[0].meaning, { exact: true }).first();
  await page.goto('n5/vocab/3');
  await expect(first(3)).toBeVisible();
  await page.getByRole('link', { name: 'Next: Lesson 4' }).scrollIntoViewIfNeeded();
  // Positions are saved once scrolling has settled.
  await page.waitForTimeout(300);
  const left = await scrollY(page);
  expect(left).toBeGreaterThan(1000);
  await page.getByRole('link', { name: 'Next: Lesson 4' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/n5\/vocab\/4$/);
  await expect(first(4)).toBeVisible();
  await expect.poll(() => scrollY(page)).toBe(0);
  await page.goBack();
  await expect.poll(() => scrollY(page)).toBe(left);
});

test('every section tab is in view, also while scrolling', async ({ page }) => {
  await page.goto('n5/vocab/3');
  await expect(page.getByRole('heading', { name: 'Lesson 3', exact: true })).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Sections' }).getByRole('button');
  await page.evaluate(() => window.scrollTo(0, 1500));
  for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 1 });
});

test('global search finds a word', async ({ page }) => {
  await page.goto('n5/grammar/1');
  // Phones open the field from an icon; wide screens always show it.
  const field = page.getByRole('combobox', { name: 'Search all levels' });
  const icon = page.getByRole('button', { name: 'Search all levels' });
  await expect(page.getByRole('heading', { name: 'Lesson 1', exact: true })).toBeVisible();
  if (await icon.isVisible()) await icon.click();
  await field.fill('食べる');
  await expect(page).toHaveURL(/\/Nihongo\/search\?q=/);
  await expect(
    page.getByRole('listbox', { name: 'Search results' }).getByRole('option', { name: /食べる/ }).first()
  ).toBeVisible();
});

test('the landing page opens a lesson, and the header leads back to it', async ({ page }) => {
  await page.goto('./');
  // "Skip to content" stays here: its #main-content is not one of the old #section addresses.
  await page.getByRole('link', { name: 'Skip to content' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level' })).toBeVisible();
  await page.getByRole('link', { name: 'N4 Vocabulary' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/n4\/vocab\/1$/);
  await page.getByRole('link', { name: 'Japanese Study Guide home' }).click();
  await page.getByRole('link', { name: 'Continue N4 Vocabulary, Lesson 1' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/n4\/vocab\/1$/);
});
