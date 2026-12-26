/**
 * Git runs this before every push, because a branch of a public repository is public from its first minute, long before the gate sees it.
 * It looks for private text in what would be pushed: the files, everything the new commits ever held, their messages and their authors.
 * Git finds it through tools/hooks. `npm ci`, the gate and land switch that on.
 */
import { readFileSync } from 'node:fs';
import { git, isBinary, root, run } from './lib.mjs';
import { pastFiles, words } from './checks/history.mjs';
import { engine, folder, privateText, readLists } from './checks/private.mjs';

const NOTHING = /^0+$/;
const wrong = [];
let lists = null, back = 'origin/main';
// One line for each branch: <local name> <local commit> <remote name> <remote commit>
for (const line of readFileSync(0, 'utf8').split('\n').filter(Boolean)) {
  const [, ours, , theirs] = line.split(' ');
  if (NOTHING.test(ours)) continue;
  lists ??= readLists();
  if (lists.missing) stop(`the private lists cannot be read, so nobody knows whether this gives something private away. ${lists.missing}\n${folder()} is needed. Wait a minute and push again, or ask Harbour.`);
  const known = !NOTHING.test(theirs) && git('cat-file', '-t', theirs) ? theirs : null;
  const from = git('merge-base', ours, 'origin/main') ?? known;
  if (known) back = theirs.slice(0, 9);
  if (!from) stop('there is no origin/main here to compare with. Run git fetch origin main.');
  const changed = (git('diff', '--name-only', '--no-renames', '--diff-filter=d', '-z', from, ours) ?? '').split('\0').filter(Boolean);
  const now = changed.flatMap((file) => {
    const bytes = run('git', ['cat-file', 'blob', `${ours}:${file}`], { encoding: 'buffer' }).out;
    return isBinary(bytes) ? [] : [{ file, text: bytes.toString('utf8') }];
  });
  const past = pastFiles(from, ours);
  wrong.push(...engine([...changed, ...past.map((p) => p.file)]), ...privateText([...now, ...past, ...words(from, ours)], lists));
}
if (wrong.length > 0) {
  for (const says of new Set(wrong.map((w) => `  ${w.file}${w.line ? `:${w.line}` : ''}  ${w.says}`))) console.error(says);
  stop(`this would make private text public, so nothing was pushed.
Taking it out in a new commit is not enough, because the old commit would be pushed with it. Do this:
  git reset --soft ${back}     (what was pushed last. Your files stay as they are)
  take the text out, commit again, git merge origin/main, and push.
If an earlier push already held it, tell Harbour at once.`);
}

function stop(why) {
  console.error(`before the push, in ${root}: ${why}`);
  process.exit(1);
}
