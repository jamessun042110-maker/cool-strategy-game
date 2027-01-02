/**
 * Robots play campaigns and look for crashes, dead ends, broken rules, and campaigns that cannot be played again.
 *   npm run campaigns -w @holds/league -- --count=200 [--seed=1] [--player=monkey] [--stub=mind,land] [--length=life]
 * The gate runs this. Of twenty campaigns one is a whole reign with the thirty years after it, three last two years, and sixteen a season.
 */
import { isMainThread } from 'node:worker_threads';
import type { State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { campaign, playerCalled, teamIn, teamOf, Watch, world } from '@holds/robots';
import { copy, stubsIn, whole } from '@holds/whole';
import { crowd, serve, Words } from './crowd.ts';
import { KNOWN } from './known.ts';

const DAYS = { life: Infinity, years: 720, season: 90 } as const;
type Length = keyof typeof DAYS;
interface Job { seed: number; player: string; length: Length }
interface Wrong { team: string; rule: string; what: string }
interface Told { job: Job; acts: number; days: number; bytes: number; ms: number; wrong: Wrong[] }
const words = new Words().only('count', 'seed', 'player', 'length', 'stub'), stubs = stubsIn(words.all);
const usual = (seed: number): Length => (seed % 20 === 0 ? 'life' : seed % 20 <= 3 ? 'years' : 'season');
const order = (j: Job): number => Object.keys(DAYS).indexOf(j.length);
/** A save larger than this no longer fits where browsers keep it. */
const TOO_LARGE = 5_000_000;

async function play(job: Job): Promise<Told> {
  const { seed, length } = job, from = performance.now(), who = await playerCalled(job.player), watch = new Watch();
  // One season in three is played with every slice guarded, so that a system which writes into another's is named.
  const k = whole(content, stubs, { watched: length === 'season' && seed % 3 === 0 });
  const where = world(seed, { first: seed % 2 === 1, rivals: ([0, 1, 2] as const)[seed % 3]! });
  // A picture of the world is taken now and then. The last one must lead to the same end as the campaign itself.
  const every = length === 'life' ? 400 : 20 + (seed % 60);
  let shot: { s: State; acts: number } | null = null, s: State | null = null, acts = 0, bytes = 0, crash: Wrong | null = null;
  try {
    const played = campaign(k, {
      world: where, who, days: DAYS[length], after: 30,
      each(m) {
        s = m.s;
        acts = m.nth;
        if (m.nth % every === 0 && (length !== 'season' || seed % 2 === 0)) shot = { s: copy(s), acts };
        watch.look(m);
      },
    });
    const end = { s: played.s, nth: acts }, then = shot as { s: State; acts: number } | null;
    watch.whole(end);
    bytes = JSON.stringify(played.s).length;
    if (bytes > TOO_LARGE) watch.note('a save stays small', 'time', `after ${acts} acts it has ${bytes} bytes`, end);
    let again = then ? then.s : k.begin(seed, where.setup);
    for (const act of played.acts.slice(then?.acts ?? 0)) again = k.play(again, copy(act)).state;
    if (k.hash(again) !== k.hash(played.s)) watch.note('the same acts give the same world', 'time', then ? `not from the copy made after act ${then.acts}` : 'not from the beginning', end);
  } catch (e) {
    crash = { team: teamIn(e), rule: 'nothing crashes', what: `act ${acts}: ${e instanceof Error ? e.stack : String(e)}` };
  }
  const end = s as State | null, wrong = watch.broken.map((b): Wrong => ({ team: teamOf(b.in, stubs), rule: b.rule, what: `day ${b.day}, act ${b.act}: ${b.what}` }));
  return { job, acts, days: Math.floor((end?.slices.time.now ?? 0) / 1440), bytes, ms: Math.round(performance.now() - from), wrong: crash ? [...wrong, crash] : wrong };
}

serve(play);
if (isMainThread) {
  const count = words.number('count', 100), first = words.number('seed', 1), player = words.text('player', 'monkey'), length = words.text('length', '');
  if (length && !Object.hasOwn(DAYS, length)) throw new Error(`--length is one of ${Object.keys(DAYS).join(', ')}.`);
  await playerCalled(player);
  const jobs = Array.from({ length: count }, (_, i): Job => ({ seed: first + i, player, length: (length as Length) || usual(first + i) }));
  // The long ones first, so that no core sits alone with a whole reign at the end.
  jobs.sort((a, b) => order(a) - order(b) || a.seed - b.seed);
  const from = performance.now(), told = await crowd<Job, Told>(import.meta.url, jobs);
  const most = (of: (t: Told) => number): number => Math.max(...told.map(of)), acts = told.reduce((n, t) => n + t.acts, 0);
  const all = told.flatMap((t) => t.wrong.map((w) => ({ ...w, job: t.job, acts: t.acts }))), known = all.filter((w) => KNOWN.some((x) => x.rule === w.rule && w.what.includes(x.has)));
  const fresh = all.filter((w) => !known.includes(w));
  console.log(`${told.length} campaigns of the ${player}, ${new Set(fresh.map((w) => w.job.seed)).size} of them wrong. ${acts} acts in ${Math.round((performance.now() - from) / 1000)} s.`
    + ` The longest: ${most((t) => t.days)} days, ${most((t) => t.acts)} acts, ${(most((t) => t.ms) / 1000).toFixed(1)} s, ${Math.round(most((t) => t.bytes) / 1000)} kB.`);
  for (const kind of [...new Set(fresh.map((w) => `[${w.team}] ${w.rule}`))].sort()) {
    const same = fresh.filter((w) => `[${w.team}] ${w.rule}` === kind).sort((a, b) => a.acts - b.acts);
    console.log(`\n${kind}: not so in ${same.length} ${same.length === 1 ? 'campaign' : 'campaigns'}.`);
    for (const w of same.slice(0, 2))
      console.log(`  Seed ${w.job.seed}, ${w.what}\n  Again: npm run campaigns -w @holds/league -- --count=1 --seed=${w.job.seed} --length=${w.job.length} --player=${player}${stubs.length > 0 ? ` --stub=${stubs.join(',')}` : ''}`);
  }
  for (const x of KNOWN) { const n = known.filter((w) => w.rule === x.rule && w.what.includes(x.has)).length; if (n > 0) console.log(`\nKnown, and let through until ${x.until}: ${x.rule} (${x.has}), ${n} times. ${x.team} knows.`); }
  if (fresh.length > 0) process.exitCode = 1;
}
