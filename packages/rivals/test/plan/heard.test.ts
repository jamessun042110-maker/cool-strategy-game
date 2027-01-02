/** A ruler acts on what they have seen or heard, and on what custom makes known to everybody. A reader who had not written the rules found each of these. */
import { expect, it, vi } from 'vitest';
import type { Decision, Due, Fact, FactId, FactKind, Goal, Heard, Make, PersonId, PlaceId, PowerId, Queued } from '@holds/contracts';
import { nothing, sentence, type C, type Half } from '../../src/half.ts';
import { league } from '../../src/league/index.ts';
import { convene } from '../../src/league/convene.ts';
import { pacts } from '../../src/league/pacts.ts';
import { plan } from '../../src/plan/index.ts';
import { look, type Known } from '../../src/plan/know.ts';
import { plans, type Kind } from '../../src/plan/make.ts';
import { country, headOf } from '../league/country.ts';
import { court } from '../league/court.ts';
import { Reign } from '../league/family.ts';
import { mindful, type Answers } from '../league/play.ts';
import { DAY, HEAD, HOME, NEIGHBOUR, withRulers, World, YOU } from '../play.ts';

vi.mock('../../src/plan/year.ts', () => import('./always-autumn.ts'));

const WELL: PowerId = 'w:white-well', GREY: PowerId = 'w:grey-stairs', OXWAIT: PowerId = 'w:oxwait', SEAT: PlaceId = 'l:white-well';
const well = headOf('white-well'), sarn = headOf('sarn-ford'), ox = headOf('oxwait');

// ------------------------------------------------------------------ helpers
let ask: ((c: C) => unknown) | null = null, got: unknown;
/** Only this ruler plans, and a test can ask something inside the rules. Null: nobody plans. */
const only = (who: PowerId | null): Half => ({ ...plan, due(d, c) {
  if (d.what === 'test.asks') { got = ask?.(c); return nothing(c); }
  return who === null || (d.what.startsWith('turn') && ![d.data, (d.data as { who?: string } | null)?.who].includes(who)) ? nothing(c) : plan.due!(d, c);
} });
const soon = (w: World, d: Due): void => { const t = w.s.slices.time, item: Queued = { at: Math.max(d.at, t.now + 1), lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: d } }, i = t.queue.findIndex((q) => q.at > item.at); t.queue.splice(i < 0 ? t.queue.length : i, 0, item); };
function inside<T>(w: World, f: (c: C) => T): T { ask = f; soon(w, { at: w.now + 1, to: 'rivals', what: 'test.asks', data: null }); w.until(w.now + 2); ask = null; return got as T; }
const sees = (w: World, of: PowerId = NEIGHBOUR): Known => inside(w, (c) => look(c, c.mine.powers[of]!)!);
const could = (w: World, of: PowerId, kind: Kind, at: PlaceId): string[] => inside(w, (c) => { const k = look(c, c.mine.powers[of]!)!; return plans(kind, k.of(at)!, k, c).map((p) => `${p.say.aim} ${p.say.about} with ${p.men}`); });
/** News that has reached somebody by a pedlar. */
function heard<K extends FactKind>(w: World, who: PersonId, kind: K, where: PlaceId, data: Extract<Fact, { kind: K }>['data'], at: number): void {
  const id: FactId = `f:old-${Object.keys(w.s.facts).length}`;
  w.s.facts[id] = { id, kind, at, where, by: null, who: [], act: null, charges: [], cause: [], seenBy: [], data } as unknown as Fact;
  (w.s.slices.court.heard[who] ??= []).push({ fact: id, as: data as never, from: 'p:pedlar', at, how: 'told' } satisfies Heard);
}
const orders = (w: World, who: PersonId): string[] => w.made('order.given').filter((f) => f.by === who).map((f) => `${f.act?.say?.aim} ${f.act?.say?.about}`);
const knowsKind = (w: World, who: PersonId, kind: FactKind): boolean => (w.s.slices.court.heard[who] ?? []).some((h) => w.s.facts[h.fact]?.kind === kind);
const stone = (w: World): World => { for (const p of Object.values(w.s.slices.land.places)) p.wall = 2; return w; };
/** She of Grey Stairs wants the player's town, which sixty men guard. She takes it for guarded as long as nobody has told her anything. */
const wanting = (): World => new World(withRulers({}, { plan: only(NEIGHBOUR), league })).wants(HEAD, { that: 'gets', who: HEAD, what: HOME }, { that: 'dies', who: HEAD, what: null });
const wide = (half: Half = only(null), answers: Answers = () => null, courts: Make<'court'> = court): World => new World(withRulers({ instead: { land: country, court: courts, mind: mindful(answers) } }, { plan: half, league }));
const after = (w: World, what: Goal['what'], n?: number): World => w.wants(well, { that: 'gets', who: well, what, ...(n ? { n } : {}) }, { that: 'dies', who: well, what: null });

// ------------------------------------------------------------------ findings
it('news of where a ruler is says nothing about their guard', () => {
  expect(sees(wanting()).of(HOME)!.men).toBe(60);
  const home = wanting();
  home.told(HEAD, { that: 'stays', who: YOU, what: HOME });
  expect.soft(sees(home).of(HOME)!.men, 'she is at home').toBeGreaterThan(0);
  expect.soft(orders(home.until(45 * DAY), HEAD), 'nobody marches on it').not.toContain(`take ${HOME}`);
  const rides = wanting();
  heard(rides, HEAD, 'band.arrived', HOME, { band: 'b:guard-you', of: 'w:you', men: 60 }, 0);
  rides.told(HEAD, { that: 'comes', who: YOU, what: 'l:cold-kitchen' });
  expect.soft(sees(rides).of(HOME)!.men, 'she has ridden to a wedding, and the guard was counted at home').toBe(60);
});

it('news of other people’s men at a place says nothing about those who guard it', () => {
  const w = wanting();
  heard(w, HEAD, 'band.arrived', HOME, { band: 'b:guard-grey-stairs', of: NEIGHBOUR, men: 74 }, -30 * DAY);
  heard(w, HEAD, 'band.left', HOME, { band: 'b:guard-grey-stairs', of: NEIGHBOUR, men: 74 }, -28 * DAY);
  expect.soft(sees(w).of(HOME)!.men).toBeGreaterThan(0);
  expect.soft(orders(w.until(45 * DAY), HEAD)).not.toContain(`take ${HOME}`);
});

/** Letters at night, as in more.test.ts. `comes`: what the ruler hears of the answer, whatever was meant. */
const night = (comes: Decision['does'] | null): Make<'court'> => (kit) => {
  const { api, system } = court(kit);
  return { api, system: { ...system,
    due(d, c) { const out = system.due(d, c); for (const { who, news } of out.told ?? []) if (comes && who === well && c.s.facts[news.fact]?.kind === 'answered') news.as = { does: comes, asksFor: null }; return out; },
    can(who, c) {
      const list = system.can!(who, c).map((f) => (f.verb === 'order' && f.venue !== 'letter' ? { ...f, aims: [...f.aims, 'marry' as const] } : f)), people = Object.values(c.s.slices.land.places).flatMap((p) => (p.voice && p.voice !== who ? [p.voice] : []));
      return who !== well ? list : [...list, { verb: 'offer', venue: 'letter', at: SEAT, to: people, about: Object.keys(c.s.slices.land.places) as PlaceId[], aims: ['open'], parts: ['about'], costs: 0, full: null, seenBy: [], goals: { give: people.map((x) => ({ that: 'gets', who: x, what: 's:silver', n: 30 })), want: [] } }];
    } } };
};
it('a yes that is not meant is a yes to whoever reads it, and what counts is the answer as it was heard', () => {
  const at: PlaceId = 'l:red-ford', marched = (does: Decision['does'], comes: Decision['does'] | null): boolean => {
    const w = after(stone(wide(only(WELL), (_, a, s) => (a.say?.aim === 'open' && a.verb === 'offer' ? does : a.verb === 'order' && ['win-over', 'feed'].includes(a.say?.aim ?? '') ? 'refuses'
      : a.say?.aim === 'take' && !Object.values(s.facts).some((f) => f.kind === 'answered' && f.act?.say?.aim === 'open' && f.act.verb === 'offer') ? 'refuses' : null), night(comes))), at);
    w.told(well, { that: 'loses', who: at, what: 's:grain' });
    w.until(80 * DAY);
    expect(w.made('asked').some((f) => f.by === well && f.act?.say?.aim === 'open')).toBe(true);
    return orders(w, well).includes(`take ${at}`);
  };
  expect(marched('as-you-would', null)).toBe(true);
  expect.soft(marched('says-yes-does-little', 'as-you-would'), 'heard a plain yes, and it was not meant').toBe(true);
  expect.soft(marched('refuses', 'as-you-would'), 'heard yes from somebody who lied about a no').toBe(true);
  expect.soft(marched('as-you-would', 'refuses'), 'heard no').toBe(false);
});

it('a death changes no plan before somebody has told them of it', () => {
  const at: PlaceId = 'l:sarn-ford', other = headOf('grey-stairs'), smith: PersonId = 'p:holder-five-elms';
  const lost = (dies: boolean): string[] => {
    const w = after(stone(wide()), at);
    for (const x of [at, 'l:last-light'] as PlaceId[]) { w.s.slices.land.places[x]!.answersTo = GREY; heard(w, well, 'place.left', x, { from: 'w:sarn-ford', to: GREY }, -DAY); }
    if (dies) soon(w, { at: w.now + 1, to: 'court', what: 'test.dies', data: sarn });
    w.until(w.now + 5);
    expect(knowsKind(w, well, 'person.died')).toBe(false);
    return could(w, WELL, 'shelter', at);
  };
  const wedding = (dies: boolean): string[] => {
    const w = wide(only(null), () => null, night(null)), { people } = w.s.slices.court;
    for (const p of [well, other]) people[p]!.kin = people[p]!.kin.filter((x) => x.as !== 'spouse');
    Object.assign(people[well]!, { sex: 'f', born: -25 * 360 * DAY }); Object.assign(people[other]!, { sex: 'm', born: -27 * 360 * DAY });
    w.wants(well, { that: 'marries', who: well, what: other });
    if (dies) soon(w, { at: w.now + 1, to: 'court', what: 'test.dies', data: other });
    w.until(w.now + 5);
    expect(knowsKind(w, well, 'person.died')).toBe(false);
    return could(w, WELL, 'marry', 'l:grey-stairs');
  };
  const back = (dies: boolean): string[] => {
    const w = wide().wants(well, { that: 'returns', who: smith, what: SEAT });
    if (dies) soon(w, { at: w.now + 1, to: 'court', what: 'test.dies', data: smith });
    w.until(w.now + 5);
    expect(knowsKind(w, well, 'person.died')).toBe(false);
    return could(w, WELL, 'mend', 'l:five-elms');
  };
  for (const f of [lost, wedding, back]) { expect(f(false).length).toBe(1); expect.soft(f(true), f.name).toEqual(f(false)); }
});

it('men who have fallen away are counted on until somebody has told the ruler', () => {
  // A town of their own goes over to another ruler.
  const men = (gone: boolean): string[] => {
    const w = wide(), at: PlaceId = 'l:five-elms', p = w.s.slices.land.places[at]!;
    p.households = 900;
    if (gone) soon(w, { at: w.now + 1, to: 'land', what: 'test.turns', data: { at, to: GREY, cause: [] } });
    w.until(w.now + 5);
    expect(sees(w, WELL).of(at)!.whose).toBe(WELL);
    return could(w, WELL, 'take', 'l:far-gate');
  };
  expect(men(false)).toEqual(['take l:far-gate with 401']);
  expect.soft(men(true), 'a town of their own').toEqual(men(false));
  // Somebody leaves their league.
  const w = wide(only(null), (who) => (who === sarn ? 'usual' : 'refuses'));
  for (const act of inside(w, (c) => convene(c, c.mine.powers[WELL]!, sentence({ aim: 'bring', about: GREY, at: 'l:red-ford' }))).acts) soon(w, { at: w.now + 1, to: 'time', what: 'act.begin', data: null, act });
  while (w.made('vow.made').length === 0) w.until(w.now + 60);
  expect.soft(sees(w, WELL).leagued, 'the answer is still on the road').toBe(knowsKind(w, well, 'vow.made'));
  w.until(20 * DAY);
  const before = sees(w, WELL);
  expect(before.word).toMatchObject([{ at: 'l:red-ford', men: 60 }]);
  soon(w, { at: w.now + 1, to: 'court', what: 'vow.ends', data: { vow: pacts(w)[0]!.vow, state: 'broken', cause: [], by: sarn } });
  w.until(w.now + 5);
  expect(w.made('vow.broken')).toHaveLength(1);
  expect(knowsKind(w, well, 'vow.broken')).toBe(false);
  expect.soft(sees(w, WELL).word, 'a member of their league').toEqual(before.word);
});

it('after a battle the guard can still leave the town and come back, and is counted once', () => {
  const w = wanting();
  heard(w, HEAD, 'band.arrived', HOME, { band: 'b:guard-you', of: 'w:you', men: 60 }, -60 * DAY);
  heard(w, HEAD, 'field.won', HOME, { of: 'w:you', over: NEIGHBOUR, men: [131, 74], lost: 6 }, -50 * DAY);
  expect(sees(w).of(HOME)!.men).toBe(54);
  heard(w, HEAD, 'band.left', HOME, { band: 'b:guard-you', of: 'w:you', men: 54 }, -20 * DAY);
  expect.soft(sees(w).of(HOME)!.men, 'it has left').toBe(0);
  heard(w, HEAD, 'band.arrived', HOME, { band: 'b:guard-you', of: 'w:you', men: 54 }, -10 * DAY);
  expect.soft(sees(w).of(HOME)!.men, 'it is back').toBe(54);
});

it('a report two and a half years old is no longer believed to the man', () => {
  const w = wanting();
  heard(w, HEAD, 'said', HOME, { claims: { that: 'is-away', who: 'b:guard-you', what: HOME } }, -900 * DAY);
  expect.soft(sees(w).of(HOME)!.men).toBeGreaterThan(0);
  expect.soft(orders(w.until(45 * DAY), HEAD)).not.toContain(`take ${HOME}`);
});

it('a sign is shown where there is something to see, and when', () => {
  const line = (w: World, x: string) => w.made('sign').filter((f) => f.data.line === x);
  // Somebody is sent to look at the player's town. The stranger is noticed at home, by those who sent them.
  const scouts = new World(withRulers({ instead: { mind: mindful((_, a) => (a.say && a.say.aim !== 'find-out' ? 'refuses' : null)) } }, { plan: only(NEIGHBOUR), league })).wants(HEAD, { that: 'gets', who: HEAD, what: HOME }, { that: 'dies', who: HEAD, what: null }).until(40 * DAY);
  expect(orders(scouts, HEAD)).toEqual([`find-out ${HOME}`]);
  expect.soft(line(scouts, 'sign.rival.wait.stranger').map((f) => f.where), 'a stranger asks questions').toEqual([HOME]);
  // A guest with a guard of their own, eleven days before the guest comes and ten before anybody has asked them.
  const at: PlaceId = 'l:sarn-ford', hosts = after(stone(wide(only(WELL), (_, a) => (a.say && a.verb === 'order' && a.say.aim !== 'bring' ? 'refuses' : null))), at);
  for (const x of [at, 'l:last-light'] as PlaceId[]) { hosts.s.slices.land.places[x]!.answersTo = GREY; heard(hosts, well, 'place.left', x, { from: 'w:sarn-ford', to: GREY }, -DAY); }
  hosts.until(100 * DAY);
  const came = hosts.made('came').find((f) => f.by === sarn && f.where === SEAT)!, [guest] = line(hosts, 'sign.rival.guest');
  expect(guest!.where).toBe(SEAT);
  expect.soft(guest!.at, 'a guest under their roof').toBeGreaterThanOrEqual(came.at);
  // Their own herds are driven back, in the town of somebody else.
  const raids = after(stone(wide(only(WELL), (_, a) => (a.say && a.verb === 'order' && ['take', 'hold', 'collect'].includes(a.say.aim) ? 'refuses' : null))), 's:silver', 20);
  raids.s.slices.land.places['l:last-light']!.wall = 0;
  raids.until(50 * DAY);
  expect.soft(line(raids, 'sign.rival.raid.herds').map((f) => raids.s.slices.land.places[f.where!]!.answersTo), 'their own herds').toEqual([WELL]);
});

it('the list of powers tells nobody of a death or a claim before the news has come', () => {
  const bren: PersonId = 'p:bren', w = new Reign((a, b) => (a === 'p:holder-tall-barns' && b === bren ? 3 : 0)).custom(OXWAIT, 'eldest').has(ox, 'p:ulla', 'child', 30).has(ox, bren, 'child', 25).dies(ox);
  w.until(w.now + 5);
  expect(w.made('person.died')).toHaveLength(1);
  expect(knowsKind(w, YOU, 'person.died')).toBe(false);
  expect.soft(w.view(YOU).powers.find((p) => p.id === OXWAIT)!.head, 'eight days before you hear of it').toBe(ox);
  while (w.made('claim.made').length === 0) w.until(w.now + 60);
  expect(knowsKind(w, YOU, 'claim.made')).toBe(false);
  expect.soft(w.view(YOU).powers.map((p) => p.head), 'days before you hear of it').not.toContain(bren);
}, 30_000);
