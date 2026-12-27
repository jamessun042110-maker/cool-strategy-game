/** The Lab in a browser, with its made-up mind: what the mind answers is checked in accept/, here only the page. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';

let server: ViteDevServer, at: string;
const cacheDir = mkdtempSync(path.join(tmpdir(), 'lab-'));
test.beforeAll(async () => {
  server = await createServer({ root: path.join(import.meta.dirname, '../apps/lab'), logLevel: 'error', server: { port: 0, hmr: false }, cacheDir });
  await server.listen();
  at = `${server.resolvedUrls!.local[0]}bench/index.html`;
});
test.afterAll(async () => { await server.close(); rmSync(cacheDir, { recursive: true, force: true }); });

test('one code, then a second one beside it, and the answers as text', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${at}#ILI-NHDC-F`);
  const code = page.getByRole('textbox', { name: 'Code of the first person' });
  await expect(code).toHaveValue('ILI-NHDC-F');
  await expect(page.getByRole('article')).toHaveCount(12);
  await expect(page.locator('canvas')).toHaveCount(9);

  await code.fill('ili nhd');
  await expect(page.getByRole('status')).toContainText('D, C, N and H');
  await code.fill('see cnhd');
  await expect(page).toHaveURL(/#SEE-CNHD$/);

  // Two letters change places, so a code stays a code.
  await page.getByRole('combobox', { name: 'First letter of the first person' }).selectOption('D');
  await expect(code).toHaveValue('SEE-DNHC');

  await page.getByRole('button', { name: /^Set a second person/ }).click();
  const gift = page.getByRole('article', { name: 'A gift at supper' });
  await expect(gift.locator('canvas')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Type of the second person' }).selectOption('LSI');
  await expect(page.getByRole('region', { name: 'Between the two' }).getByRole('row')).toHaveCount(5);

  await gift.getByRole('button', { name: 'Rings false: A gift at supper, LSI-DNHC' }).click();
  await gift.getByRole('textbox').fill('Would weigh it first.');
  await expect(page.getByRole('textbox', { name: 'All your answers' })).toHaveValue(/^LSI-DNHC, A gift at supper: rings false\.\nWould weigh it first\.\n\(On the page: /);
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'All your answers' })).toHaveValue(/Would weigh it first/);
  // The address holds both people, in letters, digits and hyphens.
  await expect(page).toHaveURL(/#SEE-DNHC-and-LSI-DNHC$/);
  await expect(page.getByRole('textbox', { name: 'Code of the second person' })).toHaveValue('LSI-DNHC');
  expect(errors).toEqual([]);
});

test('fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`${at}#ILI-NHDC-F,SEE-CNHD`);
  await expect(page.getByRole('article')).toHaveCount(12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
