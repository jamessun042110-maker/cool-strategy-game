/** A seat without a guard is an easy ride. */
import { expect, it } from 'vitest';
import type { Goal, PlaceId, PowerId, Queued } from '@holds/contracts';
import { nothing, type C, type Half } from '../../src/half.ts';
import { league } from '../../src/league/index.ts';
import { plan } from '../../src/plan/index.ts';
import { look, type Known } from '../../src/plan/know.ts';
import { search } from '../../src/plan/search.ts';
import { country, headOf } from '../league/country.ts';
import { court } from '../league/court.ts';
import { mindful } from '../league/play.ts';
import { DAY, withRulers, World } from '../play.ts';

const WELL: PowerId = 'w:white-well', GREY: PowerId = 'w:grey-stairs', me = headOf('white-well'), THERE: PlaceId = 'l:grey-stairs';
const NOTHING: Goal = { that: 'dies', who: me, what: null };

const box: { ask: (c: C) => unknown; got: unknown } = { ask: () => null, got: null };
/** Only White Well thinks, so whatever happens is theirs. */
const only: Half = { ...plan, due(d, c) {
  if (d.what === 'test.asks') { box.got = box.ask(c); return nothing(c); }
  return d.what.startsWith('turn') && ![d.data, (d.data as { who?: string } | null)?.who].includes(WELL) ? nothing(c) : plan.due!(d, c);
} };
const world = (): World => new World(withRulers({ instead: { land: country, court, mind: mindful(() => null) } }, { plan: only, league })).wants(me, NOTHING, NOTHING);
/** Looks at things as the ruler does, a minute from now. */
function asked<T>(w: World, ask: (k: Known, c: C) => T): T {
  const t = w.s.slices.time, item: Queued = { at: t.now + 1, lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: { at: t.now + 1, to: 'rivals', what: 'test.asks', data: null } } };
  box.ask = (c) => ask(look(c, c.mine.powers[WELL]!)!, c);
  t.queue.unshift(item);
  w.until(t.now + 2);
  return box.got as T;
}
const hands = (n: number): Goal => (n > 0 ? { that: 'holds', who: THERE, what: 's:hands', n } : { that: 'loses', who: THERE, what: 's:hands' });
const raids = (w: World): string[] => asked(w, (k, c) => search(k, c, 6, () => false).plans.filter((p) => p.kind === 'raid').map((p) => p.at));

it('whoever has heard that nobody guards a seat four days away thinks of the chest in it, and of no seat with a guard', () => {
  const bare = world(), held = world();
  bare.told(me, hands(0));
  held.told(me, hands(200));
  expect(raids(bare)).toContain(THERE);
  expect(raids(held)).not.toContain(THERE);
});
it('old news does not make a seat bare', () => {
  const w = world();
  w.told(me, hands(0));
  w.s.slices.time.now += 400 * DAY;
  expect(asked(w, (k) => { const i = k.of(THERE)!; return { counted: i.counted, guessed: i.men > 0 }; })).toEqual({ counted: false, guessed: true });
});
it('whoever was sent to look says at home how many men stand there', () => {
  const w = world().until(360 * DAY), { men } = w.s.slices.war.bands['b:guard-grey-stairs']!;
  const said = w.made('said').filter((f) => f.data.claims?.what === 's:hands' && f.who.includes(me) && f.data.claims.who === THERE);
  expect(said[0]?.data.claims).toMatchObject({ that: 'holds', n: men });
});
it('within two years somebody comes for a chest that nobody guards, and a stranger has been seen there before', () => {
  const w = world();
  delete w.s.slices.war.bands['b:guard-grey-stairs'];
  w.until(720 * DAY);
  const raid = w.made('order.given').find((f) => f.by === me && f.act?.say?.aim === 'raid' && f.act.say.about === THERE), sign = w.made('sign').find((f) => f.where === THERE && f.data.line === 'sign.rival.wait.stranger');
  expect(raid).toBeDefined();
  expect(sign!.at).toBeLessThan(raid!.at - 10 * DAY);
});
