import { describe, expect, it, vi } from 'vitest';
import type { Act, Decision, Goal, Make, PersonId, PlaceId } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { DAY, HEAD, HOME, NEIGHBOUR, withRulers, World } from '../play.ts';

vi.mock('../../src/plan/year.ts', () => import('./always-autumn.ts'));

const FREE: PlaceId = 'l:long-marsh', CAPTAIN: PersonId = 'p:captain-grey-stairs', ENVOY: PersonId = 'p:envoy-grey-stairs', STEWARD: PersonId = 'p:steward-grey-stairs';
const NOTHING: Goal = { that: 'dies', who: HEAD, what: null };
/** Everybody is the mild person of the stand-in, except where `says` has an answer. */
const minds = (says: (who: PersonId, asked: Act) => Decision['does'] | null): Make<'mind'> => (kit) => {
  const p = stubs.mind(kit), decide: typeof p.api.decide = (who, asked, s) => {
    const does = says(who, asked), usual = p.api.decide(who, asked, s);
    return does ? { ...usual, does, because: [{ kind: 'hurts-loved', weight: -2, fact: null, fn: null, line: 'because.hurts-loved' }] } : usual;
  };
  return { ...p, api: { ...p.api, decide } };
};
/** What they have done. Besides, somebody rides out to look at the neighbours. */
const deeds = (w: World): Act[] => orders(w).filter((a) => a.say!.aim !== 'find-out');
const orders = (w: World): Act[] => w.made('order.given').filter((f) => f.by === HEAD).map((f) => f.act!);
const world = (says: Parameters<typeof minds>[0] = () => null): World => new World(withRulers({ instead: { mind: minds(says) } })).wants(HEAD, { that: 'gets', who: HEAD, what: FREE }, NOTHING);

describe('four plans', () => {
  it('takes what is weak enough', () => expect(deeds(world().until(40 * DAY))[0]!.say).toMatchObject({ aim: 'take', about: FREE, means: { bands: ['b:guard-grey-stairs'] } }));
  it('sends an envoy with a present if there are too few men', () => {
    const w = world();
    w.s.slices.war.bands['b:guard-grey-stairs']!.men = 5;
    const [first] = deeds(w.until(40 * DAY));
    expect(first).toMatchObject({ to: [ENVOY], say: { aim: 'win-over', about: FREE } });
    expect(first!.say!.means.stock.silver).toBeGreaterThan(40);
    expect(w.s.slices.land.places[FREE]!.answersTo).toBe(NEIGHBOUR);
  });
  it('carts grain to a place of their own that goes short', () => {
    const w = world(), at: PlaceId = 'l:red-ford';
    for (const p of Object.values(w.s.slices.land.places)) p.wall = 2;
    w.wants(HEAD, { that: 'holds', who: HEAD, what: at }, NOTHING).told(HEAD, { that: 'loses', who: at, what: 's:grain' });
    expect(orders(w.until(40 * DAY)).map((a) => `${a.to[0]} ${a.say!.aim} ${a.say!.about}`)).toContain(`${STEWARD} feed ${at}`);
  });
  it('waits, and sends somebody to look, if nothing is worth it', () => {
    const w = world((_, a) => (a.say && a.say.aim !== 'find-out' ? 'refuses' : null)).until(40 * DAY);
    expect(orders(w).map((a) => a.say!.aim)).toEqual(['find-out']);
  });
});

describe('consent', () => {
  it('fails if whoever would have to do it will not, and then another plan has its turn', () => {
    const w = world((who, a) => (who === CAPTAIN && a.say?.aim === 'take' ? 'refuses' : null)).until(40 * DAY);
    expect(deeds(w).map((a) => a.say!.aim)).toEqual(['win-over']);
    // Somebody has seen that there was a quarrel, and it carries the reason of the one who said no.
    const [quarrel] = w.made('sign').filter((f) => f.data.line === 'sign.rival.council');
    expect(quarrel).toMatchObject({ by: CAPTAIN, where: 'l:grey-stairs' });
    expect(quarrel!.because![0].kind).toBe('hurts-loved');
  });
  it('fails if half of the council says no, unless so little else is left that the ruler overrules them, once a year', () => {
    const no = (who: PersonId, a: Act): Decision['does'] | null => (a.verb === 'show' && who !== CAPTAIN && a.say?.about === FREE ? 'refuses' : null), w = world(no).until(40 * DAY);
    expect(orders(w).map((a) => a.say!.aim)).toContain('take');
    expect(w.s.slices.rivals.moods![NEIGHBOUR]!.overruled).not.toBeNull();
    const meek = world(no);
    meek.s.slices.rivals.moods = { [NEIGHBOUR]: { head: HEAD, turns: [], overruled: 0, scouted: null, begun: null } };
    expect(orders(meek.until(40 * DAY)).some((a) => a.say!.about === FREE)).toBe(false);
  });
});

it('nothing falls out of a clear sky: ten days before the blow it can be seen, and what is seen has a cause', () => {
  const w = world().wants(HEAD, { that: 'gets', who: HEAD, what: HOME }, NOTHING), lie = w.told(HEAD, { that: 'is-away', who: 'b:guard-you', what: HOME });
  w.until(60 * DAY);
  const blow = w.made('order.given').find((f) => f.by === HEAD && f.act?.say?.aim === 'take')!, signs = w.made('sign').filter((f) => f.at < blow.at && f.data.line.startsWith('sign.rival.take'));
  expect(signs.length).toBeGreaterThanOrEqual(2);
  for (const f of signs) { expect(blow.at - f.at).toBeGreaterThanOrEqual(10 * DAY); expect(f.cause).toContain(lie); expect(f.seenBy.length).toBeGreaterThan(0); }
});

it('rulers think at most eight times a year, and never twice within twenty days', () => {
  const w = world(), turns = new Set<number>();
  w.until(360 * DAY, () => { for (const t of w.s.slices.rivals.moods?.[NEIGHBOUR]?.turns ?? []) turns.add(t); });
  const list = [...turns].sort((a, b) => a - b);
  expect(list.length).toBeGreaterThanOrEqual(4);
  expect(list.length).toBeLessThanOrEqual(8);
  list.slice(1).forEach((t, i) => expect(t - list[i]!).toBeGreaterThanOrEqual(20 * DAY));
});

it('a ruler who cannot come home looks once every five days whether they are, however long it takes', () => {
  const w = world(), body = (): { at: unknown } => w.s.slices.time.bodies[HEAD]!, looks = (): number => w.s.slices.time.queue.filter((q) => 'due' in q.what && q.what.due.what === 'turn.now' && (q.what.due.data as { who: string }).who === NEIGHBOUR).length;
  let most = 0;
  // Whatever they set out on, the next morning they are where they were.
  for (let day = 1; day <= 400; day++) { Object.assign(body(), { at: 'l:cold-kitchen', doing: null, then: [] }); w.until(day * DAY); most = Math.max(most, looks()); }
  expect(w.s.slices.rivals.moods![NEIGHBOUR]!.turns).toEqual([]);
  expect(most).toBe(1);
});
