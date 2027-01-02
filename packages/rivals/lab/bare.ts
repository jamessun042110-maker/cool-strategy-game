/**
 * Does somebody come for the chest of a ruler who pays no guard, and could they have seen it coming? The player sits still at their seat for two years.
 *   node packages/rivals/lab/bare.ts --count=40 [--guard=0] [--years=2] [--seed=1] [--log]
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import type { BandId, Fact, Make, PowerId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import { rulers } from '../src/index.ts';
import { consent } from '../src/plan/council.ts';
import { look } from '../src/plan/know.ts';
import { isBare } from '../src/plan/make.ts';
import { weigh } from '../src/plan/turn.ts';
import { country, posts } from '../test/country.ts';

const words = process.argv.slice(2), number = (name: string, usual: number): number => Number(words.find((w) => w.startsWith(`--${name}=`))?.split('=')[1] ?? usual), DAY = 1440, YEAR = 360 * DAY;
interface Came { day: number; how: string; of: string; sign: number | null; took: number }
interface Told { seed: number; came: Came[]; signs: number; log: string[] }

/** The same rulers, and what each of them thinks of the player's seat whenever they sit down. */
const asked = (tell: (line: string) => void): Make<'rivals'> => (kit) => {
  const { system } = rulers()(kit);
  return { system: { ...system, due(d, c) {
    const id = (typeof d.data === 'string' ? d.data : (d.data as { who?: PowerId })?.who) as PowerId, w = d.what.startsWith('turn') && words.includes('--why') ? c.mine.powers[id] : undefined, before = c.mine.moods?.[id]?.turns.at(-1), k = w?.head && w.head !== c.s.slices.court.leader ? look(c, w) : null, all = k ? weigh(k, c, 6, null) : [], out = system.due(d, c);
    const now = c.s.slices.time.now, seat = c.mine.powers['w:you']!.seat, i = k?.of(seat), ride = i && c.ask.land.travel(w!.seat, seat, 'rider', now, c.s)?.minutes;
    if (k && i && ride !== undefined && ride <= 4 * DAY && c.mine.moods?.[id]?.turns.at(-1) === now && before !== now) {
      const raid = all.find((p) => p.kind === 'raid' && p.at === seat), best = all[0], says = raid && consent(raid, k, c);
      tell(`   ${Math.floor(now / DAY)} ${id} ride ${(ride / DAY).toFixed(1)} foot ${i.days} counted ${i.counted} men ${i.men} bare ${isBare(k, i, c)} friend ${k.friends.has('w:you')} home ${k.troops.filter((t) => t.whose === id && t.at === w!.seat).reduce((n, t) => n + t.men, 0)} ${raid ? `raid ${raid.points} ${says!.yes ? 'yes' : says!.carries ? 'council no' : `captain ${says!.carrier.does}`}` : 'no raid'} best ${best?.kind} ${best?.at} ${best?.points}`);
    }
    return out;
  } } };
};
function two(seed: number): Told {
  const log: string[] = [], k = whole(content, [], { instead: { land: country, court: posts, rivals: asked((x) => log.push(x)) } }), end = number('years', 2) * YEAR;
  let s = k.begin(seed, { first: false, lastNight: [], rivals: 0 });
  const { leader } = s.slices.court, seat = s.slices.rivals.powers['w:you']!.seat, mine = Object.values(s.slices.war.bands).filter((b) => b.of === 'w:you').map((b) => b.id), men = number('guard', 0);
  // The guard is paid for as long as the lab wants it, so that only its size differs.
  const pay = (): void => { for (const id of mine) if (men === 0) delete s.slices.war.bands[id as BandId]; else if (s.slices.war.bands[id as BandId]) s.slices.war.bands[id as BandId]!.men = men; };
  const seen = new Set<string>(), came: Came[] = [], signs: number[] = [];
  const saw = (f: Fact): void => {
    if (f.where !== seat && !f.who.includes(leader)) return;
    const day = Math.floor(f.at / DAY);
    if (f.kind === 'sign' && f.where === seat && f.data.line.startsWith('sign.rival')) signs.push(day);
    const aim = f.act?.say?.aim, of = Object.values(s.slices.war.bands).find((b) => b.captain === f.by)?.of ?? '';
    if (f.kind === 'came' && (aim === 'raid' || aim === 'take' || aim === 'burn') && f.act?.say?.about === seat && f.where === seat) came.push({ day, how: aim, of, sign: signs.filter((d) => d <= day - 10).at(-1) ?? null, took: 0 });
    const last = came.at(-1);
    if (f.kind === 'raid.done' && f.where === seat && last) last.took += f.data.took.silver ?? 0;
    if (words.includes('--log') && f.where === seat && f.kind !== 'said') log.push(`${seed}: ${day} ${f.kind} ${f.by} ${f.act?.say?.aim ?? ''} ${JSON.stringify(f.data)}`);
  };
  pay();
  while (!s.slices.chronicle.end && s.slices.time.now < end) {
    s = k.play(s, { by: leader, verb: 'wait', to: [], venue: 'hall', at: s.slices.court.people[leader]!.home, before: [], about: null, say: null, give: [], want: [], until: Math.min(end, s.slices.time.now + 10 * DAY) }).state;
    pay();
    for (const id in s.facts) if (!seen.has(id)) { seen.add(id); saw(s.facts[id as Fact['id']]!); }
  }
  return { seed, came, signs: signs.length, log };
}
if (isMainThread) {
  const count = number('count', 20), first = number('seed', 1), told: Told[] = [], left = Array.from({ length: count }, (_, i) => first + i);
  await Promise.all(Array.from({ length: Math.min(count, availableParallelism()) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { argv: words }), next = (): void => { const seed = left.shift(); if (seed === undefined) void w.terminate().then(() => done()); else w.postMessage(seed); };
    w.on('message', (t: Told) => { told.push(t); next(); });
    w.on('error', fail);
    next();
  })));
  told.sort((a, b) => a.seed - b.seed);
  for (const t of told) { for (const line of t.log) console.log(line); console.log(`${t.seed}: ${t.signs} signs; ${t.came.map((x) => `${x.how} on day ${x.day} by ${x.of}, sign ${x.sign === null ? 'none' : `${x.day - x.sign} days before`}, ${x.took} silver`).join('; ') || 'nobody came'}`); }
  const hit = told.filter((t) => t.came.length > 0), warned = hit.filter((t) => t.came[0]!.sign !== null);
  console.log(`A guard of ${number('guard', 0)}: somebody came in ${hit.length} of ${count} within ${number('years', 2)} years, with a sign ten days or more before it in ${warned.length} of these.`);
} else parentPort!.on('message', (seed: number) => parentPort!.postMessage(two(seed)));
