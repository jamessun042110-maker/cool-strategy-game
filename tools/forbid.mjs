/**
 * Makes the private lists for the gate: for each folder one file of hashes, one for every run of eight words in it.
 * Programs are divided: their comments and what stands in quotes count like any text, the code itself goes into a second list
 * (...-code-8grams.bin), which refuses only long copies, because import lines and styles look alike everywhere.
 *
 *   node tools/forbid.mjs <folder> [<folder> ...] [--to=<folder>] [--open=<file>,<file>] [--with-plan]
 *
 * The two calls that made the present lists, with S=/mnt/project-files/build/shs and
 * O=$S/tables/numbers.json,$S/port/rules.mjs,$S/golden/numbers.json:
 *   node tools/forbid.mjs $S/source $S/module $S/data $S/examples /mnt/project-files/research /mnt/project-files/uploads/hearth --open=$O
 *   node tools/forbid.mjs $S --open=$O --with-plan
 *
 * It writes only to the shared folder. Nothing it reads or writes belongs into the repository.
 * --open names files that may be published although they lie in a private folder: the tables, rules and golden calls that Mind takes over.
 * The engine of the SHS study was written against our contracts, so what stands in packages/contracts/src/index.ts is ours and is left out, and so is the head of the page, which every page has.
 * --with-plan leaves out PLAN.md and docs/plan as well. Use it only for texts that quote the plan, such as the study's specification.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { files, isBinary, options, read, root } from './lib.mjs';
import { folder, plain, runsOf, writeRuns } from './checks/private.mjs';
import { CODE, views } from './checks/syntax.mjs';

const { _: from, to = folder(), open = '', 'with-plan': withPlan = false } = options(process.argv.slice(2), ['to', 'open', 'with-plan']);
if (from.length === 0) stop('Name at least one private folder.');
if (path.resolve(to).startsWith(root)) stop('The lists never go into the repository.');

/** Names like the last two folders: build/shs/source becomes shs-source. */
const nameOf = (dir) => path.resolve(dir).split(path.sep).slice(-2).join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-');

const openFiles = open.split(',').filter(Boolean).map((f) => path.resolve(f));
const plan = withPlan ? files().filter((f) => f === 'PLAN.md' || f.startsWith('docs/plan/')).map(read) : [];
const ours = new Set([read('packages/contracts/src/index.ts'), read('apps/game/index.html'), ...plan, ...openFiles.map((f) => readFileSync(f, 'utf8'))].flatMap((t) => [...runsOf(plain(t))].map((r) => r.hash)));

mkdirSync(to, { recursive: true });
for (const dir of from) {
  if (!existsSync(dir)) stop(`${dir} is not there.`);
  const hashes = new Set(), code = new Set();
  let count = 0;
  const skipped = [];
  for (const name of readdirSync(dir, { recursive: true })) {
    const file = path.join(dir, name);
    if (!statSync(file).isFile() || openFiles.includes(path.resolve(file))) continue;
    const bytes = readFileSync(file);
    if (isBinary(bytes)) { skipped.push(name); continue; }
    count++;
    const text = bytes.toString('utf8');
    const [words, program] = divide(name, text);
    for (const { hash } of runsOf(plain(words))) if (!ours.has(hash)) hashes.add(hash);
    if (program) for (const { hash } of runsOf(plain(program))) if (!ours.has(hash)) code.add(hash);
  }
  if (hashes.size === 0) stop(`${dir} holds no text.`);
  writeRuns(path.join(to, `${nameOf(dir)}-8grams.bin`), hashes);
  if (code.size > 0) writeRuns(path.join(to, `${nameOf(dir)}-code-8grams.bin`), code);
  console.log(`${nameOf(dir)}-8grams.bin: ${hashes.size} runs, ${code.size} of code from ${count} files${skipped.length > 0 ? `, not read: ${skipped.join(', ')}` : ''}`);
}
if (!existsSync(path.join(to, 'strings.txt'))) console.log(`Still missing: ${path.join(to, 'strings.txt')}, one forbidden name or address per line.`);

/** What is said in a file, and what is program in it. */
function divide(name, text) {
  if (CODE.test(name)) {
    const view = views([{ file: name, text }]).get(name);
    const comments = view.comments.map(([a, b]) => text.slice(a, b)).join('\n\n');
    return [`${view.said}\n\n${comments}`, text];
  }
  if (/\.html?$/i.test(name)) return [text.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' '), text];
  return [text, null];
}
function stop(why) {
  console.error(why);
  process.exit(1);
}
