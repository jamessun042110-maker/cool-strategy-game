/**
 * Do honest collisions of forty kinds of affair give a rhythm? The real rules of this package on a small country, with four ways of playing
 * (docs/plan/time-and-trouble.md, section 11).   npm run rhythm -w @holds/affairs -- --worlds=20 --years=12
 */
import { content } from '@holds/contracts/content';
import type { FactId, Goal, PlaceId } from '@holds/contracts';
import { make } from '../src/index.ts';
import { act, base, DAY, sentence, whereIs, YEAR } from '../src/look.ts';
import { Little } from './little.ts';
import { type Lived, print, table } from './measure.ts';

export type AuthorName = 'waits' | 'goes' | 'sends' | 'fills';
const word = (name: string, or: number) => Number(process.argv.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? or);

export function live(seed: number, author: AuthorName, years: number, knobs: Record<string, number> = {}): { life: Lived; world: Little } {
  if (!make) throw new Error('No affairs.');
  const { system } = make({} as never), w = new Little(seed, system, { content, knobs });
  const me = w.leader, seat = 'l:3-2' as PlaceId, end = years * YEAR, watches: number[] = Array.from({ length: years }, () => 0);
  const seen = new Set<string>(), felt: Lived['demands'] = [];
  while (w.now < end) {
    const { now } = w, mine = w.c.mine, home = w.home;
    for (const d of mine.demands) if (!seen.has(d.id) && w.c.ask.court.knows(me, d.id, w.s)) {
      seen.add(d.id);
      const f = w.s.facts[d.id];
      felt.push({ kind: d.from ? (d.from.split('.')[1] as string) : (f?.kind ?? '?'), hurts: d.hurts, deed: !['asked', 'vow.made', 'said', 'shown', 'war.called'].includes(f?.kind ?? ''), opens: now, closes: Math.max(now + 60, d.closes) });
    }
    const known = mine.demands.filter((d) => (d.state === 'open' || d.state === 'sent') && d.closes > now && w.c.ask.court.knows(me, d.id, w.s)).sort((a, b) => a.closes - b.closes);
    const y = Math.min(years - 1, Math.floor(now / YEAR));
    const watch = () => { watches[y] = (watches[y] ?? 0) + 1; };
    if (mine.meeting) {
      // Something is said to whoever came, and that is that.
      const who = mine.meeting.who[0], d = mine.demands.find((x) => x.who === who);
      if (who) w.play(act({ by: me, verb: (['tell', 'promise', 'refuse', 'offer'] as const)[seen.size % 4] ?? 'tell', to: [who], at: seat, venue: 'hall', about: d?.about ?? null }), now + 5, 'watch');
      w.play(act({ by: me, verb: 'wait', at: seat }), now + 60, 'watch');
      continue;
    }
    const next = known[0];
    if (!home) { w.play(act({ by: me, verb: 'go', at: seat, venue: 'road' }), now + DAY, 'watch'); continue; }
    if (next && (author === 'goes' || author === 'fills')) {
      const here = base(next.at) === seat && next.who && whereIs(next.who, w.s) === seat;
      if (here && next.who) { watch(); w.play(act({ by: me, verb: 'see', to: [next.who], at: seat, venue: 'hall' }), now + 240, 'watch'); continue; }
      const way = base(next.at) === seat ? null : w.c.ask.land.travel(seat, base(next.at), 'rider', now, w.s);
      if (way && way.minutes < Math.min(3 * DAY, next.closes - now)) { watch(); w.play(act({ by: me, verb: 'go', at: base(next.at), venue: 'road' }), now + way.minutes, 'watch'); continue; }
      if (next.who) { watch(); w.play(act({ by: me, verb: 'tell', to: [next.who], at: seat, venue: 'letter', about: next.about }), now, 'watch'); next.state = 'sent'; }
    }
    if (next && author === 'sends' && next.nearest && next.state === 'open') {
      watch();
      w.play(act({ by: me, verb: 'order', to: [next.nearest], at: seat, venue: 'table', about: next.about, say: sentence('settle', next.about, base(next.at)) }), now, 'watch');
      next.state = 'sent';
    }
    const soon = known.length > 0 && (known[0]?.closes ?? 0) < now + 3 * DAY && known.length > 1;
    if (author === 'fills' && Math.floor(now / DAY) % 7 === 0) { watch(); w.play(act({ by: me, verb: 'see', to: ['p:steward-0'], at: seat, venue: 'table' }), now + 240, 'watch'); w.play(act({ by: me, verb: 'wait', at: seat }), now + 1, 'watch'); }
    if (soon && author !== 'waits') { watch(); w.play(act({ by: me, verb: 'wait', at: seat }), now + 240, 'watch'); } else w.play(act({ by: me, verb: 'wait', at: seat }), Math.min(end, now + 7 * DAY), 'run');
  }
  return { life: { years, demands: felt, stops: w.stops, watches }, world: w };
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
