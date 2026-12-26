/**
 * Takes a picture of a page of the bench, or of several: node packages/faces/bench/shoot.mjs <folder> folk table:2:at=2
 * A number after the colon is the ratio of device pixels. The pictures stay out of the repository.
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [to, ...pages] = process.argv.slice(2);
const server = await createServer({ root: fileURLToPath(new URL('.', import.meta.url)), configFile: false, logLevel: 'error', server: { port: 0, fs: { strict: false } } });
await server.listen();
const { port } = server.httpServer.address();
const browser = await chromium.launch();
const shoot = async (asked) => {
  // page : pixel ratio : more of the address : name of the file
  const [name, ratio = '1', more = '', out] = asked.split(':');
  const page = await browser.newPage({ deviceScaleFactor: Number(ratio), viewport: { width: 1500, height: 1000 } });
  page.on('pageerror', (e) => console.error(`${name}: ${e.stack}`));
  page.on('requestfailed', (r) => console.log(`${name}: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) console.log(`${name}: ${r.status()} ${r.url()}`); });
  page.on('console', (m) => m.text().startsWith('[vite]') || console.log(`${name}: ${m.text()}`));
  await page.goto(`http://localhost:${port}/?bare&page=${name}${more && `&${more}`}`);
  await page.waitForSelector('html[data-done]', { timeout: 15_000 }).catch(() => console.error(`${name} did not finish`));
  await page.locator('canvas').first().screenshot({ timeout: 5000, path: path.join(to, `${out ?? `${name}${ratio === '1' ? '' : `@${ratio}`}`}.png`) });
  console.log(`${name}: ${await page.title()}`);
  await page.close();
};
// Three at a time, or they measure each other.
const line = [...pages];
await Promise.all([0, 1, 2].map(async () => { for (let p = line.shift(); p; p = line.shift()) await shoot(p); }));
await browser.close();
await server.close();
