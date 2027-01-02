/**
 * Proves `npm run land` and `npm run undo`: a throwaway repository with a main of its own, a GitHub that is one file, and a gate that always says yes, unless
 * a case wants something else. `npm run land:proof` prints a table in half a minute. Harbour runs it after every change of tools/land.mjs or tools/undo.mjs.
 *
 *   --only=<word>   only the cases whose name holds this word
 *   --keep          leave the copies where they are
 */
import { spawn } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { options, root, run } from './lib.mjs';

const o = options(process.argv.slice(2), ['only', 'keep']);
const top = mkdtempSync(path.join(tmpdir(), 'land-proof-'));
const bin = path.join(top, 'bin'), shared = path.join(top, 'shared');
const env = { ...process.env, HOLDS_SHARED: shared, PATH: `${bin}:${process.env.PATH}`, PROOF: top };
for (const who of ['AUTHOR', 'COMMITTER']) { env[`GIT_${who}_NAME`] = 'proof'; env[`GIT_${who}_EMAIL`] = 'proof@example.org'; }
delete env.HOLDS_PORT;

const place = (name) => path.join(top, name);
const git = (name, ...args) => {
  const r = run('git', ['-c', 'commit.gpgsign=false', ...args], { cwd: place(name), env });
  if (r.code !== 0) throw new Error(`git ${args.join(' ')}: ${r.err || r.out}`);
  return r.out.trim();
};
const put = (name, file, text) => { mkdirSync(path.dirname(path.join(place(name), file)), { recursive: true }); writeFileSync(path.join(place(name), file), text); };

// ------------------------------------------------------------------ a small world

mkdirSync(bin);
mkdirSync(path.join(shared, 'forbidden'), { recursive: true });
mkdirSync(path.join(shared, 'board'));
writeFileSync(path.join(shared, 'forbidden/strings.txt'), 'Zebulon Quark\n');
writeFileSync(path.join(shared, 'forbidden/x-8grams.bin'), new Uint8Array(new Float64Array([1]).buffer));
writeFileSync(path.join(shared, 'board/screens.md'), '- need: border pieces from Cloth, until then I use grey lines\n');
// GitHub: a pull request is one file, and it is merged when its last commit is on main.
writeFileSync(path.join(bin, 'gh'), `#!/usr/bin/env node
const { readFileSync } = require('node:fs'), { execFileSync } = require('node:child_process');
const p = JSON.parse(readFileSync(process.env.PROOF + '/pr.json', 'utf8')), git = (...a) => execFileSync('git', ['-C', process.env.PROOF + '/origin.git', ...a], { encoding: 'utf8' }).trim();
const sha = git('rev-parse', p.branch);
let merged = false; try { git('merge-base', '--is-ancestor', sha, 'main'); merged = true; } catch {}
console.log(JSON.stringify({ title: p.title, body: p.body, merged, draft: false, state: merged ? 'closed' : 'open', base: { ref: 'main' }, head: { ref: p.branch, sha } }));
`);
chmodSync(path.join(bin, 'gh'), 0o755);
run('git', ['init', '--quiet', '--bare', '--initial-branch=main', place('origin.git')]);
run('git', ['init', '--quiet', '--initial-branch=main', place('first')]);
for (const file of ['tools', 'OWNERS.json', '.gitignore']) cpSync(path.join(root, file), path.join(place('first'), file), { recursive: true });
rmSync(path.join(place('first'), 'tools/gate-proof.mjs'));
put('first', 'package.json', '{ "type": "module" }\n');
symlinks(place('first'));
// The gate of this world: it fetches as the real one does, runs what the case wants, and says yes.
put('first', 'tools/gate.mjs', `import { execSync } from 'node:child_process';\nexecSync('git fetch -q origin main');\nif (process.env.DURING) execSync(process.env.DURING, { stdio: 'inherit' });\nconsole.log('gate ok');\nprocess.exit(Number(process.env.GATE ?? 0));\n`);
put('first', 'packages/cloth/src/a.ts', 'export const a = 1;\nexport const b = 2;\nexport const c = 3;\n');
git('first', 'add', '--all');
git('first', 'commit', '--quiet', '--message', 'the first day');
git('first', 'remote', 'add', 'origin', place('origin.git'));
git('first', 'push', '--quiet', 'origin', 'main');

function symlinks(where) {
  mkdirSync(where, { recursive: true });
  if (!existsSync(path.join(where, 'node_modules'))) run('ln', ['-s', path.join(root, 'node_modules'), path.join(where, 'node_modules')]);
}

// ------------------------------------------------------------------ what happens in a case

let made = 0;
/** A worker of Cloth with one commit on a branch of its own, gated, pushed, and with an open pull request. */
function open(files, more = {}) {
  const name = `w${++made}`, team = more.team ?? 'cloth';
  run('git', ['clone', '--quiet', place('origin.git'), place(name)], { env });
  symlinks(place(name));
  git(name, 'config', 'commit.gpgsign', 'false');
  git(name, 'checkout', '--quiet', '-b', name);
  for (const [file, text] of Object.entries(files)) put(name, file, text);
  git(name, 'add', '--all');
  git(name, 'commit', '--quiet', '--message', `[${team}] A change`, '--message', 'Session: of-cloth');
  git(name, 'push', '--quiet', 'origin', `HEAD:refs/heads/${name}`);
  const title = more.title ?? `[${team}] A change`;
  writeFileSync(place('pr.json'), JSON.stringify({ branch: name, title, body: more.body ?? `Words.\n\n\`gate ok ${team} ${git(name, 'rev-parse', '--short=9', 'HEAD')} on main ${git(name, 'rev-parse', '--short=9', 'origin/main')}${more.how ?? ''}\`` }));
  return name;
}
/** Somebody else lands in the meantime. */
function moved(files = { [`docs/other${made}.md`]: `${made}\n` }) {
  git('first', 'fetch', '--quiet');
  git('first', 'reset', '--quiet', '--hard', 'origin/main');
  for (const [file, text] of Object.entries(files)) put('first', file, text);
  git('first', 'add', '--all');
  git('first', 'commit', '--quiet', '--message', '[land] Something else', '--message', 'Session: of-land');
  git('first', 'push', '--quiet', 'origin', 'main');
}
const land = (name, more = {}, args = ['41', '--go']) => {
  const r = run('node', ['tools/land.mjs', ...args], { cwd: place(name), env: { ...env, ...more } });
  return { code: r.code, out: (r.out + r.err).trim() };
};
const undo = (what, go, more = {}) => {
  const r = run('node', ['tools/undo.mjs', what, '--why=It was bad.', `--in=${place('undo')}`, ...(go ? [go] : [])], { cwd: place('first'), env: { ...env, ...more } });
  return { code: r.code, out: (r.out + r.err).trim() };
};
const readable = (name, file) => existsSync(path.join(place(name), file));
const onMain = (file) => run('git', ['show', `main:${file}`], { cwd: place('origin.git') }).out;
const last = (format) => run('git', ['log', '-1', `--format=${format}`, 'main'], { cwd: place('origin.git') }).out.trim();
const A = 'packages/cloth/src/a.ts', NEW = 'packages/cloth/src/new.ts';
const more = (name, text) => `cd ${place(name)} && mkdir -p packages/war/src && echo '${text}' > packages/war/src/half.ts && git add --all && git -c commit.gpgsign=false commit --quiet --message half`;

/** Each gives back true, or what is wrong. */
const CASES = [
  ['lands when main stands still', () => {
    const n = open({ [NEW]: 'export {};\n' }), r = land(n);
    return r.code === 0 && onMain(NEW) !== '' && last('%s') === '[cloth] A change (#41)' && /of-cloth/.test(last('%b')) && /screens: - need/.test(r.out) || r.out;
  }],
  ['only says what it would do', () => {
    const n = open({ 'docs/say.md': 'x\n' }), r = land(n, {}, ['41']);
    return r.code === 0 && onMain('docs/say.md') === '' && /--go/.test(r.out) || r.out;
  }],
  ['merges main first when it has moved', () => {
    const n = open({ 'docs/moved.md': 'x\n' });
    moved();
    const r = land(n);
    return r.code === 0 && onMain('docs/moved.md') !== '' && onMain(`docs/other${made}.md`) !== '' && /of-cloth/.test(last('%b')) && !/of-land/.test(last('%b')) || `${r.out}\n${last('%B')}`;
  }],
  ['main moves again and again', () => {
    const n = open({ 'docs/again.md': 'x\n' });
    moved();
    const often = path.join(top, 'often');
    writeFileSync(often, '');
    const move = `[ $(wc -c < ${often}) -lt 8 ] && printf x >> ${often} && cd ${place('first')} && git fetch -q && git reset -q --hard origin/main && cp ${often} docs/often.md && git add --all && git -c commit.gpgsign=false commit -q -m '[land] More' && git push -q origin main || true`;
    const r = land(n, { DURING: move });
    return r.code === 0 && onMain('docs/again.md') !== '' && onMain('docs/often.md') === 'xxxxxxxx' || r.out;
  }],
  ['a commit made while it runs does not come along', () => {
    const n = open({ 'docs/during.md': 'x\n' });
    moved();
    const r = land(n, { DURING: more(n, 'half finished') });
    return r.code === 1 && /has not seen it/.test(r.out) && onMain('packages/war/src/half.ts') === '' && onMain('docs/during.md') === '' || r.out;
  }],
  ['the gate says no together with main', () => {
    const n = open({ 'docs/no.md': 'x\n' });
    moved();
    const r = land(n, { GATE: '1' });
    return r.code === 1 && onMain('docs/no.md') === '' || r.out;
  }],
  ['the same line changed by two people', () => {
    const n = open({ [A]: 'export const a = 7;\nexport const b = 2;\nexport const c = 3;\n' });
    moved({ [A]: 'export const a = 8;\nexport const b = 2;\nexport const c = 3;\n' });
    const r = land(n);
    if (r.code !== 1 || !/do not fit together/.test(r.out) || !r.out.includes(A) || git(n, 'status', '--porcelain')) return r.out;
    // And joined by hand, without a new gate.
    run('git', ['merge', 'origin/main'], { cwd: place(n), env });
    put(n, A, 'export const a = 9;\nexport const b = 2;\nexport const c = 3;\n');
    git(n, 'add', '--all');
    git(n, 'commit', '--quiet', '--message', 'Merge main by hand');
    git(n, 'push', '--quiet', 'origin', `HEAD:refs/heads/${n}`);
    const again = land(n);
    return again.code === 1 && /merged by hand after the gate/.test(again.out) || again.out;
  }],
  ['merged main without help, after the gate', () => {
    const n = open({ 'docs/easy.md': 'x\n' });
    moved();
    git(n, 'fetch', '--quiet');
    git(n, 'merge', '--quiet', '--no-edit', 'origin/main');
    git(n, 'push', '--quiet', 'origin', `HEAD:refs/heads/${n}`);
    const r = land(n);
    return r.code === 0 && onMain('docs/easy.md') !== '' || r.out;
  }],
  ['another git is at work, and then a half finished merge', () => {
    const n = open({ 'docs/lock.md': 'x\n' });
    moved();
    writeFileSync(path.join(place(n), '.git/index.lock'), '');
    const r = land(n);
    rmSync(path.join(place(n), '.git/index.lock'));
    if (r.code !== 1 || /do not fit together/.test(r.out)) return r.out;
    git(n, 'update-ref', 'MERGE_HEAD', 'origin/main');
    const again = land(n);
    return again.code === 1 && /half finished/.test(again.out) && onMain('docs/lock.md') === '' || again.out;
  }],
  ['a private name in the title', () => {
    const r = land(open({ 'docs/name.md': 'x\n' }, { title: '[cloth] As Zebulon Quark drew it' }));
    return r.code === 1 && /private lists/.test(r.out) && !/zebulon/i.test(r.out) && onMain('docs/name.md') === '' || r.out;
  }],
  ['a shared path with a letter of another country', () => {
    const r = land(open({ 'packages/kernel/src/größe.ts': 'export {};\n' }, { team: 'keel' }));
    return r.code === 1 && /--heavy/.test(r.out) || r.out;
  }],
  ['an undoing needs no robots', () => {
    const n = open({ 'packages/kernel/src/zz.ts': 'export {};\n' }, { team: 'harbour', title: '[revert] Something of the kernel' }), r = land(n);
    return r.code === 0 || r.out;
  }],
  ['a commit after the gate', () => {
    const n = open({ 'docs/after.md': 'x\n' });
    put(n, 'docs/after.md', 'y\n');
    git(n, 'commit', '--quiet', '--all', '--message', 'more');
    git(n, 'push', '--quiet', 'origin', `HEAD:refs/heads/${n}`);
    const r = land(n);
    return r.code === 1 && /the gate has not seen/.test(r.out) || r.out;
  }],
  ['only the quick gate', () => { const r = land(open({ 'docs/quick.md': 'x\n' }, { how: ' quick' })); return r.code === 1 && /not the whole one/.test(r.out) || r.out; }],
  ['no line of the gate', () => { const r = land(open({ 'docs/none.md': 'x\n' }, { body: 'Words.' })); return r.code === 1 && /holds no line/.test(r.out) || r.out; }],
  ['a gate for another team', () => { const r = land(open({ 'docs/team.md': 'x\n' }, { title: '[land] A change' })); return r.code === 1 && /The gate ran for cloth/.test(r.out) || r.out; }],
  ['a second time', () => { const n = open({ 'docs/twice.md': 'x\n' }), r = land(n), again = land(n); return r.code === 0 && again.code === 1 && /already merged/.test(again.out) || again.out; }],
  ['two at once in one folder', () => {
    const n = open({ 'docs/two.md': 'x\n' });
    moved();
    // While the first waits for its gate, somebody lands the very same branch.
    const other = `cd ${place('first')} && git fetch -q && git reset -q --hard origin/main && git -c commit.gpgsign=false merge -q --no-ff -m '[cloth] A change (#41)' origin/${n} && git push -q origin main`;
    const r = land(n, { DURING: other });
    return r.code === 1 && /already/.test(r.out) && last('%s') === '[cloth] A change (#41)' || r.out;
  }],
  ['undoes a merge', () => {
    const n = open({ 'docs/bad.md': 'x\n' });
    if (land(n).code !== 0) return 'did not land';
    moved();
    const tried = undo('41'), there = onMain('docs/bad.md'), r = undo('41', '--go');
    if (tried.code !== 0 || there === '' || r.code !== 0 || onMain('docs/bad.md') !== '' || onMain(`docs/other${made}.md`) === '') return `${tried.out}\n${r.out}`;
    if (last('%s') !== 'Revert "[cloth] A change (#41)"' || !/It was bad/.test(last('%b'))) return last('%B');
    // The author brings it back as the message says, and lands it again.
    const back = r.out.match(/git revert --no-edit ([0-9a-f]+)/)?.[1];
    git(n, 'fetch', '--quiet');
    git(n, 'merge', '--quiet', '--no-edit', 'origin/main');
    git(n, 'revert', '--no-edit', back);
    const twice = undo('41', '--go');
    return readable(n, 'docs/bad.md') && twice.code === 1 && /undone already/.test(twice.out) || twice.out;
  }],
  ['undoes nothing that others stand on', () => {
    const n = open({ [A]: 'export const a = 70;\nexport const b = 2;\nexport const c = 3;\n' });
    land(n);
    const commit = run('git', ['rev-parse', 'main'], { cwd: place('origin.git') }).out.trim();
    moved({ [A]: 'export const a = 80;\nexport const b = 2;\nexport const c = 3;\n' });
    const r = undo(commit.slice(0, 9), '--go');
    return r.code === 1 && /later work stands on it/.test(r.out) && r.out.includes(A) || r.out;
  }],
  ['undoes nothing if the gate says no', () => {
    const n = open({ 'docs/still.md': 'x\n' });
    land(n);
    const commit = run('git', ['rev-parse', 'main'], { cwd: place('origin.git') }).out.trim(), r = undo(commit, '--go', { GATE: '1' });
    return r.code === 1 && onMain('docs/still.md') !== '' || r.out;
  }],
  ['somebody came first', () => {
    const n = open({ 'docs/queue.md': 'x\n' }), turns = path.join(shared, 'main/turns'), since = Date.now();
    mkdirSync(turns, { recursive: true });
    writeFileSync(path.join(turns, '7-1.json'), JSON.stringify({ who: '[war] 7', came: since - 9000, until: since + 5000 }));
    writeFileSync(path.join(turns, '8-1.json'), JSON.stringify({ who: '[land] 8', came: since - 9000, until: since - 1 }));
    writeFileSync(path.join(turns, '9-1.json'), '{ "who": "[fac');
    const r = land(n), took = Date.now() - since, left = existsSync(turns) ? readdirSync(turns).filter((f) => f.startsWith('41-')) : [];
    rmSync(turns, { recursive: true });
    return r.code === 0 && took > 4900 && /wait for \[war\] 7/.test(r.out) && !/\[land\] 8/.test(r.out) && left.length === 0 && onMain('docs/queue.md') !== '' || `${took} ms, ${left}\n${r.out}`;
  }],
  ...[
    ['the gate has seen it before its turn comes', { lands: true, said: true }, 1],
    ['those before it give up, and main stands still', {}, 1],
    ['those before it land something else', { lands: true, also: 'docs/also.md' }, 2],
  ].map(([name, what, gates]) => [name, () => {
    const before = open({ [`docs/before${made}.md`]: 'x\n' }), sha = git(before, 'rev-parse', 'HEAD');
    const n = open({ [`docs/ahead${made}.md`]: 'x\n' }), turns = path.join(shared, 'main/turns'), ticket = path.join(turns, '7-1.json'), count = place(`count-${n}`);
    mkdirSync(turns, { recursive: true });
    writeFileSync(ticket, JSON.stringify({ who: '[war] 7', came: Date.now() - 9000, until: Date.now() + 60_000, head: sha }));
    // The one before lands after seven seconds, or only goes away.
    const also = what.also ? `echo x > ${what.also} && git add --all && git -c commit.gpgsign=false commit -q --amend --no-edit && ` : '';
    const lands = what.lands ? `cd ${place('first')} && git fetch -q && git reset -q --hard origin/main && git -c commit.gpgsign=false merge -q --no-ff -m '[war] First' ${sha} && ${also}git push -q origin main; ` : '';
    spawn('sh', ['-c', `sleep 7; ${lands}rm -f ${ticket}`], { env, stdio: 'ignore', detached: true }).unref();
    const r = land(n, { DURING: `printf x >> ${count}` });
    const ran = existsSync(count) ? readFileSync(count, 'utf8').length : 0, left = run('git', ['worktree', 'list'], { cwd: place(n) }).out.trim().split('\n').length;
    return r.code === 0 && ran === gates && left === 1 && git(n, 'for-each-ref', 'refs/holds') === '' && onMain(`docs/ahead${made - 1}.md`) !== '' && (what.lands ? onMain(`docs/before${made - 2}.md`) !== '' : true)
      && /exactly this/.test(r.out) === (what.said === true) || `the gate ran ${ran} times, ${left} folders\n${r.out}`;
  }]),
  ['words it does not know', () => {
    const n = open({ 'docs/words.md': 'x\n' });
    return [['41', '--Go'], ['41', '--go=yes'], ['#41', '--go'], ['--go']].map((a) => land(n, {}, a)).find((r) => r.code !== 1 || /\n\s+at /.test(r.out))?.out ?? true;
  }],
];

let good = 0, all = 0;
for (const [name, work] of CASES) {
  if (o.only && !name.includes(o.only)) continue;
  all++;
  let says;
  try { says = work(); } catch (e) { says = e.stack; }
  if (says === true) good++;
  console.log(`${says === true ? 'as it should' : 'WRONG       '}  ${name}${says === true ? '' : `\n${String(says).split('\n').map((l) => `      ${l}`).join('\n')}`}`);
}
if (o.keep) console.log(`\nThe copies: ${top}`);
else rmSync(top, { recursive: true, force: true });
console.log(`\n${good} of ${all} as they should be`);
process.exit(good === all ? 0 : 1);
