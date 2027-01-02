/** Rulers who answer to another ruler: how they come under, what it binds them to, and how they go. */
import { expect, it } from 'vitest';
import type { Act, Hold, PersonId, PowerId } from '@holds/contracts';
import { allies, leagues } from '../../src/league/pacts.ts';
import { whom } from '../../src/league/convene.ts';
import { headOf, turns } from './country.ts';
import { Country, type Answers } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', SARN: PowerId = 'w:sarn-ford', COOK: PowerId = 'w:cold-kitchen';
const grey = headOf('grey-stairs'), well = headOf('white-well'), sarn = headOf('sarn-ford'), cook = headOf('cold-kitchen');
const does = (w: Country, by: PersonId, verb: Act['verb'], to: PersonId, about: PowerId): Country =>
  w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: { by, verb, to: [to], venue: 'letter', at: w.s.slices.rivals.powers[about]!.seat, before: [], about, say: null, give: [], want: [], until: null } as never }).days(1);
const gives = (w: Country, by: PersonId, of: PowerId, to: PersonId): Country => does(w, by, 'yield', to, of);
const under = (w: Country, of: PowerId): PowerId | null => w.s.slices.rivals.powers[of]!.under;
const friends = (w: Country, of: PowerId): PowerId[] => w.inside((c) => allies(c, c.mine.powers[of]!));
/** Everybody weighs what they have as the test says, and everybody else would rather stay. */
const weighing = (margin: (who: PersonId, to: PowerId) => number, answers: Answers = () => 'refuses'): Country =>
  new Country(answers, 1, { hold: (who, to) => ({ who, to, margin: margin(who, to), after: 0, ties: [], burdens: [], door: null, because: [{ kind: 'tie', weight: 1, fact: null, fn: null, line: 'because.tie' }] }) as unknown as Hold });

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
  const start = (): Country => weighing(() => 1, (who) => (who === sarn || who === cook ? 'usual' : 'refuses')).calls(WELL, GREY, { at: 'l:red-ford' }).days(20);
  const caller = gives(start(), well, WELL, grey).days(5);
  expect(caller.rows('league.ended').map((x) => x.is.how)).toEqual(['leader-gone']);
  const member = gives(start(), sarn, SARN, grey).days(5);
  expect(member.rows('league.ended')).toEqual([]);
  expect(leagues(member)[0]!.members.map((m) => m.with)).toEqual([cook]);
  expect(Object.values(member.s.slices.court.vows).filter((v) => v.to.includes(sarn)).map((v) => v.state)).toEqual(['released']);
});

it('a place given up is no more than a place', () => {
  const w = weighing(() => 1);
  w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: { by: well, verb: 'yield', to: [grey], venue: 'letter', at: 'l:white-well', before: [], about: 'l:five-elms', say: null, give: [], want: [], until: null } as never }).days(2);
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
  freed.soon({ at: freed.now + 1, to: 'rivals', what: 'test.acts', data: { by: grey, verb: 'refuse', to: [well], venue: 'letter', at: 'l:grey-stairs', before: [], about: WELL, say: null, give: [], want: [], until: null } as never }).days(6);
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
