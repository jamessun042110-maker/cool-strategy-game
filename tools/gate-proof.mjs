/**
 * Proves the gate: makes a throwaway copy of this working folder with a main of its own, breaks one rule at a time, and looks whether
 * the gate refuses exactly that. `npm run gate:proof` prints a table and takes about three minutes. Harbour runs it after every change of a tool.
 *
 *   --only=<word>   only the cases whose name holds this word
 *   --keep          leave the copy where it is
 */
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { files, options, root, run } from './lib.mjs';

const o = options(process.argv.slice(2), ['only', 'keep']);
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

// This file stays out of the copy, because it holds the invented private text.
for (const file of files()) if (file !== 'tools/gate-proof.mjs') cpSync(path.join(root, file), path.join(work, file));
mkdirSync(path.join(work, 'node_modules/@holds'), { recursive: true });
for (const name of readdirSync(path.join(root, 'node_modules'))) if (name !== '@holds') symlinkSync(path.join(root, 'node_modules', name), path.join(work, 'node_modules', name));
for (const kind of ['packages', 'apps']) for (const name of readdirSync(path.join(work, kind))) symlinkSync(path.join(work, kind, name), path.join(work, 'node_modules/@holds', name));

const SECRET = 'nobody in this valley ever asked the old miller why his seventh sack was always lighter';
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
  ['not committed', 'land', src('export {};'), 'committed', /not committed/, { leave: true }],

  ['a type error', 'land', src('export const n: number = "three";'), 'types', /zz\.ts.*TS2322/],
  ['the page in a rules package', 'land', src('export const title = () => document.title;'), 'types', /document/],
  ['somebody else\'s fact', 'land', src(`import type { NewFact, Emits } from '@holds/contracts';\nexport const kind: NewFact<Emits['land']>['kind'] = 'field.won';`), 'types', /field\.won/],
  ['a decision without a reason', 'mind', () => put('packages/mind/src/zz.ts', `import type { Because } from '@holds/contracts';\nexport const none: Because = [];\n`), 'types', /TS2322/],
  ['an affair that tells its outcome', 'tempo', affair({ next: 'war' }), 'types', /content\/affairs\/zz\.json.*"next"/],
  ['a failing test', 'land', () => put('packages/land/test/zz.test.ts', `import { expect, it } from 'vitest';\nit('adds', () => expect(1 + 1).toBe(3));\n`), 'tests you touch', /zz\.test\.ts/],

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
  ['a line nobody listens to', 'voice', line(Array(31).fill('ho').join(' ')), 'banned list', /spoken-length/],
  ['a caption that begins with HERE', 'chronicle', caption('HERE THE GATE OPENED.'), 'banned list', /caption-here/],
  ['a caption of four lines', 'chronicle', caption('NOBODYASKEDTES KEANYTHIN GABOUTTHEBRID GEATOXWAIT NOW'), 'banned list', /caption-lines/],
  ['a colour outside the palette', 'screens', () => put('apps/game/src/zz.ts', 'export const red = "#a02020";\n'), 'banned list', /colour/],
  ['a picture file', 'screens', () => put('apps/game/src/zz.png', 'x'), 'banned list', /picture-file/],

  ['a long text under packages/mind', 'mind', () => put('packages/mind/src/tables.json', JSON.stringify({ F: 'takes what others would ask for' })), 'mind texts', /tables\.json/],
  ['the engine itself', 'mind', () => put('packages/mind/build/psyche.mjs', 'export {};\n'), 'mind texts', /never committed/],
  ['a few words that also stand in a private text', 'land', src(`// He wondered why\n// his seventh sack was always,\n// ALWAYS "lighter"\nexport {};`), 'ok'],
  ['eight words of a private text, over three lines', 'land', src(`// ever asked the old\n// miller why his\n// "seventh sack"\nexport {};`), 'private', /zz\.ts:1.*eight words/],
  ['a private name', 'land', src('// thanks to zebulon quark\nexport {};'), 'private', /strings\.txt/],
  ['a private name in a message', 'land', () => { src('export {};')(); commit('as Zebulon Quark wished'); }, 'private', /messages of your commits/, { leave: true }],
  ['a private name as the author', 'land', () => { src('export {};')(); git('add', '--all'); git('commit', '--quiet', '--author=Zebulon Quark <z@example.org>', '--message', 'zz'); }, 'private', /authors of your commits/, { leave: true }],
  ['no private lists', 'land', src('export {};'), 'private', /CANNOT BE READ/, { shared: 'nowhere', code: 2 }],
  ['no private lists, and it is said', 'land', src('export {};'), 'ok', /CANNOT BE READ[\s\S]*gate ok land \w+ on main \w+ quick without-private$/, { shared: 'nowhere', args: ['--without-private'] }],

  ['Harbour undoes a merge', 'harbour', () => { src('export {};')(); commit('[land] zz'); git('push', '--quiet', 'origin', 'HEAD:refs/heads/other'); undo(); }, 'ok', null, { leave: true, title: '[revert] zz', from: 'other' }],
  ['Harbour undoes, and changes more', 'harbour', src('export {};'), 'own paths', /no commit made by git revert/, { title: '[revert] zz' }],
  ['Land undoes', 'land', src('export {};'), 'own paths', /only Harbour/, { title: '[revert] zz' }],
  ['Keel in a contract pause', 'keel', src('export {};'), 'ok', null, { title: '[keel] pause: version 2' }],
  ['Mind in a contract pause', 'mind', src('export {};'), 'own paths', /only Keel/, { title: '[keel] pause: version 2' }],

  ['a shared path without --heavy', 'keel', () => put('packages/kernel/src/zz.ts', 'export {};\n'), 'ok', /lands only after the gate has run with --heavy/],
  ['--heavy without a robot', 'keel', () => put('packages/kernel/src/zz.ts', 'export {};\n'), 'ok', /No robot can play yet[\s\S]*heavy$/, { args: ['--heavy'] }],
  ['robots that fail', 'keel', () => change('packages/whole/package.json', '"exports"', '"scripts": { "campaigns": "node -e \\"console.log(process.argv.at(-1)); process.exit(1)\\"" },\n  "exports"'), 'campaigns', /--count=20/, { args: ['--heavy'] }],
  ['a page that does not open', 'screens', () => change('apps/game/src/main.tsx', 'createRoot(', 'throw new Error("no"); createRoot('), 'browser', /skeleton\.spec/, { full: true }],
  ['nothing wrong, the whole gate', 'land', src('export {};'), 'ok', /gate ok land \w+ on main \w+$/, { full: true }],
  ['a team that does not exist', 'wizard', src('export {};'), 'stopped', /is no team/, { code: 2 }],
];

function commit(message) { git('add', '--all'); git('commit', '--quiet', '--allow-empty', '--message', message); }
/** Undoes the last commit of the branch `other`, which stands for a main with a bad merge on it. */
function undo() { git('revert', '--no-edit', 'HEAD'); }

let failed = 0;
const rows = [];
for (const [name, team, broken, expected, says, more = {}] of CASES) {
  if (o.only && !name.includes(o.only)) continue;
  git('checkout', '--quiet', '--force', '-B', 'case', 'origin/main');
  git('clean', '--quiet', '--force', '-d');
  broken();
  if (!more.leave) commit(name);
  const args = ['tools/gate.mjs', `--team=${team}`, ...(more.full ? [] : ['--quick']), ...(more.args ?? [])];
  if (more.title) args.push(`--title=${more.title}`);
  if (more.from) args.push(`--base=origin/${more.from}`);
  const r = run('node', args, { cwd: work, env: { ...env, ...(more.shared ? { HOLDS_SHARED: path.join(top, more.shared) } : {}) } });
  const out = (r.out + r.err).trimEnd();
  const refused = [...out.matchAll(/^REFUSED\s+(.+?)\s+[\d.]+ s$/gm)].map((m) => m[1]);
  const got = r.code === 2 && refused.length === 0 ? 'stopped' : refused.length > 0 ? refused.join(', ') : 'ok';
  const right = refused.includes(expected) || got === expected;
  const code = more.code ?? (expected === 'ok' ? 0 : 1);
  const good = right && r.code === code && (!says || says.test(out)) && (expected !== 'ok' || /^gate ok /m.test(out));
  if (!good) failed++;
  rows.push([good ? 'as it should' : 'WRONG', name, team, got, r.code]);
  console.log(`${good ? 'as it should' : 'WRONG       '}  ${name.padEnd(48)} ${team.padEnd(8)} ${got.padEnd(28)} exit ${r.code}`);
  if (!good) console.log(`${out.split('\n').map((l) => `      ${l}`).join('\n')}\n      expected: ${expected}, exit ${code}${says ? `, ${says}` : ''}`);
}
if (o.keep) console.log(`\nThe copy: ${top}`);
else rmSync(top, { recursive: true, force: true });
console.log(`\n${rows.length - failed} of ${rows.length} as they should be`);
process.exit(failed > 0 ? 1 : 0);
