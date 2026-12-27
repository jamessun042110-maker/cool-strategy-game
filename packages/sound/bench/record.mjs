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
// Whatever goes to the loudspeaker also goes to a worklet that keeps it. A script processor would lose a block whenever the page is busy, and that sounds like a click.
await page.addInitScript(() => {
  const connect = AudioNode.prototype.connect, kept = [];
  globalThis.kept = kept;
  const code = `registerProcessor('tap', class extends AudioWorkletProcessor {
    constructor() { super(); this.all = new Float32Array(8192); this.n = 0; }
    process([input]) {
      const l = input[0], r = input[1] ?? l;
      for (let i = 0; i < 128; i++) { this.all[this.n++] = l ? l[i] : 0; this.all[this.n++] = r ? r[i] : 0; }
      if (this.n === 8192) { this.port.postMessage(this.all); this.n = 0; }
      return true;
    }
  });`;
  AudioNode.prototype.connect = function (...args) {
    if (args[0] instanceof AudioDestinationNode) {
      const c = this.context;
      globalThis.rate = c.sampleRate;
      void c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => {
        const tap = new AudioWorkletNode(c, 'tap', { numberOfInputs: 1, numberOfOutputs: 0 });
        tap.port.onmessage = (e) => kept.push(e.data);
        connect.call(this, tap);
      });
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
