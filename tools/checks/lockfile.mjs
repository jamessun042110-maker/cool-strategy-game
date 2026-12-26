/**
 * package-lock.json has to fit the package.json files, or `npm ci` fails for the next worker who starts.
 * The lines about our own packages belong to whoever changes that package. The libraries belong to Harbour.
 */
import { json, run } from '../lib.mjs';

const REPAIR = 'Run npm install --package-lock-only --ignore-scripts and commit package-lock.json';
const ours = (key) => /^(?:packages|apps)\/|^node_modules\/@holds\//.test(key);

/** `before` is the lockfile of main, if somebody else than Harbour changed it. */
export function lockfile(before) {
  const wrong = [];
  const say = (says) => wrong.push({ file: 'package-lock.json', says });
  const r = run('npm', ['ci', '--dry-run', '--offline', '--ignore-scripts', '--no-audit', '--no-fund']);
  if (r.code !== 0) {
    const why = r.err.split('\n').map((l) => l.replace(/^npm (?:error|ERR!) ?/, '').trim()).filter((l) => /^(?:Missing|Invalid)/.test(l));
    say(`does not fit the package.json files. ${REPAIR}${why.length > 0 ? `. ${why.slice(0, 3).join('. ')}` : ''}`);
  }
  if (before) {
    const [a, b] = [JSON.parse(before).packages, json('package-lock.json').packages];
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!ours(key) && JSON.stringify(a[key]) !== JSON.stringify(b[key])) say(`${key || 'the first entry'}: libraries belong to Harbour. ${REPAIR}, and if this stays, ask Harbour`);
    }
  }
  return wrong;
}
