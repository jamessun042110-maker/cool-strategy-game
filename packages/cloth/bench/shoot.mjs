/**
 * Takes a picture of a page of the bench, or of several: node packages/cloth/bench/shoot.mjs <folder> stitches map:2
 * After the first colon stands the ratio of device pixels, after the second what the page is asked for: wave:2:t=1.2 The pictures stay out of the repository.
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
for (const asked of pages) {
  const [name, ratio = '1', more = ''] = asked.split(':'), suffix = `${ratio === '1' ? '' : `@${ratio}`}${more && `-${more.replace(/\W+/g, '-')}`}`;
  const page = await browser.newPage({ deviceScaleFactor: Number(ratio), viewport: { width: 1500, height: 1000 } });
  page.on('pageerror', (e) => console.error(`${name}: ${e.stack}`));
  page.on('requestfailed', (r) => console.log(`${name}: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) console.log(`${name}: ${r.status()} ${r.url()}`); });
  page.on('console', (m) => console.log(`${name}: ${m.text()}`));
  await page.goto(`http://localhost:${port}/?bare&page=${name}${more && `&${more}`}`);
  await page.waitForSelector('html[data-done]', { timeout: 15_000 }).catch(() => console.error(`${name} did not finish`));
  await page.locator('main').screenshot({ timeout: 5000, path: path.join(to, `${name}${suffix}.png`) });
  console.log(`${name}: ${await page.title()}`);
  await page.close();
}
await browser.close();
await server.close();
