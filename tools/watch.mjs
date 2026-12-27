/**
 * The watch on main. Whenever main has moved it looks at every merge (who changed what, and whether anything private came along)
 * and runs the whole gate on what main is now. It works in a copy of its own, so Harbour can go on in the ordinary folder.
 *
 *   node tools/watch.mjs --minutes=100     looks every minute, and ends when main is red or the time is over
 *   node tools/watch.mjs --once            looks once
 *
 *   --in=<folder>    the copy, ~/watch if nothing is said
 *   --since=<commit> the last commit known to be good. Without it, the one from the last look
 *
 * What it found stands in the shared folder, in main/state.json. It ends with 0 if main is green, 3 if it is red, 2 if it could not look.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { git, options, run as anywhere, shared } from './lib.mjs';

const o = options(process.argv.slice(2), ['minutes', 'once', 'in', 'since']);
const copy = path.resolve(o.in ?? path.join(homedir(), 'watch'));
const file = path.join(shared, 'main/state.json');
const until = Date.now() + Number(o.minutes ?? 100) * 60_000;
const run = (command, args) => anywhere(command, args, { cwd: copy });
const here = (...args) => { const r = run('git', args); return r.code === 0 ? r.out.trimEnd() : null; };

if (!existsSync(copy) && anywhere('git', ['clone', '--quiet', git('remote', 'get-url', 'origin'), copy]).code !== 0) stop('main could not be copied.');
let state = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { green: null, looked: null, red: null };
if (typeof o.since === 'string') state = { ...state, looked: o.since, green: o.since };
let misses = 0;
const BROKE_OFF = 'the gate broke off';

for (;;) {
  if (here('fetch', '--quiet', 'origin', 'main') === null) {
    if (++misses === 10) stop('main could not be fetched ten times running.');
  } else {
    misses = 0;
    const main = here('rev-parse', 'origin/main');
    if (main !== state.looked || state.red) look(main);
    if (state.red) process.exit(3);
  }
  if (o.once || Date.now() + 60_000 > until) break;
  await new Promise((done) => setTimeout(done, 60_000));
}
console.log(`main is green at ${state.green?.slice(0, 9)}`);

function look(main) {
  const from = Date.now();
  const merges = state.looked ? (here('rev-list', '--first-parent', '--reverse', `${state.looked}..${main}`) ?? '').split('\n').filter(Boolean) : [];
  const red = [];
  for (const merge of merges) {
    at(merge);
    const says = here('log', '-1', '--format=%s', merge);
    const team = says.match(/^\[([a-z0-9-]+)\]/i)?.[1].toLowerCase().replace(/^revert$/, 'harbour');
    const undone = /^Revert "/.test(says);
    if (!team && !undone) { red.push({ merge, says, checks: ['no team in the title'], out: '' }); continue; }
    // The table of the main before it, or a merge could give itself a folder.
    const title = undone ? '[revert] ' : says;
    const r = run('node', ['tools/gate.mjs', `--team=${undone ? 'harbour' : team}`, `--title=${title}`, `--base=${merge}^1`, '--only=committed,own paths,lockfile,private']);
    if (r.code !== 0) red.push({ merge, says, checks: refused(r.out), out: r.out });
  }
  at(main);
  const r = run('node', ['tools/gate.mjs', '--team=harbour', '--base=origin/main']);
  // A test that fails once and not a second time is no reason to undo somebody's work, but it is written down, because it will cost somebody else a round.
  const shaky = r.code === 0 ? [] : refused(r.out), broken = r.out;
  if (shaky.length > 0 && shaky[0] !== BROKE_OFF) Object.assign(r, run('node', ['tools/gate.mjs', '--team=harbour', '--base=origin/main', `--only=${shaky.join(',')}`]));
  if (r.code === 0 && shaky.length > 0) {
    const say = `${new Date().toISOString().slice(0, 16)}Z ${main.slice(0, 9)} ${shaky.join(', ')}: refused once, fine the second time\n${trouble(broken)}\n`;
    appendFileSync(path.join(shared, 'main/shaky.txt'), say);
    console.log(`SHAKY ${say}`);
  }
  const seconds = Math.round((Date.now() - from) / 1000);
  if (r.code !== 0) red.push({ ...culprit(merges, refused(r.out)), checks: refused(r.out), out: r.out + r.err });
  const now = new Date().toISOString();
  state = red.length > 0
    ? { ...state, looked: main, red: { since: state.red?.since ?? now, at: main, merges: red.map(({ merge, says, checks }) => ({ merge, says, checks })) } }
    : { green: main, looked: main, red: null, when: now, seconds, gate: r.out.match(/took (\d+) s/)?.[1] ?? null };
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(state, null, 2)}\n`);
  if (red.length === 0) console.log(`${now.slice(11, 16)} green ${main.slice(0, 9)}, ${merges.length} new, ${seconds} s: ${merges.map((m) => here('log', '-1', '--format=%s', m)).join(' | ')}`);
  for (const w of red) console.log(`RED ${w.merge.slice(0, 9)} ${w.says}\n  refused: ${w.checks.join(', ')}\n${trouble(w.out)}`);
}
/** What the refused checks say. The list of tests that ran is not part of it. */
function trouble(out) {
  return out.split('\n').filter((l) => l.trim() && !/^ok |^\s*\[\d+\/\d+\]/.test(l)).slice(0, 40).map((l) => `    ${l}`).join('\n');
}
/** The first merge after the last green one at which the same thing is refused. */
function culprit(merges, checks) {
  for (const merge of merges.slice(0, -1)) {
    at(merge);
    const r = run('node', ['tools/gate.mjs', '--team=harbour', `--base=${merge}`]);
    if (checks.some((c) => refused(r.out).includes(c))) return { merge, says: here('log', '-1', '--format=%s', merge) };
  }
  const last = merges.at(-1) ?? here('rev-parse', 'origin/main');
  return { merge: last, says: here('log', '-1', '--format=%s', last) };
}
function at(commit) {
  const lock = () => here('rev-parse', 'HEAD:package-lock.json');
  const before = existsSync(path.join(copy, 'node_modules')) ? lock() : null;
  if (here('checkout', '--quiet', '--force', '--detach', commit) === null) stop(`${commit} could not be checked out.`);
  here('clean', '--quiet', '--force', '-d');
  if (lock() !== before && run('npm', ['ci', '--no-audit', '--no-fund', '--silent']).code !== 0) stop(`npm ci fails at ${commit}. Nobody new can start.`);
}
function refused(out) {
  const found = [...out.matchAll(/^REFUSED\s+(.+?)\s+[\d.]+ s$/gm)].map((m) => m[1]);
  return found.length > 0 ? found : [BROKE_OFF];
}
function stop(why) {
  console.error(`watch: ${why}`);
  process.exit(2);
}
