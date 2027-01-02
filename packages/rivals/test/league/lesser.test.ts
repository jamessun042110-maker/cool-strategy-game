/** Rulers who answer to another ruler: how they come under, what it binds them to, and how they go. */
import { expect, it } from 'vitest';
import type { Act, FactId, Hold, Make, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { allies, leagues } from '../../src/league/pacts.ts';
import { sentence } from '../../src/half.ts';
import { whom } from '../../src/league/convene.ts';
import { DAY, YOU } from '../play.ts';
import { country, headOf, turns } from './country.ts';
import { Reign } from './family.ts';
import { Country, type Answers } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', SARN: PowerId = 'w:sarn-ford', COOK: PowerId = 'w:cold-kitchen', OX: PowerId = 'w:oxwait', ME: PowerId = 'w:you', FAR: PowerId = 'w:far-gate', FORD: PlaceId = 'l:red-ford';
const grey = headOf('grey-stairs'), well = headOf('white-well'), sarn = headOf('sarn-ford'), cook = headOf('cold-kitchen'), ox = headOf('oxwait'), far = headOf('far-gate');
/** On the calendar: this ruler does it an hour from now, from their seat, by letter if nothing else is said. */
const later = (w: Country, by: PersonId, more: Partial<Act>, at = w.now + 1): Country => {
  const home = Object.values(w.s.slices.rivals.powers).find((p) => p.head === by)!.seat;
  return w.soon({ at, to: 'rivals', what: 'test.acts', data: { by, to: [], venue: 'letter', at: home, before: [], about: null, say: null, give: [], want: [], until: null, ...more } as never });
};
const does = (w: Country, by: PersonId, verb: Act['verb'], to: PersonId, about: PowerId | PlaceId): Country => later(w, by, { verb, to: [to], about }).days(1);
const gives = (w: Country, by: PersonId, of: PowerId, to: PersonId): Country => does(w, by, 'yield', to, of);
const under = (w: Country, of: PowerId): PowerId | null => w.s.slices.rivals.powers[of]!.under;
const from = (w: Country, of: PowerId, to: PowerId): Country => { w.s.slices.rivals.powers[of]!.under = to; return w; };
const friends = (w: Country, of: PowerId): PowerId[] => w.inside((c) => allies(c, c.mine.powers[of]!));
const come = (...yes: PersonId[]): Answers => (who) => (yes.includes(who) ? 'usual' : 'refuses');
const ends = (w: Country): string[] => w.rows('league.ended').map((x) => x.is.how);
const vows = (w: Country): Record<string, string> => Object.fromEntries(Object.values(w.s.slices.court.vows).filter((v) => v.kind === 'treaty').map((v) => [v.to[0]!, v.state]));
const noes = (w: Country, by: PersonId): Act[] => w.made('said').flatMap((f) => (f.by === by && f.act!.verb === 'refuse' ? [f.act!] : []));
/** The leader offers this ruler a league against that power. */
const offers = (w: Country, to: PersonId, about: PowerId): Country => {
  w.do('offer', { venue: 'letter', to: [to], about, say: sentence({ aim: 'guard' }), give: [{ that: 'stays', who: YOU, what: Object.values(w.s.slices.rivals.powers).find((p) => p.head === to)!.id }], want: [{ that: 'stays', who: to, what: ME }] });
  return w;
};
/** Everybody weighs what they have as the test says, and everybody else would rather stay. */
const weighing = (margin: (who: PersonId, to: PowerId) => number, answers: Answers = () => 'refuses', land: Make<'land'> = country): Country =>
  new Country(answers, 1, { hold: (who, to) => ({ who, to, margin: margin(who, to), after: 0, ties: [], burdens: [], door: null, because: [{ kind: 'tie', weight: 1, fact: null, fn: null, line: 'because.tie' }] }) as unknown as Hold }, land);
const calm = (...yes: PersonId[]): Country => weighing(() => 1, come(...yes));

it('whoever gives themselves up rules on, under somebody else, and neither goes against the other', () => {
  const w = gives(weighing(() => 1), well, WELL, grey);
  expect(w.made('yielded')).toHaveLength(1);
  expect(under(w, WELL)).toBe(GREY);
  expect(w.s.slices.rivals.powers[WELL]!.head).toBe(well);
  expect(w.s.slices.land.places['l:five-elms']!.answersTo).toBe(WELL);
  expect(friends(w, WELL)).toContain(GREY);
  expect(friends(w, GREY)).toContain(WELL);
  // Nobody asks the lesser one to come along against whoever they answer to.
  expect(w.inside((c) => whom(c, c.mine.powers[SARN]!, GREY, c.view(sarn)).map((x) => x.id))).not.toContain(WELL);
});

it('nobody answers to somebody who answers to somebody else', () => {
  const w = gives(gives(weighing(() => 1), sarn, SARN, well), well, WELL, grey);
  expect([under(w, SARN), under(w, WELL)]).toEqual([null, GREY]);
  gives(w, cook, COOK, well);
  expect(under(w, COOK)).toBe(GREY);
  // Whoever gives in to one of their own changes places with them.
  gives(w, grey, GREY, well);
  expect([under(w, WELL), under(w, COOK), under(w, GREY)]).toEqual([null, null, WELL]);
});

it('a league against somebody ends for whoever has given in to them, as a member and as the one who called it', () => {
  const start = (): Country => calm(sarn, cook).calls(WELL, GREY, { at: FORD }).days(20);
  const caller = gives(start(), well, WELL, grey).days(5);
  expect(ends(caller)).toEqual(['leader-gone']);
  const member = gives(start(), sarn, SARN, grey).days(5);
  expect(member.rows('league.ended')).toEqual([]);
  expect(leagues(member)[0]!.members.map((m) => m.with)).toEqual([cook]);
  expect(Object.values(member.s.slices.court.vows).filter((v) => v.to.includes(sarn)).map((v) => v.state)).toEqual(['released']);
});

it('a place given up is no more than a place', () => {
  const w = weighing(() => 1);
  does(w, well, 'yield', grey, 'l:five-elms').days(1);
  expect(w.s.slices.land.places['l:five-elms']!.answersTo).toBe(GREY);
  expect(under(w, WELL)).toBeNull();
});

it('is over as soon as one of them says so to the other, and not when they say no to something else', () => {
  const w = gives(weighing(() => 1), well, WELL, grey);
  does(w, well, 'refuse', grey, GREY).days(6);
  does(w, well, 'refuse', sarn, WELL).days(6);
  expect(under(w, WELL)).toBe(GREY);
  // It holds until the letter is there.
  expect(under(does(w, well, 'refuse', grey, WELL), WELL)).toBe(GREY);
  expect(under(w.days(6), WELL)).toBeNull();
  const freed = gives(weighing(() => 1), well, WELL, grey);
  does(freed, grey, 'refuse', well, WELL).days(5);
  expect(under(freed, WELL)).toBeNull();
});

it('a year later they weigh it again, and whoever has nothing that holds them writes that it is over', () => {
  const w = gives(weighing((who) => (who === well ? -1 : 1)), well, WELL, grey);
  gives(w, sarn, SARN, grey).days(300);
  expect([under(w, WELL), under(w, SARN)]).toEqual([GREY, GREY]);
  w.days(460);
  expect([under(w, WELL), under(w, SARN)]).toEqual([null, GREY]);
  expect(w.made('said').filter((f) => f.by === well && f.act!.verb === 'refuse' && f.act!.about === WELL)).toHaveLength(1);
});

it('a new ruler over them is weighed at once', () => {
  const w = gives(weighing(() => -1), well, WELL, sarn);
  w.soon({ at: w.now + 1, to: 'court', what: 'test.dies', data: sarn }).days(40);
  expect(w.s.slices.rivals.powers[SARN]!.head).not.toBe(sarn);
  expect(under(w, WELL)).toBeNull();
});

it('nobody answers to a realm that is gone', () => {
  const w = gives(weighing(() => 1), well, WELL, sarn);
  w.soon(turns(w.now + 1, 'l:last-light', GREY)).days(1);
  expect(under(w, WELL)).toBe(SARN);
  w.soon(turns(w.now + 1, 'l:sarn-ford', GREY)).days(1);
  expect(under(w, WELL)).toBeNull();
});

it('a field given up is no more than a field', () => {
  const fielded: Make<'land'> = (kit) => {
    const { api, system } = country(kit);
    return { api, system: { ...system, due: (d, c) => (d.what !== 'test.field' ? system.due(d, c) : { mine: c.mine, facts: [{ kind: 'yielded', at: c.s.slices.time.now, where: 'l:ash-hill', by: well, who: [grey], act: { by: well, verb: 'yield', to: [grey], venue: 'field', at: 'l:ash-hill', before: [], about: null, say: null, give: [], want: [], until: null }, data: { to: GREY, place: null }, charges: [], cause: [], seenBy: [well, grey] } as never], dues: [], acts: [] }) } };
  };
  const w = gives(weighing(() => 1, come(), fielded), sarn, SARN, well);
  w.soon({ at: w.now + 1, to: 'land', what: 'test.field', data: null }).days(1);
  expect([under(w, WELL), under(w, SARN)]).toEqual([null, WELL]);
});

it('whoever answers to somebody from the beginning can call and join a league against them', () => {
  const w = from(from(calm(well, sarn), ME, GREY), WELL, GREY);
  offers(offers(w, well, GREY), sarn, GREY).days(70);
  expect([w.rows('league.made').length, ends(w), vows(w)]).toEqual([1, [], { [well]: 'open', [sarn]: 'open' }]);
  // Until they give in to them now.
  gives(w, YOU, ME, grey).days(2);
  expect(ends(w)).toEqual(['leader-gone']);
});

it('no league is made by somebody who has given in before it was, nor with them', () => {
  for (const day of [1, 2, 7]) {
    const w = gives(calm(sarn, cook).calls(WELL, GREY, { at: FORD }).days(day), well, WELL, grey).days(40);
    expect(w.rows('league.made')).toEqual([]);
    expect(Object.values(vows(w)).filter((x) => x !== 'released')).toEqual([]);
  }
  const m = gives(calm(sarn, cook).calls(WELL, GREY, { at: FORD }).days(7), sarn, SARN, grey).days(12);
  expect(m.rows('league.made').map((x) => x.f.who)).toEqual([[cook]]);
  expect(vows(m)).toEqual({ [sarn]: 'released', [cook]: 'open' });
});

it('a commander who gives in has left, so the league outlives them', () => {
  const start = (): Country => calm(ox, sarn).calls(FAR, GREY).days(25), dies = (w: Country): Country => w.soon({ at: w.now + 1, to: 'court', what: 'test.dies', data: ox }).days(3);
  const w = start();
  expect(w.rows('league.made')[0]!.is.leads).toBe(ox);
  expect(leagues(gives(w, ox, OX, grey))[0]!.leads).toBe(far);
  expect(ends(dies(w.days(30)))).toEqual([]);
  expect(ends(dies(start()))).toEqual(['leader-gone']);
});

it('a league is over, and has what it wanted, when its enemy gives in to one of them', () => {
  for (const at of [FORD, null]) {
    for (const [to, who] of [[WELL, well], [SARN, sarn]] as const) {
      const w = gives(calm(sarn, cook).calls(WELL, GREY, { at }).days(20), grey, GREY, who).days(3);
      expect([under(w, GREY), ends(w)]).toEqual([to, ['aim-met']]);
    }
  }
  expect(gives(calm(sarn, cook).calls(WELL, GREY).days(7), grey, GREY, well).days(20).rows('league.made')).toEqual([]);
  // The one above the enemy since the beginning may sit in it.
  const lord = from(calm(grey, well), SARN, GREY);
  offers(offers(lord, grey, SARN), well, SARN).days(70);
  expect([lord.rows('league.made').length, ends(lord)]).toEqual([1, []]);
});

it('whoever gives in to somebody who answers to a third is bound to both', () => {
  const start = (): Country => gives(calm(sarn, cook), grey, GREY, ox).calls(WELL, GREY, { at: FORD }).days(20);
  const a = gives(start(), well, WELL, grey).days(3), b = gives(start(), sarn, SARN, grey).days(3);
  expect([under(a, WELL), ends(a)]).toEqual([OX, ['leader-gone']]);
  expect([under(b, SARN), vows(b)[sarn], ends(b)]).toEqual([OX, 'released', []]);
  expect(friends(a, WELL)).toEqual(expect.arrayContaining([GREY, OX]));
  expect(friends(a, GREY)).toEqual(expect.arrayContaining([WELL, OX]));
  // Two who answer to one ruler from the beginning have promised each other nothing.
  const dealt = from(from(calm(), WELL, GREY), SARN, GREY);
  expect([friends(dealt, WELL), friends(dealt, SARN)]).toEqual([[GREY], [GREY]]);
  // And they have the whole first year as well.
  const w = gives(weighing((who) => (who === cook ? -1 : 1)), well, WELL, grey).days(330);
  gives(w, cook, COOK, well).days(60);
  expect(under(w, COOK)).toBe(GREY);
  expect(under(w.days(360), COOK)).toBeNull();
});

it('an old letter does not undo a newer word', () => {
  const w = gives(calm(), well, WELL, ox);
  does(w, well, 'refuse', ox, WELL);
  gives(w, well, WELL, ox).days(8);
  expect(under(w, WELL)).toBe(OX);
  expect(under(does(w, well, 'refuse', ox, WELL).days(8), WELL)).toBeNull();
});

it('nobody stays under an empty title', () => {
  const ulla: PersonId = 'p:ulla', bren: PersonId = 'p:bren';
  const w = new Reign((a, b) => (a === 'p:holder-tall-barns' && b === bren ? 3 : 0), () => 'refuses').custom(OX, 'eldest').has(ox, ulla, 'child', 30).has(ox, bren, 'child', 25).dies(ox).days(20), { as } = w.rows('claim.made')[0]!.is;
  gives(w, cook, COOK, bren);
  expect(under(w, COOK)).toBe(as);
  w.days(60);
  expect([w.power(as).head, under(w, COOK)]).toEqual([null, null]);
  const v = new Reign(() => 0, () => 'refuses').custom(SARN, 'eldest');
  v.soon(turns(v.now + 1, 'l:last-light', GREY)).soon(turns(v.now + 2, 'l:sarn-ford', GREY)).days(1);
  expect(under(gives(v, cook, COOK, sarn), COOK)).toBe(SARN);
  v.dies(sarn).days(400);
  expect([v.power(SARN).head, under(v, COOK)]).toEqual([null, null]);
});

it('whoever is on the road when they make up their mind writes as soon as they can, and once', () => {
  const w = gives(weighing((who) => (who === well ? -1 : 1)), well, WELL, grey);
  const year = (): number => w.s.slices.time.queue.find((x) => 'due' in x.what && x.what.due.what === 'heir.year' && (x.what.due.data as { of: string }).of === WELL)!.at;
  while (year() < 360 * DAY) w.until(year() + 10);
  const at = year();
  later(w, well, { verb: 'go', venue: 'road', at: 'l:ash-hill' }, at - 600).until(at + 1);
  expect(typeof w.s.slices.time.bodies[well]!.at).not.toBe('string');
  later(w, well, { verb: 'go', venue: 'road', at: 'l:white-well' }, w.now + 2 * DAY).days(30);
  expect([under(w, WELL), noes(w, well).length]).toEqual([null, 1]);
});

it('a lesser ruler can still be asked into a league by the one above them, and the other way round', () => {
  const asked = (w: Country): PersonId[] => w.calls(SARN, GREY).days(8).made('asked').filter((f) => f.by === sarn).map((f) => f.who[0]!);
  expect(asked(from(calm(), WELL, SARN))).toContain(well);
  expect(asked(from(calm(), SARN, WELL))).toContain(well);
});

it('a peace between the two is over when one gives in, so nobody breaks it by leaving', () => {
  const w = weighing((who) => (who === well ? -1 : 1), come(well));
  later(w, grey, { verb: 'offer', to: [well], about: WELL, say: sentence({ aim: 'guard' }), give: [{ that: 'stays', who: grey, what: WELL }], want: [{ that: 'stays', who: well, what: GREY }] }).days(20);
  expect(vows(w)).toEqual({ [well]: 'open' });
  gives(w, well, WELL, grey);
  expect([vows(w), friends(w, WELL)]).toEqual([{ [well]: 'released' }, [GREY]]);
  w.days(760);
  expect([under(w, WELL), w.made('vow.broken')]).toEqual([null, []]);
});

it('whoever has lost their last place to the one above, or claims their realm, is under nobody', () => {
  const all = (w: Country, to: PowerId): Country => {
    for (const p of Object.values(w.s.slices.land.places)) if (p.answersTo === WELL) w.soon(turns(w.now + 1, p.id, to));
    return w.days(1);
  };
  expect(under(all(gives(calm(), well, WELL, grey), GREY), WELL)).toBeNull();
  expect(under(all(gives(calm(), well, WELL, grey), OX), WELL)).toBe(GREY);
  // A child of the one above rules a small realm. Another child follows, and the first says that it is theirs.
  const w = new Reign(() => 0, () => 'refuses').custom(GREY, 'eldest').has(grey, 'p:ulla', 'child', 30), { people } = w.s.slices.court;
  people[grey]!.kin.push({ who: well, as: 'child' });
  people[well]!.kin.push({ who: grey, as: 'parent' });
  w.dies(grey).days(30);
  const to = Object.values(w.s.slices.land.places).find((p) => p.answersTo === GREY && p.holder !== w.power(GREY).head)!.holder!;
  from(w, WELL, GREY);
  later(w, well, { verb: 'tell', to: [to], about: GREY, claims: { that: 'holds', who: well, what: GREY } }).days(12);
  expect([w.power(WELL).claims, under(w, WELL)]).toEqual([GREY, null]);
});

it('they say why: the news of the new ruler, and when they gave in', () => {
  const w = gives(weighing(() => -1), well, WELL, sarn), gave = w.made('yielded')[0]!.id;
  w.soon({ at: w.now + 1, to: 'court', what: 'test.dies', data: sarn }).days(40);
  const named = w.made('ruler.named').find((f) => f.data.of === SARN)!.id, [no] = noes(w, well);
  expect(no!.cause).toEqual([named, gave]);
  expect(no!.say?.why).toBe(named satisfies FactId);
});

it('every change of whom a ruler answers to is a fact that people can hear of', () => {
  const w = gives(gives(weighing(() => 1), sarn, SARN, well), well, WELL, grey), rows = (): unknown[] => w.made('ruler.under').map((f) => f.data);
  // Whoever answers to somebody has nobody under them, so Sarn is free on the same day.
  expect(rows()).toEqual([{ of: SARN, from: null, to: WELL }, { of: SARN, from: WELL, to: null }, { of: WELL, from: null, to: GREY }]);
  does(w, well, 'refuse', grey, WELL).days(6);
  expect(rows().at(-1)).toEqual({ of: WELL, from: GREY, to: null });
  expect(w.made('ruler.under').every((f) => f.seenBy.length > 0 && f.cause.length > 0)).toBe(true);
});
