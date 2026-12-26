/** Keel owns this file. It grows with the skeleton until a browser plays the first ten minutes. */
import { expect, test } from '@playwright/test';

test('the page opens on the first night', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?plain');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eel Weir, day 1, 22:05');
  await expect(page.getByRole('listitem').filter({ hasText: 'Forty horses across the river.' })).toBeVisible();
  expect(errors).toEqual([]);
});
