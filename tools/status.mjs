/**
 * Who waits for whom, what waits to land, and who has gone quiet. Harbour runs it every hour: `node tools/status.mjs`
 *
 * It reads the boards, the branches and the open pull requests, and writes main/status.md in the shared folder. A team counts as quiet when
 * it has neither pushed nor changed its board for three hours. The last lines on the screen name those teams, because somebody must write to them.
 *
 *   --since=<time>   count from this moment at the earliest, for example the end of a pause: --since=2026-12-27T03:06Z
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { api, git, json, options, shared, slug } from './lib.mjs';
import { teamOf } from './checks/owners.mjs';

const QUIET = 3 * 60;
const o = options(process.argv.slice(2), ['since']);
const now = Date.now(), from = typeof o.since === 'string' ? Date.parse(o.since) : 0;
const minutes = (time) => Math.round((now - Math.max(time, from)) / 60_000);
const ago = (m) => (m < 90 ? `${m} min` : `${Math.round(m / 6) / 10} h`);

git('fetch', '--quiet', '--prune', 'origin', '+refs/heads/*:refs/remotes/origin/*');
const pushed = new Map((git('for-each-ref', '--format=%(refname:lstrip=3) %(committerdate:unix)', 'refs/remotes/origin') ?? '').split('\n').map((l) => l.split(' ')).map(([b, t]) => [b, Number(t) * 1000]));
const landed = new Map();
for (const line of (git('log', '--first-parent', '--format=%ct %s', 'origin/main') ?? '').split('\n')) {
  const [, time, team] = line.match(/^(\d+) \[([a-z0-9-]+)\]/) ?? [];
  if (team && !landed.has(team)) landed.set(team, Number(time) * 1000);
}
const pulls = api(`repos/${slug()}/pulls?state=open&per_page=100`);
const state = existsSync(path.join(shared, 'main/state.json')) ? JSON.parse(readFileSync(path.join(shared, 'main/state.json'), 'utf8')) : {};
const owners = json('OWNERS.json');

const teams = readdirSync(path.join(shared, 'board')).filter((f) => f.endsWith('.md')).map((f) => {
  const file = path.join(shared, 'board', f), text = readFileSync(file, 'utf8');
  const branch = text.match(/claude\/project-thread-[a-z0-9]+/)?.[0] ?? null;
  // A board that names no branch, or a branch that is gone, is no reason to call somebody quiet: then only the board counts.
  const last = Math.max(statSync(file).mtimeMs, pushed.get(branch) ?? 0, landed.get(f.slice(0, -3)) ?? 0);
  return { name: f.slice(0, -3), branch, quiet: minutes(last), landed: landed.get(f.slice(0, -3)), needs: needsOf(text), ended: /^\W*(?:closed|finished|ended)\b/im.test(text.split('\n').slice(0, 6).join('\n')) };
});
const silent = teams.filter((t) => !t.ended && t.quiet >= QUIET);

const page = [
  `# Status, ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  '',
  `Main: ${state.red ? `RED since ${state.red.since.slice(11, 16)}: ${state.red.merges.map((m) => m.says).join('; ')}` : `green at ${state.green?.slice(0, 9)}, looked at ${state.when?.slice(11, 16)}`}`,
  '',
  '## Who waits for whom',
  ...teams.flatMap((t) => t.needs.map((n) => `- **${t.name}** ${n.of.length > 0 ? `waits for **${n.of.join(', ')}**` : 'waits'}: ${n.says}`)),
  '',
  '## Waiting to land',
  ...(pulls.length > 0 ? pulls.map((p) => `- #${p.number} ${p.title}, open for ${ago(minutes(Date.parse(p.created_at)))}`) : ['- nothing']),
  '',
  '## Last sign of life',
  '| Team | Pushed or wrote | Last on main | Branch |', '|---|---|---|---|',
  ...teams.sort((a, b) => b.quiet - a.quiet).map((t) => `| ${t.name} | ${t.ended ? 'finished' : `${ago(t.quiet)} ago${t.quiet >= QUIET ? ', QUIET' : ''}`} | ${t.landed ? `${ago(Math.round((now - t.landed) / 60_000))} ago` : 'nothing yet'} | ${t.branch ?? 'not named'} |`),
  '',
].join('\n');
mkdirSync(path.join(shared, 'main'), { recursive: true });
writeFileSync(path.join(shared, 'main/status.md'), page);
console.log(page);
console.log(silent.length > 0 ? `QUIET FOR THREE HOURS: ${silent.map((t) => `${t.name} (${ago(t.quiet)})`).join(', ')}. Write to them first, then to the coordinator.` : 'Nobody is quiet.');

/** Lines like "- need: hold from land, until then I use the stub", with the teams they name. */
function needsOf(text) {
  return text.split('\n').filter((l) => /^\W*need\W*:/i.test(l)).map((l) => l.replace(/^\W*need\W*:\W*/i, '').trim()).filter((l) => l && !/^(?:nothing|none|nobody)\b/i.test(l))
    .map((says) => ({ says, of: owners.teams.filter((t) => new RegExp(`\\b(?:from|by|of|for)\\s+\\W*${teamOf(t)}\\b`, 'i').test(says) || new RegExp(`^\\W*${t}\\b`, 'i').test(says)) }));
}
