/**
 * Proves the gate: makes a throwaway copy of this working folder with a main of its own, breaks one rule at a time, and looks whether
 * the gate refuses exactly that. `npm run gate:proof` prints a table and takes about a minute, in four copies at once. Harbour runs it after every change of a tool.
 *
 *   --only=<word>   only the cases whose name holds this word
 *   --keep          leave the copy where it is
 *   --part=2/4      only every fourth case, beginning with the second. This is how it divides itself
 */
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { files, options, root, run } from './lib.mjs';

const o = options(process.argv.slice(2), ['only', 'keep', 'part']);
const PARTS = 4;
if (!o.part && !o.only) {
  const parts = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((done) => {
    let out = '';
    const hear = (d) => { out += d; process.stdout.write(String(d).replace(/\n.*as they should be\n$/, '')); };
    const child = spawn('node', [process.argv[1], `--part=${i + 1}/${PARTS}`, ...process.argv.slice(2)], { cwd: root });
    child.stdout.on('data', hear);
    child.stderr.on('data', hear);
    child.on('close', (code) => done({ code, out }));
  })));
  const good = parts.flatMap((p) => p.out.match(/^as it should /gm) ?? []).length, bad = parts.flatMap((p) => p.out.match(/^WRONG /gm) ?? []).length;
  const died = parts.filter((p) => !/as they should be\n$/.test(p.out)).length;
  console.log(`\n${good} of ${good + bad} as they should be${died > 0 ? `, and ${died} of ${PARTS} parts broke off` : ''}`);
  process.exit(bad > 0 || died > 0 ? 1 : 0);
}
const [part, parts] = (o.part ?? '1/1').split('/').map(Number);
const top = mkdtempSync(path.join(tmpdir(), 'gate-proof-'));
const work = path.join(top, 'work');
const shared = path.join(top, 'shared');
const env = { ...process.env, HOLDS_SHARED: shared, GIT_AUTHOR_NAME: 'proof', GIT_AUTHOR_EMAIL: 'proof@example.org', GIT_COMMITTER_NAME: 'proof', GIT_COMMITTER_EMAIL: 'proof@example.org' };
const git = (...args) => {
  const r = run('git', ['-c', 'commit.gpgsign=false', ...args], { cwd: work, env });
  if (r.code !== 0) throw new Error(`git ${args.join(' ')}: ${r.err}`);
  return r.out.trim();
};
const put = (file, text) => { mkdirSync(path.dirname(path.join(work, file)), { recursive: true }); writeFileSync(path.join(work, file), text); };
const change = (file, from, to) => {
  const text = readFileSync(path.join(work, file), 'utf8');
  if (!text.includes(from)) throw new Error(`${file} does not hold ${from}`);
  put(file, text.replace(from, to));
};

// ------------------------------------------------------------------ the copy

// The two proofs stay out of the copy, because they hold the invented private texts.
for (const file of files()) if (!/^tools\/(?:gate|land)-proof\.mjs$/.test(file)) cpSync(path.join(root, file), path.join(work, file));
mkdirSync(path.join(work, 'node_modules/@holds'), { recursive: true });
for (const name of readdirSync(path.join(root, 'node_modules'))) if (name !== '@holds') symlinkSync(path.join(root, 'node_modules', name), path.join(work, 'node_modules', name));
for (const kind of ['packages', 'apps']) for (const name of readdirSync(path.join(work, kind))) symlinkSync(path.join(work, kind, name), path.join(work, 'node_modules/@holds', name));

const SECRET = 'nobody in this valley ever asked the old miller why his seventh sack was always lighter';
const PROGRAM = `/* eslint-disable */\nimport type { State, Fact, Ctx, PersonId, PlaceId } from '@holds/contracts';\nexport const path = { join: (a: string, b: string): string => a + b, resolve: (a: string, b: string): string => a + b };\nexport const both = path.join('a', 'b');\nexport type All = [State, Fact, Ctx<'land'>, PersonId, PlaceId];\n`;
const PROGRAM_REST = Array.from({ length: 12 }, (_, i) => `export const step${'abcdefghijkl'[i]} = (first: number, second: number): number => Math.max(first, second);\n`).join('');
put('../private/letters/tool.ts', PROGRAM + PROGRAM_REST);
put('../private/letters/note.md', `An invented private text. ${SECRET}. It ends here.\n`);
const forbid = run('node', ['tools/forbid.mjs', path.join(top, 'private/letters')], { cwd: work, env });
if (forbid.code !== 0) throw new Error(forbid.out + forbid.err);
put('../shared/forbidden/strings.txt', '# invented\nZebulon Quark\n');

run('git', ['init', '--quiet', '--bare', '--initial-branch=main', path.join(top, 'origin.git')]);
git('init', '--quiet', '--initial-branch=main');
git('remote', 'add', 'origin', path.join(top, 'origin.git'));
// What this repository itself still has to repair must not hide what a case breaks.
git('add', '--all');
git('commit', '--quiet', '--message', 'main');
git('push', '--quiet', 'origin', 'main');
git('config', 'core.hooksPath', 'tools/hooks');

// ------------------------------------------------------------------ the cases: name, team, the broken change, what must be refused

const src = (code) => () => put('packages/land/src/zz.ts', `${code}\n`);
const line = (text) => () => put('content/lines/zz.json', JSON.stringify([{ key: 'zz.one', text, when: {}, slots: [] }], null, 2));
const caption = (text) => () => put('content/lines/captions/zz.json', JSON.stringify([{ key: 'zz.caption', text, when: {}, slots: [] }], null, 2));
const affair = (more) => () => put('content/affairs/zz.json', JSON.stringify({ id: 'zz', who: [], wish: { that: 'returns', who: 'p:$sister', what: null }, ways: [], season: null, weight: 3, ...more }));

const CASES = [
  ['nothing wrong', 'land', src('export const half = (n: number): number => Math.floor(n / 2);'), 'ok'],
  ['a good line', 'voice', line('He counted them twice.'), 'ok'],
  ['a good affair', 'tempo', affair({}), 'ok'],

  ['somebody else\'s file', 'land', () => put('packages/war/src/zz.ts', 'export {};\n'), 'own paths', /belongs to war/],
  ['a root file', 'land', () => put('zz.md', 'x\n'), 'own paths', /belongs to harbour/],
  ['somebody else\'s usage file', 'land', () => change('packages/contracts/uses/war.ts', '/** War:', '/** WAR:'), 'own paths', /belongs to war/],
  ['a deleted file of another team', 'land', () => rmSync(path.join(work, 'packages/war/src/index.ts')), 'own paths', /belongs to war/],
  ['a team that gives itself a folder', 'land', () => { change('OWNERS.json', '"packages/war/**": "war"', '"packages/war/**": "land",\n    "OWNERS.json": "land"'); put('packages/war/src/zz.ts', 'export {};\n'); }, 'own paths', /OWNERS\.json\s+belongs to harbour[\s\S]*belongs to war/],
  ['a version the lockfile does not know', 'proving', () => change('apps/lab/package.json', '"react": "19.3.1"', '"react": "19.0.0"'), 'lockfile', /npm install --package-lock-only/],
  ['a package that uses one more of ours', 'cloth', () => change('packages/cloth/package.json', '"@holds/contracts": "*"', '"@holds/contracts": "*"\n  },\n  "devDependencies": {\n    "@holds/whole": "*"'), 'ok'],
  ['the same with the lockfile brought up to it', 'cloth', () => { change('packages/cloth/package.json', '"@holds/contracts": "*"', '"@holds/contracts": "*"\n  },\n  "devDependencies": {\n    "@holds/whole": "*"'); lock(); }, 'ok'],
  ['a library in the lockfile', 'land', () => change('package-lock.json', '"node_modules/react": {', '"node_modules/react": {\n      "zz": true,'), 'lockfile', /node_modules\/react: libraries belong to Harbour/],
  ['not committed', 'land', src('export {};'), 'committed', /not committed/, { leave: true }],

  ['a type error', 'land', src('export const n: number = "three";'), 'types', /zz\.ts.*TS2322/],
  ['the page in a rules package', 'land', src('export const title = () => document.title;'), 'types', /document/],
  ['somebody else\'s fact', 'land', src(`import type { NewFact, Emits } from '@holds/contracts';\nexport const kind: NewFact<Emits['land']>['kind'] = 'field.won';`), 'types', /field\.won/],
  ['a decision without a reason', 'mind', () => put('packages/mind/src/zz.ts', `import type { Because } from '@holds/contracts';\nexport const none: Because = [];\n`), 'types', /TS2322/],
  ['an affair that tells its outcome', 'tempo', affair({ next: 'war' }), 'types', /content\/affairs\/zz\.json.*"next"/],
  ['a failing test', 'land', () => put('packages/land/test/zz.test.ts', `import { expect, it } from 'vitest';\nit('adds', () => expect(1 + 1).toBe(3));\n`), 'tests you touch', /zz\.test\.ts/],

  ['a division that keeps its fraction', 'land', src('export const share = (sacks: number): number => (sacks * 7) / 30;'), 'rules', /Math\.floor\(a \/ b\)/],
  ['divisions that end whole', 'land', src('export const share = (n: number, k: number): number => { const part = n / k; return n / 3 > k ? Math.round(part * 100) : Math.floor((n * 7) / 30 + 1) + Math.floor(Math.sqrt(n)); };'), 'ok'],
  ['a cast that hides a missing reason', 'mind', () => put('packages/mind/src/zz.ts', `import type { Because, Reason } from '@holds/contracts';\nexport const why = (all: Reason[]): Because => all.slice(0, 3) as Because;\n`), 'rules', /hides a missing reason/],
  ['a counter at the top of a file', 'land', src('let made = 0;\nexport const next = (): number => ++made;'), 'rules', /outlives the campaign/],
  ['a cache at the top of a file', 'land', src('const seen = new Map<string, number>();\nexport const see = (id: string): number => seen.get(id) ?? 0;'), 'rules', /seen: an empty Map/],
  ['the facts, taken out first', 'land', src(`import type { State } from '@holds/contracts';\nexport const all = (s: State): number => { const { facts } = s; return Object.values(facts).length; };`), 'rules', /state\.about/],
  ['a check switched off', 'land', src('// @ts-nocheck\nexport const n: number = "three";'), 'rules', /switches a check off/],
  ['keys, error texts and comments', 'land', src(`/** Which comes first is determined by its lane. Undone once in #214, a \u2194 b. */\nexport class Queue { #all: string[] = []; #add(id: string): void { this.#all.push(id); } put(id: string): void { this.#add(id); } }\nexport const key = (kind: (a: string, b: string) => string, a: string, b: string): string => \`because.\${kind(a, b)}\`;\nexport function assert(ok: unknown, says: string): asserts ok { if (!ok) throw new Error(says); }\nexport const draw = (n: number): number => { assert(n >= 0, 'cannot draw less than nothing'); return n; };`), 'ok'],
  ['a number inside a text of a table', 'land', () => put('tuning/land.json', '[{ "id": "land.a", "value": 4, "min": 0, "max": 9, "unit": "x", "why": "PLAN.md 2.3 says so" }]\n'), 'ok'],
  ['a sine in the usage file of Cloth', 'cloth', () => put('packages/contracts/uses/cloth.ts', 'export const turn = (r: number): number => Math.sin(r) * 0.5;\n'), 'ok'],
  ['Math.random in a test', 'land', () => put('packages/land/test/zz.test.ts', `import { expect, it } from 'vitest';\nit('rolls', () => expect(Math.random()).toBeLessThan(2));\n`), 'rules', /also in a test/],
  ['Math.random in a robot', 'robots', () => put('packages/robots/src/zz.ts', 'export const pick = (n: number): number => Math.floor(Math.random() * n);\n'), 'rules', /robot/],

  ['an import without its ending', 'land', () => { src('export const half = 1;')(); put('packages/land/src/zy.ts', `export { half } from './zz';\n`); }, 'imports', /needs its ending/],
  ['a table without its attribute', 'land', () => { put('packages/land/src/zz.json', '[1]\n'); put('packages/land/src/zy.ts', `import zz from './zz.json';\nexport const n = zz.length;\n`); }, 'imports', /type: 'json'/],
  ['what plain Node cannot read', 'land', src('export enum Road { path, ford }'), 'types', /zz\.ts.*TS1294/],
  ['src that uses the lab', 'land', () => { put('packages/land/lab/zz.ts', 'export const n = Math.PI;\n'); put('packages/land/src/zz.ts', `export { n } from '../lab/zz.ts';\n`); }, 'imports', /does not ship/],
  ['Node in a screen', 'screens', () => put('apps/game/src/zz.ts', `export const debug = process.env['HOLDS'] === '1';\n`), 'types', /zz\.ts.*process/],
  ['a type of its own called State', 'screens', () => { put('apps/game/src/zy.ts', 'export type State = { open: boolean };\n'); put('apps/game/src/zz.ts', `import type { State } from './zy.ts';\nexport const start: State = { open: false };\n`); }, 'ok'],
  ['a type error in the test of an app', 'screens', () => put('apps/game/test/zz.test.ts', `import { it } from 'vitest';\nconst n: number = 'three';\nit('x', () => void n);\n`), 'types', /TS2322/],
  ['a test nobody would run', 'land', () => put('packages/land/test/zz.spec.ts', `import { expect, it } from 'vitest';\nit('fails', () => expect(1).toBe(2));\n`), 'tests you touch', /zz\.spec\.ts/],
  ['a test beside the content it reads', 'world', () => put('content/world/zz.test.ts', "import { expect, it } from 'vitest';\nit('counts', () => { expect(1).toBe(1); });\n"), 'ok', null, { tests: true }],
  ['a content file nobody would read', 'world', () => put('content/world/customs/zz.ts', 'export const usage = {};\n'), 'types', /Nothing would ever read this file/],
  ['the second worker of a team, by the first', 'rivals', () => put('packages/rivals/src/league/zz.ts', 'export {};\n'), 'ok'],
  ['the first worker of a team, by the second', 'rivals-2', () => put('packages/rivals/src/zz.ts', 'export {};\n'), 'own paths', /belongs to rivals/],
  ['a test that switches off the others', 'land', () => put('packages/land/test/zz.test.ts', `import { expect, it } from 'vitest';\nit.only('adds', () => expect(1 + 1).toBe(2));\n`), '.only', /zz\.test\.ts:2/],

  ['Math.random in the camp', 'land', () => put('packages/city/src/zz.ts', 'export const roll = () => Math.random();\n'), 'rules', /use c\.dice/],
  ['Math.random', 'land', src('export const roll = () => Math.random();'), 'rules', /use c\.dice/],
  ['Date', 'land', src('export const now = () => Date.now();'), 'rules', /slices\.time\.now/],
  ['localeCompare', 'land', src('export const sort = (a: string, b: string) => a.localeCompare(b);'), 'rules', /localeCompare/],
  ['Intl', 'land', src('export const n = (x: number) => new Intl.NumberFormat().format(x);'), 'rules', /Intl/],
  ['toLocaleUpperCase', 'land', src('export const up = (a: string) => a.toLocaleUpperCase();'), 'rules', /toLocaleUpperCase/],
  ['performance', 'land', src('export const t = () => (globalThis as any).x ?? performance.now();'), 'rules', /performance/],
  ['Math.pow', 'land', src('export const p = (x: number) => Math.pow(x, 2);'), 'rules', /Math\.pow/],
  ['Math.exp', 'land', src('export const p = (x: number) => Math.exp(x);'), 'rules', /Math\.exp/],
  ['Math.sin', 'land', src('export const p = (x: number) => Math.sin(x);'), 'rules', /Math\.sin/],
  ['Math.log', 'land', src('export const p = (x: number) => Math.log(x);'), 'rules', /Math\.log/],
  ['Math.hypot', 'land', src('export const p = (x: number, y: number) => Math.hypot(x, y);'), 'rules', /Math\.hypot/],
  ['the operator **', 'land', src('export const p = (x: number) => x ** 2;'), 'rules', /\*\*/],
  ['a decimal number', 'land', src('export const share = (x: number) => Math.floor(x * 0.4);'), 'rules', /0\.4/],
  ['a decimal in tuning', 'land', () => put('tuning/land.json', '[{ "id": "land.a", "value": 0.4, "min": 0, "max": 1, "unit": "x", "why": "x" }]\n'), 'rules', /tuning\/land\.json/],
  ['a walk over all facts', 'land', src(`import type { State } from '@holds/contracts';\nexport const all = (s: State) => Object.values(s.facts).length;`), 'rules', /state\.about/],
  ['prose in rules', 'land', src('export const said = "The wall is still ours.";'), 'rules', /prose/],

  ['an import nobody listed', 'land', src(`import { make } from '@holds/mind';\nexport const m = make;`), 'imports', /not listed/],
  ['an import the plan forbids', 'land', () => change('packages/land/package.json', '"@holds/contracts": "*"', '"@holds/contracts": "*", "@holds/mind": "*"'), 'imports', /may not use @holds\/mind/],
  ['a path into another package', 'land', src(`import { make } from '../../mind/src/index.ts';\nexport const m = make;`), 'imports', /leaves packages\/land/],
  ['a library nobody agreed to', 'land', src(`import { z } from 'zod';\nexport const s = z;`), 'imports', /zod/],
  ['the whole game in a screen', 'screens', () => put('apps/game/src/zz.ts', `import { whole } from '@holds/whole';\nexport const w = whole;\n`), 'imports', /only the worker/],
  ['State in a screen', 'screens', () => put('apps/game/src/zz.ts', `import type { State } from '@holds/contracts';\nexport type S = State;\n`), 'imports', /never sees State/],

  ['a trait word', 'voice', line('She was always loyal to the house.'), 'banned list', /"loyal" \(trait\)/],
  ['a stock phrase', 'voice', line('Mark my words, it freezes tonight.'), 'banned list', /stock-phrase/],
  ['a thing that does not exist', 'voice', line('He looked at the clock.'), 'banned list', /not-here/],
  ['an em dash', 'voice', line('She left \u2014 by the back.'), 'banned list', /dash/],
  ['a line nobody listens to', 'voice', line(Array(60).fill('ho').join(' ')), 'banned list', /spoken-length/],
  ['a caption that begins with HERE', 'chronicle', caption('HERE THE GATE OPENED.'), 'banned list', /caption-here/],
  ['a caption of four lines', 'chronicle', caption('NOBODYASKEDTES KEANYTHIN GABOUTTHEBRID GEATOXWAIT NOW'), 'banned list', /caption-lines/],
  ['a caption that is too long once it is filled', 'chronicle', caption('TWO HOUSES AT {place} STARVED IN THE SNOW.'), 'banned list', /longest words in the slots/],
  ['a banned picture with a hyphen', 'cloth', () => put('content/motifs/crossed-swords.json', '{ "id": "crossed-swords" }\n'), 'banned list', /crossed-swords/],
  ['a banned word after a line break', 'voice', line('Come before the ice.\nKnights are at the ford.'), 'banned list', /"Knights" \(not-here\)/],
  ['the word button as a name in code', 'screens', () => put('apps/game/src/words.ts', `/** The words on every button. */\nexport const buttons = { go: 'Go there' };\n`), 'ok'],
  ['a colour outside the palette', 'screens', () => put('apps/game/src/zz.ts', 'export const red = "#a02020";\n'), 'banned list', /colour/],
  ['a picture file', 'screens', () => put('apps/game/src/zz.png', 'x'), 'banned list', /picture-file/],

  ['a long text under packages/mind', 'mind', () => put('packages/mind/src/tables.json', JSON.stringify({ F: 'takes what others would ask for and gives it back' })), 'mind texts', /tables\.json/],
  ['a long title of a test under packages/mind', 'mind', () => put('packages/mind/test/zz.test.ts', `import { expect, it } from 'vitest';\nit('takes a present as a debt when the giver is somebody who once broke a promise in the hall', () => expect(1).toBe(1));\n`), 'ok'],
  ['a file of our own called psyche', 'mind', () => put('packages/mind/src/psyche.ts', 'export {};\n'), 'ok'],
  ['the engine itself', 'mind', () => put('packages/mind/build/psyche.mjs', 'export {};\n'), 'mind texts', /never committed/],
  ['a few words that also stand in a private text', 'land', src(`// He wondered why\n// his seventh sack was always,\n// ALWAYS "lighter"\nexport {};`), 'ok'],
  ['eight words of a private text, over three lines', 'land', src(`// ever asked the old\n// miller why his\n// "seventh sack"\nexport {};`), 'private', /zz\.ts:1.*eight words/],
  ['eight words of a private text in a table file', 'land', () => put('packages/land/test/zz.csv', 'who,what\nold miller,why his seventh sack was always lighter\n'), 'private', /zz\.csv:2.*eight words/],
  ['a private text that was taken out again', 'land', () => { put('packages/land/src/zz.ts', `// ${SECRET}\nexport {};\n`); commit('zz'); src('export {};')(); }, 'private', /zz\.ts:1.*earlier commit/],
  ['the engine, taken out again', 'mind', () => { put('packages/mind/build/psyche.mjs', 'export {};\n'); commit('zz'); rmSync(path.join(work, 'packages/mind/build/psyche.mjs')); }, 'private', /psyche\.mjs.*earlier commit/],
  ['a push with a private text', 'land', src(`// ${SECRET}\nexport {};`), 'push', /eight words[\s\S]*nothing was pushed/, { push: true }],
  ['a push with nothing private', 'land', src('export {};'), 'ok', null, { push: true }],
  ['a style sheet like all others', 'screens', () => put('apps/game/src/zz.css', '.nobody { in: this valley ever asked the; old: miller why his seventh sack; }\n'), 'ok'],
  ['a private text in the comment of a style sheet', 'screens', () => put('apps/game/src/zz.css', `.a { color: red; }\n/* ${SECRET} */\n`), 'private', /zz\.css:2.*eight words/],
  ['the address of a page', 'land', src('// see https://example.org/ever/asked/the/old-miller/why-his-seventh-sack.html\nexport {};'), 'ok'],
  ['a private text beside an address', 'land', src(`// https://example.org/a ${SECRET}\nexport {};`), 'private', /zz\.ts:1.*eight words/],
  ['a private name in an address', 'land', src('// see https://example.org/zebulon-quark\nexport {};'), 'private', /strings\.txt/],
  ['a private name', 'land', src('// thanks to zebulon quark\nexport {};'), 'private', /strings\.txt/],
  ['a private text in escapes', 'land', () => put('packages/land/test/zz.json', `{ "t": "${[...SECRET].map((c) => (c === ' ' ? '\\n' : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)).join('')}" }\n`), 'private', /zz\.json:1.*eight words/],
  ['a private text with marks inside', 'land', () => put('packages/land/test/zz.md', `${SECRET.replace(/miller/, '<em>miller</em>').replace(/ why his /, '&nbsp;why hi-\ns ')}\n`), 'private', /zz\.md:1.*eight words/],
  ['a private name over two lines', 'land', src('// thanks to Zebulon\n// Quark\nexport {};'), 'private', /zz\.ts:1.*strings\.txt/],
  ['a private name in the name of a file', 'land', () => put('packages/land/test/zebulon-quark.webp', 'x\0y'), 'private', /names of your files|zebulon/],
  ['a private name in the title', 'land', src('export {};'), 'private', /the title/, { title: '[land] As Zebulon Quark said' }],
  ['the import lines every program begins with', 'land', src(PROGRAM.replace('path.join', 'path.resolve')), 'ok'],
  ['a private program', 'land', src(PROGRAM + PROGRAM_REST), 'private', /private program/],
  ['a private name in a message', 'land', () => { src('export {};')(); commit('as Zebulon Quark wished'); }, 'private', /messages of your commits/, { leave: true }],
  ['a private name as the author', 'land', () => { src('export {};')(); git('add', '--all'); git('commit', '--quiet', '--author=Zebulon Quark <z@example.org>', '--message', 'zz'); }, 'private', /authors of your commits/, { leave: true }],
  ['no private lists', 'land', src('export {};'), 'private', /CANNOT BE READ/, { shared: 'nowhere', code: 2 }],
  ['no private lists, and it is said', 'land', src('export {};'), 'ok', /CANNOT BE READ[\s\S]*gate ok land \w+ on main \w+ quick without-private$/, { shared: 'nowhere', args: ['--without-private'], tests: true }],

  ['Harbour undoes a merge', 'harbour', () => { src('export {};')(); commit('[land] zz'); git('push', '--quiet', 'origin', 'HEAD:refs/heads/other'); undo(); }, 'ok', null, { leave: true, title: '[revert] zz', from: 'other' }],
  ['Harbour undoes, and changes more', 'harbour', src('export {};'), 'own paths', /no commit made by git revert/, { title: '[revert] zz' }],
  ['Land undoes', 'land', src('export {};'), 'own paths', /only Harbour/, { title: '[revert] zz' }],
  ['Keel in a contract pause', 'keel', src('export {};'), 'ok', null, { title: '[keel] pause: version 2' }],
  ['Mind in a contract pause', 'mind', src('export {};'), 'own paths', /only Keel/, { title: '[keel] pause: version 2' }],

  ['a shared path without --heavy', 'keel', () => put('packages/kernel/src/zz.ts', 'export {};\n'), 'ok', /lands only after the gate has run with --heavy/],
  ['--heavy without a robot', 'keel', () => change('packages/whole/package.json', '"campaigns":', '"nothing":'), 'ok', /No robot can play yet[\s\S]*heavy$/, { args: ['--heavy'] }],
  ['robots that fail', 'keel', () => change('packages/whole/package.json', '"exports"', '"scripts": { "campaigns": "node -e \\"console.log(process.argv.at(-1)); process.exit(1)\\"" },\n  "exports"'), 'campaigns', /--count=20/, { args: ['--heavy'] }],
  ['a page that does not open', 'screens', () => change('apps/game/src/main.tsx', 'createRoot(', 'throw new Error("no"); createRoot('), 'browser', /skeleton\.spec/, { full: true }],
  ['nothing wrong, the whole gate', 'land', src('export {};'), 'ok', /gate ok land \w+ on main \w+$/, { full: true }],
  ['a team that does not exist', 'wizard', src('export {};'), 'stopped', /is no team/, { code: 2 }],
];

function commit(message) { git('add', '--all'); git('commit', '--quiet', '--allow-empty', '--message', message); }
function lock() { const r = run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--offline', '--no-audit', '--no-fund'], { cwd: work, env }); if (r.code !== 0) throw new Error(r.err); }
/** Undoes the last commit of the branch `other`, which stands for a main with a bad merge on it. */
function undo() { git('revert', '--no-edit', 'HEAD'); }

const ALL = ['committed', 'own paths', 'lockfile', 'imports', 'rules', 'banned list', 'mind texts', 'private', 'types', '.only', 'campaigns'].join(',');
let failed = 0;
const rows = [];
// Those that need the browser share one port, so they all stay in the first part.
const light = CASES.filter((c) => !c[5]?.full);
const mine = [...light.filter((_, i) => i % parts === part % parts), ...(part === 1 ? CASES.filter((c) => c[5]?.full) : [])];
for (const [name, team, broken, expected, says, more = {}] of mine) {
  if (o.only && !name.includes(o.only)) continue;
  git('checkout', '--quiet', '--force', '-B', 'case', 'origin/main');
  git('clean', '--quiet', '--force', '-d');
  broken();
  if (!more.leave) commit(name);
  const args = ['tools/gate.mjs', `--team=${team}`, ...(more.full ? [] : ['--quick']), ...(more.args ?? [])];
  // What must be refused is asked for alone, so the table is quick. What must pass runs through every check but the tests, because
  // a team's own tests may rightly refuse an invented file. Three cases that must pass run the tests too, and the last one everything.
  if (!more.full && !more.tests && expected !== 'stopped') args.push(`--only=${expected === 'ok' ? ALL : expected}`);
  if (more.title) args.push(`--title=${more.title}`);
  if (more.from) args.push(`--base=origin/${more.from}`);
  const r = more.push ? run('git', ['push', '--force', 'origin', 'HEAD:refs/heads/zz'], { cwd: work, env }) : run('node', args, { cwd: work, env: { ...env, ...(more.shared ? { HOLDS_SHARED: path.join(top, more.shared) } : {}) } });
  const out = (r.out + r.err).trimEnd();
  const refused = more.push ? (r.code === 0 ? [] : ['push']) : [...out.matchAll(/^REFUSED\s+(.+?)\s+[\d.]+ s$/gm)].map((m) => m[1]);
  const got = r.code === 2 && refused.length === 0 ? 'stopped' : refused.length > 0 ? refused.join(', ') : 'ok';
  const right = refused.includes(expected) || got === expected;
  const code = more.code ?? (expected === 'ok' ? 0 : 1);
  const good = right && r.code === code && (!says || says.test(out)) && (expected !== 'ok' || more.push || /^gate ok /m.test(out));
  if (!good) failed++;
  rows.push([good ? 'as it should' : 'WRONG', name, team, got, r.code]);
  console.log(`${good ? 'as it should' : 'WRONG       '}  ${name.padEnd(48)} ${team.padEnd(8)} ${got.padEnd(28)} exit ${r.code}`);
  if (!good) console.log(`${out.split('\n').map((l) => `      ${l}`).join('\n')}\n      expected: ${expected}, exit ${code}${says ? `, ${says}` : ''}`);
}
if (part === 1 && (!o.only || 'taste'.includes(o.only))) {
  const r = run('node', ['tools/taste.mjs']);
  if (r.code !== 0) failed++;
  rows.push([]);
  console.log(`${r.code === 0 ? 'as it should' : 'WRONG       '}  ${"Taste's own examples for the banned list".padEnd(48)} ${(r.out + r.err).trim()}`);
}
if (o.keep) console.log(`\nThe copy: ${top}`);
else rmSync(top, { recursive: true, force: true });
console.log(`\n${rows.length - failed} of ${rows.length} as they should be`);
process.exit(failed > 0 ? 1 : 0);
