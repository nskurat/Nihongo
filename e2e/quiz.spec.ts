import { doubleTap, expect, expectNoSidewaysScroll, expectReadableContrast, scrollY, tapGuardOver, test } from './fixtures';

test('a quiz runs from the lesson to its result', async ({ page }) => {
  await page.goto('n5/vocab/2');
  await page.getByRole('link', { name: 'Quiz', exact: true }).click();
  await expect(page).toHaveURL(/\/Nihongo\/n5\/quiz\/vocab-2$/);

  const options = page.getByRole('main').locator('ol').getByRole('button');
  const status = page.getByRole('status');
  for (let n = 1; n <= 10; n++) {
    await expect(page.getByText(`Question ${n} / 10`, { exact: true })).toBeVisible();
    expect(await scrollY(page)).toBe(0);
    await expect(options).toHaveCount(4);
    // By pointer once; the keyboard is never held up after a change.
    if (n === 1) {
      await tapGuardOver(page);
      await options.nth(1).click();
    } else await options.nth(n % 4).press('Enter');
    await expect(status).toContainText(/Correct|Not quite/);
    const next = page.getByRole('button', { name: n === 10 ? 'See result' : 'Next', exact: true });
    await expect(next).toBeInViewport({ ratio: 1 });
    await expectNoSidewaysScroll(page);
    if (n === 1) {
      await expectReadableContrast(page);
      await tapGuardOver(page);
      await next.click();
    } else await next.press('Enter');
  }
  await expect(page.getByText(/^\d+ of 10 correct$/)).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expectReadableContrast(page);
  await expect(page.getByRole('link', { name: 'Back to Lesson 2' })).toBeVisible();

  // Always picking by position, some of ten answers are wrong (all right: one in a million).
  await tapGuardOver(page);
  await page.getByRole('button', { name: /^Add \d+ missed cards? to Review$/ }).click();
  await expect(page.getByText(/^\d+ missed cards? added to today's Review\.$/)).toBeVisible();
  await page.getByRole('button', { name: /^Practise / }).click();
  await expect(page.getByText(/^Practice: Question 1 \/ \d+$/)).toBeVisible();
  await page.goto('review');
  await expect(page.getByRole('button', { name: 'Show answer' })).toBeVisible();
});

test('a double tap on "Next" or "See result" presses nothing on the next screen', async ({ page }) => {
  await page.goto('n5/quiz/vocab-2');
  const options = page.getByRole('main').locator('ol').getByRole('button');
  for (let n = 1; n <= 10; n++) {
    await expect(page.getByText(`Question ${n} / 10`, { exact: true })).toBeVisible();
    await options.first().press('Enter');
    const next = page.getByRole('button', { name: n === 10 ? 'See result' : 'Next', exact: true });
    await expect(next).toBeVisible();
    await tapGuardOver(page);
    await doubleTap(page, next, [60, 150, 250][n % 3]);
    if (n === 10) break;
    await expect(page.getByText(`Question ${n + 1} / 10`, { exact: true })).toBeVisible();
    await expect(options.first()).toBeEnabled();
    await expect(page.getByRole('status')).toBeEmpty();
  }
  await expect(page.getByText(/^\d+ of 10 correct$/)).toBeVisible();
  await expect(page).toHaveURL(/\/n5\/quiz\/vocab-2$/);
});

test('a mix of levels fits a very narrow screen and large text', async ({ page }) => {
  await page.setViewportSize({ width: 300, height: 600 });
  await page.goto('n1/quiz/vocab-30?levels=n5-n4-n3-n2-n1');
  await expect(page.getByText('Question 1 / 10', { exact: true })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.setViewportSize({ width: 390, height: 664 });
  await page.addStyleTag({ content: 'html { font-size: 130% }' });
  await expectNoSidewaysScroll(page);
});

test('a quiz is put together from the header, and Back returns to its settings', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('banner').getByRole('link', { name: 'Make a quiz' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/quiz$/);
  // A header button pushed off the left edge causes no sideways scroll, so it is checked here.
  for (const name of ['Make a quiz', 'Hide English']) await expect(page.getByRole('banner').getByLabel(name)).toBeInViewport({ ratio: 1 });
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Kanji' }).click();
  await main.getByRole('button', { name: 'N3' }).click();
  await main.getByLabel('N5, first lesson').selectOption('4');
  await main.getByLabel('N5, last lesson').selectOption('6');
  await main.getByText('30', { exact: true }).click();
  await expectNoSidewaysScroll(page);
  await expectReadableContrast(page);
  await main.getByRole('button', { name: 'Start quiz' }).click();
  await expect(page).toHaveURL(/\/Nihongo\/quiz\/run\?ask=vocab-kanji&n5=4-6&n3=1-24&count=30$/);
  await expect(page.getByText('Question 1 / 30', { exact: true })).toBeVisible();
  await expect(main.getByText(/^From (N5 Lesson [456]|N3 Lesson \d+)$/)).toBeVisible();
  await page.goBack();
  await expect(main.getByLabel('N5, last lesson')).toHaveValue('6');
  await expect(main.getByRole('radio', { name: '30' })).toBeChecked();
  await expect(main.getByRole('button', { name: 'Kanji' })).toHaveAttribute('aria-pressed', 'true');
});
