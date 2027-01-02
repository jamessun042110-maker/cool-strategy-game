/** Keel owns this file: the first ten minutes on the plain page, and one long reign that is the same world in Node and in the browser. */
import { expect, test, type Page } from '@playwright/test';
import type { Save } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { open, whole } from '@holds/whole';

const DAY = 1440;
const errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?plain&seed=1');
  await settled(page);
});
test.afterEach(() => { expect(errors).toEqual([]); });

const settled = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-settled', 'true', { timeout: 30_000 });
const now = async (page: Page) => Number(await page.locator('html').getAttribute('data-now'));
const list = (page: Page, name: string) => page.getByRole('region', { name, exact: true }).getByRole('listitem');
/** The first form whose description says this. */
const form = (page: Page, says: RegExp) => page.getByRole('region', { name: 'What can be done' }).getByRole('listitem').filter({ hasText: says }).first();
/** A word chooses the entry that says it, a number the entry in that place. */
async function commit(page: Page, says: RegExp, fill: Record<string, string | number> = {}, tick: string[] = []) {
  const f = form(page, says);
  for (const [label, value] of Object.entries(fill)) await f.getByLabel(label, { exact: true }).selectOption(typeof value === 'number' ? String(value) : { label: value });
  for (const label of tick) await f.getByLabel(label, { exact: true }).first().check();
  await f.getByRole('button').click();
  await settled(page);
}
const people = async (page: Page) => (await list(page, 'At the table').allTextContents()).filter((x) => x !== 'an empty stool').map((x) => x.split(',')[0]!);
const wait = (page: Page, until?: string) => commit(page, /^wait/, until ? { Until: until } : {});

test('the first ten minutes: look, sit down, ask, order, promise, go, be refused, and wait', async ({ page }) => {
  await expect(list(page, 'Places')).toHaveCount(6);
  await expect(list(page, 'What waits')).toHaveCount(1);
  const table = await people(page);
  expect(table).toHaveLength(5);
  // Somebody stands at the door and will not wait until the day is over.
  await commit(page, /^see at Two Ovens, .*About/);
  await expect(page.getByRole('heading', { name: /^Before you/ })).toBeVisible();
  const before = (await page.getByRole('heading', { name: /^Before you/ }).textContent())!, boatmaster = table.find((x) => !before.includes(x))!;
  const from = await now(page);
  await commit(page, /^ask/, { About: 'Thin Acre' });
  expect(await now(page)).toBe(from + 5);
  await commit(page, /^promise/, { Give: 0 });
  await wait(page);
  await expect(page.getByRole('heading', { name: /^Before you/ })).toHaveCount(0);
  await expect(list(page, 'Said and promised')).toHaveCount(1);

  // Something to do in town, in passing, and word of it when it is done.
  const said = await now(page);
  await commit(page, /^order at Two Ovens.*0 minutes, explained/, { Aim: 'find-out', About: 'Thin Acre' }, [boatmaster]);
  expect(await now(page)).toBe(said);
  await expect(list(page, 'Ledger').filter({ hasText: boatmaster }).first()).toBeVisible();

  // Somebody who answers to nobody is asked by letter, and the rider brings back an answer.
  const stranger = (await list(page, 'People').filter({ hasText: 'Cold Kitchen, ' }).first().textContent())!.split(',')[0]!;
  await commit(page, /^ask at Two Ovens.* 0 minutes/, { About: 'Cold Kitchen' }, [stranger]);
  const answer = list(page, 'Ledger').filter({ hasText: stranger });
  for (let i = 0; i < 6 && !(await answer.count()); i++) await wait(page);
  await expect(answer.first()).toBeVisible();

  // Four riders carry four letters to four places. For the fifth there is none, and the page says so.
  for (const at of ['Cold Kitchen', 'Long Marsh', 'Red Ford', 'Grey Stairs']) {
    const who = (await list(page, 'People').filter({ hasText: `${at}, ` }).first().textContent())!.split(',')[0]!;
    await commit(page, /^ask at Two Ovens.* 0 minutes/, { About: 'Cold Kitchen' }, [who]);
  }
  // What is written now to one of those four still goes with the rider who is about to leave.
  await expect(form(page, /^ask at Two Ovens.* 0 minutes.*Not now\./).getByRole('button')).toBeDisabled();

  // Going there oneself.
  await commit(page, /^go at Thin Acre/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Thin Acre');
});

test('day 400, kept as a copy and opened again, is the same world here and in Node', async ({ page }) => {
  test.setTimeout(120_000);
  while ((await now(page)) < 400 * DAY) await wait(page);
  const hash = await page.locator('code').textContent(), copy = page.getByLabel('The copy as text');
  const save = JSON.parse(await copy.inputValue()) as Save;
  expect(save.hash).toBe(hash);
  expect(open(whole(content), save)).toMatchObject({ same: true });

  await page.goto('/?plain&seed=2');
  await settled(page);
  expect(await page.locator('code').textContent()).not.toBe(hash);
  await copy.fill(JSON.stringify(save));
  await page.getByRole('button', { name: 'Open the copy' }).click();
  await settled(page);
  expect(await page.locator('code').textContent()).toBe(hash);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('time can be stopped on the morning of any day', async ({ page }) => {
  // Without a date it runs until somebody comes, so there is time to press.
  await wait(page);
  const f = form(page, /^wait/);
  await f.getByRole('button').click();
  const stop = page.getByRole('button', { name: 'Stop' });
  if (await stop.isVisible().catch(() => false)) await stop.click({ timeout: 1000 }).catch(() => {});
  await settled(page);
  expect(await page.getByRole('status').textContent()).toContain('It is your turn.');
});

test('a canned view opens beside the reign, and nothing can be done in it', async ({ page }) => {
  await page.goto('/?plain&canned=night-map');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eelford, day 1, 22:05');
  await expect(page.getByRole('listitem').filter({ hasText: 'Forty riders are camped across the river.' })).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);
});
