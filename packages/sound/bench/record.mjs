/**
 * Opens the bench in a browser, presses buttons, and writes down what comes out of the page:
 * node packages/sound/bench/record.mjs <file.f32> <seconds> "begin" "2:supper" ...   A number and a colon: so many seconds after the start.
 * The file holds left and right in turn, 32 bits each, at the rate it prints. It stays out of the repository.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [to, seconds, ...presses] = process.argv.slice(2);
const server = await createServer({ root: fileURLToPath(new URL('.', import.meta.url)), configFile: false, logLevel: 'error', server: { port: 0, fs: { strict: false } } });
await server.listen();
const browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', (e) => console.error(`page: ${e.stack}`));
page.on('console', (m) => console.log(`page: ${m.text()}`));
// Whatever goes to the loudspeaker also goes through a node that keeps it.
await page.addInitScript(() => {
  const connect = AudioNode.prototype.connect, kept = [];
  globalThis.kept = kept;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] instanceof AudioDestinationNode && !this.isTap) {
      const tap = this.context.createScriptProcessor(4096, 2, 2);
      tap.isTap = true;
      globalThis.rate = this.context.sampleRate;
      tap.onaudioprocess = (e) => { const l = e.inputBuffer.getChannelData(0), r = e.inputBuffer.getChannelData(1), out = new Float32Array(l.length * 2); for (let i = 0; i < l.length; i++) { out[2 * i] = l[i]; out[2 * i + 1] = r[i]; } kept.push(out); };
      connect.call(this, tap);
      connect.call(tap, args[0]);
    }
    return connect.apply(this, args);
  };
});
await page.goto(`http://localhost:${server.httpServer.address().port}/`);
await page.waitForSelector('html[data-done]');
const start = Date.now();
for (const press of presses) {
  const [, at = '0', name] = press.match(/^(?:([\d.]+):)?(.+)$/);
  await page.waitForTimeout(Math.max(0, start + Number(at) * 1000 - Date.now()));
  await page.getByRole('button', { name, exact: true }).click();
  console.log(`${((Date.now() - start) / 1000).toFixed(1)} ${name}: ${await page.locator('output').textContent()}`);
}
await page.waitForTimeout(Math.max(0, start + Number(seconds) * 1000 - Date.now()));
const rows = await page.evaluate(() => { const n = kept.reduce((a, b) => a + b.length, 0), all = new Float32Array(n); let at = 0; for (const k of kept) { all.set(k, at); at += k.length; } let s = ''; const b = new Uint8Array(all.buffer); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return [rate, btoa(s)]; });
writeFileSync(to, Buffer.from(rows[1], 'base64'));
console.log(`${rows[0]} Hz`);
await browser.close();
await server.close();
