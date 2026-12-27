/**
 * package-lock.json has to fit the package.json files, or `npm ci` fails for the next worker who starts.
 * The lines about our own packages belong to whoever changes that package. The libraries belong to Harbour.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { has, json, root, run } from '../lib.mjs';

const REPAIR = 'Run npm install --package-lock-only --ignore-scripts and commit package-lock.json';
const ours = (key) => /^(?:packages|apps)\/|^node_modules\/@holds\//.test(key);

/** `before` is the lockfile of main, if somebody else than Harbour changed it. */
export function lockfile(before) {
  const wrong = [];
  const say = (says) => wrong.push({ file: 'package-lock.json', says });
  // Even a dry run writes into node_modules what it would have installed, and `npm install` believes that later on. So the note is put back.
  const note = path.join(root, 'node_modules/.package-lock.json'), said = existsSync(note) ? readFileSync(note) : null;
  const r = run('npm', ['ci', '--dry-run', '--offline', '--ignore-scripts', '--no-audit', '--no-fund']);
  if (said) writeFileSync(note, said);
  if (r.code !== 0) {
    const why = r.err.split('\n').map((l) => l.replace(/^npm (?:error|ERR!) ?/, '').trim()).filter((l) => /^(?:Missing|Invalid)/.test(l));
    say(`does not fit the package.json files. ${REPAIR}${why.length > 0 ? `. ${why.slice(0, 3).join('. ')}` : ''}`);
  }
  const old = stale();
  if (old.length > 0) say(`your node_modules is older than this file (${old.slice(0, 3).join(', ')}${old.length > 3 ? ` and ${old.length - 3} more` : ''}). Run npm ci. Until then tests and pages fail for reasons that nobody can see`);
  if (before) {
    const [a, b] = [JSON.parse(before).packages, json('package-lock.json').packages];
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!ours(key) && JSON.stringify(a[key]) !== JSON.stringify(b[key])) say(`${key || 'the first entry'}: libraries belong to Harbour. ${REPAIR}, and if this stays, ask Harbour`);
    }
  }
  return wrong;
}
/** The libraries that package-lock.json names and node_modules holds in another version or not at all. What npm left out on this machine is optional and does not count. */
function stale() {
  return Object.entries(json('package-lock.json').packages)
    .filter(([key, p]) => key.startsWith('node_modules/') && !p.link)
    .filter(([key, p]) => { const own = `${key}/package.json`; return has(own) ? json(own).version !== p.version : !p.optional && !p.devOptional && !p.peer; })
    .map(([key]) => key.replace(/^.*node_modules\//, ''));
}
