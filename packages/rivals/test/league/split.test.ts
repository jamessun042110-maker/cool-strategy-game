import { describe, expect, it } from 'vitest';
import type { Act, Fact, FactId, Goal, PersonId, PowerId, VowId } from '@holds/contracts';
import { allies, bound, leagues, shareOf } from '../../src/league/pacts.ts';
import { sentence } from '../../src/half.ts';
import { DAY, YOU } from '../play.ts';
import { headOf, turns } from './country.ts';
import { Country, type Answers } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', FERRY: PowerId = 'w:low-ferry', OXWAIT: PowerId = 'w:oxwait', ME: PowerId = 'w:you';
const well = headOf('white-well'), sarn = headOf('sarn-ford'), cook = headOf('cold-kitchen'), grey = headOf('grey-stairs'), ferry = headOf('low-ferry'), hollow = headOf('hollow-way');
const goal = (that: Goal['that'], who: PersonId, what: Goal['what']): Goal => ({ that, who, what });
/** These say yes to everything, and everybody else to nothing. */
const only = (...yes: PersonId[]): Answers => (who) => (yes.includes(who) ? 'usual' : 'refuses');
const treaties = (w: Country) => Object.values(w.s.slices.court.vows).filter((v) => v.kind === 'treaty');
const league = (w: Country) => leagues(w)[0]!;
const friends = (w: Country, of: PowerId): PowerId[] => w.inside((c) => allies(c, c.mine.powers[of]!));
const guard = (more: Partial<Act> = {}): Partial<Act> => ({ venue: 'letter', say: sentence({ aim: 'guard' }), ...more });

describe('the player and leagues', () => {
  it('calls one by offers like any ruler', () => {
    const w = new Country(only(ferry, hollow));
    for (const who of [ferry, hollow]) w.do('offer', guard({ to: [who], about: OXWAIT, give: [goal('stays', YOU, who === ferry ? FERRY : 'w:hollow-way')], want: [goal('stays', who, ME)] }));
    w.days(20);
    const [made] = w.rows('league.made');
    expect(made!.f).toMatchObject({ by: YOU, who: [ferry, hollow] });
    expect(made!.is.leads).toBe(YOU);
    expect(friends(w, ME)).toEqual(['w:hollow-way', FERRY]);
  });

  it('joins one by promising it, about the letter that asked', () => {
    const w = new Country(only(sarn)).calls(FERRY, OXWAIT).days(6), asked = w.made('asked').find((f) => f.by === ferry && f.who.includes(YOU))!;
    expect(asked).toBeDefined();
    // The doorkeeper had it first. Whoever has not heard of a letter cannot answer it.
    w.s.slices.court.heard[YOU]!.push({ fact: asked.id, as: null, from: null, at: w.now, how: 'told' });
    w.do('promise', { venue: 'letter', to: [ferry], about: asked.id }, (f) => f.about.includes(asked.id));
    w.days(20);
    expect(w.rows('league.made')[0]!.f).toMatchObject({ by: ferry, who: expect.arrayContaining([YOU]) });
    expect(friends(w, ME)).toContain(FERRY);
  });

  it('splits one by offering a member something for breaking it', () => {
    const w = new Country(only(sarn, cook)).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), vow = league(w).members.find((m) => m.with === sarn)!.vow;
    w.do('offer', { venue: 'letter', to: [sarn], about: GREY, say: sentence({ aim: 'guard' }), give: [goal('gets', sarn, 'l:thin-acre')], want: [goal('breaks', sarn, vow)] });
    w.days(12);
    expect(w.s.slices.court.vows[vow]!.state).toBe('broken');
    const broken = w.made('vow.broken').find((f) => f.data.vow === vow)!;
    expect(broken.by).toBe(sarn);
    expect(w.fact(broken.cause[0] as FactId).act!.verb).toBe('refuse');
    expect(league(w).members.map((m) => m.with)).toEqual([cook]);
    expect(w.rows('league.ended')).toEqual([]);
  });
});

describe('members', () => {
  it('ask themselves every season, and leave by a letter with their reason. When the last has gone the league is over', () => {
    let tired = false;
    const w = new Country((who, asked) => (who === sarn && !(tired && asked.by === well) ? 'usual' : 'refuses')).calls(WELL, GREY).days(20);
    tired = true;
    w.days(110);
    const [ended] = w.rows('league.ended');
    expect(ended!.is.how).toBe('split');
    const why = w.fact(ended!.f.cause[1]!);
    expect(why).toMatchObject({ kind: 'vow.broken', by: sarn });
  });

  it('cannot have peace with somebody and stay in a league against them', () => {
    const w = new Country(only(sarn, cook)).calls(WELL, GREY).days(20), before = treaties(w).length;
    const act: Act = { by: grey, verb: 'offer', to: [sarn], venue: 'letter', at: 'l:grey-stairs', before: [], about: GREY, say: sentence({ aim: 'guard' }), give: [], want: [goal('stays', sarn, GREY)], until: null };
    w.soon({ at: w.now + 1, to: 'time', what: 'act.begin', data: null, act }).days(10);
    expect(treaties(w)).toHaveLength(before + 1);
    expect(league(w).members.map((m) => m.with)).not.toContain(sarn);
    expect(friends(w, GREY)).toEqual(['w:sarn-ford']);
    // The word is broken by whoever left, and not by whoever called.
    expect(w.made('vow.broken')).toMatchObject([{ by: sarn, who: [well] }]);
  });

  it('who were promised a place get it, or hold a broken word', () => {
    const start = (sits = false): [Country, VowId, `l:${string}`] => {
      const w = new Country((who, asked, s) => (who === well && asked.verb === 'ask' ? (sits ? 'refuses' : 'own-way') : only(sarn)(who, asked, s))).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), m = league(w).members[0]!;
      return [w, m.vow, m.act.give[0]!.what as `l:${string}`];
    };
    const [paid, vow, share] = start();
    expect(bound(paid, paid.s.slices.rivals.powers[WELL]!)).toMatchObject([{ foe: GREY, at: 'l:red-ford' }]);
    paid.soon(turns(paid.now + DAY, share, 'w:sarn-ford')).soon(turns(paid.now + 2 * DAY, 'l:red-ford', WELL)).days(5);
    expect(paid.s.slices.court.vows[vow]!.state).toBe('kept');
    // Whoever called them together has it, and hands it over when they are asked in their own mind.
    const [gives, theirs, of] = start();
    gives.soon(turns(gives.now + DAY, of, WELL)).soon(turns(gives.now + 2 * DAY, 'l:red-ford', WELL)).days(40);
    expect(gives.s.slices.land.places[of]!.answersTo).toBe('w:sarn-ford');
    expect(gives.s.slices.court.vows[theirs]!.state).toBe('kept');
    // Or another member sits on it. Then it is theirs to hand over, and their word that is broken.
    const taken = new Country((who, asked, s) => (who === cook && asked.verb === 'ask' ? 'refuses' : only(sarn, cook)(who, asked, s))).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), { vow: his, act } = league(taken).members.find((m) => m.with === sarn)!, there = act.give[0]!.what as `l:${string}`;
    taken.soon(turns(taken.now + DAY, there, 'w:cold-kitchen')).soon(turns(taken.now + 2 * DAY, 'l:red-ford', WELL)).days(150);
    expect(taken.s.slices.court.vows[his]!.state).toBe('broken');
    expect(taken.made('vow.broken').map((f) => f.by)).toEqual([cook]);
    // Or they do not, and that is a broken word.
    const [kept, other, place] = start(true);
    kept.soon(turns(kept.now + DAY, place, WELL)).soon(turns(kept.now + 2 * DAY, 'l:red-ford', WELL)).days(30);
    expect(kept.rows('league.ended')).toEqual([]);
    kept.days(70);
    expect(kept.rows('league.ended')[0]!.is.how).toBe('aim-met');
    expect(kept.s.slices.court.vows[other]!.state).toBe('broken');
    expect(kept.made('vow.broken').find((f) => f.data.vow === other)!.by).toBe(well);
  });

  it('who took the prize themselves are asked for it, and it was the convener who was to have it', () => {
    const start = (says: 'usual' | 'refuses'): Country => {
      const w = new Country((who, asked, s) => (who === sarn && asked.verb === 'ask' ? says : only(sarn)(who, asked, s))).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), share = shareOf(league(w).members[0]!)!;
      return w.soon(turns(w.now + DAY, share, 'w:sarn-ford')).soon(turns(w.now + 2 * DAY, 'l:red-ford', 'w:sarn-ford')).days(5);
    };
    const gives = start('usual'), keeps = start('refuses'), state = (w: Country) => treaties(w).filter((v) => v.to.includes(sarn)).map((v) => v.state);
    expect(gives.rows('league.ended')).toEqual([]);
    gives.days(40);
    expect(gives.s.slices.land.places['l:red-ford']!.answersTo).toBe(WELL);
    expect(gives.rows('league.ended').map((x) => x.is.how)).toEqual(['aim-met']);
    expect(state(gives)).toEqual(['kept']);
    keeps.days(110);
    expect(keeps.s.slices.land.places['l:red-ford']!.answersTo).toBe('w:sarn-ford');
    expect(state(keeps)).toEqual(['broken']);
    expect(keeps.made('vow.broken').map((f) => f.by)).toEqual([sarn]);
  });
});

describe('the end', () => {
  const dies = (w: Country, who: PersonId): Country => w.soon({ at: w.now + 1, to: 'court', what: 'test.dies', data: who }).days(1);
  const ways = (w: Country): string[] => w.rows('league.ended').map((x) => x.is.how);
  it('comes once, where the convener or the commander died, however many sat in it', () => {
    const w = dies(new Country(only(sarn, cook)).calls(WELL, GREY).days(20), well), [ended] = w.rows('league.ended');
    expect(ways(w)).toEqual(['leader-gone']);
    expect(ended!.f.where).toBe('l:white-well');
    const led = new Country(only(sarn, headOf('oxwait'))).calls(WELL, GREY).days(30);
    expect(led.rows('league.made')[0]!.is.leads).toBe(headOf('oxwait'));
    expect(ways(dies(led, headOf('oxwait')))).toEqual(['leader-gone']);
    // White Well was not there. They hear of it days later, and are bound until then.
    expect(led.rows('league.ended')[0]!.f.seenBy).not.toContain(well);
    expect(ways(dies(new Country(only(sarn)).calls(WELL, GREY).days(20), sarn))).toEqual(['split']);
  });

  it('does not come with the death of somebody who was offered the command and said no, or of the enemy', () => {
    const w = new Country(only(sarn)).calls(WELL, GREY).days(20);
    expect(w.rows('league.made')[0]!.is.leads).toBe(well);
    dies(dies(w, headOf('oxwait')), grey).days(40);
    expect(ways(w)).toEqual([]);
  });

  it('does not come for idleness while somebody is called up or lies before the town', () => {
    const w = new Country(only(sarn)).calls(WELL, GREY, { at: 'l:red-ford' }).days(20);
    w.days(35);
    const call: Fact = { id: 'f:call', kind: 'war.called', at: w.now, where: 'l:white-well', by: well, who: [], act: { by: well, verb: 'call', to: [], venue: 'letter', at: 'l:white-well', before: [], about: null, say: sentence({ aim: 'take', about: 'l:red-ford', at: 'l:red-ford' }), give: [], want: [], until: null }, charges: [], cause: [], seenBy: [well], data: null };
    w.s.facts[call.id] = call;
    (w.s.about[well] ??= []).push(call.id);
    expect(ways(w.days(40))).toEqual([]);
    w.s.slices.war.sieges.push({ at: 'l:red-ford', by: WELL, since: w.now, halfRations: false, offer: null });
    expect(ways(w.days(100))).toEqual([]);
    w.s.slices.war.sieges = [];
    expect(ways(w.days(120))).toEqual(['idle']);
  });

  it('comes for a convener who has lost everything, and leaves nobody bound', () => {
    const w = new Country(only(sarn)).calls(WELL, GREY).days(20);
    for (const at of ['ash-hill', 'five-elms', 'white-well']) w.soon(turns(w.now + 1, `l:${at}`, GREY));
    expect(ways(w.days(2))).toEqual(['leader-gone']);
    w.days(70);
    expect(treaties(w).every((v) => v.state === 'released')).toBe(true);
  });
});

it('nobody can sit in two leagues that are against each other', () => {
  const w = new Country(only(sarn, cook)).calls(WELL, GREY).days(20).calls(GREY, WELL).days(20);
  const mine = leagues(w).filter((l) => l.members.some((m) => m.with === sarn));
  expect(mine).toHaveLength(1);
});

it('a league tells the country who sits in it, and nobody what each was promised', () => {
  const w = new Country(only(sarn)).calls(WELL, GREY, { at: 'l:red-ford' }).days(20), [made] = w.rows('league.made');
  expect(made!.f.act).toBeNull();
  expect(JSON.stringify(made!.f)).not.toContain(shareOf(league(w).members[0]!)!);
});

describe('words given at different times', () => {
  it('a yes to an old letter does not undo the peace its writer has made since', () => {
    const w = new Country((who, asked) => (who === sarn || (who === well && asked.by === grey) ? 'usual' : 'refuses')).calls(WELL, GREY);
    // The letter is on the road, and Grey is quicker.
    w.until(DAY).soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: JSON.parse(JSON.stringify({ by: grey, verb: 'offer', to: [well], venue: 'letter', at: 'l:grey-stairs', before: [], about: GREY, say: sentence({ aim: 'guard' }), give: [], want: [goal('stays', well, GREY)], until: null })) }).days(30);
    expect(w.made('vow.broken')).toEqual([]);
    expect(treaties(w).map((v) => [v.by, v.to[0], v.state])).toEqual([[grey, well, 'open'], [well, sarn, 'released']]);
    expect(w.rows('league.made')).toEqual([]);
  });

  it('nobody calls in somebody against whom they sit in a league', () => {
    const start = (first: boolean): Country => { const w = new Country(only(hollow)); if (first) w.calls(FERRY, 'w:cold-kitchen').days(20); return w.calls('w:hollow-way', OXWAIT).days(10); };
    const asked = (w: Country): PersonId[] => w.made('asked').filter((f) => f.by === hollow && f.act!.about === OXWAIT).flatMap((f) => f.act!.to);
    expect(asked(start(false))).toContain(cook);
    expect(asked(start(true))).not.toContain(cook);
    expect(asked(start(true))).not.toEqual([]);
  });

  it('whoever joins later is in it as much as the others: they hear that it is over, and their heir is asked', () => {
    let late = false;
    const start = (): Country => {
      late = false;
      const w = new Country((who) => (who === sarn || (late && who === cook) ? 'usual' : 'stalls')).calls(WELL, GREY).days(20);
      late = true;
      return w.calls(WELL, GREY).days(45).calls(WELL, GREY).days(15);
    };
    const w = start();
    expect(league(w).members.map((m) => m.with).sort()).toEqual([cook, sarn]);
    expect(w.rows('league.made')[0]!.f.who).toEqual([sarn]);
    w.soon({ at: w.now + 1, to: 'court', what: 'test.dies', data: cook }).days(40);
    const heir = w.s.slices.rivals.powers['w:cold-kitchen']!.head;
    expect(w.made('asked').filter((f) => f.by === well && f.who.includes(heir!))).not.toEqual([]);
    const other = start();
    other.s.slices.court.people[well]!.dead = null;
    other.soon({ at: other.now + 1, to: 'court', what: 'test.dies', data: well }).days(5);
    expect(other.rows('league.ended')[0]!.f.who).toEqual(expect.arrayContaining([well, sarn]));
  });
});
