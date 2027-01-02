/**
 * Lands your open pull request on main.
 *
 *   npm run land -- 41          looks at everything and says what it would do
 *   npm run land -- 41 --go     does it
 *
 * If main has moved, it merges main into your branch, runs the quick gate and pushes, until main stands still. Then it merges the pull request,
 * always with a merge commit, and brings your branch up to the new main without a forced push.
 *
 * One lands after the other: whoever wants to land puts a ticket into main/turns/ of the shared folder, and waits for those who came before.
 * The tickets only save rounds. Two at once do no harm, because main takes nothing that has not been through the gate together with it.
 *
 * Nobody waits idly. While others are before us, the quick gate already runs on the main that will be there once they have landed, in a folder
 * of its own. If it comes out as foreseen, to the last letter, ours lands a few seconds after theirs. If not, the gate runs again as before.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { git, json, matches, options, root, run, shared } from './lib.mjs';
import { isTeam, teamOf } from './checks/owners.mjs';
import { privateText, readLists } from './checks/private.mjs';

let o;
try { o = options(process.argv.slice(2), ['go']); } catch (e) { stop(e.message); }
const number = o._[0];
if (o._.length !== 1 || !/^\d+$/.test(number)) stop('Say the number of the pull request: npm run land -- 41');
const go = o.go === true;
if (o.go !== undefined && !go) stop('--go takes no value.');
const owners = json('OWNERS.json');
const came = Date.now(), mine = () => path.join(shared, 'main/turns', `${number}-${process.pid}.json`);
const ROUNDS = 20;
/** A ticket is good for so long after its last sign of life, because a worker can vanish while holding it. Whoever only waits gives a sign every few seconds. Nobody waits longer than LONGEST. */
const GOOD = 5 * 60_000, WAITING = 60_000, LONGEST = 30 * 60_000;
/** Where the branches of those before us are kept while this waits. */
const AHEAD = `refs/holds/ahead-${process.pid}`;

// ------------------------------------------------------------------ is it ready?

const slug = git('remote', 'get-url', 'origin')?.match(/([^/:]+\/[^/]+?)(?:\.git)?\/?$/)?.[1];
if (!slug) stop('There is no remote called origin.');
const pull = gh(`repos/${slug}/pulls/${number}`);
const branch = git('branch', '--show-current');
const [, tag, rest] = pull.title.match(/^\[([a-z0-9-]+)\]\s*(.*)$/i) ?? [];
const team = tag?.toLowerCase() === 'revert' ? 'harbour' : tag?.toLowerCase();

if (pull.merged || pull.state !== 'open') stop(`Pull request ${number} is ${pull.merged ? 'already merged. If your branch is behind: git fetch origin main && git merge origin/main && git push' : pull.state}.`);
if (pull.draft) stop(`Pull request ${number} is still a draft.`);
if (pull.base.ref !== 'main') stop(`It goes to ${pull.base.ref}, not to main.`);
if (!team || !isTeam(team, owners) || !rest) stop(`The title must be "[<team>] what it does". It is "${pull.title}".`);
if (pull.head.ref !== branch) stop(`It comes from the branch ${pull.head.ref}, and you are on ${branch || 'no branch'}.`);
if (git('status', '--porcelain')) stop('Something here is not committed.');
if (git('rev-parse', '--verify', '--quiet', 'MERGE_HEAD')) stop('A merge is half finished here. End it with git merge --abort. A commit now would throw away what main holds.');
fetch();
/** The commit that lands. Whatever is committed here while this runs is not part of it. */
let head = git('rev-parse', 'HEAD');
if (pull.head.sha !== head) stop(`Your last commit is not in the pull request. Push first: git push origin HEAD:refs/heads/${branch}`);
const lists = readLists();
if (lists.missing) stop(`The private lists cannot be read. ${lists.missing}`);
if (privateText([{ file: 'the title', text: pull.title }], lists).length > 0) stop('The title holds something from the private lists, and it would stand in the public history. Change it on GitHub, and tell Harbour.');

const line = [...(pull.body ?? '').matchAll(/gate ok (\S+) ([0-9a-f]{7,40}) on main ([0-9a-f]{7,40})((?: [a-z-]+)*)/g)].at(-1);
if (!line) stop('The text holds no line "gate ok <team> <commit> on main <commit>". Run npm run gate and put its last line there.');
const [, by, gated, onMain, how] = line;
if (by !== team) stop(`The gate ran for ${by}, and the title says ${team}.`);
for (const word of ['quick', 'only-some-checks', 'without-private']) if (how.split(' ').includes(word)) stop(`That gate was not the whole one (${word}). Landing needs the whole gate.`);
const since = git('log', '--no-merges', '--format=%h %s', `${gated}..HEAD`, '^origin/main');
if (since === null) stop(`The gate ran for ${gated}, which is not part of this branch.`);
if (since) stop(`There are commits the gate has not seen:\n${since}`);
// Main comes into a branch by itself, or by hand where two people changed the same lines. What a hand did, only the whole gate has a right to pass.
const byHand = (git('rev-list', '--merges', `${gated}..HEAD`, '^origin/main') ?? '').split('\n').filter(Boolean).filter((m) => !byItself(m));
if (byHand.length > 0) stop(`Main was merged by hand after the gate ran (${byHand.map((m) => m.slice(0, 9)).join(', ')}). Run npm run propose, which runs the whole gate again and brings the pull request up to date.`);

const touched = () => (git('diff', '--name-only', '--no-renames', '-z', 'origin/main...HEAD') ?? '').split('\0').filter(Boolean);
const heavy = touched().filter((f) => matches(f, owners.shared));
if (heavy.length > 0 && tag.toLowerCase() !== 'revert' && !how.split(' ').includes('heavy')) stop(`A shared path needs the gate with --heavy: ${heavy.slice(0, 5).join(', ')}`);
if (touched().length === 0) stop('It changes nothing that is not on main already.');

console.log(`${pull.title}\n${touched().length} files, gated at ${gated} on main ${onMain}`);

// ------------------------------------------------------------------ until main stands still

const foreseen = go ? await turn() : null;
if (go) fetch();
let landed = '';
let passed = same(gated, 'HEAD') && same(onMain, 'origin/main');
for (let round = 1; ; round++) {
  if (go) ticket();
  if (round > ROUNDS) stop(`Main moved ${ROUNDS} times while this was trying. Run it again.`);
  const behind = Number(git('rev-list', '--count', 'HEAD..origin/main'));
  if (behind > 0) {
    step(`merge main into ${branch}, ${behind} ${behind === 1 ? 'commit' : 'commits'}`, () => {
      unmoved();
      const r = run('git', ['merge', '--no-edit', 'origin/main']);
      if (r.code === 0) { head = git('rev-parse', 'HEAD'); return; }
      const both = git('diff', '--name-only', '--diff-filter=U');
      git('merge', '--abort');
      if (!both) stop(`Git could not merge: ${(r.err || r.out).trim()}\nNothing was merged. Look at git status, and start again.`);
      stop(`Main and your branch do not fit together. Merge by hand, run npm run propose, and start again:\n${both}`);
    });
    if (go && touched().length === 0) stop(`Somebody has landed pull request ${number} already.`);
  }
  const known = foreseen !== null && same(foreseen.main, 'origin/main^{tree}') && same(foreseen.mine, 'HEAD^{tree}');
  if (behind > 0 || !passed) step(known ? 'push. The gate has seen exactly this while it waited' : 'run the quick gate and push', () => {
    if (!known) {
      const r = run('node', ['tools/gate.mjs', `--team=${team}`, '--quick', `--title=${pull.title}`], { stdio: ['ignore', 'pipe', 'inherit'] });
      if (r.code !== 0) stop(`${r.out}\nThe gate refuses this together with the main of now. Nothing was merged.`);
    }
    unmoved();
    passed = true;
    const pushed = run('git', ['push', '--quiet', 'origin', `${head}:refs/heads/${branch}`]);
    if (pushed.code !== 0) stop(`The branch could not be pushed. Push it yourself and start again: git push origin HEAD:refs/heads/${branch}\n${pushed.err.trim()}`);
  });
  if (go) {
    fetch();
    if (!holdsMain()) continue;
  }
  if (step(`merge pull request ${number} with a merge commit`, merge) !== 'again') break;
}
step(`bring ${branch} up to main and push it`, () => {
  fetch();
  // If somebody committed here in the meantime, this is a merge of its own, and otherwise it only moves the branch forward.
  const r = run('git', ['merge', '--no-edit', '--quiet', 'origin/main']);
  if (r.code !== 0) stop(`It is merged, but your branch could not follow main: ${r.err}`);
  if (run('git', ['push', '--quiet', 'origin', `HEAD:refs/heads/${branch}`]).code !== 0) stop('It is merged, but your branch could not be pushed.');
});

// ------------------------------------------------------------------ who waits for it?

const commit = go ? landed.slice(0, 9) : '<commit>';
console.log(go ? `\nLanded at ${commit}.` : `\nNothing was changed. Do it with: npm run land -- ${number} --go`);
const waiting = needs();
if (waiting.length > 0) {
  console.log(`These boards name ${teamOf(team)}. If yours is what they wait for, write to them: LANDED <thing> at ${commit}. Use it like this: <file>.`);
  for (const w of waiting) console.log(`  ${w}`);
}

// ------------------------------------------------------------------ helpers

/**
 * The merge commit is made here and pushed. GitHub's own merge call writes the account's address into the public history.
 * GitHub marks the pull request as merged when its last commit is on main.
 */
function merge() {
  const trailers = git('log', '-1', '--no-merges', '--format=%(trailers:only,unfold)', head, '^origin/main')?.trim();
  const sign = git('config', '--type=bool', 'commit.gpgsign') === 'true' ? ['-S'] : [];
  const message = `${pull.title} (#${number})${trailers ? `\n\n${trailers}` : ''}`;
  const made = run('git', ['commit-tree', ...sign, `${head}^{tree}`, '-p', 'origin/main', '-p', head, '-m', message]);
  if (made.code !== 0) stop(`The merge commit could not be made: ${made.err.trim()}`);
  const pushed = run('git', ['push', '--quiet', 'origin', `${made.out.trim()}:refs/heads/main`]);
  if (pushed.code === 0) { landed = made.out.trim(); return 'merged'; }
  fetch();
  if (!holdsMain()) return 'again';
  return stop(`Main could not be pushed: ${pushed.err.trim()}`);
}
/** Waits until nobody is before us, and meanwhile runs the gate on what main will be then. Gives the two trees it said yes to, or null. */
async function turn() {
  let trial = null, good = null;
  process.on('exit', () => { rmSync(mine(), { force: true }); trial?.end(); git('update-ref', '-d', AHEAD); });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1));
  let said = '', seen = '', next = null, list = '', asked = 0;
  while (Date.now() - came < LONGEST) {
    ticket(WAITING);
    const first = before();
    if (first.length > 0 && said !== first[0].who) console.log(`wait for ${said = first[0].who}`);
    const those = first.map((t) => `${t.who} ${t.head}`).join();
    if (those !== list || Date.now() - asked > 20_000) { list = those; asked = Date.now(); git('fetch', '--quiet', 'origin', 'main'); }
    const now = `${git('rev-parse', 'origin/main')} ${those}`;
    if (now !== seen) { seen = now; next = foresee(first); }
    if (trial && trial.says !== undefined) {
      if (trial.says === 0) good = trial.of;
      trial.end();
      trial = { of: trial.of, end() {}, over: true };
    }
    const fits = next !== null && trial !== null && next.main === trial.of.main && next.mine === trial.of.mine;
    if (first.length === 0 && (!fits || trial.over)) break;
    if (next && !fits) {
      trial?.end();
      trial = rehearse(next);
    }
    await sleep(3000);
  }
  ticket();
  if (trial && !trial.over) trial.end();
  if (before().length > 0) console.log('That was long enough. Main may move while this one lands.');
  return good;
}
/** What main and our branch will be when everybody before us has landed, or null if that cannot be said. Nothing here touches a file. */
function foresee(first) {
  let main = git('rev-parse', 'origin/main');
  for (const t of first) {
    const from = t.head ?? `refs/pull/${t.who.match(/\d+$/)?.[0]}/head`;
    if (run('git', ['fetch', '--quiet', '--no-write-fetch-head', 'origin', `+${from}:${AHEAD}`]).code !== 0) return null;
    main = join(main, AHEAD);
    if (!main) return null;
  }
  const both = join(main, head);
  return both && { commit: both, on: main, main: git('rev-parse', `${main}^{tree}`), mine: git('rev-parse', `${both}^{tree}`) };
}
function join(a, b) {
  const r = run('git', ['merge-tree', '--write-tree', a, b]);
  return r.code === 0 ? git('commit-tree', r.out.split('\n')[0].trim(), '-p', a, '-p', b, '-m', 'Foreseen') : null;
}
/** The quick gate in a folder of its own. The libraries are linked there and not copied, which takes a second or two. */
function rehearse(of) {
  const top = mkdtempSync(path.join(tmpdir(), 'holds-ahead-')), at = path.join(top, 'work');
  const trial = { of, says: undefined, end() {
    if (child && trial.says === undefined) try { process.kill(-child.pid, 'SIGKILL'); } catch { /* It has just ended. */ }
    run('git', ['worktree', 'remove', '--force', at]);
    rmSync(top, { recursive: true, force: true });
    trial.end = () => {};
  } };
  let child = null;
  const made = run('git', ['worktree', 'add', '--quiet', '--detach', at, of.commit]).code === 0
    && [['-al'], ['-a']].some(([how]) => run('cp', [how, path.join(root, 'node_modules'), path.join(at, 'node_modules')]).code === 0 || (rmSync(path.join(at, 'node_modules'), { recursive: true, force: true }), false));
  if (!made) { trial.says = 2; return trial; }
  console.log('meanwhile the gate looks at this together with those before it');
  child = spawn('node', ['tools/gate.mjs', `--team=${team}`, '--quick', `--title=${pull.title}`, `--base=${of.on}`], { cwd: at, stdio: 'ignore', detached: true });
  child.on('error', () => { trial.says = 2; });
  child.on('exit', (code) => { trial.says = code ?? 2; });
  return trial;
}
function ticket(good = GOOD) {
  try {
    mkdirSync(path.dirname(mine()), { recursive: true });
    writeFileSync(mine(), JSON.stringify({ who: `[${team}] ${number}`, came, until: Date.now() + good, head }));
  } catch (e) { console.log(`Nobody can see that this one lands: ${e.message}`); }
}
/** The tickets that came before ours and are still good. One that is being written just now cannot be read, and counts from the next look on. */
function before() {
  const folder = path.dirname(mine());
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((f) => f.endsWith('.json') && f !== path.basename(mine())).flatMap((f) => {
    try { return [JSON.parse(readFileSync(path.join(folder, f), 'utf8'))]; } catch { return []; }
  }).filter((t) => t.until > Date.now() && (t.came < came || (t.came === came && t.who < `[${team}] ${number}`))).sort((a, b) => a.came - b.came);
}
function holdsMain() { return run('git', ['merge-base', '--is-ancestor', 'origin/main', head]).code === 0; }
/** Git joins the two sides of this merge in the same way without anybody's help. */
function byItself(merged) {
  const r = run('git', ['merge-tree', '--write-tree', `${merged}^1`, `${merged}^2`]);
  return r.code === 0 && r.out.split('\n')[0] === git('rev-parse', `${merged}^{tree}`);
}
function unmoved() {
  if (git('rev-parse', 'HEAD') !== head) stop('Something was committed here while this was running, and the gate has not seen it. Nothing was merged. Run npm run propose, and start again.');
}
function same(a, b) { return git('rev-parse', a) === git('rev-parse', b); }
function fetch() {
  if (run('git', ['fetch', '--quiet', 'origin', 'main']).code !== 0) stop('Main could not be fetched.');
}
/** Does it, or only says it. */
function step(what, work) {
  console.log(`${go ? '' : 'would '}${what}`);
  return go ? work() : undefined;
}
function gh(url) {
  const r = run('gh', ['api', url]);
  if (r.code !== 0) stop(`GitHub does not answer: ${(r.err || r.out).trim()}`);
  return JSON.parse(r.out);
}
/** Lines like "need: hold from land, until then I use the stub" on the boards in the shared folder. */
function needs() {
  const boards = path.join(shared, 'board');
  if (!existsSync(boards)) return [];
  const from = new RegExp(`\\bfrom\\s+\\[?${teamOf(team)}\\b`, 'i');
  return readdirSync(boards).filter((f) => f.endsWith('.md')).flatMap((f) =>
    readFileSync(path.join(boards, f), 'utf8').split('\n').filter((l) => /\bneed:/i.test(l) && from.test(l)).map((l) => `${f.slice(0, -3)}: ${l.trim()}`));
}
function stop(why) {
  console.error(`land: ${why}`);
  process.exit(1);
}
