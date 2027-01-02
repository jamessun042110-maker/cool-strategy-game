/** The course of a plan, from the first thought to the way home. A reader who had not written the rules found each of these. */
import { expect, it } from 'vitest';
import type { Act, Aim, Due, Fact, FactId, FactKind, Goal, Make, PersonId, PlaceId, PowerId, Queued } from '@holds/contracts';
import { stubs } from '@holds/stubs';
import type { Half } from '../../src/half.ts';
import { keyOf } from '../../src/league/customs.ts';
import { league } from '../../src/league/index.ts';
import { plan } from '../../src/plan/index.ts';
import { posts } from '../country.ts';
import { country, headOf, turns } from '../league/country.ts';
import { court } from '../league/court.ts';
import { mindful, type Answers } from '../league/play.ts';
import { DAY, HEAD, NEIGHBOUR, withRulers, World } from '../play.ts';

const YEAR = 360 * DAY, WELL: PowerId = 'w:white-well', GREY: PowerId = 'w:grey-stairs', me = headOf('white-well'), grey = headOf('grey-stairs'), SEAT: PlaceId = 'l:white-well', GUARD = 'b:guard-white-well', CAPTAIN: PersonId = 'p:captain-white-well', RED: PlaceId = 'l:red-ford', TOLL: PlaceId = 'l:old-toll';
// ------------------------------------------------------------------ the same words as in more.test.ts
const only = (who: PowerId): Half => ({ ...plan, due: (d, c) => (d.what.startsWith('turn') && ![d.data, (d.data as { who?: string } | null)?.who].includes(who) ? { mine: c.mine, facts: [], dues: [], acts: [] } : plan.due!(d, c)) });
const night: Make<'court'> = (kit) => {
  const { api, system } = court(kit);
  return { api, system: { ...system, can: (who, c) => {
    const list = system.can!(who, c).map((f) => (f.verb === 'order' && f.venue !== 'letter' ? { ...f, aims: [...f.aims, 'marry' as const] } : f)), inside = Object.values(c.s.slices.land.places).flatMap((p) => (p.voice && p.voice !== who ? [p.voice] : []));
    return who === me ? [...list, { verb: 'offer', venue: 'letter', at: SEAT, to: inside, about: Object.keys(c.s.slices.land.places) as PlaceId[], aims: ['open'], parts: ['about'], costs: 0, full: null, seenBy: [], goals: { give: inside.map((x) => ({ that: 'gets', who: x, what: 's:silver', n: 30 })), want: [] } }] : list;
  } } };
};
const world = (want: Goal, answers: Answers = () => null, of: PowerId = WELL, war: Make<'war'> = stubs.war): World => {
  const who = headOf(of.slice(2));
  return new World(withRulers({ instead: { land: country, court: night, mind: mindful(answers), war } }, { plan: only(of), league })).wants(who, want, { that: 'dies', who, what: null });
};
const not = (...aims: Aim[]): Answers => (_, a) => (a.say && (a.verb === 'order' || a.say.aim === 'open') && aims.includes(a.say.aim) ? 'refuses' : null);
const gets = (what: Goal['what'], n?: number, who = me): Goal => ({ that: 'gets', who, what, ...(n ? { n } : {}) });
const stone = (w: World): World => { for (const p of Object.values(w.s.slices.land.places)) p.wall = 2; return w; };
const said = (w: World, by = me): (Act & { on: number })[] => Object.values(w.s.facts).filter((f) => f.by === by && (f.kind === 'order.given' || f.kind === 'asked')).map((f) => ({ ...f.act!, on: Math.floor(f.at / DAY) }));
const words = (w: World, by = me): string[] => said(w, by).map((a) => `${a.on} ${a.verb} ${a.say?.aim} ${a.say?.about ?? a.about}`);
const begun = (w: World, of = WELL) => w.s.slices.rivals.moods?.[of]?.begun ?? null;
const agrees = (w: World, of = WELL) => { while (!begun(w, of)) w.until(w.now + DAY); return { ...begun(w, of)! }; };
function heard<K extends FactKind>(w: World, kind: K, where: PlaceId, by: PersonId | null, data: Extract<Fact, { kind: K }>['data']): void {
  const id: FactId = `f:old-${Object.keys(w.s.facts).length}`, at = -DAY;
  w.s.facts[id] = { id, kind, at, where, by, who: [], act: null, charges: [], cause: [], seenBy: [me], data } as unknown as Fact;
  (w.s.slices.court.heard[me] ??= []).push({ fact: id, as: data as never, from: 'p:pedlar', at, how: 'told' });
}
const soon = (w: World, d: Due): void => {
  const t = w.s.slices.time, item: Queued = { at: Math.max(d.at, t.now + 1), lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: d } }, i = t.queue.findIndex((q) => q.at > item.at);
  t.queue.splice(i < 0 ? t.queue.length : i, 0, item);
};
const dies = (w: World, who: PersonId): void => soon(w, { at: w.now + 1, to: 'court', what: 'test.dies', data: who });
/** Somebody inside Red Ford is asked at night to open it, and nobody marches before the answer is there. */
const letter = (does: 'as-you-would' | 'says-yes-does-little'): World => {
  const w = stone(world(gets(RED), (_, a, s) => (a.say?.aim === 'open' && a.verb === 'offer' ? does : a.verb === 'order' && ['win-over', 'feed'].includes(a.say?.aim ?? '') ? 'refuses'
    : a.say?.aim === 'take' && !Object.values(s.facts).some((f) => f.kind === 'answered' && f.act?.say?.aim === 'open' && f.act.verb === 'offer') ? 'refuses' : null)));
  w.told(me, { that: 'loses', who: RED, what: 's:grain' });
  return w;
};

it('nobody asks for the same hand twice within a year, and nobody orders the same wall twice', () => {
  const other = headOf('sarn-ford'), w = stone(world({ that: 'marries', who: me, what: other }, not('take'))), { people } = w.s.slices.court;
  for (const p of [me, other]) people[p]!.kin = people[p]!.kin.filter((x) => x.as !== 'spouse');
  Object.assign(people[me]!, { sex: 'f', born: -25 * YEAR }); Object.assign(people[other]!, { sex: 'm', born: -27 * YEAR });
  w.until(YEAR);
  const v = world(gets(`${SEAT}/wall`), not('take')).until(YEAR);
  expect.soft(words(w).filter((x) => x.includes('order marry'))).toHaveLength(1);
  expect(words(v).filter((x) => x.includes('order build'))).toHaveLength(1);
});
it('a ruler who shuts two ways has a council again afterwards, and still gives orders in the third year', () => {
  const w = stone(world(gets('s:silver', 20, grey), () => null, GREY)).until(3 * YEAR), { bodies } = w.s.slices.time;
  expect.soft(w.s.slices.rivals.powers[GREY]!.council.map((p) => bodies[p]!.at)).toContain('l:grey-stairs');
  expect(said(w, grey).filter((a) => a.on > 720).length).toBeGreaterThan(0);
});
it('the guard that has taken a place comes home once the place holds by itself', () => {
  const w = new World(withRulers({ instead: { court: posts } })).wants(HEAD, { that: 'gets', who: HEAD, what: 'l:long-marsh' }, { that: 'dies', who: HEAD, what: null }).until(2 * YEAR);
  expect.soft(w.s.slices.rivals.beliefs[NEIGHBOUR]!.find((b) => b.place === 'l:long-marsh')).toMatchObject({ ties: [{ kind: 'word' }], burdens: 0 });
  expect.soft(words(w, HEAD).filter((x) => x.includes('come-back'))).not.toEqual([]);
  expect(w.s.slices.war.bands['b:guard-grey-stairs']!.at).toBe('l:grey-stairs');
});
it('the guard that was sent to watch a free place is not forgotten there', () => {
  const w = stone(world(gets(TOLL), not('take', 'win-over', 'raid', 'feed', 'hold', 'collect')));
  heard(w, 'raid.done', TOLL, grey, { of: GREY, took: { grain: 50 } });
  w.until(2 * YEAR);
  expect.soft(words(w).filter((x) => !x.includes('find-out'))[0]).toBe(`48 order guard ${TOLL}`);
  expect.soft(w.s.slices.land.places[TOLL]!.answersTo).toBeNull();
  expect(w.s.slices.war.bands[GUARD]!.at).toBe(SEAT);
});
it('whoever marches to a gate that will be opened takes the men and the captain along', () => {
  const march = said(letter('as-you-would').until(80 * DAY)).find((a) => a.verb === 'order' && a.say?.aim === 'take');
  expect.soft(march?.to).toEqual([CAPTAIN]);
  expect(march?.say?.means.bands).toEqual([GUARD]);
});
it('a plan whose day fell into the week in which the ruler had no land is done later or dropped', () => {
  const w = stone(world(gets('s:silver', 20), not('take', 'raid', 'collect'))), { on } = agrees(w), own = Object.values(w.s.slices.land.places).filter((p) => p.answersTo === WELL).map((p) => p.id);
  w.until(on! - DAY);
  for (const id of own) w.s.slices.land.places[id]!.answersTo = null;
  w.until(on! + 6 * DAY);
  for (const id of own) w.s.slices.land.places[id]!.answersTo = WELL;
  w.until(on! + 2 * YEAR);
  expect.soft(begun(w)?.on ?? w.now).toBeGreaterThan(on!);
  expect(said(w).length).toBeGreaterThan(0);
});
it('a ruler whose realm was born of a division sits down each season like any other', () => {
  const OX: PowerId = 'w:oxwait', ox = headOf('oxwait'), NEW: PowerId = 'w:claim-bren';
  const w = new World(withRulers({ instead: { land: country, court: night, mind: mindful(() => null) } }, { plan: only(NEW), league })), { people } = w.s.slices.court, of = people[ox]!;
  for (const k of of.kin) delete people[k.who];
  for (const p of Object.values(people)) p.kin = p.kin.filter((k) => people[k.who]);
  w.s.slices.rivals.powers[OX]!.custom = keyOf('division');
  for (const [id, age] of [['p:ulla', 30], ['p:bren', 25]] as [PersonId, number][]) {
    people[id] = { ...of, id, name: id, born: w.now - age * YEAR, kin: [{ who: ox, as: 'parent' }] };
    of.kin.push({ who: id, as: 'child' });
    w.s.slices.time.bodies[id] = { at: of.home, doing: null, paused: null, then: [] };
  }
  dies(w, ox);
  w.until(14 * DAY);
  for (const at of (w.made('claim.made')[0]!.data as unknown as { places: PlaceId[] }).places) soon(w, turns(w.now + DAY, at, NEW));
  w.until(3 * YEAR);
  expect.soft(Object.values(w.s.slices.land.places).filter((p) => p.answersTo === NEW).length).toBeGreaterThanOrEqual(2);
  expect.soft(w.s.slices.rivals.powers[NEW]!.claims).toBeUndefined();
  expect(w.s.slices.rivals.moods![NEW]!.turns.filter((t) => t > 2 * YEAR).length).toBeGreaterThanOrEqual(3);
});
it('a letter that says yes is a yes to whoever reads it, even if little will come of it', () => {
  const w = letter('says-yes-does-little').until(120 * DAY);
  expect.soft(begun(w)?.kind).not.toBe('open.asked');
  expect(words(w).map((x) => x.split(' ').slice(1).join(' '))).toContain(`order take ${RED}`);
});
it('nobody waits for the answer of somebody of whose death they have heard', () => {
  const w = letter('as-you-would'), b = agrees(w);
  w.until(b.on! + 60);
  dies(w, 'p:holder-red-ford');
  w.until(b.agreed + 119 * DAY);
  expect.soft(w.s.slices.court.heard[me]!.some((h) => w.s.facts[h.fact]!.who.includes('p:holder-red-ford') && w.s.facts[h.fact]!.kind === 'person.died')).toBe(true);
  expect.soft(w.s.slices.rivals.moods![WELL]!.turns.length).toBeGreaterThanOrEqual(2);
  expect(begun(w)?.agreed).not.toBe(b.agreed);
});
it('a ruler overrules a council that says no to everything, because then so little is left', () => {
  const w = world(gets(TOLL), (who, a) => (a.verb === 'show' && who !== CAPTAIN ? 'refuses' : null)).until(YEAR);
  expect.soft(w.s.slices.rivals.moods![WELL]!.overruled).not.toBeNull();
  expect(words(w).map((x) => x.split(' ').slice(1).join(' '))).toContain(`order take ${TOLL}`);
});
it('a guest who has come gets a guard, and is not sent for a second time', () => {
  const at: PlaceId = 'l:sarn-ford', guest = headOf('sarn-ford'), w = stone(world(gets(at), not('take', 'win-over', 'open')));
  for (const x of [at, 'l:last-light'] as PlaceId[]) { w.s.slices.land.places[x]!.answersTo = GREY; heard(w, 'place.left', x, null, { from: 'w:sarn-ford', to: GREY }); }
  w.s.slices.land.places[at]!.holder = 'p:holder-red-ford';
  w.until(100 * DAY);
  expect.soft(w.s.slices.time.bodies[guest]!.at).toBe(SEAT);
  w.until(2 * YEAR);
  expect.soft(words(w).filter((x) => x.includes('order bring'))).toHaveLength(1);
  expect(words(w).filter((x) => x.includes(`order guard ${guest}`))).toHaveLength(1);
});
it('a captain who asks for a small thing gets it, or the plan is off: the same march is not ordered again and again', () => {
  const w = world(gets(TOLL), (who, a) => (who === CAPTAIN && a.say?.aim === 'take' && a.verb === 'order' ? { does: 'asks-for', asksFor: { that: 'is-asked', who: CAPTAIN, what: me } } : null)).until(YEAR);
  expect.soft(w.s.slices.land.places[TOLL]!.answersTo).toBe(WELL);
  expect(words(w).filter((x) => x.includes('order take')).length).toBeLessThanOrEqual(2);
});
it('a siege is not forgotten before the day that was named for it', () => {
  // A War in which a town is starved out: it is over on the day that stands in the sentence.
  const siege: Make<'war'> = (kit) => {
    const { api, system } = stubs.war(kit), take = system.aim!.take!;
    return { api, system: { ...system, due: (d, c) => (d.what === 'test.falls' ? take(d.act!, c) : system.due(d, c)), aim: { ...system.aim, take: (a, c) => (a.say!.by !== null && a.say!.by > c.s.slices.time.now ? { mine: c.mine, facts: [], dues: [{ at: a.say!.by, to: 'war', what: 'test.falls', data: null, act: a }], acts: [] } : take(a, c)) } } };
  };
  const w = world(gets('l:sarn-ford'), not('raid', 'win-over', 'open'), WELL, siege), sent = (): Act | undefined => said(w).find((a) => a.verb === 'order' && a.say?.aim === 'take');
  w.s.slices.war.bands[GUARD]!.men = 50;
  w.s.slices.land.places['l:sarn-ford']!.wall = 1;
  while (!sent()) w.until(w.now + DAY);
  const { agreed } = begun(w)!, by = sent()!.say!.by!;
  soon(w, { at: agreed + 121 * DAY, to: 'rivals', what: 'turn.now', data: WELL });
  w.until(by - DAY);
  expect.soft(w.s.slices.war.bands[GUARD]!.at).toBe('l:sarn-ford');
  expect(begun(w)?.agreed).toBe(agreed);
});
it('whoever sits at the table is shown the plan, also if one of them is away', () => {
  const w = world(gets(TOLL)), [envoy, ...others] = w.s.slices.rivals.powers[WELL]!.council;
  w.s.slices.time.bodies[envoy!]!.at = 'l:five-elms';
  expect(agrees(w).kind).toBe('take');
  expect(w.made('shown').filter((f) => f.by === me).map((f) => f.who)).toEqual([others]);
});
it('saving in the middle changes nothing', () => {
  const run = (cut: boolean): string[] => { const w = world(gets('l:grey-stairs')), all: string[] = []; w.until(500 * DAY, () => { if (cut) w.s = JSON.parse(JSON.stringify(w.s)); all.push(w.k.hash(w.s)); }); return all; };
  expect(run(true)).toEqual(run(false));
});
