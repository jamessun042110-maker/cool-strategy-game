/**
 * The gate. Everybody runs it before a pull request, and again with every change of main.
 *
 *   npm run gate -- --team=land            everything, about a minute, up to four when the game has grown
 *   npm run gate -- --team=land --quick    types, rules and the tests your change touches
 *   npm run gate -- --team=keel --heavy    also campaigns by robots, for the shared paths in OWNERS.json
 *
 * The team can also stand in a file .team, which git ignores. Other options:
 *   --title="[revert] ..."   the title of the pull request. [revert] by Harbour and "[keel] pause: ..." by Keel may touch every path
 *   --base=<commit>          compare with this instead of origin/main. --base=none: there is no main yet, so nobody's paths are checked
 *   --only="own paths,private"   only these checks. Such a run lands nothing
 *   --without-private        go on although the private lists cannot be read. Such a pull request does not land
 *
 * If nothing is refused, the last line is `gate ok <team> <commit> on main <commit>`, and the exit code is 0.
 * 1 means something is refused, 2 means the gate could not do its work.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { files as allFiles, git, has, isText, json, lineAt, matches, options, read, root, run } from './lib.mjs';
import { isTeam, ownership } from './checks/owners.mjs';
import { imports, packages } from './checks/imports.mjs';
import { mindTexts, rules } from './checks/rules.mjs';
import { banned } from './checks/banned.mjs';
import { engine, folder, privateText, readLists } from './checks/private.mjs';
import { pastFiles, words } from './checks/history.mjs';
import { lockfile } from './checks/lockfile.mjs';

const o = attempt(() => options(process.argv.slice(2), ['team', 'title', 'base', 'quick', 'heavy', 'only', 'without-private']));
let owners = json('OWNERS.json');
const team = o.team ?? (has('.team') ? read('.team').trim() : null);
if (!team || team === true) stop('Which team is this? npm run gate -- --team=<team>, or write the name into a file .team');
if (!isTeam(team, owners)) stop(`"${team}" is no team. The teams are: ${owners.teams.join(', ')}`);

// ------------------------------------------------------------------ what is compared

const head = git('rev-parse', 'HEAD');
if (!head) stop('There is no commit yet.');
let base = null;
if (o.base !== 'none') {
  if (!o.base && run('git', ['fetch', '--quiet', 'origin', 'main'], { timeout: 60_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).code !== 0) loud('main could not be fetched. This compares with the main you fetched last.');
  const main = o.base ?? 'origin/main';
  base = git('merge-base', 'HEAD', main);
  if (!base) stop(`${main} cannot be found here. Fetch it, or say --base=none if there is no main yet.`);
  const ahead = Number(git('rev-list', '--count', `${base}..${main}`));
  if (ahead > 0) loud(`main is ${ahead} ${ahead === 1 ? 'commit' : 'commits'} ahead of you. Merge it first: git fetch origin main && git merge origin/main`);
}
// Who owns what is asked of main, so that no branch gives itself a folder. Only Harbour's own changes of the table count at once.
if (base && team !== 'harbour') owners = JSON.parse(git('show', `${o.base ?? 'origin/main'}:OWNERS.json`) ?? read('OWNERS.json'));
// The check before every push. npm ci switches it on as well.
if (git('config', 'core.hooksPath') === null) git('config', 'core.hooksPath', 'tools/hooks');
const dirty = git('status', '--porcelain');
const changed = base ? names('diff', '--name-only', '--no-renames', '-z', base).concat(names('ls-files', '--others', '--exclude-standard', '-z')) : [];
const every = allFiles();
const sources = every.filter(isText).map((file) => ({ file, text: read(file) }));

console.log(`gate for ${team}, ${base ? `${changed.length} files changed since main ${short(base)}` : 'without a main to compare with'}\n`);

// ------------------------------------------------------------------ the checks

let refused = 0, broken = 0;
const began = Date.now();
const only = typeof o.only === 'string' ? o.only.split(',').map((n) => n.trim()) : null;
const toLook = [];

check('committed', () => (dirty ? dirty.split('\n').map((l) => ({ says: `${l.slice(3)} is not committed. The line at the end names a commit` })) : []));

check('own paths', () => {
  const title = typeof o.title === 'string' ? o.title.trim().toLowerCase() : '';
  if (!base) { loud('Nobody\'s paths were checked, because there is no main to compare with.'); return []; }
  if (title.startsWith('[revert]')) {
    if (team !== 'harbour') return [{ says: 'only Harbour undoes a merge' }];
    const other = (git('log', '--no-merges', '--format=%s', `${base}..HEAD`) ?? '').split('\n').filter((s) => s && !/^(?:Revert|Reapply) "/.test(s));
    return other.map((s) => ({ says: `"${s}" is no commit made by git revert` }));
  }
  if (/^\[keel\] pause\b/.test(title)) return team === 'keel' ? [] : [{ says: 'in a contract pause only Keel changes everybody\'s files' }];
  return ownership(changed.filter((f) => f !== 'package-lock.json' || team === 'harbour'), team, owners);
});
check('lockfile', () => lockfile(changed.includes('package-lock.json') && team !== 'harbour' ? git('show', `${base}:package-lock.json`) : null));
check('imports', () => [...packages(every, owners), ...imports(sources, owners)]);
check('rules', () => rules(sources));
check('banned list', () => {
  const { wrong, look } = banned(every, sources, json('docs/taste/banned.json'));
  toLook.push(...look.filter((l) => changed.includes(l.file)));
  return wrong;
});
check('mind texts', () => mindTexts(every, sources));
check('private', () => {
  const lists = readLists();
  if (!lists.missing) {
    // A list can grow over a text that is on main already. That is Harbour's to repair, and nobody else is stopped by it.
    const mine = changed.length > 0 && team !== 'harbour' ? sources.filter((s) => changed.includes(s.file)) : sources;
    const past = base ? pastFiles(base) : [];
    const gone = (w) => ({ ...w, says: `${w.says}. It stands in an earlier commit of your branch and would come into the public history. Ask Harbour` });
    const about = [{ file: 'the names of your files', text: (mine === sources ? every : changed).join('\n') }, { file: 'the title', text: typeof o.title === 'string' ? o.title : '' }];
    return [...privateText([...mine, ...about, ...(base ? words(base) : [])], lists), ...[...privateText(past, lists), ...engine(past.map((p) => p.file))].map(gone)];
  }
  loud(`THE PRIVATE LISTS CANNOT BE READ. ${lists.missing}\nThe repository is public, and nobody has checked whether this change gives something private away.`);
  if (o['without-private']) return [];
  broken++;
  return [{ says: `${folder()} is needed. Mount the shared folder, or ask Harbour` }];
});
check('types', () => command('node', ['tools/check.mjs']));
check('.only', () => sources.filter((s) => /\.(?:test|spec)\.tsx?$/.test(s.file)).flatMap(({ file, text }) =>
  [...text.matchAll(/^\s*(?:it|test|describe)(?:\.\w+)*\.only\b/gm)].map((m) => ({ file, line: lineAt(text, m.index + m[0].length), says: '.only switches off every other test of the file' }))));
check(o.quick ? 'tests you touch' : 'tests', () => {
  const made = command('node', ['tools/content.mjs']);
  // Vitest cannot see which test depends on a content file, so after such a change every test runs.
  const some = o.quick && base && !changed.some((f) => /^(?:content|tuning)\//.test(f));
  return made.length > 0 ? made : command('npx', ['vitest', 'run', '--passWithNoTests', '--testTimeout=30000', '--exclude', 'e2e/**', '--exclude', 'accept/**/*.spec.ts', ...(some ? [`--changed=${base}`] : [])]);
});
// A port of its own, so that two gates in one container do not meet.
if (!o.quick) check('browser', () => command('npm', ['run', '--silent', 'e2e'], { HOLDS_PORT: process.env.HOLDS_PORT ?? String(20_000 + (process.pid % 20_000)) }));
if (o.heavy) check('campaigns', campaigns);
else if (changed.some((f) => matches(f, owners.shared))) loud('This changes a shared path (OWNERS.json), so it lands only after the gate has run with --heavy.');

// ------------------------------------------------------------------ the answer

if (toLook.length > 0) {
  // One line for each rule, and every place in a file, because after the landing nobody sees them again.
  const byRule = Map.groupBy(toLook, (l) => l.rule);
  mkdirSync(path.join(root, '.cache'), { recursive: true });
  writeFileSync(path.join(root, '.cache/look.txt'), `${[...byRule.values()].flat().map((l) => `${l.file}${l.line ? `:${l.line}` : ''}  ${l.says}`).join('\n')}\n`);
  console.log(`\nNot refused, but somebody should look at it. All ${toLook.length} places stand in .cache/look.txt:`);
  show([...byRule.values()].map(([first, ...rest]) => (rest.length > 0 ? { ...first, says: `${first.says} And ${rest.length} more like it` } : first)));
}
const took = Math.round((Date.now() - began) / 1000);
console.log(`\ntook ${took} s${took > 180 ? '. Over three minutes, and the plan allows four. Tell Harbour what became slow' : ''}`);
if (refused > 0) {
  console.log(`gate REFUSED ${team} ${short(head)}: ${refused} ${refused === 1 ? 'check' : 'checks'}`);
  process.exit(broken > 0 ? 2 : 1);
}
const how = [o.quick && 'quick', only && 'only-some-checks', o.heavy && 'heavy', o['without-private'] && 'without-private'].filter(Boolean).map((w) => ` ${w}`).join('');
console.log(`gate ok ${team} ${short(head)} on main ${base ? short(base) : 'none'}${how}`);

// ------------------------------------------------------------------ helpers

function check(name, work) {
  if (only && !only.includes(name)) return;
  const from = Date.now();
  let wrong;
  try { wrong = work(); } catch (e) { broken++; wrong = [{ says: `the check itself failed: ${e.stack}` }]; }
  console.log(`${wrong.length > 0 ? 'REFUSED ' : 'ok      '} ${name.padEnd(16)} ${((Date.now() - from) / 1000).toFixed(1)} s`);
  if (wrong.length > 0) refused++;
  show(wrong);
}
function show(list) {
  const seen = new Set(list.map((w) => `    ${w.file ? `${w.file}${w.line ? `:${w.line}` : ''}  ` : ''}${w.says}`));
  for (const line of [...seen].slice(0, 25)) console.log(line);
  if (seen.size > 25) console.log(`    and ${seen.size - 25} more`);
}
/** Runs a command. What it said is shown only if it failed. */
function command(name, args, more = {}) {
  const r = run(name, args, { env: { ...process.env, CI: '1', NO_COLOR: '1', FORCE_COLOR: '0', ...more } });
  if (r.code === 0) return [];
  const said = (r.out + r.err).split('\n').map((l) => l.trimEnd()).filter(Boolean);
  return said.length > 0 ? said.map((says) => ({ says })) : [{ says: `${name} ${args.join(' ')} ended with ${r.code}` }];
}
/** Robots play. The league of the Robots team, and until it exists the one robot of Keel's skeleton. */
function campaigns() {
  const league = json('apps/league/package.json').scripts?.campaigns;
  const one = json('packages/whole/package.json').scripts?.campaigns;
  if (!league && !one) { loud('No robot can play yet (no script "campaigns" in apps/league or packages/whole). Nothing was played.'); return []; }
  return command('npm', ['run', '--silent', 'campaigns', '-w', league ? '@holds/league' : '@holds/whole', '--', `--count=${league ? 200 : 20}`]);
}
function names(...args) { return (git(...args) ?? '').split('\0').filter(Boolean); }
function short(commit) { return commit.slice(0, 9); }
function loud(text) { console.log(`\n*** ${text.split('\n').join('\n*** ')}\n`); }
function attempt(work) { try { return work(); } catch (e) { return stop(e.message); } }
function stop(why) {
  console.error(`gate: ${why}`);
  process.exit(2);
}
