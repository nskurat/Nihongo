import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import type axe from 'axe-core';
import type { GrammarItem, KanjiItem, VocabItem } from '../grammar-app/src/types/japanese';

/**
 * Every test gets this `page`: requests to any other host are blocked, and the test fails
 * at the end if the app tried one, logged a console error or threw.
 */
export const test = base.extend({
  page: async ({ page, baseURL }, provide) => {
    const problems: string[] = [];
    const { origin } = new URL(baseURL!);
    await page.context().route(
      (url) => url.protocol.startsWith('http') && url.origin !== origin,
      (route) => {
        problems.push(`request to another host: ${route.request().url()}`);
        return route.abort();
      }
    );
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`uncaught error: ${error.message}`));
    await provide(page);
    expect(problems).toEqual([]);
  },
});

export { expect };

interface ContentItems {
  grammar: GrammarItem;
  vocab: VocabItem;
  kanji: KanjiItem;
}

/** A lesson's items, read from the content files so regenerated content can't break a test. */
export function lessonItems<S extends keyof ContentItems>(level: string, section: S, lesson: number): ContentItems[S][] {
  const file = new URL(`../grammar-app/src/data/${level}/${section}.json`, import.meta.url);
  const lessons = JSON.parse(readFileSync(file, 'utf8')) as Record<string, ContentItems[S][]>;
  return lessons[lesson];
}

/** Practice screens ignore pointer presses this soon after a change (TAP_GUARD_MS in features/useTapGuard.ts). */
export const tapGuardOver = (page: Page) => page.waitForTimeout(400);

/** Presses a button twice in the same place, the second time after `gap` ms, wherever that lands. */
export async function doubleTap(page: Page, target: Locator, gap: number) {
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x, y);
  await page.waitForTimeout(gap);
  await page.mouse.click(x, y);
}

export const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth - clientWidth;
  });
  expect(overflow, 'pixels the page is wider than the screen').toBeLessThanOrEqual(0);
}

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/**
 * WCAG AA text contrast of the page's own content, which the jsdom axe tests cannot check.
 * The shared header is left out: its known failures (docs/backlog.md) would fail every page.
 */
export async function expectReadableContrast(page: Page) {
  // A fade-in is measured at its end, not halfway.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished)
    )
  );
  await page.addScriptTag({ path: axePath });
  const failures = await page.evaluate(async () => {
    const { axe: run } = window as unknown as { axe: typeof axe };
    const { violations } = await run.run('main', { runOnly: ['color-contrast'] });
    return violations.flatMap((v) => v.nodes.map((n) => `${n.html}: ${n.any[0]?.message}`));
  });
  expect(failures).toEqual([]);
}
