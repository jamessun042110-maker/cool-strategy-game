/** Who is to have what, when a league has won: whom it was promised to, who is asked for it, and whose word is broken. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, Goal, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { leagues, shareOf, under } from '../../src/league/pacts.ts';
import { sentence } from '../../src/half.ts';
import { powerOf } from '../../src/league/words.ts';
import { DAY, YOU } from '../play.ts';
import { headOf, turns } from './country.ts';
import { Country, type Answers } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', SARN: PowerId = 'w:sarn-ford', COOK: PowerId = 'w:cold-kitchen', ME: PowerId = 'w:you', FAR: PowerId = 'w:far-gate', FORD: PlaceId = 'l:red-ford', PENS: PlaceId = 'l:high-pens';
const well = headOf('white-well'), sarn = headOf('sarn-ford'), cook = headOf('cold-kitchen'), grey = headOf('grey-stairs'), ox = headOf('oxwait'), far = headOf('far-gate');
const goal = (that: Goal['that'], who: PersonId, what: Goal['what']): Goal => ({ that, who, what });
/** These come to every league. If they are asked for a place they say what the test says. */
const come = (says: 'usual' | 'refuses' = 'usual', ...yes: PersonId[]): Answers => (who, a) => (a.verb === 'ask' ? says : yes.includes(who) ? 'usual' : 'refuses');
const start = (answers: Answers, more: Parameters<Country['calls']>[2] = {}): Country => new Country(answers).calls(WELL, GREY, { at: FORD, ...more }).days(20);
const share = (w: Country, who: PersonId): PlaceId => shareOf(leagues(w)[0]!.members.find((m) => m.with === who)!)!;
const takes = (w: Country, at: PlaceId, who: PowerId): Country => w.soon(turns(w.now + DAY, at, who)).days(2);
const offer = (w: Country, to: PersonId, at: PlaceId): unknown => w.do('offer', { venue: 'letter', to: [to], about: GREY, say: sentence({ aim: 'take', about: FORD }), give: [goal('gets', to, at)], want: [goal('stays', to, ME)] });
/** How each treaty ended, and through whom. */
const words = (w: Country): Record<string, string> => Object.fromEntries(Object.values(w.s.slices.court.vows).filter((v) => v.kind === 'treaty').map((v) => [v.to[0]!, v.state === 'broken' ? `broken by ${w.made('vow.broken').find((f) => f.data.vow === v.id)!.by}` : v.state]));
const sits = (w: Country, at: PlaceId): PowerId | null => w.s.slices.land.places[at]!.answersTo;
const moves = (w: Country, at: PlaceId): number => w.made('place.left').filter((f) => f.where === at).length;
const gives = (w: Country, by: PersonId, of: PowerId, to: PersonId): Country =>
  w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: { by, verb: 'yield', to: [to], venue: 'letter', at: w.s.slices.rivals.powers[of]!.seat, before: [], about: of, say: null, give: [], want: [], until: null } as never }).days(1);

/** What was promised to this one, when the league is over already. */
const promised = (w: Country): PlaceId => Object.values(w.s.slices.court.vows).find((v) => v.to[0] === sarn)!.words.give[0]!.what as PlaceId;

describe('the prize', () => {
  it('belongs to the member it was promised to', () => {
    for (const says of ['usual', 'refuses'] as const) {
      const w = new Country(come(says, sarn));
      offer(w, sarn, FORD);
      takes(w.days(25), FORD, SARN).days(90);
      expect([sits(w, FORD), words(w)]).toEqual([SARN, { [sarn]: 'kept' }]);
    }
  });
  it('and a place promised to two is a broken word to the second', () => {
    for (const first of [sarn, cook]) {
      const w = new Country(come('refuses', sarn, cook));
      for (const x of [sarn, cook]) offer(w, x, PENS);
      takes(takes(w.days(25), FORD, ME), PENS, powerOf(w, first)!.id).days(120);
      expect(words(w)).toEqual({ [first]: 'kept', [first === sarn ? cook : sarn]: `broken by ${YOU}` });
    }
  });
  it('stays with whoever took it first if two called a league for it', () => {
    const w = takes(new Country(come('usual', sarn, well)).calls(WELL, GREY, { at: FORD }).calls(SARN, GREY, { at: FORD }).days(25), FORD, WELL).days(300);
    expect(leagues(w)).toEqual([]);
    expect([sits(w, FORD), moves(w, FORD)]).toEqual([WELL, 1]);
    expect(w.made('vow.broken')).toEqual([]);
  });
  it('is a broken word if a member keeps it, also while their own share is still with the enemy', () => {
    const w = takes(start(come('refuses', sarn)), FORD, SARN).days(110);
    expect(sits(w, promised(w))).toBe(GREY);
    expect(words(w)).toEqual({ [sarn]: `broken by ${sarn}` });
  });
});

describe('nobody breaks a word without having been asked', () => {
  const asked = (says: 'usual' | 'refuses', who: PersonId): [Answers, () => number] => { let n = 0; return [(x, a, s) => (x === who && a.verb === 'ask' ? (n++, says) : come(says, sarn, cook)(x, a, s)), () => n]; };
  it('on the last days of the league', () => {
    for (const says of ['usual', 'refuses'] as const) {
      const [answers, n] = asked(says, sarn), w = start(answers, { by: 70 * DAY });
      w.until(67 * DAY);
      takes(w, FORD, SARN).days(90);
      expect(n()).toBeGreaterThan(0);
      expect(words(w)[sarn]).toBe(says === 'usual' ? 'released' : `broken by ${sarn}`);
      expect(w.rows('league.ended').map((x) => x.is.how)).toEqual(['aim-met']);
    }
  });
  it('for a share that fell long after the prize', () => {
    const [answers, n] = asked('usual', well), w = start(answers), at = share(w, sarn);
    takes(w, FORD, WELL);
    w.s.slices.war.sieges.push({ at, by: WELL, since: w.now, halfRations: false, offer: null });
    w.days(70);
    w.s.slices.war.sieges = [];
    takes(w, at, WELL).days(45);
    expect(n()).toBeGreaterThan(0);
    expect([sits(w, at), words(w)[sarn]]).toEqual([SARN, 'kept']);
  });
  it('as a prisoner', () => {
    const w = takes(start(come('refuses', sarn)), FORD, SARN);
    w.s.slices.war.taken[sarn] = { by: GREY, since: w.now };
    w.days(140);
    expect(w.made('vow.broken')).toEqual([]);
  });
  it('and the player gets a letter about it', () => {
    const w = new Country(come('refuses', sarn)).calls(WELL, GREY, { at: FORD }).days(6), letter = w.made('asked').find((f) => f.by === well && f.who.includes(YOU))!;
    w.s.slices.court.heard[YOU]!.push({ fact: letter.id, as: null, from: null, at: w.now, how: 'told' });
    w.do('promise', { venue: 'letter', to: [well], about: letter.id }, (f) => f.about.includes(letter.id));
    takes(w.days(20), FORD, ME).days(45);
    const wrote = (): Fact[] => w.made('asked').filter((f) => f.by === well && f.who.includes(YOU) && f.act!.verb === 'ask' && f.act!.about === FORD);
    expect(wrote()).toHaveLength(1);
    expect(words(w)[YOU]).toBe('open');
    w.days(70);
    expect(wrote()).toHaveLength(1);
    expect(words(w)[YOU]).toBe(`broken by ${YOU}`);
  });
  it('for a promise they had never heard of', () => {
    const w = start(come('usual', sarn, cook)), at = share(w, sarn), vow = leagues(w)[0]!.members.find((m) => m.with === sarn)!.vow;
    takes(takes(w, at, COOK), FORD, WELL).days(5);
    expect(sits(w, at)).toBe(COOK);
    w.days(70);
    const letter = w.made('asked').find((f) => f.by === sarn && f.who.includes(cook) && f.act!.verb === 'ask')!, moved = w.made('place.left').findLast((f) => f.where === at)!;
    expect(letter.act!.about).toBe(at);
    expect(moved.at).toBeGreaterThan(letter.at);
    expect([sits(w, at), w.s.slices.court.vows[vow]!.state]).toEqual([SARN, 'kept']);
  });
  it('once they are no member any more', () => {
    // Before the prize is won, and after it.
    for (const late of [false, true]) {
      const w = start(come('refuses', sarn, cook)), at = share(w, sarn);
      takes(w, at, COOK);
      if (late) takes(w, FORD, WELL);
      gives(w, cook, COOK, grey).days(3);
      if (!late) takes(w, FORD, WELL);
      w.days(100);
      expect(words(w)).toEqual({ [sarn]: 'kept', [cook]: 'released' });
    }
  });
});

describe('the command', () => {
  const letters = (w: Country, by: PersonId): Act[] => w.made('asked').flatMap((f) => (f.act!.verb === 'offer' && f.by === by ? [f.act!] : []));
  it('is offered to the strongest of those who live near enough', () => {
    const w = new Country(() => 'stalls').calls(FAR, GREY, { at: FORD }).days(6);
    expect(letters(w, far).map((a) => a.to[0])).toContain(ox);
    expect([...new Set(letters(w, far).map((a) => a.say!.means.people[0]))]).toEqual([well]);
  });
  it('is theirs if they said yes to the letter that offered it', () => {
    let late = false;
    const w = new Country((who) => (who === sarn || (late && who === ox) ? 'usual' : 'stalls')).calls(WELL, GREY).days(20), named = (): PersonId => letters(w, well).findLast((a) => a.to[0] === ox)!.say!.means.people[0]!;
    expect([named(), leagues(w)[0]!.leads]).toEqual([ox, well]);
    late = true;
    w.calls(WELL, GREY).days(45).calls(WELL, GREY).days(8);
    expect([named(), leagues(w)[0]!.members.map((m) => m.with).includes(ox), leagues(w)[0]!.leads]).toEqual([well, true, well]);
  });
  it('sends for nobody against a place the enemy has lost, and for nobody they have not heard of', () => {
    const sent = (w: Country, at: PlaceId): PersonId[] => w.inside((c) => under(c, well, at)), w = start(come('usual', sarn, cook));
    expect(sent(w, FORD)).toEqual([cook, sarn]);
    takes(w, FORD, 'w:oxwait');
    expect(sent(w, FORD)).toEqual([]);
    expect(sent(w, share(w, sarn))).toEqual([cook, sarn]);
    let late = false;
    const v = start((who) => (who === sarn || (late && who === cook) ? 'usual' : 'stalls'));
    late = true;
    v.days(25).calls(WELL, GREY, { at: FORD });
    for (let i = 0; i < 200 && leagues(v)[0]!.members.length < 2; i++) v.until(v.now + DAY / 10);
    expect(leagues(v)[0]!.members.map((m) => m.with)).toContain(cook);
    expect(sent(v, FORD)).toEqual([sarn]);
    expect(sent(v.days(6), FORD)).toEqual([cook, sarn]);
  });
  it('dies with the commander, and that is no reason to call nobody again', () => {
    const w = new Country((who) => (who === ox || who === sarn ? 'usual' : 'refuses')).calls(WELL, GREY).days(30);
    expect(w.rows('league.made')[0]!.is.leads).toBe(ox);
    w.soon({ at: w.now + 1, to: 'court', what: 'test.dies', data: ox }).days(60);
    expect(w.rows('league.ended').map((x) => x.is.how)).toEqual(['leader-gone']);
    const before = letters(w, well).length;
    expect(letters(w.calls(WELL, GREY).days(6), well).length).toBeGreaterThan(before);
  });
});
