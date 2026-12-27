/**
 * Gates your branch, pushes it, and opens a pull request or brings the open one up to date. After it, only `npm run land` is left.
 *
 *   npm run propose -- --title="[land] Roads that change with the season" --text=notes.md
 *   npm run propose                 again, after more commits: keeps title and text, and puts in the new gate line
 *
 * --text names a file with the text of the pull request, outside the repository or in a place git ignores. It must begin with the two
 * lines about who asked for the work that your instructions give you.
 * --heavy is added by itself when a shared path of OWNERS.json changed.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { api, git, has, json, matches, options, read, run, slug } from './lib.mjs';
import { privateText, readLists } from './checks/private.mjs';
import { isTeam } from './checks/owners.mjs';

const GATE_LINE = /gate ok \S+ [0-9a-f]{7,40} on main [0-9a-f]{7,40}(?: [a-z-]+)*/;
let o;
try { o = options(process.argv.slice(2), ['title', 'text']); } catch (e) { stop(e.message); }
const owners = json('OWNERS.json');
const branch = git('branch', '--show-current');
if (!branch || branch === 'main') stop('You are on no branch of your own.');
if (git('status', '--porcelain')) stop(`Not everything is committed:\n${git('status', '--short')}`);
if (git('rev-parse', '--verify', '--quiet', 'MERGE_HEAD')) stop('A merge is half finished here. End it with git merge --abort. A commit now would throw away what main holds.');

const open = api(`repos/${slug()}/pulls?state=open&head=${slug().split('/')[0]}:${encodeURIComponent(branch)}&base=main`)[0];
const title = typeof o.title === 'string' ? o.title : open?.title;
if (!title) stop('This branch has no open pull request yet. Give --title="[<team>] what it does" and --text=<file>.');
const team = title.match(/^\[([a-z0-9-]+)\]\s*\S/i)?.[1].toLowerCase();
if (!team || !isTeam(team, owners)) stop(`The title must be "[<team>] what it does". It is "${title}".`);
if (has('.team') && read('.team').trim() !== team) stop(`The title says ${team}, and your file .team says ${read('.team').trim()}.`);
if (typeof o.text === 'string' && !existsSync(path.resolve(o.text))) stop(`${o.text} is not there.`);
const text = (typeof o.text === 'string' ? readFileSync(path.resolve(o.text), 'utf8') : open?.body ?? '').replace(/\r/g, '').trim();
if (!text) stop('Give --text=<file> with the text of the pull request.');
if (!text.startsWith('<!--')) stop('The text must begin with the two lines about who asked for the work, as your instructions give them.');
const lists = readLists();
if (lists.missing) stop(`The private lists cannot be read. ${lists.missing}`);
// The two lines that say who asked for the work are allowed to name them.
const wrong = privateText([{ file: 'the title', text: title }, { file: 'the text', text: text.replace(/^(?:<!-- claude-projects-attribution|_Requested by ).*$/gm, '') }], lists);
if (wrong.length > 0) stop(wrong.map((w) => `${w.file}, line ${w.line}: ${w.says}`).join('\n'));

git('fetch', '--quiet', 'origin', 'main');
if (Number(git('rev-list', '--count', 'HEAD..origin/main')) > 0) {
  say('main has moved, so it is merged into your branch first');
  const merged = run('git', ['merge', '--no-edit', 'origin/main']);
  if (merged.code !== 0) {
    const both = git('diff', '--name-only', '--diff-filter=U');
    git('merge', '--abort');
    if (!both) stop(`Git could not merge: ${(merged.err || merged.out).trim()}\nLook at git status, and start again.`);
    stop(`Main and your branch do not fit together. Merge by hand (git merge origin/main), commit, and start again:\n${both}`);
  }
}
const files = (git('diff', '--name-only', '--no-renames', '-z', 'origin/main...HEAD') ?? '').split('\0').filter(Boolean);
if (files.length === 0) stop('Your branch changes nothing that is not on main already.');
const heavy = files.some((f) => matches(f, owners.shared));
say(`the whole gate for ${team}${heavy ? ', with --heavy because a shared path changed' : ''}`);
const gate = run('node', ['tools/gate.mjs', `--team=${team}`, `--title=${title}`, ...(heavy ? ['--heavy'] : [])]);
const line = gate.out.match(GATE_LINE)?.[0];
if (gate.code !== 0 || !line) stop(`${gate.out}${gate.err}\nNothing was pushed.`);

say(`push ${branch}`);
const pushed = run('git', ['push', '--set-upstream', 'origin', `HEAD:refs/heads/${branch}`]);
if (pushed.code !== 0) stop(pushed.err.trim());
const body = GATE_LINE.test(text) ? text.replace(new RegExp(GATE_LINE, 'g'), line) : withGate(text, line);
const pull = open
  ? api(`repos/${slug()}/pulls/${open.number}`, 'PATCH', { title, body })
  : api(`repos/${slug()}/pulls`, 'POST', { title, body, head: branch, base: 'main' });
if (!open) {
  // Both are a courtesy, and it does not matter if GitHub says no.
  const login = body.match(/"github_login":"([^"]+)"/)?.[1];
  if (login) {
    run('gh', ['api', '-X', 'POST', `repos/${slug()}/issues/${pull.number}/assignees`, '-f', `assignees[]=${login}`]);
    run('gh', ['api', '-X', 'POST', `repos/${slug()}/pulls/${pull.number}/requested_reviewers`, '-f', `reviewers[]=${login}`]);
  }
}
console.log(`\n${line}\n${open ? 'Brought up to date' : 'Opened'}: ${pull.html_url}\nPlay what you changed, and then: npm run land -- ${pull.number} --go`);

/** Before the last lines, where the text says who made it. */
function withGate(all, gateLine) {
  const at = all.search(/^\S*\s*(?:🤖\s*)?Generated with /m);
  return at > 0 ? `${all.slice(0, at)}\`${gateLine}\`\n\n${all.slice(at)}` : `${all}\n\n\`${gateLine}\``;
}
function say(what) { console.log(what); }
function stop(why) {
  console.error(`propose: ${why}`);
  process.exit(1);
}
