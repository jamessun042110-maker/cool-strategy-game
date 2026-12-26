/**
 * Lands your open pull request on main.
 *
 *   npm run land -- 41          looks at everything and says what it would do
 *   npm run land -- 41 --go     does it
 *
 * If main has moved, it merges main into your branch, runs the quick gate and pushes, until main stands still. Then it merges the pull request,
 * always with a merge commit, and brings your branch up to the new main without a forced push.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { git, json, matches, options, run, shared } from './lib.mjs';
import { isTeam, teamOf } from './checks/owners.mjs';

const o = options(process.argv.slice(2), ['go']);
const number = o._[0];
if (o._.length !== 1 || !/^\d+$/.test(number)) stop('Say the number of the pull request: npm run land -- 41');
const go = o.go === true;
const owners = json('OWNERS.json');
const ROUNDS = 6;

// ------------------------------------------------------------------ is it ready?

const slug = git('remote', 'get-url', 'origin')?.match(/([^/:]+\/[^/]+?)(?:\.git)?\/?$/)?.[1];
if (!slug) stop('There is no remote called origin.');
const pull = gh(`repos/${slug}/pulls/${number}`);
const branch = git('branch', '--show-current');
const [, tag, rest] = pull.title.match(/^\[([a-z0-9-]+)\]\s*(.*)$/i) ?? [];
const team = tag?.toLowerCase() === 'revert' ? 'harbour' : tag?.toLowerCase();

if (pull.merged || pull.state !== 'open') stop(`Pull request ${number} is ${pull.merged ? 'already merged' : pull.state}.`);
if (pull.draft) stop(`Pull request ${number} is still a draft.`);
if (pull.base.ref !== 'main') stop(`It goes to ${pull.base.ref}, not to main.`);
if (!team || !isTeam(team, owners) || !rest) stop(`The title must be "[<team>] what it does". It is "${pull.title}".`);
if (pull.head.ref !== branch) stop(`It comes from the branch ${pull.head.ref}, and you are on ${branch || 'no branch'}.`);
if (git('status', '--porcelain')) stop('Something here is not committed.');
fetch();
if (pull.head.sha !== git('rev-parse', 'HEAD')) stop('Your last commit is not in the pull request. Push first.');

const line = [...(pull.body ?? '').matchAll(/gate ok (\S+) ([0-9a-f]{7,40}) on main ([0-9a-f]{7,40})((?: [a-z-]+)*)/g)].at(-1);
if (!line) stop('The text holds no line "gate ok <team> <commit> on main <commit>". Run npm run gate and put its last line there.');
const [, by, gated, onMain, how] = line;
if (by !== team) stop(`The gate ran for ${by}, and the title says ${team}.`);
for (const word of ['quick', 'only-some-checks', 'without-private']) if (how.split(' ').includes(word)) stop(`That gate was not the whole one (${word}). Landing needs the whole gate.`);
const since = git('log', '--no-merges', '--format=%h %s', `${gated}..HEAD`, '^origin/main');
if (since === null) stop(`The gate ran for ${gated}, which is not part of this branch.`);
if (since) stop(`There are commits the gate has not seen:\n${since}`);

const touched = () => (git('diff', '--name-only', '--no-renames', 'origin/main...HEAD') ?? '').split('\n').filter(Boolean);
const heavy = touched().filter((f) => matches(f, owners.shared));
if (heavy.length > 0 && !how.split(' ').includes('heavy')) stop(`A shared path needs the gate with --heavy: ${heavy.slice(0, 5).join(', ')}`);
if (touched().length === 0) stop('It changes nothing that is not on main already.');

console.log(`${pull.title}\n${touched().length} files, gated at ${gated} on main ${onMain}`);

// ------------------------------------------------------------------ until main stands still

let passed = same(gated, 'HEAD') && same(onMain, 'origin/main');
for (let round = 1; ; round++) {
  if (round > ROUNDS) stop(`Main moved ${ROUNDS} times while this was trying. Run it again.`);
  const behind = Number(git('rev-list', '--count', 'HEAD..origin/main'));
  if (behind > 0) {
    step(`merge main into ${branch}, ${behind} ${behind === 1 ? 'commit' : 'commits'}`, () => {
      const r = run('git', ['merge', '--no-edit', 'origin/main']);
      if (r.code === 0) return;
      const both = git('diff', '--name-only', '--diff-filter=U');
      git('merge', '--abort');
      stop(`Main and your branch do not fit together. Merge by hand, run the gate, and start again:\n${both}`);
    });
  }
  if (behind > 0 || !passed) step('run the quick gate and push', () => {
    const r = run('node', ['tools/gate.mjs', `--team=${team}`, '--quick', `--title=${pull.title}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    if (r.code !== 0) stop(`${r.out}\nThe gate refuses this together with the main of now. Nothing was merged.`);
    passed = true;
    if (run('git', ['push', '--quiet', 'origin', `HEAD:refs/heads/${branch}`]).code !== 0) stop('The branch could not be pushed.');
  });
  if (go) {
    fetch();
    if (!holdsMain()) continue;
  }
  if (step(`merge pull request ${number} with a merge commit`, merge) !== 'again') break;
}
step(`bring ${branch} up to main and push it`, () => {
  fetch();
  const r = run('git', ['merge', '--ff-only', '--quiet', 'origin/main']);
  if (r.code !== 0) stop(`It is merged, but your branch could not follow main: ${r.err}`);
  if (run('git', ['push', '--quiet', 'origin', `HEAD:refs/heads/${branch}`]).code !== 0) stop('It is merged, but your branch could not be pushed.');
});

// ------------------------------------------------------------------ who waits for it?

const commit = go ? git('rev-parse', '--short=9', 'HEAD') : '<commit>';
console.log(go ? `\nLanded at ${commit}.` : '\nNothing was changed. Do it with --go.');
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
  const trailers = git('log', '-1', '--no-merges', '--format=%(trailers:only,unfold)', 'HEAD')?.trim();
  const sign = git('config', '--type=bool', 'commit.gpgsign') === 'true' ? ['-S'] : [];
  const message = `${pull.title} (#${number})${trailers ? `\n\n${trailers}` : ''}`;
  const made = run('git', ['commit-tree', ...sign, 'HEAD^{tree}', '-p', 'origin/main', '-p', 'HEAD', '-m', message]);
  if (made.code !== 0) stop(`The merge commit could not be made: ${made.err.trim()}`);
  const pushed = run('git', ['push', '--quiet', 'origin', `${made.out.trim()}:refs/heads/main`]);
  if (pushed.code === 0) return 'merged';
  fetch();
  if (!holdsMain()) return 'again';
  return stop(`Main could not be pushed: ${pushed.err.trim()}`);
}
function holdsMain() { return run('git', ['merge-base', '--is-ancestor', 'origin/main', 'HEAD']).code === 0; }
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
