/**
 * Do honest collisions of forty kinds of affair give a rhythm? The real rules of this package on a small country, with four ways of playing
 * (docs/plan/time-and-trouble.md, section 11).   npm run rhythm -w @holds/affairs -- --worlds=20 --years=12
 */
import { content } from '@holds/contracts/content';
import type { Demand, FactId, Goal, PersonId, PlaceId } from '@holds/contracts';
import { isDeed } from '../src/act.ts';
import { make } from '../src/index.ts';
import { act, base, DAY, sentence, whereIs, YEAR } from '../src/look.ts';
import { Little } from './little.ts';
import { type Lived, print, table } from './measure.ts';

export type AuthorName = 'waits' | 'goes' | 'sends' | 'fills';
const word = (name: string, or: number) => Number(process.argv.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? or);

export function live(seed: number, author: AuthorName, years: number, knobs: Record<string, number> = {}): { life: Lived; world: Little; matters: Demand[] } {
  if (!make) throw new Error('No affairs.');
  const { system } = make({} as never), w = new Little(seed, system, { content, knobs });
  const me = w.leader, seat = 'l:3-2' as PlaceId, end = years * YEAR, watches: number[] = Array.from({ length: years }, () => 0);
  const seen = new Set<string>(), felt: Lived['demands'] = [], matters: Demand[] = [];
  while (w.now < end) {
    const { now } = w, mine = w.c.mine, home = w.home;
    for (const d of mine.demands) if (!seen.has(d.id) && w.c.ask.court.knows(me, d.id, w.s)) {
      seen.add(d.id);
      const f = w.s.facts[d.id];
      matters.push(d);
      felt.push({ kind: d.from ? (d.from.split('.')[1] as string) : (f?.kind ?? '?'), hurts: d.hurts, deed: !f?.act || isDeed(f.act), opens: now, closes: Math.max(now + 60, d.closes), letter: f?.act?.venue === 'letter' });
    }
    matters.forEach((d, i) => { if (d.state === 'went') (felt[i] as Lived['demands'][number]).went = true; });
    const known = mine.demands.filter((d) => (d.state === 'open' || d.state === 'sent') && d.closes > now && w.c.ask.court.knows(me, d.id, w.s)).sort((a, b) => a.closes - b.closes);
    const y = Math.min(years - 1, Math.floor(now / YEAR));
    const one = (a: Parameters<typeof act>[0], until: number) => { watches[y] = (watches[y] ?? 0) + 1; w.play(act(a), until); };
    /** Some get what they came for, some are refused, and some are put off. */
    const settle = (d: Demand | undefined, who: PersonId, at: PlaceId, venue: 'hall' | 'letter') => {
      const x = w.affair(d?.from ?? null), how = seen.size % 5;
      w.play(act({ by: me, verb: how < 2 ? 'promise' : how < 4 ? 'refuse' : 'tell', to: [who], at, venue, about: d?.about ?? null }), now + 5);
      if (x && how < 2 && d) w.grant(x.wish, d.id);
    };
    if (mine.meeting) {
      const who = mine.meeting.who[0];
      if (who) settle(mine.demands.find((x) => x.who === who && x.closes > now - DAY), who, seat, 'hall');
      w.play(act({ by: me, verb: 'wait', at: seat }), now + 60);
      continue;
    }
    if (!home) { w.play(act({ by: me, verb: 'go', at: seat, venue: 'road' }), now + DAY); continue; }
    const next = known.find((d) => d.state === 'open');
    if (next && (author === 'goes' || author === 'fills')) {
      const here = base(next.at) === seat;
      if (here && next.who && whereIs(next.who, w.s) === seat) { one({ by: me, verb: 'see', to: [next.who], at: seat, venue: 'hall' }, now + 240); continue; }
      const way = here ? null : w.c.ask.land.travel(seat, base(next.at), 'rider', now, w.s);
      if (way && way.minutes < Math.min(3 * DAY, next.closes - now)) { one({ by: me, verb: 'go', at: base(next.at), venue: 'road' }, now + way.minutes); if (next.who) settle(next, next.who, base(next.at), 'hall'); continue; }
      if (next.who) { one({ by: me, verb: 'wait', at: seat }, now + 1); settle(next, next.who, seat, 'letter'); }
      if (next.state === 'open') next.state = 'sent';
      continue;
    }
    if (next && author === 'sends' && next.nearest) {
      one({ by: me, verb: 'order', to: [next.nearest], at: seat, venue: 'table', about: next.about, say: sentence('settle', next.about, base(next.at)) }, now);
      const x = w.affair(next.from);
      if (x && seen.size % 5 < 2) w.grant(x.wish, next.id);
      next.state = 'sent';
      continue;
    }
    if (author === 'fills' && Math.floor(now / DAY) % 7 === 0) { one({ by: me, verb: 'see', to: ['p:steward-0'], at: seat, venue: 'table' }, now + 240); w.play(act({ by: me, verb: 'wait', at: seat }), now + 1); }
    if (w.gear() === 'watch' && author !== 'waits') one({ by: me, verb: 'wait', at: seat }, author === 'sends' ? Math.max(now + 240, known[0]?.closes ?? 0) : now + 240); else w.play(act({ by: me, verb: 'wait', at: seat }), Math.min(end, now + 7 * DAY));
  }
  return { life: { years, demands: felt, stops: w.stops, many: w.many, watches }, world: w, matters };
}
export const goalOf = (g: Goal): string => `${g.who} ${g.that} ${g.what}`;
export type { FactId };

if (process.argv[1]?.endsWith('rhythm.ts')) {
  const worlds = word('worlds', 10), years = word('years', 6), columns = [], names = (process.argv.find((x) => x.startsWith('--authors='))?.split('=')[1]?.split(',') ?? ['waits', 'goes', 'sends', 'fills']) as AuthorName[];
  const knobs = Object.fromEntries(process.argv.filter((x) => x.startsWith('--set=')).map((x) => x.slice(6).split(':')).map(([k, v]) => [k, Number(v)]));
  for (const name of names) {
    const shaped = [], plain = [];
    for (let i = 0; i < worlds; i++) { shaped.push(live(i, name, years, knobs).life); if (word('plain', 0)) plain.push(live(i, name, years, { ...knobs, 'shape.on': 0 }).life); }
    columns.push({ name, rows: table(shaped, plain.length > 0 ? plain : undefined) });
  }
  print(`${worlds} worlds of ${years} years, real rules on a small country`, columns);
}
