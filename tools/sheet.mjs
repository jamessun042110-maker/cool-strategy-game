/**
 * The pictures of the comparison sheet: the same twelve screens of every release, so that Taste can lay two releases side by side.
 *
 *   node tools/sheet.mjs --game=<folder with the built game> --out=<folder> [--title=0.1.7]
 *
 * It opens `?canned=<name>` for every name below, waits until the page rests, and writes 01-night-door.png and so on, with sheet.json
 * beside them. A view that does not open is named and left out, and the others are still made.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { options } from './lib.mjs';

/** The twelve of docs/plan/screens.md, section 17. */
const SCREENS = ['night-door', 'night-map', 'cellar-hall', 'cellar-close', 'dawn', 'woken', 'supper', 'late-winter-no-grain', 'muster', 'battle-breath-four', 'wave', 'they-come'];
const SIZE = { width: 1280, height: 720 };
const KINDS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

const o = options(process.argv.slice(2), ['game', 'out', 'title']);
const game = path.resolve(o.game), out = path.resolve(o.out);
const server = createServer((ask, answer) => {
  const name = path.normalize(decodeURIComponent(new URL(ask.url, 'http://x').pathname)).replace(/\/$/, '/index.html');
  const file = path.join(game, name);
  if (!file.startsWith(game) || !existsSync(file)) { answer.writeHead(404).end(); return; }
  answer.writeHead(200, { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const address = `http://127.0.0.1:${server.address().port}/`;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const shoot = async (name, i) => {
  // Twice the points, because people and judges look closely at these.
  const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const file = `${String(i + 1).padStart(2, '0')}-${name}.png`;
  try {
    await page.goto(`${address}?canned=${name}`);
    await page.waitForFunction(() => document.documentElement.dataset.settled !== 'false' && document.body.innerText.trim() !== '', null, { timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, file) });
  } catch (e) { errors.push(e.message.split('\n')[0]); }
  await page.close();
  return { name, file, errors };
};
const made = [];
for (let i = 0; i < SCREENS.length; i += 4) made.push(...await Promise.all(SCREENS.slice(i, i + 4).map((name, j) => shoot(name, i + j))));
await browser.close();
server.close();
writeFileSync(path.join(out, 'sheet.json'), `${JSON.stringify({ title: o.title ?? null, size: SIZE, screens: made }, null, 2)}\n`);
const bad = made.filter((m) => m.errors.length > 0);
console.log(`${made.length - bad.length} of ${made.length} screens for the sheet${bad.map((m) => `\n  ${m.name}: ${m.errors[0]}`).join('')}`);
