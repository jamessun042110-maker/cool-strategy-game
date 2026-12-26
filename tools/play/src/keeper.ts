/**
 * Keeps the browser open between two commands. `play open` starts it, `play done` ends it. The commands reach it through a socket.
 * What it answers is all a tester ever sees, so nothing here may repeat an id, an attribute or a line of source.
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { BrowserContext, Download, ElementHandle, FileChooser, Frame, JSHandle, Page } from '@playwright/test';
import { type Build, Kept, buildIn } from './keep.ts';
import { change, changed, focus, page as pageText } from './print.ts';
import { serve } from './serve.ts';
import { type Control, type Fault, type Numbers, type Survey, numbers, survey } from './survey.ts';

export interface Opening { as: string; size: [number, number]; save: string | null; still: boolean; frame: boolean }
export interface Ask { cmd: string; words: string[]; opening?: Opening }
export interface Answer { text: string; ok: boolean }

const PATIENCE = 30_000;
const SLOW = 6_000;
const MARKS = [5, 15, 45];
const KEYS: Record<string, string> = {
  enter: 'Enter', return: 'Enter', esc: 'Escape', escape: 'Escape', space: 'Space', tab: 'Tab', backspace: 'Backspace', delete: 'Delete', del: 'Delete',
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight',
  home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown', ctrl: 'Control', control: 'Control', shift: 'Shift', alt: 'Alt', cmd: 'Control', meta: 'Meta',
};
class Sorry extends Error {}

const minutes = (ms: number) => Math.floor(ms / 60_000);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export class Table {
  private readonly build: Build;
  private opening: Opening | null = null;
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
  /** Since the last command: errors, files, dialogs. */
  private news: { faults: Fault[]; files: string[]; dialogs: string[]; chooser: FileChooser | null } = { faults: [], files: [], dialogs: [], chooser: null };
  private errors: string[] = [];

  private readonly home: string;

  constructor(home: string) { this.home = home; this.build = buildIn(home); }

  get isOpen(): boolean { return this.context !== null; }
  private get played(): number { return this.before + (this.opened > 0 ? Date.now() - this.opened : 0); }

  async answer(ask: Ask): Promise<Answer> {
    const began = Date.now();
    this.news = { faults: [], files: [], dialogs: [], chooser: this.news.chooser };
    let text: string, ok = true;
    try {
      if (ask.cmd !== 'open' && !this.context) throw new Sorry('The game is not open. First: ./play open --as <name>');
      text = await this.run(ask);
    } catch (e) {
      ok = false;
      text = e instanceof Sorry ? e.message : `That did not work. ${plain(e)}`;
      if (!(e instanceof Sorry)) this.news.faults.push({ kind: 'error', what: `play itself: ${String((e as Error).stack ?? e).slice(0, 600)}` });
    }
    text = [text, ...this.told()].filter(Boolean).join('\n');
    if (!this.kept) return { text, ok };
    const state = this.last?.state ?? null;
    for (const f of this.news.faults) this.kept.row('faults', { minutes: minutes(this.played), state, size: this.opening?.size, after: `${ask.cmd} ${ask.words.join(' ')}`.trim(), ...f });
    this.kept.row('log', { at: new Date(began).toISOString(), took: Date.now() - began, cmd: ask.cmd, words: ask.words, opening: ask.opening, ok, state, leaf: this.last?.leaf, now: this.last?.now });
    this.kept.write('transcript.txt', `$ ./play ${[ask.cmd, ...ask.words.map((w) => (/[\s"]/.test(w) ? JSON.stringify(w) : w))].join(' ')}\n${text}\n\n`);
    if (ask.cmd === 'done') this.kept.share(); else this.kept.tick();
    return { text, ok };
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
      case 'type': return this.type(all);
      case 'key': return this.key(words);
      case 'wait': return this.wait(words[0]);
      case 'note': return this.note(all);
      case 'report': return this.report(all);
      case 'done': return this.done(all);
      default: throw new Sorry(`There is no command "${cmd}". ./play help shows them.`);
    }
  }

  /** Things that happened by themselves while the command ran, and now and then a reminder. */
  private told(): string[] {
    const out: string[] = [];
    if (this.news.faults.some((f) => f.kind === 'error')) out.push('Something on the page broke just now. It is written down. You can add what you did: ./play report "..."');
    for (const d of this.news.dialogs) out.push(`The browser showed a message: "${d}"`);
    for (const f of this.news.files) out.push(`The page gave you a file: ${f}`);
    if (this.news.chooser) out.push('The page waits for a file. Give it one: ./play type "path of the file"');
    const mark = MARKS.find((m) => minutes(this.played) >= m && !this.marks.has(m));
    if (this.context && mark !== undefined) {
      for (const m of MARKS) if (m <= mark) this.marks.add(m);
      if (this.noted === 0 || this.played - this.noted > 3 * 60_000) out.push(`(You have been playing for ${count(minutes(this.played), 'minute')}. ./play note "what you think is going on, whom you remember, what worries you")`);
    }
    return out;
  }

  // ---------------------------------------------------------------- open and close

  private async open(o: Opening): Promise<string> {
    const again = this.context !== null && this.opening?.as === o.as && this.opening.frame === o.frame;
    const save = o.save === null ? null : this.file(o.save);
    await this.close();
    if (!this.kept || this.kept.tester !== o.as) {
      this.kept = new Kept(this.home, this.build, o.as);
      Object.assign(this, { before: 0, noted: 0, asked: false, marks: new Set<number>(), errors: [] });
    }
    this.opening = o;
    if (this.port === 0) {
      const game = process.env['PLAY_GAME'] ?? path.join(this.home, 'game');
      if (!existsSync(path.join(game, 'index.html'))) throw new Sorry(`There is no game in ${game}.`);
      const wish = path.join(this.home, '.play', 'port');
      // The browser keeps a reign by address, so the address stays the same.
      const { port } = await serve(game, existsSync(wish) ? Number(readFileSync(wish, 'utf8')) : 20_000 + (hash(this.home) % 20_000), this.at());
      this.port = port;
      writeFileSync(wish, String(port));
    }
    const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('@playwright/test');
    const folder = path.join(this.home, '.play', 'browser', `${o.as}${o.frame ? '-frame' : ''}`);
    mkdirSync(folder, { recursive: true });
    const how = { viewport: { width: o.size[0], height: o.size[1] }, reducedMotion: o.still ? 'reduce' : 'no-preference', acceptDownloads: true, locale: 'en-GB' } as const;
    this.context = await chromium.launchPersistentContext(folder, how)
      .catch(() => chromium.launchPersistentContext(folder, { ...how, executablePath: '/opt/pw-browsers/chromium' }));
    if (o.frame) await this.context.addInitScript(withoutStorage);
    this.opened = Date.now();
    this.context.on('page', (p) => { if (p !== this.page) { this.fault('new-window', p.url()); void p.close(); } });
    this.page = this.context.pages()[0] ?? await this.context.newPage();
    this.listen(this.page);
    await this.page.goto(`http://localhost:${this.port}/${o.frame ? '__frame' : this.at()}`, { waitUntil: 'load' });
    this.frame = o.frame ? await (await this.page.waitForSelector('iframe')).contentFrame() ?? this.page.mainFrame() : this.page.mainFrame();
    await this.frame.waitForLoadState('load');
    this.box = null;
    const settled = await this.settle();
    this.last = await this.survey();
    const head = `Build ${this.build.build}, ${o.size[0]} x ${o.size[1]}. ${settled ? 'Settled.' : 'Still moving after 30 seconds.'}`;
    if (save) return `${head}\n${await this.openCopy(save)}`;
    return again ? `${head}\nThe page was closed and opened again.` : head;
  }
  private at(): string { return process.env['PLAY_AT'] ?? this.build.at ?? ''; }

  async close(): Promise<void> {
    if (!this.context) return;
    this.before = this.played;
    this.opened = 0;
    const c = this.context;
    this.context = null;
    await c.close().catch(() => undefined);
  }

  private listen(p: Page): void {
    p.on('pageerror', (e) => { this.fault('error', `${e.message}\n${e.stack ?? ''}`); });
    p.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) this.fault('error', m.text()); });
    p.on('response', (r) => { if (r.status() >= 400) this.fault('missing-file', `${r.status()} ${r.url()}`); });
    p.on('crash', () => { this.fault('error', 'The page crashed.'); });
    p.on('dialog', (d) => {
      if (d.type() !== 'beforeunload') { this.news.dialogs.push(d.message()); this.fault('dialog', `${d.type()}: ${d.message()}`); }
      void d.accept().catch(() => undefined);
    });
    p.on('filechooser', (c) => { this.news.chooser = c; });
    p.on('download', (d) => { this.downloads.push(d); });
  }
  private downloads: Download[] = [];
  private fault(kind: Fault['kind'], what: string): void {
    if (kind === 'error') { this.errors.push(what.slice(0, 2000)); if (this.errors.length > 20) this.errors.shift(); }
    this.news.faults.push({ kind, what: what.slice(0, 2000) });
  }

  // ---------------------------------------------------------------- look and read

  private async survey(): Promise<Survey> {
    for (let turn = 0; ; turn++) {
      try {
        this.box ??= await this.frame.evaluateHandle(numbers);
        const s = await this.inPage(survey, this.box);
        this.news.faults.push(...s.faults.filter((f) => !this.known.has(`${f.kind}${f.what}`)));
        for (const f of s.faults) this.known.add(`${f.kind}${f.what}`);
        return s;
      } catch (e) {
        // The page was loaded anew under our hands. Numbers begin again then.
        this.box = null;
        if (turn === 3) throw e;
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
      const until = performance.now() + ms;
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
        if (quiet) return true;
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
    await this.page.screenshot({ path: file });
    this.last = await this.survey();
    this.kept.share(path.basename(file));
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

  // ---------------------------------------------------------------- click, type, press

  private controls = (s: Survey): Control[] => s.regions.flatMap((r) => r.rows.flatMap((w) => w.parts.filter((p): p is Control => typeof p !== 'string')));

  private pick(s: Survey, what: string): Control {
    const all = this.controls(s);
    const number = what.match(/^\[?(\d+)\]?$/)?.[1];
    if (number) {
      const c = all.find((x) => x.n === Number(number));
      const was = this.last ? this.controls(this.last).find((x) => x.n === Number(number)) : undefined;
      if (!c) throw new Sorry(was ? `[${number}] "${was.name}" is no longer on the page.` : `There is no [${number}] on the page. ./play read shows what there is.`);
      if (was && was.name !== c.name) throw new Sorry(`[${number}] was "${was.name}" and is now "${c.name}". Press it again if you want that.`);
      return c;
    }
    const want = what.trim().toLowerCase();
    const by = (f: (name: string) => boolean) => all.filter((c) => f(c.name.toLowerCase()) || (c.shows !== null && f(c.shows.toLowerCase())));
    const found = [by((n) => n === want), by((n) => n.startsWith(want)), by((n) => n.includes(want))].find((f) => f.length > 0) ?? [];
    if (found.length === 0) throw new Sorry(`Nothing to press is called "${what}". ./play read shows what there is.`);
    if (found.length > 1) throw new Sorry(`${found.length} things fit "${what}". Say the number:\n${found.map((c) => `  [${c.n}] ${c.name}`).join('\n')}`);
    return found[0]!;
  }
  private async element(n: number): Promise<ElementHandle<HTMLElement>> {
    const frame = this.frame as unknown as { evaluateHandle(what: unknown, a: unknown): Promise<JSHandle<HTMLElement>> };
    const h = await frame.evaluateHandle((a: { box: Numbers; n: number }) => a.box.by.get(a.n), { box: this.box, n });
    return h.asElement()!;
  }

  private async click(what: string): Promise<string> {
    if (!what) throw new Sorry('Say what: ./play click 4, or ./play click "its name"');
    const before = await this.survey();
    const spot = what.match(/^(\d+)\s*,\s*(\d+)$/);
    if (spot) {
      await this.page.mouse.click(Number(spot[1]), Number(spot[2]));
      return this.after(before, `Clicked at ${spot[1]}, ${spot[2]}.`);
    }
    const c = this.pick(before, what);
    this.commands.at(-1)!.name = c.name;
    this.last = before;
    const el = await this.element(c.n);
    const off = c.is.includes('cannot be pressed now');
    if (off) {
      await el.scrollIntoViewIfNeeded().catch(() => undefined);
      const b = await el.boundingBox();
      if (b) await this.page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      return this.after(before, `[${c.n}] ${c.name} cannot be pressed now.`);
    }
    try {
      await el.click({ timeout: 4000 });
    } catch (e) {
      const why = String(e);
      this.fault('covered', `pressing "${c.name}" failed: ${why.slice(0, 500)}`);
      if (/intercepts pointer events/.test(why)) throw new Sorry(`You cannot press [${c.n}] ${c.name}. Something lies over it.`);
      throw new Sorry(`You cannot press [${c.n}] ${c.name}. It keeps moving, or it is out of reach.`);
    }
    if (c.kind === 'choice') {
      await this.page.keyboard.press('Escape').catch(() => undefined);
      return this.after(before, `[${c.n}] ${c.name} has the focus. Choose with ./play type "one of: ${c.options.join(' / ')}"`);
    }
    return this.after(before, `Clicked [${c.n}] ${c.name}.`, c.kind === 'field' || c.kind === 'file' ? undefined : c.n);
  }

  /** Waits, reads the page again and says what is different. `pressed`: the control that should have done something. */
  private async after(before: Survey, did: string, pressed?: number): Promise<string> {
    const calm = await this.settle();
    const now = await this.survey();
    const c = change(before, now);
    const same = c.came.length === 0 && c.went.length === 0;
    // Pressing something gives it the focus, and that alone is no answer.
    const stays = now.focus?.n === before.focus?.n || now.focus?.n === pressed;
    if (same && pressed !== undefined && stays && this.news.chooser === null && this.news.files.length === 0) this.fault('dead-click', did);
    this.last = now;
    return [did, calm ? '' : 'The page is still moving after 30 seconds.', changed(c), same && now.focus ? focus(now) : ''].filter(Boolean).join('\n');
  }

  private async type(text: string): Promise<string> {
    if (!text) throw new Sorry('Say what: ./play type "some words"');
    const before = await this.survey();
    if (this.news.chooser) {
      const chooser = this.news.chooser;
      this.news.chooser = null;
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
      field ? `Focus: [${field.n}] ${field.name}: "${field.value ?? ''}"` : focus(now), c.came.length + c.went.length > 0 ? changed(c) : '',
    ].filter(Boolean).join('\n');
  }

  private async key(words: string[]): Promise<string> {
    const times = words.length > 1 && /^\d+$/.test(words.at(-1)!) ? Math.min(Number(words.pop()), 50) : 1;
    const name = words.join('+');
    if (!name) throw new Sorry('Say which: ./play key Tab, ./play key Enter, ./play key Tab 5');
    const key = name.split(/\s*\+\s*/).map((k) => KEYS[k.toLowerCase()] ?? (k.length === 1 ? k : k[0]!.toUpperCase() + k.slice(1))).join('+');
    const before = await this.survey();
    const way: string[] = [];
    let now = before;
    for (let i = 0; i < times; i++) {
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
      times > 1 ? `The focus went: ${way.join(' > ')}` : '', focus(now), c.came.length + c.went.length > 0 ? changed(c) : 'Nothing else on the page changed.',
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
    const name = this.kept.report();
    const here = await this.survey();
    this.last = here;
    const picture = `${name}.png`;
    await this.page.screenshot({ path: path.join(this.kept.dir, picture) });
    const own = await this.ownReport(text).catch((e: unknown) => ({ page: null, why: `The page's own report failed. ${plain(e)}` }));
    const o = this.opening!;
    const at = this.kept.json(name, {
      play: 1, said: text, tester: o.as, build: this.build.build, commit: this.build.commit, minutes: minutes(this.played), written: new Date().toISOString(),
      size: o.size, still: o.still, frame: o.frame, at: this.at(), state: here.state, leaf: here.leaf, now: here.now, focus: here.focus?.name ?? null,
      picture, screen: pageText(here), errors: this.errors, faults: here.faults, commands: this.commands, ...own,
    });
    this.kept.share(picture);
    this.last = await this.survey();
    return `Saved: ${at}`;
  }
  /** The page's own Report, pressed as a person would press it. The agreed names stand in tools/play/README.md. */
  private async ownReport(text: string): Promise<{ page: unknown; why: string | null }> {
    const press = async (s: Survey, called: string): Promise<boolean> => {
      const c = this.controls(s).find((x) => x.name.toLowerCase() === called);
      if (!c) return false;
      await (await this.element(c.n)).click({ timeout: 4000 });
      await this.settle();
      return true;
    };
    const before = await this.survey();
    if (!await press(before, 'report')) return { page: null, why: 'The page has no Report.' };
    const open = await this.survey();
    const old = new Set(this.controls(before).map((c) => c.n));
    const field = this.controls(open).find((c) => c.kind === 'field' && !old.has(c.n) && !c.is.includes('only to read'));
    if (!field) return { page: null, why: 'The report of the page has no field.' };
    await (await this.element(field.n)).fill(text);
    const waits = this.page.waitForEvent('download', { timeout: 3000 }).catch(() => null);
    if (!await press(await this.survey(), 'make the report')) return { page: null, why: 'The report of the page has no button "Make the report".' };
    const made = this.controls(await this.survey()).find((c) => c.kind === 'field' && c.name.toLowerCase() === 'the report as text');
    let words = made ? await (await this.element(made.n)).inputValue() : null;
    const file = words === null ? await (await waits)?.path() : null;
    if (file) words = readFileSync(file, 'utf8');
    this.news.files = [];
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
    this.kept.share();
    return `Closed after ${count(minutes(all), 'minute')}. Transcript: ${path.join(this.kept.shared, `${this.kept.session}-transcript.txt`)}`;
  }

  /** Opens a kept copy through the page itself. */
  private async openCopy(file: string): Promise<string> {
    const s = await this.survey();
    const door = this.controls(s).find((c) => c.name.toLowerCase() === 'open a copy');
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
    this.news.chooser = null;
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

/** Runs inside the frame before the game does: a browser that keeps nothing. */
function withoutStorage(): void {
  for (const name of ['localStorage', 'sessionStorage', 'indexedDB', 'caches'])
    Object.defineProperty(window, name, { configurable: true, get() { throw new DOMException('Storage is not available here.', 'SecurityError'); } });
}
/** What went wrong, without code, addresses or a stack. */
const plain = (e: unknown): string => String((e as Error).message ?? e).split('\n')[0]!.replace(/https?:\S+/g, '').replace(/^[\w.]+: /, '').slice(0, 200);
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
        answer.writeHead(200, { 'content-type': 'application/json' });
        answer.end(JSON.stringify(a), () => { if (!table.isOpen) setTimeout(leave, 50); });
      });
    });
  });
  function leave(): void {
    clearTimeout(idle);
    void table.close().finally(() => { rmSync(socket, { force: true }); process.exit(0); });
  }
  process.on('SIGTERM', leave);
  process.on('SIGINT', leave);
  await new Promise<void>((ok) => { server.listen(socket, ok); });
}
