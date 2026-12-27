/** Looks inside one country: node packages/affairs/lab/peek.ts <seed> <years> <waits|goes|sends|fills> */
import { live } from './rhythm.ts';
const [seed, years, who] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 3), (process.argv[4] ?? 'waits') as 'waits'];
const t = Date.now(); const { life, world: w } = live(seed, who, years); console.log('ms', Date.now() - t);
const tally = (xs: string[]) => Object.entries(xs.reduce((m: Record<string, number>, x) => { m[x] = (m[x] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
console.log('demands', life.demands.length, tally(life.demands.map((d) => `${d.kind}${d.deed ? '*' : ''}`)));
console.log('by day', life.demands.map((d) => Math.floor(d.opens / 1440)).join(' '));
console.log('facts', tally([...w.count].flatMap(([k, n]) => Array(n).fill(k))));
console.log('open', Object.keys(w.c.mine.open).length, 'no next', Object.values(w.c.mine.open).filter((a) => !a.next).length, 'ended', w.c.mine.ended?.length, tally((w.c.mine.ended ?? []).map((e) => e.kind)));
console.log('open kinds', tally(Object.values(w.c.mine.open).map((a) => a.kind)));
console.log('moves', w.c.mine.moves?.length, 'held', w.c.mine.held.length, 'stops', w.stops.length);
