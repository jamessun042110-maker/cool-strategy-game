/** What a person at the table would call stupid. A reader who had not written the rules found each of these. */
import { expect, it } from 'vitest';
import type { Act, Goal, Make, PlaceId, PowerId, Queued } from '@holds/contracts';
import { part } from '@holds/whole';
import { nothing, type C, type Half } from '../../src/half.ts';
import { league } from '../../src/league/index.ts';
import { tryOut, ways } from '../../src/plan/forward.ts';
import { plan } from '../../src/plan/index.ts';
import { look, might, type Known } from '../../src/plan/know.ts';
import { plans, type Kind } from '../../src/plan/make.ts';
import { search } from '../../src/plan/search.ts';
import { wishes } from '../../src/plan/want.ts';
import { country, headOf } from '../league/country.ts';
import { court } from '../league/court.ts';
import { mindful } from '../league/play.ts';
import { DAY, withRulers, World } from '../play.ts';

const WELL: PowerId = 'w:white-well', GREY: PowerId = 'w:grey-stairs', me = headOf('white-well'), SEAT: PlaceId = 'l:white-well', YEAR = 360 * DAY;
const NOTHING: Goal = { that: 'dies', who: me, what: null };
const gets = (what: Goal['what'], n?: number): Goal => ({ that: 'gets', who: me, what, ...(n ? { n } : {}) });

const box: { ask: (c: C) => unknown; got: unknown } = { ask: () => null, got: null };
/** Only White Well thinks, so whatever happens is theirs. */
const only: Half = { ...plan, due(d, c) {
  if (d.what === 'test.asks') { box.got = box.ask(c); return nothing(c); }
  return d.what.startsWith('turn') && ![d.data, (d.data as { who?: string } | null)?.who].includes(WELL) ? nothing(c) : plan.due!(d, c);
} };
const mind = part('mind');
const world = (want: Goal, instead: { mind?: Make<'mind'>; court?: Make<'court'> } = {}): World =>
  new World(withRulers({ instead: { land: country, court, mind: mindful(() => null), ...instead } }, { plan: only, league })).wants(me, want, NOTHING);
/** Looks at things as the ruler does, a minute from now. */
function asked<T>(w: World, ask: (k: Known, c: C) => T): T {
  const t = w.s.slices.time, item: Queued = { at: t.now + 1, lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: { at: t.now + 1, to: 'rivals', what: 'test.asks', data: null } } };
  box.ask = (c) => ask(look(c, c.mine.powers[WELL]!)!, c);
  t.queue.unshift(item);
  w.until(t.now + 2);
  return box.got as T;
}
/** The full score of the first plan of this kind about this place, without what the ruler likes. */
const score = (k: Known, c: C, kind: Kind, at: PlaceId): number => tryOut(plans(kind, k.of(at)!, k, c)[0]!, wishes(k, c), k, c, ways(k, c));
const says = (w: World): Act[] => w.made('order.given').filter((f) => f.by === me).map((f) => f.act!);
const words = (w: World): string[] => says(w).map((a) => `${a.say!.aim} ${a.say!.about}`);
const stone = (w: World): World => { for (const p of Object.values(w.s.slices.land.places)) p.wall = 2; return w; };

it('to feed a hungry place of their own that they want to keep is better than to do nothing', () => {
  const at: PlaceId = 'l:ash-hill', w = stone(world({ that: 'holds', who: me, what: at }));
  w.told(me, { that: 'loses', who: at, what: 's:grain' });
  const { feed, wait } = asked(w, (k, c) => ({ feed: score(k, c, 'need', at), wait: score(k, c, 'wait', 'l:old-toll') }));
  expect(feed).toBeGreaterThan(wait);
});
it('nobody sends their whole guard off after a hamlet while four hundred enemies stand at their gate', () => {
  const w = world(gets('l:old-toll'));
  Object.assign(w.s.slices.war.bands['b:guard-grey-stairs']!, { at: SEAT, men: 400 });
  expect(asked(w, (k) => k.troops.filter((t) => t.whose === GREY && t.at === SEAT).map((t) => t.men))).toEqual([400]);
  w.until(60 * DAY);
  expect(words(w)).not.toContain('take l:old-toll');
});
it('a king thirty times as strong who is angry with them is worse than one who is not', () => {
  const w = world(gets('l:red-ford')), { places } = w.s.slices.land;
  for (const p of Object.values(places)) if (p.answersTo === GREY) p.households *= 20;
  // Two hamlets that answer to nobody lie near by, as they do in every country.
  for (const x of ['l:old-toll', 'l:black-spring'] as const) places[x]!.households = 60;
  const { mine, theirs, quiet, angry } = asked(w, (k, c) => ({
    mine: might(WELL, k.places, c), theirs: might(GREY, k.places, c), quiet: score(k, c, 'wait', 'l:far-gate'), angry: score({ ...k, wrongs: new Map([[GREY, { rests: [] }]]) }, c, 'wait', 'l:far-gate'),
  }));
  expect(theirs).toBeGreaterThan(25 * mine);
  expect(angry).toBeLessThan(quiet);
});
it('whoever has seventeen places still sees the free village at their door that they want most', () => {
  const at: PlaceId = 'l:old-toll', w = world(gets(at)), others: PlaceId[] = [at, 'l:grey-stairs', 'l:sarn-ford', 'l:two-ovens', 'l:thin-acre'];
  for (const p of Object.values(w.s.slices.land.places).filter((x) => x.answersTo !== WELL && !others.includes(x.id)).slice(0, 14)) p.answersTo = WELL;
  const kinds = asked(w, (k, c) => { const { plans: list } = search(k, c, 6, () => false); return { own: k.places.filter((i) => i.whose === WELL).length, days: k.of(at)!.days, about: list.map((p) => p.at) }; });
  expect(kinds).toMatchObject({ own: 17, days: 1 });
  expect(kinds.about).toContain(at);
});
it('whoever has got the village they wanted wants something else within a year', () => {
  const w = world(gets('l:old-toll'), { mind: mind! }).until(YEAR);
  expect(w.s.slices.land.places['l:old-toll']!.answersTo).toBe(WELL);
  expect(w.s.slices.mind.cards[me]!.want).not.toEqual(gets('l:old-toll'));
});
it('whoever has five thousand silver does not rob every neighbour for twenty', () => {
  const w = world(gets('s:silver', 20), { mind: mind! });
  w.s.slices.land.places[SEAT]!.stock.silver = 5000;
  w.until(150 * DAY);
  expect(words(w).filter((x) => x.startsWith('raid')).length).toBeLessThanOrEqual(1);
});
it('a cart of seventy-five sacks is not silver', () => {
  const cart = (want: Goal): unknown => asked(world(want), (k, c) => plans('mend', k.of('l:ash-hill')!, k, c).map((p) => ({ stock: p.say.means.stock, brings: [...new Set(p.brings.map((g) => `${g.n} ${g.what}`))] })));
  expect(cart(gets('s:silver', 20))).toEqual([{ stock: { silver: 25 }, brings: ['25 s:silver'] }]);
  expect(cart(gets('s:grain', 200))).toEqual([{ stock: { grain: 75 }, brings: ['75 s:grain'] }]);
});
it('whoever wants another ruler under them thinks of that ruler’s seat', () => {
  const near = (want: Goal): boolean => asked(world(want), (k) => k.near.some((i) => i.id === 'l:oxwait')), league_ = (want: Goal): boolean => asked(stone(world(want)), (k, c) => search(k, c, 6, () => false).plans.some((p) => p.kind === 'league'));
  // The same wish as a place is seen, and others are called together for it.
  expect({ near: near(gets('l:oxwait')), league: league_(gets('l:grey-stairs')) }).toEqual({ near: true, league: true });
  expect({ near: near({ that: 'holds', who: 'w:oxwait', what: me }), league: league_({ that: 'holds', who: GREY, what: me }) }).toEqual({ near: true, league: true });
});
