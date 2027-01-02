/**
 * The pictures of the comparison sheet: the same twelve screens of every release, so that Taste can lay two releases side by side.
 *
 *   node tools/sheet.mjs --game=<folder with the built game> --out=<folder> [--title=0.1.7] [--last=0.1.6]
 *
 * docs/taste/sheet.md says what a sheet holds. This opens `?canned=<name>` for every name below, waits until the page rests, covers the
 * number of the build, and writes 01-your-people.png and so on at 1440 by 900, the same at 1280 by 640 into small/, sheet.json, and
 * sheet.html with this release beside the last one. A view that does not open is named, and the others are still made.
 *
 * large/ and sharp/ are not compared. They show the same screens as most players see them, on a screen with more than one point for each
 * pixel, where a drawing can slide away from its words. If one does, the sheet says so and ends with 1. sharp/ is the owner's own window: a
 * laptop whose browser leaves a page 660 pixels of height. Nothing may have to be scrolled there, because the day and the menu are at the foot.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { options } from './lib.mjs';

/** The twelve of docs/taste/sheet.md. The first game had twelve others, from night-door to they-come. */
const SCREENS = ['your-people', 'first-talk', 'map-april', 'a-land', 'camp-april', 'walk-in', 'war-plan', 'battle', 'border-moves', 'offices', 'camp-two-years-later', 'book'];
const SIZES = [{ folder: '', width: 1440, height: 900 }, { folder: 'small', width: 1280, height: 640 }, { folder: 'large', width: 1920, height: 1080, deviceScaleFactor: 1.25 }, { folder: 'sharp', width: 1388, height: 660, deviceScaleFactor: 2 }];
const KINDS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };

const o = options(process.argv.slice(2), ['game', 'out', 'title', 'last']);
const game = path.resolve(o.game), out = path.resolve(o.out);
const server = createServer((ask, answer) => {
  const name = path.normalize(decodeURIComponent(new URL(ask.url, 'http://x').pathname)).replace(/\/$/, '/index.html');
  const file = path.join(game, name);
  if (!file.startsWith(game) || !existsSync(file)) { answer.writeHead(404).end(); return; }
  answer.writeHead(200, { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const address = `http://127.0.0.1:${server.address().port}/`;

for (const { folder } of SIZES) mkdirSync(path.join(out, folder), { recursive: true });
const browser = await chromium.launch(), slid = [], wide = [], tall = [];
const shoot = async ({ name, i, folder, deviceScaleFactor = 1, ...viewport }) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  /** The game says it in the console when it has no such view, and the page then stays empty for ever. */
  const missing = new Promise((_, no) => page.on('console', (m) => { if (/There is no canned view/.test(m.text())) no(new Error('there is no such view yet')); }));
  missing.catch(() => {});
  const file = path.join(folder, `${String(i + 1).padStart(2, '0')}-${name}.png`);
  try {
    await page.goto(`${address}?canned=${name}`);
    await Promise.race([missing, page.waitForFunction(() => document.documentElement.dataset.settled !== 'false' && document.body.innerText.trim() !== '', null, { timeout: 30_000 })]);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const { found, by, down } = await page.evaluate(slides);
    slid.push(...found.map((s) => `${file}: ${s}`));
    if (by > 0) wide.push(`${file} by ${by}`);
    if (down > 0) tall.push(`${file} by ${down}`);
    if (typeof o.title === 'string') await page.evaluate(cover, o.title);
    await page.screenshot({ path: path.join(out, file) });
  } catch (e) { errors.push(e.message.split('\n')[0]); }
  await page.close();
  return { name, file, errors };
};
/** Judges must not see which release a picture is from. Runs in the page. */
function cover(number) {
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) if (texts.currentNode.textContent.includes(number)) texts.currentNode.parentElement.style.visibility = 'hidden';
}
/**
 * A canvas without a size of its own in CSS is as large as the points it holds. On a screen with more points than pixels it then grows out
 * of its frame, and the words over it stay where they are. People may lean out of their seats, so size alone is no fault. Runs in the page.
 */
function slides() {
  const size = (box) => `${Math.round(box.width)} by ${Math.round(box.height)}`;
  const found = devicePixelRatio === 1 ? [] : [...document.querySelectorAll('canvas')].flatMap((c) => {
    const own = c.getBoundingClientRect(), frame = c.parentElement.getBoundingClientRect();
    return own.width > frame.width + 1 && Math.abs(own.width - c.width) < 1 ? [`the drawing in ".${c.parentElement.className.split(' ')[0]}" is ${size(own)} in a frame of ${size(frame)}`] : [];
  });
  scrollTo(999, 999);
  const by = Math.round(scrollX), down = Math.round(scrollY);
  scrollTo(0, 0);
  return { found, by, down };
}
const all = SIZES.flatMap((size) => SCREENS.map((name, i) => ({ ...size, name, i })));
const made = [];
for (let i = 0; i < all.length; i += 4) made.push(...await Promise.all(all.slice(i, i + 4).map(shoot)));
await browser.close();
server.close();
writeFileSync(path.join(out, 'sheet.json'), `${JSON.stringify({ title: o.title ?? null, sizes: SIZES, screens: made }, null, 2)}\n`);
const cell = (number, folder, file) => `<td>${number ? `<img src="${folder}${file}" alt="" loading="lazy" onerror="this.replaceWith('no picture')">` : 'no release before this one'}</td>`;
writeFileSync(path.join(out, 'sheet.html'), `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><title>Sheet ${o.title ?? ''}</title>
<style>body{margin:2rem;font:1rem/1.5 serif;background:#ddd8ca;color:#241c18}table{border-spacing:1rem}td{vertical-align:top}img{display:block;width:min(46vw,1440px)}</style></head>
<body><h1>${o.title ?? 'This release'} on the left, ${o.last ?? 'nothing'} on the right</h1>
${made.filter((m) => !m.file.includes(path.sep)).map((m) => `<h2>${m.name}</h2><table><tr>${cell(true, '', m.file)}${cell(o.last, `../${o.last}/`, m.file)}</tr></table>`).join('\n')}
</body></html>
`);
const bad = made.filter((m) => m.errors.length > 0);
console.log(`${made.length - bad.length} of ${made.length} screens for the sheet, twelve in ${SIZES.length} sizes${bad.map((m) => `\n  ${m.file}: ${m.errors[0]}`).join('')}`);
if (wide.length > 0) console.log(`${wide.length} screens can be pushed sideways, which Screens should repair: ${wide.slice(0, 3).join(', ')}`);
if (tall.length > 0) console.log(`${tall.length} screens are taller than their window, which Screens should repair: ${tall.slice(0, 3).join(', ')}`);
if (slid.length > 0) {
  console.log(`Drawings out of their frames, ${slid.length}:\n${slid.slice(0, 12).map((s) => `  ${s}`).join('\n')}`);
  process.exit(1);
}
