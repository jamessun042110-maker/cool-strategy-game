/**
 * Takes a merge off main again, when it broke something that cannot be repaired within minutes. Only Harbour runs it.
 *
 *   npm run undo -- 41 --why="The page stays white"          tries it in a copy of main and runs the whole gate, and changes nothing
 *   npm run undo -- 41 --why="The page stays white" --go     does it. Instead of the number it also takes the commit of the merge
 *
 * It works in ~/undo, on a copy of main that holds nothing else, so half finished work never comes along. The commit is one that
 * `git revert` made, and it goes straight onto main, as `npm run land` does it. The last lines are the message to the author.
 */
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { git, options, run as anywhere } from './lib.mjs';

let o;
try { o = options(process.argv.slice(2), ['go', 'why', 'in']); } catch (e) { stop(e.message); }
const what = o._[0]?.replace(/^#/, '');
if (o._.length !== 1 || !/^(?:\d{1,5}|[0-9a-f]{7,40})$/.test(what)) stop('Say which merge: npm run undo -- 41 --why="..."');
if (typeof o.why !== 'string' || o.why.trim() === '') stop('Say why, in one sentence for the author: --why="..."');
const copy = path.resolve(o.in ?? path.join(homedir(), 'undo'));
const run = (command, args, more = {}) => anywhere(command, args, { cwd: copy, ...more });
const here = (...args) => { const r = run('git', args); if (r.code !== 0) stop(`git ${args.join(' ')}\n${r.err || r.out}`); return r.out.trimEnd(); };
if (!existsSync(copy) && anywhere('git', ['clone', '--quiet', git('remote', 'get-url', 'origin'), copy]).code !== 0) stop('main could not be copied.');

for (let round = 1; ; round++) {
  if (round > 5) stop('Main moved five times while this was trying. Run it again.');
  run('git', ['revert', '--abort']);
  here('fetch', '--quiet', 'origin', 'main');
  const lock = () => run('git', ['rev-parse', '--verify', '--quiet', 'HEAD:package-lock.json']).out.trim();
  const before = existsSync(path.join(copy, 'node_modules')) ? lock() : null;
  here('checkout', '--quiet', '--force', '--detach', 'origin/main');
  here('clean', '--quiet', '--force', '-d');

  const merges = here('log', '--first-parent', '--format=%H %s', 'origin/main').split('\n').map((l) => ({ commit: l.slice(0, 40), says: l.slice(41) }));
  const merge = merges.find((m) => (/^\d{1,5}$/.test(what) ? m.says.endsWith(`(#${what})`) && !m.says.startsWith('Revert "') : m.commit.startsWith(what)));
  if (!merge) stop(`Main holds no merge ${what}.`);
  const since = merges.indexOf(merge);
  const undone = merges.slice(0, since).find((m) => m.says === `Revert "${merge.says}"`);
  if (undone) stop(`${merge.says} is undone already, at ${undone.commit.slice(0, 9)}.`);

  const parents = here('rev-list', '--parents', '-1', merge.commit).split(' ').length - 1;
  const r = run('git', ['revert', '--no-edit', ...(parents > 1 ? ['-m', '1'] : []), merge.commit]);
  if (r.code !== 0) {
    const both = run('git', ['diff', '--name-only', '--diff-filter=U']).out.trim();
    run('git', ['revert', '--abort']);
    stop(`${merge.says} cannot be taken out alone, because later work stands on it:\n${both || r.err}\nUndo the later one first (${since} have landed since), or repair forward.`);
  }
  const mine = git('log', '-1', '--no-merges', '--grep=^\\[harbour\\]', '--format=%(trailers:only,unfold)')?.trim();
  here('commit', '--quiet', '--amend', '--message', `Revert "${merge.says}"`, '--message', `${o.why.trim()}\n\nThis takes back ${merge.commit.slice(0, 9)}.`, ...(mine ? ['--message', mine] : []));
  if (before !== null ? lock() !== before : existsSync(path.join(copy, 'package-lock.json'))) {
    const n = run('npm', ['ci', '--no-audit', '--no-fund', '--silent']);
    if (n.code !== 0) stop(`npm ci\n${n.out}${n.err}`);
  }
  const commit = here('rev-parse', 'HEAD');
  console.log(`${merge.says}\n${here('diff', '--shortstat', 'origin/main', 'HEAD').trim()}, ${since} landed after it\nthe whole gate on main without it`);
  const gate = run('node', ['tools/gate.mjs', '--team=harbour', `--title=[revert] ${merge.says}`, '--base=origin/main']);
  if (gate.code !== 0) stop(`${gate.out}${gate.err}\nMain is not green without it either. Nothing was changed.`);
  if (o.go !== true) { console.log('\nIt would work, and nothing was changed. Do it with --go.'); break; }

  const pushed = run('git', ['push', '--quiet', 'origin', `${commit}:refs/heads/main`]);
  if (pushed.code !== 0) {
    here('fetch', '--quiet', 'origin', 'main');
    if (run('git', ['merge-base', '--is-ancestor', 'origin/main', commit]).code !== 0) { console.log('main has moved, so once more'); continue; }
    stop(`Main could not be pushed: ${pushed.err.trim()}`);
  }
  console.log(`
Undone at ${commit.slice(0, 9)}. To its author:
  UNDONE ${merge.says} at ${commit.slice(0, 9)}. ${o.why.trim()} Your work is not lost. In your branch: git fetch origin main && git merge origin/main && git revert --no-edit ${commit.slice(0, 9)}. That brings it back. Then repair it, and propose again.`);
  break;
}
function stop(why) {
  console.error(`undo: ${why}`);
  process.exit(1);
}
