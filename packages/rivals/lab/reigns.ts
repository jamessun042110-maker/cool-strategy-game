/**
 * Whole reigns with the real rulers, and what became of them.
 *   node packages/rivals/lab/reigns.ts --count=8 [--years=8] [--seed=1] [--log=w:p3] [--weigh]
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Fact, Make, PowerId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf, whole } from '@holds/whole';
import { anything } from '@holds/whole/robot';
import { rulers } from '../src/index.ts';
import { consent, liking } from '../src/plan/council.ts';
import { grip, look } from '../src/plan/know.ts';
import { weigh } from '../src/plan/turn.ts';
import { country, posts } from '../test/country.ts';

const words = process.argv.slice(2), text = (name: string): string | undefined => words.find((w) => w.startsWith(`--${name}=`))?.split('=')[1], number = (name: string, usual: number): number => Number(text(name) ?? usual);
const DAY = 1440, YEAR = 360 * DAY;
type Tally = Record<string, number>;
interface Told { seed: number; tally: Tally; ms: number; mine: number; largest: number; places: number; log: string[] }

/** March is the first month. */
const monthOf = (f: Fact): string => String(Math.floor((f.at % YEAR) / (30 * DAY)) + 1).padStart(2, '0');
/** The same rulers, with the time they take counted. */
const timed = (spent: { ms: number }, tell: (line: string) => void, add: (what: string, n?: number) => void): Make<'rivals'> => (kit) => {
  const { system } = rulers()(kit), count = <A extends unknown[], R>(f: (...a: A) => R) => (...a: A): R => { const from = performance.now(); try { return f(...a); } finally { spent.ms += performance.now() - from; } };
  const one = text('log'), due: typeof system.due = (d, c) => {
    const w = d.what.startsWith('turn') && one && JSON.stringify(d.data).includes(one) ? c.mine.powers[one as PowerId] : null, k = w && look(c, w);
    if (k) for (const p of weigh(k, c, 6, null)) { const says = consent(p, k, c); tell(`${Math.floor(k.now / DAY)}   ${p.points} ${p.kind} ${p.at} of ${k.of(p.at)!.whose} days ${p.days} men ${p.men} inside ${k.of(p.at)!.men} homes ${k.of(p.at)!.households} grip ${grip(k, k.of(p.at)!, c)} liking ${liking(p, k, c).points} carrier ${says.carrier.does} ${says.carrier.because.map((r) => r.kind + r.weight).join(',')} against ${says.no.length}/${k.power.council.length} ${says.no.map((d) => `${d.does} ${d.because[0].kind}`).join('; ')}`); }
    // How often each plan is thought of, how good it looks, and what becomes of it.
    const all = words.includes('--weigh') && d.what.startsWith('turn') ? c.mine.powers[(typeof d.data === 'string' ? d.data : (d.data as { who: PowerId }).who) as PowerId] : null, l = all?.head ? look(c, all) : null;
    if (l) weigh(l, c, 6, null).forEach((p, n) => { add(`weighed ${p.kind}`); add(`points ${p.kind}`, p.points / 8); if (n === 0) add(`first ${p.kind}`); });
    const turns = (): number => Object.values(c.mine.moods ?? {}).reduce((n, m) => n + (m!.turns.at(-1) === c.s.slices.time.now ? 1 : 0), 0), before = turns(), out = system.due(d, c);
    if (d.what.startsWith('turn') && turns() > before) add('turns');
    return out;
  };
  return { system: { ...system, due: count(due), hear: count(system.hear), news: count(system.news!) } };
};
function reign(seed: number): Told {
  const from = performance.now(), spent = { ms: 0 }, log: string[] = [], tally: Tally = {}, add = (what: string, n = 1): void => { tally[what] = (tally[what] ?? 0) + n; };
  const k = whole(content, [], { instead: { land: country, court: posts, rivals: timed(spent, (x) => log.push(x), add) } });
  let s = k.begin(seed, { first: false, lastNight: [], rivals: 0 }), acts = 0;
  const seen = new Set<string>(), who = text('log'), end = number('years', 8) * YEAR, head = who ? s.slices.rivals.powers[who as PowerId]?.head : null, robot = words.includes('--robot');
  const heads = new Set(Object.values(s.slices.rivals.powers).map((w) => w.head));
  if (head) { const card = s.slices.mind.cards[head]!; log.push(`${head} ${s.slices.court.people[head]!.code} wants ${JSON.stringify(card.want)} settles ${JSON.stringify(card.settlesFor)} fears ${JSON.stringify(card.fear)} wrong ${JSON.stringify(card.believesWrongly)}`); }
  const saw = (f: Fact): void => {
    const say = f.act?.say, by = f.by && heads.has(f.by);
    if (f.kind === 'order.given' && by && ['take', 'raid', 'burn'].includes(say?.aim ?? '')) add(`month ${monthOf(f)} ${say!.aim}`);
    if (f.kind === 'order.given' && by) add(`order ${say?.aim}`);
    else if (f.kind === 'war.called' && by) { add('call'); add(`month ${monthOf(f)} call`); }
    else if (f.kind === 'sign' && f.data.line.startsWith('sign.rival')) add(f.data.line);
    else if (f.kind === 'cannot' && by && f.act?.verb !== 'go') add(`cannot ${f.act?.verb} ${f.because?.[0]?.line}`);
    else if (f.kind === 'answered' && f.who.some((x) => heads.has(x)) && f.act?.verb === 'order') add(`answer ${f.data.does}`);
    else if (f.kind === 'field.won' && f.act) add('stormed');
    else if (f.kind === 'field.lost' && f.act) add('beaten off');
    else if (f.kind === 'place.joined') add(f.data.from ? 'changed hands' : 'free place joined');
    if (who && (f.by === head || f.where === s.slices.rivals.powers[who as PowerId]?.seat) && ['order.given', 'answered', 'field.won', 'field.lost', 'war.called', 'mustered', 'sign', 'cannot', 'place.joined', 'place.left', 'order.done', 'order.bent', 'shown'].includes(f.kind))
      log.push(`${Math.floor(f.at / DAY)} ${f.kind} ${f.where} ${f.by} ${say?.aim ?? ''} ${say?.about ?? ''} ${JSON.stringify(f.data)} ${f.because?.map((r) => `${r.kind}${r.weight}`).join(',') ?? ''}`);
  };
  while (!s.slices.chronicle.end && s.slices.time.now < end) {
    const leader = s.slices.court.leader;
    const act = robot ? anything.choose(k.view(s, leader), diceOf(seed + acts)) : { by: leader, verb: 'wait' as const, to: [], venue: 'hall' as const, at: s.slices.court.people[leader]!.home, before: [], about: null, say: null, give: [], want: [], until: Math.min(end, s.slices.time.now + 30 * DAY) };
    s = k.play(s, act).state;
    acts++;
    for (const id in s.facts) if (!seen.has(id)) { seen.add(id); saw(s.facts[id as Fact['id']]!); }
  }
  for (const w in s.slices.rivals.moods) { const m = s.slices.rivals.moods[w as PowerId]!; if (m.overruled !== null) add('overruled'); }
  const size: Tally = {};
  for (const p of Object.values(s.slices.land.places)) if (p.answersTo) size[p.answersTo] = (size[p.answersTo] ?? 0) + 1;
  add('powers left', Object.keys(size).length);
  return { seed, tally, ms: Math.round(performance.now() - from), mine: Math.round(spent.ms), largest: Math.max(...Object.values(size)), places: Object.keys(s.slices.land.places).length, log };
}
if (words.includes('--here')) console.log(JSON.stringify(reign(number('seed', 1)), null, 1)); // For a profile: node --cpu-prof
else if (isMainThread) {
  const count = number('count', 8), first = number('seed', 1), told: Told[] = [], left = Array.from({ length: count }, (_, i) => first + i);
  await Promise.all(Array.from({ length: Math.min(count, availableParallelism()) }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { argv: words, workerData: 'play' }), next = (): void => { const seed = left.shift(); if (seed === undefined) void w.terminate().then(() => done()); else w.postMessage(seed); };
    w.on('message', (t: Told) => { told.push(t); next(); });
    w.on('error', fail);
    next();
  })));
  told.sort((a, b) => a.seed - b.seed);
  for (const t of told) for (const line of t.log) console.log(line);
  const sum: Tally = {};
  for (const t of told) for (const x in t.tally) sum[x] = (sum[x] ?? 0) + t.tally[x]!;
  for (const x of Object.keys(sum).sort()) console.log(`${(sum[x]! / count).toFixed(1).padStart(8)}  ${x}`);
  console.log(`Largest power after ${number('years', 8)} years: ${told.map((t) => `${t.largest}/${t.places}`).join(' ')}. Swallowed (over half): ${told.filter((t) => 2 * t.largest > t.places).length} of ${count}.`);
  console.log(`Time for each reign: ${told.map((t) => t.ms).join(' ')} ms, of it the rulers ${told.map((t) => t.mine).join(' ')} ms.`);
} else if (workerData === 'play') parentPort!.on('message', (seed: number) => parentPort!.postMessage(reign(seed)));
