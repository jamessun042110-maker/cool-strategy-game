/** What the scripts in this folder share: commands, git, files, path patterns, and where the shared folder is. */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
export const shared = process.env.HOLDS_SHARED ?? '/mnt/project-files/build';

/** Runs a command and never throws. `out` and `err` are text. */
export function run(command, args, options = {}) {
  const r = spawnSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, ...options });
  return { code: r.status ?? 1, out: r.stdout ?? '', err: r.error ? String(r.error) : (r.stderr ?? '') };
}
/** Runs git and gives its answer, or null if git said no. */
export function git(...args) {
  const r = run('git', args);
  return r.code === 0 ? r.out.trimEnd() : null;
}

/** `--team=mind --quick 12` becomes { team: 'mind', quick: true, _: ['12'] }. An option that is not in `known` is an error. */
export function options(words, known) {
  const got = { _: [] };
  for (const word of words) {
    if (!word.startsWith('--')) { got._.push(word); continue; }
    const [name, ...rest] = word.slice(2).split('=');
    if (!known.includes(name)) throw new Error(`There is no option --${name}. There are: ${known.map((k) => `--${k}`).join(' ')}`);
    got[name] = rest.length > 0 ? rest.join('=') : true;
  }
  return got;
}

export const read = (file) => readFileSync(path.join(root, file), 'utf8');
export const has = (file) => existsSync(path.join(root, file));
export const json = (file) => JSON.parse(read(file));

/** Every file git knows or would take, without what .gitignore leaves out. */
export function files() {
  const list = git('ls-files', '-z', '--cached', '--others', '--exclude-standard') ?? '';
  return [...new Set(list.split('\0'))].filter((f) => f && has(f) && statSync(path.join(root, f)).isFile()).sort();
}
const TEXT = /\.(?:[cm]?[jt]sx?|json|md|html|css|txt|ya?ml|svg)$/i;
/** A file of a kind nobody has thought of counts as text, unless it holds a zero byte, as pictures, fonts and archives do. */
export const isText = (file) => TEXT.test(file) || !isBinary(readFileSync(path.join(root, file)));
export const isBinary = (bytes) => bytes.subarray(0, 8000).includes(0);

/** `*` is one name or a part of one, `**` anything below, `<team>` the name of a team. */
export function pattern(glob) {
  const text = glob.replace(/<team>|\*\*|\*|[.+^${}()|[\]\\]/g, (part) =>
    part === '<team>' ? '(?<team>[a-z]+(?:-\\d+)?)' : part === '**' ? '.*' : part === '*' ? '[^/]*' : `\\${part}`);
  return new RegExp(`^${text}$`);
}
export const matches = (file, globs) => globs.some((g) => pattern(g).test(file));
export const lineAt = (text, index) => text.slice(0, index).split('\n').length;

/** owner/name of the repository on GitHub. */
export function slug() {
  const found = git('remote', 'get-url', 'origin')?.match(/([^/:]+\/[^/]+?)(?:\.git)?\/?$/)?.[1];
  if (!found) throw new Error('There is no remote called origin.');
  return found;
}
/** Asks GitHub. `gh api` is the only way that works in our containers. */
export function api(url, method = 'GET', body) {
  const r = run('gh', ['api', '-X', method, url, ...(body ? ['--input', '-'] : [])], body ? { input: JSON.stringify(body) } : {});
  if (r.code !== 0) throw new Error(`GitHub says no to ${method} ${url}: ${(r.err || r.out).trim()}`);
  return r.out.trim() ? JSON.parse(r.out) : null;
}
