/**
 * The same ruler in the same place with the same wishes, sixteen times, and only the person is another one. What do they do differently?
 *   node packages/rivals/lab/sixteen.ts --seeds=1-6 [--years=6] [--who=w:p3,w:p5]
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import type { Fact, PowerId } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import { rulers } from '../src/index.ts';
import { country, posts } from '../test/country.ts';

const TYPES = ['ILE', 'SEI', 'ESE', 'LII', 'EIE', 'LSI', 'SLE', 'IEI', 'SEE', 'ILI', 'LIE', 'ESI', 'LSE', 'EII', 'IEE', 'SLI'] as const, DAY = 1440, YEAR = 360 * DAY;
const words = process.argv.slice(2), text = (name: string, usual: string): string => words.find((w) => w.startsWith(`--${name}=`))?.split('=')[1] ?? usual;
interface Job { type: (typeof TYPES)[number]; seed: number; who: PowerId }
type Tally = Record<string, number>;
function reign({ type, seed, who }: Job): Tally {
  const k = whole(content, [], { instead: { land: country, court: posts, rivals: rulers() } }), tally: Tally = {}, seen = new Set<string>();
  let s = k.begin(seed, { first: false, lastNight: [], rivals: 0 });
  const { leader } = s.slices.court, head = s.slices.rivals.powers[who]!.head!, end = Number(text('years', '6')) * YEAR, person = s.slices.court.people[head]!;
  person.code = `${type}${person.code!.slice(3)}`;
  const add = (what: string): void => { tally[what] = (tally[what] ?? 0) + 1; };
  while (!s.slices.chronicle.end && s.slices.time.now < end && s.slices.court.people[head]!.dead === null) {
    s = k.play(s, { by: leader, verb: 'wait', to: [], venue: 'hall', at: s.slices.court.people[leader]!.home, before: [], about: null, say: null, give: [], want: [], until: Math.min(end, s.slices.time.now + 30 * DAY) }).state;
    for (const id in s.facts) if (!seen.has(id)) { seen.add(id); const f = s.facts[id as Fact['id']]!; if (f.by !== head) continue; if (f.kind === 'order.given' || f.kind === 'asked') add(f.act?.verb === 'offer' ? (f.act.about?.startsWith('w:') ? 'league or peace' : 'night letter') : f.act?.say?.aim ?? '?'); else if (f.kind === 'war.called') add('call'); }
  }
  return tally;
}
if (isMainThread) {
  const [a, b] = text('seeds', '1-4').split('-').map(Number) as [number, number], sum: Record<string, Tally> = {}, jobs: Job[] = [];
  for (const type of TYPES) { sum[type] = {}; for (let seed = a; seed <= b; seed++) for (const who of text('who', 'w:p3,w:p5').split(',') as PowerId[]) jobs.push({ type, seed, who }); }
  const runs = jobs.length / TYPES.length;
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { argv: words });
    let now: Job | undefined;
    const next = (): void => { now = jobs.shift(); if (now) w.postMessage(now); else void w.terminate().then(() => done()); };
    w.on('message', (t: Tally) => { for (const x in t) sum[now!.type]![x] = (sum[now!.type]![x] ?? 0) + t[x]!; next(); });
    w.on('error', fail);
    next();
  })));
  const all = [...new Set(Object.values(sum).flatMap((t) => Object.keys(t)))].sort();
  console.log(`type ${all.map((x) => x.slice(0, 9).padStart(10)).join('')}   orders of one ruler in ${text('years', '6')} years, average of ${runs}`);
  for (const type of TYPES) console.log(`${type}  ${all.map((x) => ((sum[type]![x] ?? 0) / runs).toFixed(1).padStart(10)).join('')}`);
} else parentPort!.on('message', (job: Job) => parentPort!.postMessage(reign(job)));
