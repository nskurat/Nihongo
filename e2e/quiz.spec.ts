import { expect, expectNoSidewaysScroll, expectReadableContrast, scrollY, test } from './fixtures';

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
    await options.nth(n % 4).click();
    await expect(status).toContainText(/Correct|Not quite/);
    const next = page.getByRole('button', { name: n === 10 ? 'See result' : 'Next', exact: true });
    await expect(next).toBeInViewport({ ratio: 1 });
    await expectNoSidewaysScroll(page);
    if (n === 1) await expectReadableContrast(page);
    await next.click();
  }
  await expect(page.getByText(/^\d+ of 10 correct$/)).toBeVisible();
  await expectNoSidewaysScroll(page);
  await expectReadableContrast(page);
  await expect(page.getByRole('link', { name: 'Back to Lesson 2' })).toBeVisible();
});
