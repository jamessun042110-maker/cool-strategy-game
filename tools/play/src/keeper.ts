/**
 * Keeps the browser open between two commands. `play open` starts it, `play done` ends it. The commands reach it through a socket.
 * What it answers is all a tester ever sees, so nothing here may repeat an id, an attribute or a line of source.
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { BrowserContext, Download, ElementHandle, FileChooser, Frame, JSHandle, Page } from '@playwright/test';
import { type Build, Kept, type Size, buildIn } from './keep.ts';
import { called, change, changed, focus, full, nothing, page as pageText } from './print.ts';
import { serve } from './serve.ts';
import { type Control, type Fault, type Numbers, type Survey, numbers, survey } from './survey.ts';

/** `size` is null if nobody named one: then the build says it, and if it does not, 1280 x 720. */
export interface Opening { as: string; size: Size | null; save: string | null; still: boolean; frame: boolean }
export interface Ask { cmd: string; words: string[]; opening?: Opening }
export interface Answer { text: string; ok: boolean }

const PATIENCE = 30_000;
const SLOW = 6_000;
/** So long may one command take. After that the page is stuck, and the tester hears it. */
const LIMIT = Number(process.env['PLAY_LIMIT'] ?? 45_000);
const MARKS = [5, 15, 45];
const KEYS: Record<string, string> = {
  enter: 'Enter', return: 'Enter', esc: 'Escape', escape: 'Escape', space: 'Space', tab: 'Tab', backspace: 'Backspace', delete: 'Delete', del: 'Delete',
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight',
  home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown', ctrl: 'Control', control: 'Control', shift: 'Shift', alt: 'Alt', cmd: 'Control', meta: 'Meta',
};
class Sorry extends Error {}
class Late extends Error {}
function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let clock: NodeJS.Timeout;
  const late = new Promise<never>((_, no) => { clock = setTimeout(() => { no(new Late(`no answer after ${ms} ms`)); }, ms); });
  return Promise.race([work, late]).finally(() => { clearTimeout(clock); });
}
const AFTER = './play report "what you did, what you saw" keeps it. ./play open opens the game anew.';

const minutes = (ms: number) => Math.floor(ms / 60_000);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export class Table {
  private readonly build: Build;
  private opening: Opening & { size: Size } | null = null;
  private kept!: Kept;
  private context: BrowserContext | null = null;
  private page!: Page;
  private frame!: Frame;
  private box: JSHandle<Numbers> | null = null;
  private last: Survey | null = null;
  private port = 0;
  private opened = 0;
  private before = 0;
  private noted = 0;
  private asked = false;
  private marks = new Set<number>();
  private commands: { at: number; cmd: string; words: string[]; name?: string; state: string | null }[] = [];
  /** Since something was last told: what happened by itself. Most of it happens while a tester thinks. */
  private news = { broke: false, files: [] as string[], dialogs: [] as string[] };
  private chooser: FileChooser | null = null;
  private errors: { at: string; after: string; what: string }[] = [];
  private doing = '';
  /** Why the page cannot be asked, in words for a tester. */
  private gone: string | null = null;
  private began = '';

  private readonly home: string;

  constructor(home: string) { this.home = home; this.build = buildIn(home); }

  /** Whether there is anything left to say to somebody who comes back. */
  get isOver(): boolean { return this.context === null && this.gone === null; }
  private get played(): number { return this.before + (this.opened > 0 ? Date.now() - this.opened : 0); }

  async answer(ask: Ask): Promise<Answer> {
    const began = Date.now();
    this.doing = [ask.cmd, ...ask.words].join(' ');
    let text: string, ok = true;
    try {
      const pageless = ['open', 'note', 'report', 'done'].includes(ask.cmd);
      if (ask.cmd !== 'open' && this.isOver) throw new Sorry('The game is not open. First: ./play open --as <name>');
      if (this.gone && !pageless && !await this.back()) throw new Sorry(this.gone);
      const most = ask.cmd === 'open' || ask.cmd === 'report' ? 2 * LIMIT : LIMIT + (ask.cmd === 'wait' ? Math.min(Number(ask.words[0]) || 0, 30) * 1000 : 0);
      text = await within(most, Promise.resolve(this.run(ask)));
    } catch (e) {
      ok = false;
      if (e instanceof Late) {
        this.gone = `The page has not answered for ${Math.round((Date.now() - began) / 1000)} seconds. ${AFTER}`;
        this.fault('stuck', `no answer to: ${this.doing}`);
        if (ask.cmd === 'open') await this.close();
      } else if (!(e instanceof Sorry)) this.fault('error', `play itself: ${String((e as Error).stack ?? e)}`);
      text = e instanceof Sorry ? e.message : this.gone ?? 'That did not work. It is written down, and you can go on.';
    }
    text = [text, ...this.told(ask.cmd)].filter(Boolean).join('\n');
    this.news = { broke: false, files: [], dialogs: [] };
    if (!this.kept) return { text, ok };
    this.kept.row('log', { at: new Date(began).toISOString(), took: Date.now() - began, cmd: ask.cmd, words: ask.words, opening: ask.opening, ok, state: this.last?.state ?? null, leaf: this.last?.leaf, now: this.last?.now });
    this.kept.write('transcript.txt', `$ ./play ${[ask.cmd, ...ask.words.map((w) => (/[\s"]/.test(w) ? JSON.stringify(w) : w))].join(' ')}\n${text}\n\n`);
    if (ask.cmd === 'done') this.kept.share(); else this.kept.tick();
    return { text, ok };
  }
  /** Has a page that was stuck come back? */
  private async back(): Promise<boolean> {
    if (!this.context || this.dark) return false;
    const answers = await within(3000, this.frame.evaluate(() => true)).catch(() => false);
    if (answers) this.gone = null;
    return answers;
  }

  private run({ cmd, words, opening }: Ask): Promise<string> | string {
    const all = words.join(' ');
    this.commands.push({ at: Date.now(), cmd, words, state: this.last?.state ?? null });
    if (this.commands.length > 200) this.commands.shift();
    switch (cmd) {
      case 'open': return this.open(opening!);
      case 'look': return this.look();
      case 'read': return this.read(all || undefined);
      case 'click': return this.click(all);
      case 'type': return this.type(words);
      case 'key': return this.key(words);
      case 'wait': return this.wait(words[0]);
      case 'scroll': return this.scroll(words);
      case 'point': return this.point(all);
      case 'note': return this.note(all);
      case 'report': return this.report(all);
      case 'done': return this.done(all);
      default: throw new Sorry(`There is no command "${cmd}". ./play help shows them.`);
    }
  }

  /** Things that happened by themselves since the last answer, and now and then a reminder. */
  private told(cmd: string): string[] {
    const out: string[] = [];
    if (this.news.broke && !this.gone && cmd !== 'report') out.push('Something on the page broke. It is written down. You can add what you did: ./play report "..."');
    for (const d of this.news.dialogs) out.push(`The browser showed a message: "${d}"`);
    for (const f of this.news.files) out.push(`The page gave you a file: ${f}`);
    if (this.chooser) out.push('The page waits for a file. Give it one: ./play type "path of the file"');
    const mark = MARKS.find((m) => minutes(this.played) >= m && !this.marks.has(m));
    if (this.context && mark !== undefined) {
      for (const m of MARKS) if (m <= mark) this.marks.add(m);
      if (this.noted === 0 || this.played - this.noted > 3 * 60_000) out.push(`(You have been playing for ${count(minutes(this.played), 'minute')}. ./play note "what you think is going on, whom you remember, what worries you")`);
    }
    return out;
  }

  // ---------------------------------------------------------------- open and close

  private async open(asked: Opening): Promise<string> {
    const o = { ...asked, size: asked.size ?? this.build.size ?? [1280, 720, 1] as Size };
    const again = this.context !== null && this.opening?.as === o.as && this.opening.frame === o.frame;
    const save = o.save === null ? null : this.file(o.save);
    await this.close();
    if (!this.kept || this.kept.tester !== o.as) {
      this.kept = new Kept(this.home, this.build, o.as);
      Object.assign(this, { before: 0, noted: 0, asked: false, marks: new Set<number>(), errors: [], known: new Set<string>() });
    }
    this.opening = o;
    this.began = new Date().toISOString();
    if (this.port === 0) {
      const game = process.env['PLAY_GAME'] ?? path.join(this.home, 'game');
      if (!existsSync(path.join(game, 'index.html'))) throw new Sorry(`There is no game in ${game}.`);
      const wish = path.join(this.home, '.play', 'port');
      // The browser keeps a reign by address, so the address stays the same.
      const { port } = await serve(game, existsSync(wish) ? Number(readFileSync(wish, 'utf8')) : 20_000 + (hash(this.home) % 20_000), this.at(), () => (this.opening?.frame ? `(${String(withoutStorage)})();\n` : ''));
      this.port = port;
      writeFileSync(wish, String(port));
    }
    const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('@playwright/test');
    const folder = this.folder = path.join(this.home, '.play', 'browser', `${o.as}${o.frame ? '-frame' : ''}`);
    if (o.frame) rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    const how = { viewport: { width: o.size[0], height: o.size[1] }, deviceScaleFactor: o.size[2], reducedMotion: o.still ? 'reduce' : 'no-preference', acceptDownloads: true, locale: 'en-GB' } as const;
    this.context = await chromium.launchPersistentContext(folder, how)
      .catch(() => chromium.launchPersistentContext(folder, { ...how, executablePath: '/opt/pw-browsers/chromium' }));
    if (o.frame) await this.context.addInitScript(withoutStorage);
    this.opened = Date.now();
    this.context.on('page', (p) => { if (p !== this.page) { this.fault('new-window', p.url()); void p.close(); } });
    this.page = this.context.pages()[0] ?? await this.context.newPage();
    this.listen(this.page);
    try {
      await this.page.goto(`http://localhost:${this.port}/${o.frame ? '__frame' : this.at()}`, { waitUntil: 'load', timeout: PATIENCE });
      this.frame = o.frame ? await (await this.page.waitForSelector('iframe')).contentFrame() ?? this.page.mainFrame() : this.page.mainFrame();
      await this.frame.waitForLoadState('load', { timeout: PATIENCE });
    } catch (e) {
      await this.close();
      this.gone = `The game did not open within ${PATIENCE / 1000} seconds. ${AFTER}`;
      this.fault('stuck', `did not open: ${String(e)}`);
      throw new Sorry(this.gone);
    }
    this.box = null;
    const settled = await this.settle();
    this.last = await this.survey();
    const head = `Build ${this.build.build}, ${o.size[0]} x ${o.size[1]}${o.size[2] === 1 ? '' : ` at ${o.size[2]} dots a point`}. ${settled ? 'Settled.' : 'Still moving after 30 seconds.'}`;
    if (save) return `${head}\n${await this.openCopy(save)}`;
    return again ? `${head}\nThe page was closed and opened again.` : head;
  }
  private at(): string { return process.env['PLAY_AT'] ?? this.build.at ?? ''; }

  async close(): Promise<void> {
    this.gone = null;
    this.dark = false;
    if (!this.context) return;
    this.before = this.played;
    this.opened = 0;
    const c = this.context;
    this.context = null;
    this.chooser = null;
    // A page that is stuck cannot be asked to close.
    await within(8000, c.close()).catch(() => { endBrowser(this.folder); });
  }
  private folder = '';
  private dark = false;

  private listen(p: Page): void {
    p.on('pageerror', (e) => { this.fault('error', `${e.message}\n${e.stack ?? ''}`); });
    p.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) this.fault('error', m.text()); });
    p.on('response', (r) => { if (r.status() >= 400) this.fault('missing-file', `${r.status()} ${r.url()}`); });
    p.on('crash', () => { this.dark = true; this.gone = `The page went dark and does not come back. ${AFTER}`; this.fault('error', 'The page crashed.'); });
    p.on('dialog', (d) => {
      if (d.type() !== 'beforeunload') { this.news.dialogs.push(d.message()); this.fault('dialog', `${d.type()}: ${d.message()}`); }
      void d.accept().catch(() => undefined);
    });
    p.on('filechooser', (c) => { this.chooser = c; });
    p.on('download', (d) => { this.downloads.push(d); });
  }
  private downloads: Download[] = [];
  /** Written down at once, because the next command can be an hour away. */
  private fault(kind: Fault['kind'], what: string): void {
    const at = new Date().toISOString();
    if (kind === 'error') {
      this.news.broke = true;
      this.errors.push({ at, after: this.doing, what: what.slice(0, 2000) });
      if (this.errors.length > 20) this.errors.shift();
    }
    this.kept?.row('faults', { at, minutes: minutes(this.played), state: this.last?.state ?? null, size: this.opening?.size, after: this.doing, kind, what: what.slice(0, 2000) });
  }

  // ---------------------------------------------------------------- look and read

  private async survey(): Promise<Survey> {
    for (let turn = 0; ; turn++) {
      try {
        this.box ??= await this.frame.evaluateHandle(numbers);
        const s = await this.inPage(survey, this.box);
        for (const f of s.faults) {
          if (this.known.has(`${f.kind}${f.what}`)) continue;
          this.known.add(`${f.kind}${f.what}`);
          this.fault(f.kind, f.what);
        }
        return s;
      } catch (e) {
        // The page was loaded anew under our hands. Numbers begin again then.
        this.box = null;
        if (turn === 3 || this.gone) throw e;
        await this.frame.waitForLoadState('load');
      }
    }
  }
  private known = new Set<string>();
  /** Playwright's own type for what may be handed in goes round in circles over a WeakMap. */
  private inPage<A, R>(what: (a: A) => R, a: unknown): Promise<R> {
    return (this.frame as unknown as { evaluate(what: unknown, a: unknown): Promise<R> }).evaluate(what, a);
  }

  /** Until the page says that it rests. A page that never says so rests when nothing in it has changed for a quarter of a second. */
  private async settle(most = PATIENCE): Promise<boolean> {
    const from = Date.now();
    const calm = await this.frame.evaluate(async (ms) => {
      const html = document.documentElement;
      const next = () => new Promise((ok) => { requestAnimationFrame(ok); setTimeout(ok, 100); });
      const until = performance.now() + ms, blank = performance.now() + Math.min(ms, 15000);
      // On a slow machine the script has drawn nothing yet. Silence over an empty page is no rest, unless it lasts.
      const empty = () => !document.body?.innerText.trim() && !document.body?.querySelector('canvas, img, svg, button, input');
      await next(); await next();
      while (performance.now() < until) {
        if (html.dataset['settled'] !== undefined) {
          if (html.dataset['settled'] === 'true') { await next(); if (html.dataset['settled'] === 'true') return true; }
          else await new Promise((ok) => setTimeout(ok, 30));
          continue;
        }
        const quiet = await new Promise<boolean>((ok) => {
          const watch = new MutationObserver(() => { done(false); });
          const done = (still: boolean) => { watch.disconnect(); clearTimeout(timer); ok(still); };
          const timer = setTimeout(() => { done(true); }, 250);
          watch.observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
        });
        if (quiet && (performance.now() > blank || !empty())) return true;
      }
      return false;
    }, most).catch(async () => { this.box = null; await this.frame.waitForLoadState('load'); return true; });
    const took = Date.now() - from;
    if (!calm) this.fault('unsettled', `not settled after ${took} ms`);
    else if (took > SLOW && this.last?.state !== 'run') this.fault('slow', `settled after ${took} ms`);
    for (const d of this.downloads.splice(0)) {
      const to = path.join(this.home, 'copies', `${this.opening!.as}-${d.suggestedFilename()}`);
      await d.saveAs(to).then(() => { this.news.files.push(path.relative(this.home, to)); }, () => undefined);
    }
    return calm;
  }

  private async look(): Promise<string> {
    const file = this.kept.picture();
    // One dot of the picture is one point of the page, so that ./play click 400,300 meets what stands there.
    await this.page.screenshot({ path: file, scale: 'css' });
    this.last = await this.survey();
    this.kept.share();
    return `Picture: ${file}`;
  }
  private async read(region?: string): Promise<string> {
    this.last = await this.survey();
    return pageText(this.last, region);
  }
  private async wait(word?: string): Promise<string> {
    const seconds = word === undefined ? 0 : Number(word);
    if (!Number.isFinite(seconds) || seconds < 0) throw new Sorry('Say the seconds as a number: ./play wait 5');
    const before = this.last ?? await this.survey();
    if (seconds > 0) await this.page.waitForTimeout(Math.min(seconds, 30) * 1000);
    const calm = await this.settle();
    this.last = await this.survey();
    return `${calm ? 'Settled.' : 'Still moving after 30 seconds.'}\n${changed(change(before, this.last))}`;
  }

  /** The wheel of the mouse, over the middle of the window or over something. */
  private async scroll([to, ...what]: string[]): Promise<string> {
    if (to !== 'down' && to !== 'up') throw new Sorry('Say which way: ./play scroll down, ./play scroll up, or ./play scroll down 7 for the list in which [7] stands');
    const before = await this.survey();
    const c = what.length > 0 ? this.pick(before, what.join(' ')) : null;
    const [w, h] = this.opening!.size;
    const b = c && await (await this.element(c.n)).boundingBox();
    // What is itself out of sight lies in a list whose middle is not known here. So it is brought into sight, as the wheel would do in the end.
    if (c?.is.some((x) => /^(?:further|to the side)/.test(x))) { await (await this.element(c.n)).scrollIntoViewIfNeeded(); await this.settle(); this.last = await this.survey(); return `[${c.n}] ${called(c)} is in sight now. ./play look shows it.`; }
    await this.page.mouse.move(b ? b.x + b.width / 2 : w / 2, b ? b.y + b.height / 2 : h / 2);
    const stands = () => this.frame.evaluate(() => [scrollY, ...[...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight).map((e) => e.scrollTop)].join());
    const was = await stands();
    await this.page.mouse.wheel(0, (to === 'down' ? 1 : -1) * Math.round(h * 0.7));
    await this.page.waitForTimeout(250);
    await this.settle();
    this.last = await this.survey();
    const c2 = change(before, this.last);
    return [was === await stands() ? 'Nothing moved.' : `Scrolled ${to}. ./play look shows what is in sight now.`, nothing({ ...c2, drawn: false }) ? '' : changed(c2)].filter(Boolean).join('\n');
  }

  // ---------------------------------------------------------------- click, type, press

  private controls = (s: Survey): Control[] => s.regions.flatMap((r) => r.rows.flatMap((w) => w.parts.filter((p): p is Control => typeof p !== 'string')));

  private pick(s: Survey, what: string): Control {
    const all = this.controls(s);
    const number = what.match(/^\[?(\d+)\]?$/)?.[1];
    if (number) {
      const c = all.find((x) => x.n === Number(number));
      const was = this.last ? this.controls(this.last).find((x) => x.n === Number(number)) : undefined;
      if (!c) throw new Sorry(was ? `[${number}] "${called(was)}" is no longer on the page.` : `There is no [${number}] on the page. ./play read shows what there is.`);
      if (was && called(was) !== called(c)) throw new Sorry(`[${number}] was "${called(was)}" and is now "${called(c)}". Press it again if you want that.`);
      return c;
    }
    const want = what.trim().toLowerCase();
    const by = (f: (name: string) => boolean) => all.filter((c) => f(c.name.toLowerCase()) || (c.shows !== null && f(c.shows.toLowerCase())));
    const found = [by((n) => n === want), by((n) => n.startsWith(want)), by((n) => n.includes(want))].find((f) => f.length > 0) ?? [];
    if (found.length === 0) throw new Sorry(`Nothing to press is called "${what}". ./play read shows what there is.`);
    if (found.length > 1) throw new Sorry(`${found.length} things fit "${what}". Say the number:\n${found.map((c) => `  [${c.n}] ${called(c)}${c.shows ? ` (${c.name})` : ''}`).join('\n')}`);
    return found[0]!;
  }
  /** `face`: what a hand would press. */
  private async element(n: number, face = false): Promise<ElementHandle<HTMLElement>> {
    const frame = this.frame as unknown as { evaluateHandle(what: unknown, a: unknown): Promise<JSHandle<HTMLElement>> };
    const h = await frame.evaluateHandle((a: { box: Numbers; n: number; face: boolean }) => a.box.by.get(a.n)?.[a.face ? 'face' : 'el'].deref(), { box: this.box, n, face });
    return h.asElement() ?? (() => { throw new Sorry(`[${n}] is no longer on the page.`); })();
  }

  private async click(what: string): Promise<string> {
    if (!what) throw new Sorry('Say what: ./play click 4, or ./play click "its name"');
    const before = await this.survey();
    const spot = what.match(/^(\d+)\s*,\s*(\d+)$/);
    if (spot) {
      const [x, y] = [Number(spot[1]), Number(spot[2])], [w, h] = this.opening!.size;
      if (x >= w || y >= h) throw new Sorry(`The window ends at ${w}, ${h}.`);
      await this.page.mouse.click(x, y);
      return this.after(before, `Clicked at ${x}, ${y}.`);
    }
    const c = this.pick(before, what);
    this.commands.at(-1)!.name = c.name;
    this.last = before;
    const el = await this.element(c.n, true);
    const off = c.is.includes('cannot be pressed now'), edge = c.is.includes('mostly cut off');
    if (off || edge) {
      if (off) await el.scrollIntoViewIfNeeded().catch(() => undefined);
      // Only where the control itself is under the mouse. Otherwise the click would do something that nobody asked for.
      const free = await el.evaluate((e) => {
        const r = e.getBoundingClientRect();
        for (const [i, j] of [[4, 4], [4, 1], [1, 4], [7, 4], [4, 7], [1, 1], [7, 1], [1, 7], [7, 7]] as const) {
          const [x, y] = [r.left + (r.width * i) / 8, r.top + (r.height * j) / 8], top = document.elementFromPoint(x, y);
          if (top && e.contains(top)) return [x, y] as const;
        }
        return null;
      });
      if (free) await this.page.mouse.click(...free);
      else if (edge) throw new Sorry(`You cannot press [${c.n}] ${full(c)} It is cut off.`);
      return this.after(before, off ? `[${c.n}] ${called(c)} cannot be pressed now.` : `Clicked the edge of [${c.n}] ${full(c)}`);
    }
    try {
      await el.click({ timeout: 4000 });
    } catch (e) {
      const why = String(e);
      if (/crashed|closed/i.test(why)) throw e;
      this.fault('covered', `pressing "${c.name}" failed: ${why.slice(0, 500)}`);
      if (/intercepts pointer events/.test(why)) throw new Sorry(`You cannot press [${c.n}] ${full(c)} Something lies over it.`);
      throw new Sorry(`You cannot press [${c.n}] ${full(c)} It keeps moving, or it is out of reach.`);
    }
    if (c.kind === 'choice') {
      await this.page.keyboard.press('Escape').catch(() => undefined);
      return this.after(before, `[${c.n}] ${called(c)} has the focus. Choose with ./play type "one of: ${c.options.join(' / ')}"`);
    }
    return this.after(before, `Clicked [${c.n}] ${full(c)}`, c.kind === 'field' || c.kind === 'file' ? undefined : c.n);
  }
  /** Only holds the mouse there. Some pages say more then. */
  private async point(what: string): Promise<string> {
    if (!what) throw new Sorry('Say at what: ./play point 4, or ./play point 400,300');
    const before = await this.survey();
    const spot = what.match(/^(\d+)\s*,\s*(\d+)$/);
    if (spot) {
      await this.page.mouse.move(Number(spot[1]), Number(spot[2]));
      return this.after(before, `The mouse is at ${spot[1]}, ${spot[2]}.`);
    }
    const c = this.pick(before, what);
    this.last = before;
    await (await this.element(c.n, true)).hover({ timeout: 4000 }).catch((e: unknown) => {
      if (/crashed|closed/i.test(String(e))) throw e;
      throw new Sorry(`The mouse does not get to [${c.n}] ${full(c)} Something lies over it, or it is out of reach.`);
    });
    return this.after(before, `The mouse is on [${c.n}] ${full(c)}`);
  }

  /** Waits, reads the page again and says what is different. `pressed`: the control that should have done something. */
  private async after(before: Survey, did: string, pressed?: number): Promise<string> {
    const calm = await this.settle();
    const now = await this.survey();
    const c = change(before, now);
    const same = nothing(c);
    // Pressing something gives it the focus, and that alone is no answer.
    const stays = now.focus?.n === before.focus?.n || now.focus?.n === pressed;
    // What is chosen already may stay as it is.
    const chosen = this.controls(before).find((x) => x.n === pressed)?.is.some((x) => x === 'pressed' || x === 'open' || x === 'on');
    if (same && pressed !== undefined && !chosen && stays && this.chooser === null && this.news.files.length + this.news.dialogs.length === 0) this.fault('dead-click', did);
    this.last = now;
    return [did, calm ? '' : 'The page is still moving after 30 seconds.', changed(c), same && now.focus ? focus(now) : ''].filter(Boolean).join('\n');
  }

  /** `./play type 9 "words"` presses [9] first, and the words take the place of what stood in it. */
  private async type(words: string[]): Promise<string> {
    if (words.length === 0) throw new Sorry('Say what: ./play type "some words"');
    const start = await this.survey();
    const into = words.length > 1 && /^\[?\d+\]?$/.test(words[0]!) ? this.controls(start).find((c) => c.n === Number(words[0]!.replace(/\D/g, ''))) : undefined;
    let before = start;
    if (into) {
      if (!['field', 'choice', 'file'].includes(into.kind)) throw new Sorry(`[${into.n}] ${called(into)} takes no text. To type a number, put everything in quotes: ./play type "${words.join(' ')}"`);
      await this.click(String(into.n));
      if (into.kind === 'field') await this.page.keyboard.press('ControlOrMeta+a');
      before = await this.survey();
    }
    const text = (into ? words.slice(1) : words).join(' ');
    if (this.chooser) {
      const chooser = this.chooser;
      this.chooser = null;
      await chooser.setFiles(this.file(text));
      return this.after(before, `Gave the page ${path.basename(text)}.`);
    }
    const at = this.controls(before).find((c) => c.n === before.focus?.n);
    if (at?.kind === 'choice') {
      const option = at.options.find((x) => x.toLowerCase() === text.toLowerCase()) ?? at.options.find((x) => x.toLowerCase().startsWith(text.toLowerCase()));
      if (option === undefined) throw new Sorry(`"${text}" is not among: ${at.options.join(' / ')}`);
      await (await this.element(at.n)).selectOption({ label: option });
      return this.after(before, `Chose ${option}.`);
    }
    await this.page.keyboard.type(text);
    const calm = await this.settle();
    const now = await this.survey();
    this.last = now;
    const c = change(before, now);
    const field = this.controls(now).find((x) => x.n === now.focus?.n && x.kind === 'field');
    return [
      field ? '' : 'Nothing that takes text has the focus. The keys were pressed all the same.', calm ? '' : 'The page is still moving after 30 seconds.',
      field ? `Focus: [${field.n}] ${field.name}: "${field.value ?? ''}"` : focus(now), nothing(c) ? '' : changed(c),
    ].filter(Boolean).join('\n');
  }

  private async key([...words]: string[]): Promise<string> {
    const times = words.length > 1 && /^\d+$/.test(words.at(-1)!) ? Math.min(Number(words.pop()), 50) : 1;
    const name = words.join('+');
    if (!name) throw new Sorry('Say which: ./play key Tab, ./play key Enter, ./play key Tab 5');
    const key = name.split(/\s*\+\s*/).map((k) => KEYS[k.toLowerCase()] ?? (k.length === 1 ? k : k[0]!.toUpperCase() + k.slice(1))).join('+');
    const before = await this.survey();
    const way: string[] = [];
    let now = before;
    const from = Date.now();
    for (let i = 0; i < times && Date.now() - from < PATIENCE; i++) {
      try { await this.page.keyboard.press(key); } catch (e) {
        if (/Unknown key/.test(String(e))) throw new Sorry(`There is no key called "${name}".`);
        throw e;
      }
      await this.settle();
      now = await this.survey();
      way.push(now.focus ? now.focus.name : 'nowhere');
    }
    this.last = now;
    const c = change(before, now);
    return [
      way.length < times ? `Pressed ${count(way.length, 'time')} only, because the page is slow.` : '', times > 1 ? `The focus went: ${way.join(' > ')}` : '',
      focus(now), nothing(c) && c.numbers.length === 0 ? 'Nothing else on the page changed.' : changed(c),
    ].filter(Boolean).join('\n');
  }

  // ---------------------------------------------------------------- what a tester says

  private note(text: string): string {
    if (!text) throw new Sorry('Say it: ./play note "what you think is going on"');
    this.noted = this.played;
    this.kept.row('notes', { at: new Date().toISOString(), minutes: minutes(this.played), state: this.last?.state, leaf: this.last?.leaf, now: this.last?.now, text });
    this.kept.share();
    return `Kept. You have been playing for ${count(minutes(this.played), 'minute')}.`;
  }

  private async report(text: string): Promise<string> {
    if (!text) throw new Sorry('Say it: ./play report "what happened, what you expected"');
    const name = this.kept.report(), o = this.opening!;
    const written = {
      play: 1, said: text, tester: o.as, session: this.kept.session, build: this.build.build, commit: this.build.commit, minutes: minutes(this.played), written: new Date().toISOString(),
      size: o.size, still: o.still, frame: o.frame, save: o.save, opened: this.began, at: this.at(), stuck: this.gone, errors: this.errors, commands: this.commands,
    };
    const write = (s: Survey | null, picture: string | null, own: { page: unknown; why: string | null }) => {
      this.kept.json(name, { ...written, state: s?.state ?? null, leaf: s?.leaf ?? null, now: s?.now ?? null, focus: s?.focus?.name ?? null, picture, screen: s ? pageText(s) : '', faults: s?.faults ?? [], ...own });
      this.kept.share();
    };
    // First what is known without asking the page. It may be stuck, and that is when a report matters most.
    write(this.last, null, { page: null, why: this.gone ?? 'The page gave no answer while the report was made.' });
    const saved = () => `Saved: ${this.kept.where(`${name}.json`)}`;
    if (this.gone && !await this.back()) return `${saved()}\nThe page could not be asked, so this holds your words, your steps and what was last on the screen. ./play open opens the game anew.`;
    let here: Survey, picture: string | null = null;
    try {
      here = await within(10_000, this.survey());
      this.last = here;
      await within(10_000, this.page.screenshot({ path: path.join(this.kept.dir, `${name}.png`), scale: 'css' })).then(() => { picture = `${name}.png`; }, () => undefined);
      write(here, picture, { page: null, why: 'The page gave no answer while the report was made.' });
      const own = await within(25_000, this.ownReport(text)).catch((e: unknown) => ({ page: null, why: `The page's own report failed: ${String(e).split('\n')[0]!}` }));
      write(here, picture, own);
      this.last = await within(10_000, this.survey());
    } catch (e) {
      if (e instanceof Late) this.gone = `The page does not answer. ${AFTER}`;
      this.fault('stuck', `while a report was made: ${String(e)}`);
      return `${saved()}\nThe page stopped answering while the report was made. ./play open opens the game anew.`;
    }
    const c = change(here, this.last);
    return nothing({ ...c, drawn: false }) ? saved() : `${saved()}\nMaking the report changed the page:\n${changed(c)}`;
  }
  /** The page's own Report, pressed as a person would press it. The agreed names stand in tools/play/README.md. */
  private async ownReport(text: string): Promise<{ page: unknown; why: string | null }> {
    const press = async (s: Survey, called: RegExp): Promise<boolean> => {
      const c = this.controls(s).find((x) => called.test(x.name));
      if (!c) return false;
      await (await this.element(c.n, true)).click({ timeout: 4000 });
      await this.settle();
      return true;
    };
    const before = await this.survey();
    if (!await press(before, /^report(?: a problem)?$/i)) return { page: null, why: 'The page has no Report.' };
    const open = await this.survey();
    const old = new Set(this.controls(before).map((c) => c.n));
    const field = this.controls(open).find((c) => c.kind === 'field' && !old.has(c.n) && !c.is.includes('only to read'));
    if (!field) return { page: null, why: 'The report of the page has no field.' };
    await (await this.element(field.n)).fill(text);
    const waits = this.page.waitForEvent('download', { timeout: 3000 }).catch(() => null);
    if (!await press(await this.survey(), /^make the report$/i)) return { page: null, why: 'The report of the page has no button "Make the report".' };
    const made = this.controls(await this.survey()).find((c) => c.kind === 'field' && c.name.toLowerCase() === 'the report as text');
    let words = made ? await (await this.element(made.n)).inputValue() : null;
    const file = words === null ? await (await waits)?.path() : null;
    if (file) words = readFileSync(file, 'utf8');
    this.news.files = [];
    this.chooser = null;
    await this.page.keyboard.press('Escape');
    await this.settle();
    if (!words) return { page: null, why: 'The report of the page gave neither a file nor text.' };
    return { page: JSON.parse(words) as unknown, why: null };
  }

  private async done(text: string): Promise<string> {
    if (text) this.note(text);
    else if (!this.asked && (this.noted === 0 || this.played - this.noted > 60_000)) {
      this.asked = true;
      return 'One last note before you go: ./play done "what you think of it now, whom you remember, what you would tell a friend"';
    }
    const all = this.played;
    await this.close();
    this.before = 0;
    const there = this.kept.share(), transcript = this.kept.where(`${this.kept.session}-transcript.txt`);
    return `Closed after ${count(minutes(all), 'minute')}. ${there ? '' : 'The shared folder could not be reached, so everything lies here only. '}Transcript: ${transcript}`;
  }

  /** Opens a kept copy through the page itself. */
  private async openCopy(file: string): Promise<string> {
    let door: Control | undefined;
    // A slow page may stand before its doors do.
    for (const until = Date.now() + 5000; !door && Date.now() < until; await new Promise((ok) => setTimeout(ok, door ? 0 : 200)))
      door = this.controls(await this.survey()).find((c) => /^open a (?:saved )?copy$/i.test(c.name));
    if (!door) return `This build cannot open a copy, so ${path.basename(file)} was not opened.`;
    await (await this.element(door.n)).click({ timeout: 4000 });
    await this.settle();
    const inside = this.controls(await this.survey());
    const takes = inside.find((c) => c.kind === 'file'), field = inside.find((c) => c.kind === 'field');
    if (takes) await (await this.element(takes.n)).asElement()!.setInputFiles(file);
    else if (field) await (await this.element(field.n)).fill(readFileSync(file, 'utf8'));
    else return `This build shows no place for a copy, so ${path.basename(file)} was not opened.`;
    await this.settle();
    const go = this.controls(await this.survey()).find((c) => c.name.toLowerCase() === 'open it' && !c.is.includes('cannot be pressed now'));
    if (go) await (await this.element(go.n)).click({ timeout: 4000 });
    this.chooser = null;
    await this.settle();
    this.last = await this.survey();
    return `Opened ${path.basename(file)}.`;
  }
  private file(name: string): string {
    const found = [path.resolve(this.home, name), path.join(this.home, 'saves', name)].find((f) => existsSync(f));
    if (!found) throw new Sorry(`There is no file ${name}.`);
    return found;
  }
}

/** Runs before the game does, in the frame and in each of its workers: a browser that keeps nothing. */
function withoutStorage(): void {
  const refuse = () => { throw new DOMException('Storage is not available here.', 'SecurityError'); };
  const take = (from: object, name: string) => { if (name in from) Object.defineProperty(from, name, { configurable: true, get: refuse, set: refuse }); };
  for (const name of ['localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookieStore']) take(globalThis, name);
  for (const name of ['storage', 'serviceWorker']) take(navigator, name);
  if (typeof document !== 'undefined') take(document, 'cookie');
}
/** Our own browser, known by its folder, when it no longer listens. */
function endBrowser(folder: string): void {
  if (!folder || !existsSync('/proc')) return;
  for (const pid of readdirSync('/proc').filter((x) => /^\d+$/.test(x))) {
    try { if (readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').includes(`--user-data-dir=${folder}`)) process.kill(Number(pid), 'SIGKILL'); } catch { /* it has gone already */ }
  }
}
const hash = (text: string): number => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/** Answers one command after the other until `done`, or until nobody has said anything for twelve hours. */
export async function keep(home: string, socket: string): Promise<void> {
  mkdirSync(path.join(home, '.play'), { recursive: true });
  rmSync(socket, { force: true });
  const table = new Table(home);
  let turn: Promise<unknown> = Promise.resolve();
  let idle = setTimeout(leave, 12 * 3_600_000);
  const server = createServer((ask, answer) => {
    let text = '';
    ask.on('data', (d) => { text += String(d); });
    ask.on('end', () => {
      idle.refresh();
      turn = turn.then(async () => {
        const a = await table.answer(JSON.parse(text) as Ask);
        // Whoever opens the game again at once must not knock at a door that is about to vanish.
        if (table.isOver) shut();
        answer.writeHead(200, { 'content-type': 'application/json' });
        answer.end(JSON.stringify(a), () => { if (table.isOver) setTimeout(leave, 50); });
      });
    });
  });
  let closed = false;
  function shut(): void {
    if (closed) return;
    closed = true;
    rmSync(socket, { force: true });
    server.close();
  }
  function leave(): void {
    clearTimeout(idle);
    void table.close().finally(() => { shut(); process.exit(0); });
  }
  process.on('SIGTERM', leave);
  process.on('SIGINT', leave);
  await new Promise<void>((ok) => { server.listen(socket, ok); });
}
