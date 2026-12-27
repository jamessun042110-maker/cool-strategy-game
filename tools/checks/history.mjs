/**
 * What a branch carries besides its last state. A merge brings every commit of the branch into the public history,
 * so a private text that was committed and taken out again is still given away.
 */
import { spawnSync } from 'node:child_process';
import { git, isBinary, root } from '../lib.mjs';

/** Files as they stood in some commit of from..to and no longer stand in `to`. Text only. */
export function pastFiles(from, to = 'HEAD') {
  const now = new Set((git('ls-tree', '-r', '--format=%(objectname)', to) ?? '').split('\n'));
  const past = new Map();
  for (const line of (git('rev-list', '--objects', `${from}..${to}`) ?? '').split('\n')) {
    const at = line.indexOf(' ');
    if (at > 0 && at < line.length - 1 && !now.has(line.slice(0, at))) past.set(line.slice(0, at), line.slice(at + 1));
  }
  if (past.size === 0) return [];
  const r = spawnSync('git', ['cat-file', '--batch'], { cwd: root, input: [...past.keys()].join('\n'), maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`git cat-file: ${r.stderr}`);
  const found = [];
  for (let i = 0; i < r.stdout.length;) {
    const end = r.stdout.indexOf(10, i);
    const [id, kind, size] = r.stdout.toString('utf8', i, end).split(' ');
    const bytes = r.stdout.subarray(end + 1, end + 1 + Number(size));
    i = end + 2 + Number(size);
    if (kind === 'blob' && !isBinary(bytes)) found.push({ file: past.get(id), text: bytes.toString('utf8') });
  }
  return found;
}
/** Messages and authors of commits are as public as files. */
export function words(from, to = 'HEAD') {
  return [
    { file: 'the name of your branch', text: git('branch', '--show-current') ?? '' },
    { file: 'the messages of your commits', text: git('log', '--format=%B', `${from}..${to}`) ?? '' },
    { file: 'the authors of your commits', text: git('log', '--format=%an <%ae>, %cn <%ce>', `${from}..${to}`) ?? '' },
  ];
}
