/**
 * Brings back the moment of a report, a kept reign or a bug. Nobody has to be asked.
 *
 *   node tools/play/replay.ts r-0007.json            with the rules of the build in which it happened
 *   node tools/play/replay.ts r-0007.json --here     with the rules as they stand in this folder: is it repaired?
 *   node tools/play/replay.ts r-0007.json --open     and opens the game at that moment, in the tester's size
 *   node tools/play/replay.ts r-0007.json --keep=B-12    and keeps it as a test for ever, in accept/seen/bugs/
 *
 * The exit code is 0 if the same moment stands there again, 1 if not, 2 if nothing could be played.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Found, again, find, moment } from './src/again.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const words = process.argv.slice(2);
const given = words.find((w) => !w.startsWith('--')) ?? stop('Say which: node tools/play/replay.ts <report.json>');
const file = path.resolve(given);
const has = (name: string) => words.some((w) => w === `--${name}`);
const keep = words.find((w) => w.startsWith('--keep='))?.slice('--keep='.length);
for (const w of words) if (w.startsWith('--') && !['--here', '--open'].includes(w) && !w.startsWith('--keep=')) stop(`replay does not know ${w}`);

let found: Found;
try { found = find(JSON.parse(readFileSync(file, 'utf8'))); } catch (e) { stop((e as Error).message); }
const { play, page, save } = found;

if (!has('here')) {
  const commit = play?.commit ?? null;
  const here = run('git', ['rev-parse', '--short=9', 'HEAD'], root).trim();
  if (commit && commit !== here && !commit.endsWith('-changed') && run('git', ['cat-file', '-t', commit], root).trim() === 'commit') {
    const old = folderOf(commit);
    console.log(`Build ${play!.build} was made from ${commit}. Its own rules play this, in ${old}\n`);
    const r = spawnSync('node', ['tools/play/replay.ts', file, '--here', ...words.filter((w) => w === '--open' || w.startsWith('--keep='))], { cwd: old, stdio: 'inherit' });
    process.exit(r.status ?? 2);
  }
  if (commit && commit !== here) console.log(`*** The build came from ${commit}, which cannot be fetched here. This plays with the rules of ${here}.\n`);
}

run('node', ['tools/content.mjs'], root);
const { whole } = await import('@holds/whole');
const { content } = await import('@holds/contracts/content');
const got = again(whole(content), found);

if (play) console.log(`${play.tester}, build ${play.build}, ${play.size.slice(0, 2).join(' x ')}${play.frame ? ', in a frame' : ''}${play.still ? ', without movement' : ''}`);
const said = play?.said ?? page?.said;
if (said) console.log(`"${said}"`);
if (play?.save) console.log(`Began from ${play.save}.`);
if (play?.stuck) console.log(`*** ${play.stuck}`);
console.log(`\nSeed ${save.seed}, ${save.acts.length} acts, played from ${got.from}.`);
if (got.how === 'same') console.log('The same moment.');
if (got.how === 'other') console.log(`*** Another moment: the rules give ${got.hash} and the report holds ${save.hash}.`);
if (got.broke) console.log(`*** Act ${got.broke.nth + 1} broke: ${JSON.stringify(got.broke.act)}\n${got.broke.error}`);
if (got.view) console.log(`\n${moment(got.view)}`);
// The page and play both write down the same error. The first words say whether it is the same.
const errors = new Map<string, string>();
const first = (what: string) => what.split('\n')[0]!.replace(/^(?:Uncaught )?\w*Error: /, '');
const short = (what: string) => what.split('\n').slice(0, 7).join('\n');
for (const x of play?.errors ?? []) errors.set(first(x.what), `${short(x.what)}\n(at ${x.at}, after ${x.after})`);
if (page?.error && !errors.has(first(page.error))) errors.set(first(page.error), short(page.error));
for (const e of errors.values()) console.log(`\nError on the page: ${e}`);
// What a tester did in play says more than the clicks the page saw.
const steps = play?.commands.slice(-12).map((c) => [c.cmd, c.name ?? c.words.join(' '), c.state ? `(${c.state})` : ''].filter(Boolean).join(' ')) ?? page?.clicks.slice(-12).map((c) => `${c.how} ${c.what} (${c.state})`) ?? [];
if (steps.length > 0) console.log(`\nThe last steps:\n${steps.map((s) => `  ${s}`).join('\n')}`);

if (keep) {
  if (!/^B-\d+$/.test(keep)) stop('A bug is called B-<number>.');
  const to = path.join(root, 'accept/seen/bugs', `${keep}.json`);
  mkdirSync(path.dirname(to), { recursive: true });
  writeFileSync(to, `${JSON.stringify({ bug: keep, said: said ?? '', how: got.how, tried: found.tried, save: { ...save, desk: undefined, snapshot: undefined } })}\n`);
  console.log(`\nKept as ${path.relative(root, to)}. The test in accept/seen/bugs.test.ts plays it from now on.`);
}
if (has('open')) {
  const to = mkdtempSync(path.join(tmpdir(), 'replay-'));
  run('node', ['tools/play/freeze.ts', `--out=${to}`], root);
  writeFileSync(path.join(to, 'saves', 'moment.json'), JSON.stringify(save));
  const [w, h, ratio = 1] = play?.size ?? page?.size ?? [1280, 720], size = `${w}x${h}@${ratio}`;
  const r = spawnSync('./play', ['open', '--as', 'maker', '--size', size, '--save', 'saves/moment.json', ...(play?.still ? ['--still'] : []), ...(play?.frame ? ['--frame'] : [])], { cwd: to, encoding: 'utf8' });
  console.log(`\n${r.stdout.trim()}\nGo on with ${to}/play look`);
}
process.exit(got.how === 'same' ? 0 : 1);

/** The whole repository as it was at a commit, with its own packages. Kept, because the next report is often of the same build. */
function folderOf(commit: string): string {
  const to = path.join(tmpdir(), 'holds-builds', commit);
  if (!existsSync(path.join(to, 'node_modules'))) {
    if (!existsSync(to)) run('git', ['worktree', 'add', '--detach', '--quiet', to, commit], root);
    run('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], to);
  }
  return to;
}
function run(command: string, args: string[], cwd: string): string {
  const r = spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0 && command !== 'git') stop(`${command} ${args.join(' ')} failed in ${cwd}:\n${r.stderr || r.stdout}`);
  return r.stdout;
}
function stop(why: string): never {
  console.error(`replay: ${why}`);
  process.exit(2);
}
