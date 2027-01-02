/**
 * The nightly table of PLAN.md, section 8: its thirteen questions and one about old copies, each with a number, a target and a team that owns it.
 *   npm run night -w @holds/league -- --minutes=300 --out=/mnt/project-files/build/league     the night
 *   npm run night -w @holds/league -- --minutes=1                                             a look, printed and not kept
 *   [--only=choices,force] [--seed=1] [--stub=war]
 * World after world is played by everybody the questions ask for, until the time is up. Every night has worlds of its own, so that nothing can
 * be tuned to them. The table names its first seed, and --seed plays the same worlds again. Only the breeder goes on from where it stands.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isMainThread } from 'node:worker_threads';
import { canPlay, isStub, players, WAYS } from '@holds/robots';
import { stubsIn } from '@holds/whole';
import { breed, type Herd } from './breed.ts';
import { crowd, serve, Words } from './crowd.ts';
import { doing, type Job, type Told } from './jobs.ts';
import { Night, QUESTIONS } from './questions.ts';
import { asText, type Page } from './table.ts';

const words = new Words().only('minutes', 'out', 'only', 'seed', 'stub'), stubs = stubsIn(words.all);
serve(doing(stubs));

if (isMainThread) {
  const from = performance.now(), minutes = words.number('minutes', 1), out = words.text('out', ''), only = words.text('only', '').split(',').filter(Boolean);
  const date = new Date().toISOString().slice(0, 10), first = words.number('seed', 1000 * (Math.floor(Date.now() / 86_400_000) - 20_000));
  const wrong = only.filter((id) => !QUESTIONS.some((q) => q.id === id));
  if (wrong.length > 0) throw new Error(`There is no question ${wrong.join(', ')}. There are: ${QUESTIONS.map((q) => q.id).join(', ')}.`);
  const asked = QUESTIONS.filter((q) => only.length === 0 || only.includes(q.id)), ids = (await players()).map((p) => p.id), cache = path.join(process.cwd(), '.cache');
  mkdirSync(cache, { recursive: true });
  const note: string[] = [];
  // The copycat needs somebody to copy: the best of eight reigns in worlds that nobody plays tonight.
  if (asked.some((q) => q.id === 'memorising')) {
    const tried = await crowd<Job, Told>(import.meta.url, Array.from({ length: 8 }, (_, i): Job => ({ what: 'winner', seed: first - 1 - i, player: i % 2 === 0 ? 'attentive' : WAYS[i % WAYS.length]! })));
    const best = tried.flatMap((t) => (t.ok && t.winner ? [t.winner] : [])).sort((a, b) => b.households - a.households)[0], file = path.join(cache, `winner-${first}.json`);
    if (best) { writeFileSync(file, JSON.stringify(best.steps)); process.env['HOLDS_WINNER'] = file; }
  }
  // A third of the night goes to the breeder, and a quarter of that to the last round between its best. It goes on where it stopped last night.
  if (asked.some((q) => q.id === 'breeder')) {
    const kept = path.join(out || cache, 'bred.json'), before = existsSync(kept) ? (JSON.parse(readFileSync(kept, 'utf8')) as Herd) : null, start = performance.now();
    const after = (share: number) => (): boolean => performance.now() - start > minutes * 20_000 * share;
    const herd = await breed(before, first, after(0.75), (jobs) => crowd<Job, Told>(import.meta.url, jobs), after(1)), file = path.join(cache, `bred-${first}.json`);
    writeFileSync(kept, JSON.stringify(herd));
    writeFileSync(file, JSON.stringify(herd.best));
    process.env['HOLDS_BRED'] = file;
    note.push(`The breeder has come to generation ${herd.generation}. In its last round it chose among four. Its best list: ${herd.words}.`);
  }
  // Some questions have another player in every world. Whoever was bred or can be copied is there by now.
  const missing = new Map(asked.map((q) => [q.id, [...new Set(Array.from({ length: 48 }, (_, i) => q.jobs(first + i)).flat().map((j) => j.player).filter((p) => !canPlay(p, ids)))]]));
  // Whatever stands in the shared folder is written once, when it is finished. Until then it lies beside this file.
  const lines = out ? path.join(cache, `night-${date}-${first}.jsonl`) : '';
  if (lines) writeFileSync(lines, '');

  /** Every reign once, however many questions ask for it. A world that was begun is finished, so that no question gets half of its players. */
  function* jobs(): Generator<Job> {
    // The worlds behind the 900th belong to the next night.
    for (let seed = first; seed === first || (seed < first + 900 && performance.now() - from < minutes * 60_000); seed++) {
      const seen = new Set<string>();
      for (const q of asked) for (const job of missing.get(q.id)!.length > 0 ? q.jobs(seed).filter((j) => canPlay(j.player, ids)) : q.jobs(seed)) {
        const key = JSON.stringify(job);
        if (!seen.has(key)) { seen.add(key); yield job; }
      }
    }
  }
  let done = 0;
  const told = await crowd<Job, Told>(import.meta.url, jobs(), (t) => {
    if (lines) appendFileSync(lines, `${JSON.stringify(t)}\n`);
    if (++done % 100 === 0) console.error(`${done} played, world ${t.job.seed - first + 1}, ${Math.round((performance.now() - from) / 60_000)} minutes`);
  });
  const night = new Night(told), page: Page = {
    date, first, note, worlds: night.seeds.length, played: told.length, minutes: Math.round((performance.now() - from) / 6000) / 10,
    rows: asked.map((q) => ({ id: q.id, asks: q.asks, owner: q.owner, stubs: q.needs.filter((p) => isStub(p, stubs)), missing: missing.get(q.id)!, findings: q.read(night) })),
    crashed: told.filter((t) => !t.ok).map((t) => ({ job: t.job, crash: t.ok ? '' : t.crash })), broken: told.filter((t) => t.broken.length > 0).map((t) => ({ job: t.job, broken: t.broken })),
  };
  const text = asText(page);
  console.log(text);
  if (out) {
    mkdirSync(out, { recursive: true });
    writeFileSync(path.join(out, `${date}.json`), JSON.stringify(page));
    writeFileSync(path.join(out, `${date}.md`), text);
    writeFileSync(path.join(out, 'table.md'), text);
  }
}
