/**
 * A numbered release from the last green commit of main. `npm run release` does all of it:
 *
 *   1. builds the game and `play` with tools/play/freeze.ts, and copies them to /mnt/project-files/play/<number>/
 *   2. opens every canned view and takes the pictures of the comparison sheet: /mnt/project-files/build/sheet/<number>/
 *   3. writes the number, the commit and what is new into /mnt/project-files/build/releases.json. The server takes no tags from our containers, so this list is the only record
 *   4. leaves the folder for the private page in dist/page. Publishing it is one call that only a worker can make, and the last lines say how
 *
 *   --stage=2         the middle number, from now on. Without it, the one of the last release
 *   --commit=<commit> this commit instead of the last green one
 *   --try             does 1 and 2 in ~/release and nothing in the shared folder
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { git, options, root, run as anywhere, shared } from './lib.mjs';

const o = options(process.argv.slice(2), ['stage', 'commit', 'try']);
const top = path.join(homedir(), 'release');
const copy = path.join(top, 'work');
const list = path.join(shared, 'releases.json');
const run = (command, args, more = {}) => {
  const r = anywhere(command, args, { cwd: copy, ...more });
  if (r.code !== 0) stop(`${command} ${args.join(' ')}\n${r.out}${r.err}`);
  return r.out.trimEnd();
};

// ------------------------------------------------------------------ which commit, and which number

mkdirSync(top, { recursive: true });
if (!existsSync(copy) && anywhere('git', ['clone', '--quiet', git('remote', 'get-url', 'origin'), copy]).code !== 0) stop('main could not be copied.');
run('git', ['fetch', '--quiet', 'origin', 'main']);
const state = existsSync(path.join(shared, 'main/state.json')) ? JSON.parse(readFileSync(path.join(shared, 'main/state.json'), 'utf8')) : {};
const commit = run('git', ['rev-parse', typeof o.commit === 'string' ? o.commit : state.green ?? stop('The watch has not seen a green main yet. Run node tools/watch.mjs --once')]);
if (state.red) console.log(`Main has been red since ${state.red.since}. This releases the last green commit, ${commit.slice(0, 9)}.`);
const releases = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : [];
const last = releases.at(-1);
if (last?.commit === commit && !o.try) stop(`${last.number} is this very commit. There is nothing new.`);
const stage = Number(o.stage ?? last?.number.split('.')[1] ?? 1);
const same = releases.filter((r) => r.number.startsWith(`0.${stage}.`));
const number = `0.${stage}.${same.length > 0 ? Math.max(...same.map((r) => Number(r.number.split('.')[2]))) + 1 : 1}`;
const news = run('git', ['log', '--first-parent', '--format=%s', last ? `${last.commit}..${commit}` : commit]).split('\n').filter(Boolean);
if (last && news.length === 0 && !o.try) stop(`${commit.slice(0, 9)} is older than ${last.number}.`);

// ------------------------------------------------------------------ build

const locked = () => anywhere('git', ['rev-parse', 'HEAD:package-lock.json'], { cwd: copy }).out;
const before = existsSync(path.join(copy, 'node_modules')) ? locked() : null;
run('git', ['checkout', '--quiet', '--force', '--detach', commit]);
run('git', ['clean', '--quiet', '--force', '-d']);
if (locked() !== before) run('npm', ['ci', '--no-audit', '--no-fund', '--silent']);
const frozen = path.join(top, number), page = path.join(root, 'dist/page'), lab = path.join(root, 'dist/lab'), sheet = path.join(top, `sheet-${number}`);
for (const old of [frozen, page, sheet]) rmSync(old, { recursive: true, force: true });
console.log(`${number} from ${commit.slice(0, 9)}, ${news.length} new`);
// The game shows the number at its foot and writes it into every save.
run('node', ['tools/play/freeze.ts', `--out=${frozen}`, `--build=${number}`], { env: { ...process.env, VITE_BUILD: number } });
cpSync(path.join(frozen, 'game'), page, { recursive: true });
const about = 'A single-player strategy game that runs in the browser. You are the warden of a small river town in an invented country about two thousand years ago. You give people one sentence and they fill the gaps, and a place stays yours only while somebody there has a reason to stay. This is a working copy of a game that is still being built.';
const index = readFileSync(path.join(page, 'index.html'), 'utf8');
// The address of a private page takes no question mark, only a name behind a #, so #rules opens what ?rules opens. Without a name the written first
// night opens, because the night on the real rules is not as good yet. When it is, Direction says so and FIRST becomes null.
const FIRST = 'rehearsal';
const doors = `(() => {
      const names = ['rules', 'rehearsal', 'plain'], door = names.find((n) => location.hash === '#' + n) ?? ${JSON.stringify(FIRST)};
      const rest = location.search.slice(1).split('&').filter((x) => x && !names.includes(x.split('=')[0]));
      if (door) history.replaceState(null, '', '?' + [door, ...rest].join('&') + location.hash);
      addEventListener('hashchange', () => location.reload());
    })();`;
writeFileSync(path.join(page, 'index.html'), index.replace('</title>', `</title>\n    <meta name="claude:search" content="${about}" />\n    <script>${doors}</script>`));
// The Lab has a private page of its own.
run('npx', ['vite', 'build', 'apps/lab', '--bypass-lock', '--emptyOutDir', '--logLevel=error', `--outDir=${lab}`]);
const aboutLab = 'The Lab of a strategy game that is being built. Pick a personality code of the sixteen-type kind, and one invented person with that code answers twelve situations: a rebuke, a gift, an order full of gaps, an open camp. Two people can stand side by side, and every scene can be marked as ringing true or false. A long, quiet page of text with sewn faces, like a reader\'s proof.';
writeFileSync(path.join(lab, 'index.html'), readFileSync(path.join(lab, 'index.html'), 'utf8').replace('</title>', `</title>\n    <meta name="claude:search" content="${aboutLab}" />`));

// ------------------------------------------------------------------ the comparison sheet

// Always with the tool of now, so that two sheets differ only in the game.
const pictures = run('node', [path.join(root, 'tools/sheet.mjs'), `--game=${path.join(frozen, 'game')}`, `--out=${sheet}`, `--title=${number}`, ...(last ? [`--last=${last.number}`] : [])]);
console.log(pictures);
// Voice's page of dialogue: always the same facts and people, so that only the writing differs.
if (existsSync(path.join(copy, 'packages/voice/lab/page.ts'))) run('node', ['packages/voice/lab/page.ts', `${sheet}/`]);

if (o.try) {
  console.log(`\nOnly tried. Look at ${sheet} and play ${frozen}/play open`);
  process.exit(0);
}

// ------------------------------------------------------------------ hand it over

const to = path.join(shared, '../play', number);
if (existsSync(to)) stop(`${to} is there already, and a frozen build is never changed.`);
cpSync(frozen, to, { recursive: true });
cpSync(sheet, path.join(shared, 'sheet', number), { recursive: true });
// A network drive: what was written is read once more.
for (const name of readdirSync(frozen, { recursive: true })) if (statSync(path.join(frozen, name)).isFile() && statSync(path.join(to, name)).size !== statSync(path.join(frozen, name)).size) stop(`${name} did not arrive whole in ${to}`);
releases.push({ number, commit, made: new Date().toISOString(), news });
writeFileSync(list, `${JSON.stringify(releases, null, 2)}\n`);

console.log(`
Released ${number}.
  to play     ${path.resolve(to)}
  the sheet   ${path.join(shared, 'sheet', number)}
  two pages   publish_files with mode "replace" and the slugs in ${path.join(shared, 'page.json')}, the game from ${page} and the Lab from ${lab}, each file under its path below that folder`);
for (const line of news) console.log(`  new: ${line}`);

function stop(why) {
  console.error(`release: ${why}`);
  process.exit(1);
}
