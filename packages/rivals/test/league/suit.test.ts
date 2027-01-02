/** How a land comes to another ruler by letter, and a ruler by marriage. */
import { expect, it } from 'vitest';
import type { Act, Casting, Goal, Hold, Kit, Make, MindApi, PersonId, PlaceId, PowerId, Reason } from '@holds/contracts';
import { sentence } from '../../src/half.ts';
import { bowIn, bows, couple, lacks } from '../../src/league/bows.ts';
import { service } from '../../src/league/index.ts';
import { YES } from '../../src/league/words.ts';
import { DAY, YOU } from '../play.ts';
import { country, headOf, turns } from './country.ts';
import { Country, type Answers } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', WELL: PowerId = 'w:white-well', SARN: PowerId = 'w:sarn-ford', FAR: PowerId = 'w:far-gate', ME: PowerId = 'w:you', ELMS: PlaceId = 'l:white-well';
const grey = headOf('grey-stairs'), well = headOf('white-well'), sarn = headOf('sarn-ford'), far = headOf('far-gate'), elder: PersonId = 'p:elder';
/**
 * A land whose people do not like their ruler: the headman is somebody else, and nothing holds him. Once a ruler has said yes to his letter his
 * people choose three days later, as the real Land will let them on a good morning. The land goes to whoever gave him their word, and he leads it.
 */
const unhappy = (margin = -1): Make<'land'> => (kit) => {
  const { api, system } = country(kit);
  return {
    api: { ...api, margins: (at, s) => (at === ELMS ? { holder: 2, voice: margin } : api.margins(at, s)) },
    system: {
      ...system,
      begin(setup, c, cast) {
        const out = system.begin(setup, c, cast), p = c.mine.places[ELMS]!;
        p.voice = elder;
        return { ...out, cast: [...(out.cast ?? []), { id: elder, as: 'voice', at: ELMS, people: p.people, of: WELL } satisfies Casting] };
      },
      hear(f, c) {
        const out = system.hear(f, c), a = f.kind === 'answered' && YES.includes(f.data.does) ? f.act : f.kind === 'vow.made' ? c.s.slices.court.vows[f.data.vow]?.words : null, letter = a?.about?.startsWith('f:') ? c.s.facts[a.about as `f:${string}`]?.act : a;
        if (letter?.by === elder && letter.about === ELMS && c.mine.places[ELMS]!.answersTo === WELL) out.dues.push(turns(c.s.slices.time.now + 3 * DAY, ELMS, letter.give[0]!.who as PowerId, [f.id]));
        return out;
      },
    },
  };
};
const held = (margin: number) => (who: PersonId, to: PowerId): Hold => ({ who, to, margin, after: 0, ties: [], burdens: [], door: null, because: [{ kind: 'tie', weight: 1, fact: null, fn: null, line: 'because.tie' }] });
const likes = (most: PersonId, next?: PersonId) => (_: PersonId, x: PersonId): number => (x === most ? 5 : x === next ? 3 : 0);
const land = (answers: Answers, contact: MindApi['contact'], margin = -1): Country => new Country(answers, 1, { contact, hold: held(1) }, unhappy(margin));
const letters = (w: Country): { to: PersonId; at: number; act: Act }[] => w.made('asked').flatMap((f) => (f.by === elder && f.act ? [{ to: f.act.to[0]!, at: Math.floor(f.at / DAY), act: f.act }] : []));
const sum = (r: readonly Reason[]): number => r.reduce((n, x) => n + x.weight, 0);
const under = (w: Country, of: PowerId): PowerId | null => w.s.slices.rivals.powers[of]!.under;

it('a headman whom nothing holds writes to the ruler he likes best, and names what he needs and what he cares about', () => {
  const w = land(() => 'refuses', likes(sarn, far)).days(62), [first] = letters(w);
  expect(first!.to).toBe(sarn);
  expect(first!.act.give).toEqual([{ that: 'gets', who: SARN, what: ELMS }]);
  expect(first!.act.want).toHaveLength(2);
  expect(first!.act.want).toContainEqual({ that: 'dies', who: well, what: null, not: true });
});
it('nobody writes as long as something holds them', () => expect(letters(land(() => 'refuses', likes(sarn), 0).days(120))).toEqual([]));
it('after twenty days without a yes he writes to the next one, and then to nobody for the rest of the year', () => {
  const w = land((who) => (who === far ? 'refuses' : 'stalls'), likes(sarn, far)).days(300), all = letters(w);
  expect(all.map((x) => x.to)).toEqual([sarn, far]);
  expect(all[1]!.at - all[0]!.at).toBeGreaterThanOrEqual(20);
  expect(all[1]!.at - all[0]!.at).toBeLessThan(40);
});
it('whoever has said yes gets the land, and he writes to nobody else', () => {
  const w = land((who) => (who === sarn ? 'usual' : 'refuses'), likes(sarn, far)).days(120);
  expect(letters(w)).toHaveLength(1);
  expect(w.s.slices.land.places[ELMS]!.answersTo).toBe(SARN);
});

const offer = (by: PersonId, to: PersonId, give: Goal[], want: Goal[], about: Act['about'] = null): Act => ({ by, verb: 'offer', to: [to], venue: 'letter', at: 'l:grey-stairs', before: [], about, say: null, give, want, until: null });
const stays = (who: PersonId, what: PowerId): Goal => ({ that: 'stays', who, what });

it('to answer to somebody is one thing, and a peace, a league or one place is another', () => {
  const w = land(() => null, likes(sarn)), c = { s: w.s };
  expect(bowIn(c, offer(grey, well, [], [stays(well, GREY)]), well)).toMatchObject({ who: well, to: GREY, wed: null, seat: false });
  expect(bowIn(c, offer(well, grey, [stays(well, GREY)], []), grey)).toMatchObject({ who: well, to: GREY });
  expect(bowIn(c, offer(grey, well, [stays(grey, WELL)], [stays(well, GREY)], WELL), well)).toBeNull();
  expect(bowIn(c, offer(grey, well, [], [stays(well, GREY)], SARN), well)).toBeNull();
  expect(bowIn(c, offer(grey, well, [], [{ that: 'gets', who: GREY, what: 'l:five-elms' }]), well)).toBeNull();
  expect(bowIn(c, offer(grey, well, [], [{ that: 'gets', who: GREY, what: ELMS }]), well)).toMatchObject({ who: well, to: GREY, seat: true });
});
it('a ruler adds up what they could say aloud', () => {
  const w = land(() => null, likes(sarn)), ask = (by: PersonId, to: PowerId, more: Goal[] = []): string[] => w.inside((c) => bows({ ask: c.ask, s: c.s }, well, offer(by, well, more, [stays(well, to)]))).map((r) => `${r.line.slice(8)} ${r.weight}`);
  expect(ask(sarn, SARN)).toEqual(['own-rule -2', 'unloved 1']);
  w.s.slices.rivals.powers[WELL]!.under = FAR;
  expect(ask(sarn, SARN)).toContain('bound -1');
  expect(ask(far, FAR)).not.toContain('bound -1');
  for (const p of Object.values(w.s.slices.land.places)) if (p.answersTo === GREY) p.households = 9000;
  expect(ask(grey, GREY).some((x) => x.startsWith('stronger'))).toBe(true);
  w.s.slices.mind.cards[well]!.fear = { that: 'gets', who: SARN, what: ELMS };
  expect(ask(grey, GREY)).toContain('kept-off 1');
  expect(ask(sarn, SARN)).not.toContain('kept-off 1');
  expect(w.inside((c) => bows({ ask: c.ask, s: c.s }, well, offer(sarn, well, [stays(sarn, WELL)], [stays(well, SARN)], WELL)))).toEqual([]);
});

/** The leader offers this ruler something for answering to them. Everybody around them has a hundred times as many houses. */
const courted = (give: (w: Country) => Goal[], answers: Answers = () => 'usual'): Country => {
  const w = land(answers, likes(YOU), 1).days(1);
  w.s.slices.land.places['l:two-ovens']!.households = 40000;
  for (const [id, who, sex] of [['p:your-sister', YOU, 'f'], ['p:well-son', well, 'm']] as const) {
    const { people } = w.s.slices.court, of = people[who]!;
    people[id] = { ...of, id, name: id, sex, born: w.now - 24 * 360 * DAY, kin: [{ who, as: 'sibling' }] };
    of.kin.push({ who: id, as: 'sibling' });
    w.s.slices.time.bodies[id] = { at: of.home, doing: null, paused: null, then: [] };
  }
  w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: JSON.parse(JSON.stringify({ ...offer(YOU, well, give(w), [stays(well, ME)]), at: 'l:two-ovens', venue: 'letter' })) });
  return w;
};
const SILVER: Goal = { that: 'gets', who: well, what: 's:silver', n: 500 };
const marries: Goal = { that: 'marries', who: 'p:your-sister', what: 'p:well-son' };

it('a ruler who has said yes gives himself over with everything, and goes on ruling it', () => {
  const w = courted(() => [], () => 'usual').days(12);
  expect(under(w, WELL)).toBe(ME);
  expect(w.s.slices.rivals.powers[WELL]!.head).toBe(well);
});
it('if it was tied to a marriage, nothing goes over before the wedding, and without a wedding nobody owes anything', () => {
  const w = courted(() => [marries]).days(40);
  expect(under(w, WELL)).toBeNull();
  const { people } = w.s.slices.court;
  people['p:your-sister']!.kin.push({ who: 'p:well-son', as: 'spouse' });
  people['p:well-son']!.kin.push({ who: 'p:your-sister', as: 'spouse' });
  w.soon({ at: w.now + 1, to: 'court', what: 'test.wed', data: ['p:your-sister', 'p:well-son'] }).days(4);
  expect(under(w, WELL)).toBe(ME);
});
it('a yes that was bought with silver moves nobody who has more reasons against it than for it', () => {
  const w = courted(() => [SILVER]);
  w.s.slices.land.places['l:two-ovens']!.households = 1;
  expect(under(w.days(20), WELL)).toBeNull();
  expect(w.made('yielded')).toEqual([]);
});
it('a no moves nothing, and whoever has nothing else to ask for asks for a marriage', () => {
  const w = courted(() => [], () => 'refuses').days(20), act = offer(YOU, well, [], [stays(well, ME)]);
  expect(under(w, WELL)).toBeNull();
  expect(w.inside((c) => lacks({ ask: c.ask, s: c.s }, well, act))).toMatchObject({ that: 'marries', what: 'p:your-sister' });
  expect(w.inside((c) => lacks({ ask: c.ask, s: c.s }, well, { ...act, give: [marries] }))).toBeNull();
});

// ------------------------------------------------------------------ what helpers found who tried to break it

const weds = (w: Country): Country => {
  const { people } = w.s.slices.court;
  people['p:your-sister']!.kin.push({ who: 'p:well-son', as: 'spouse' });
  people['p:well-son']!.kin.push({ who: 'p:your-sister', as: 'spouse' });
  return w.soon({ at: w.now + 1, to: 'court', what: 'test.wed', data: ['p:your-sister', 'p:well-son'] }).days(4);
};
const writesTo = (w: Country, by: PersonId, more: Partial<Act>): Country => w.soon({ at: w.now + 1, to: 'rivals', what: 'test.acts', data: JSON.parse(JSON.stringify({ ...offer(by, by === YOU ? well : YOU, [], []), at: by === YOU ? 'l:two-ovens' : ELMS, ...more })) });

it('silver does not tip somebody who has as much against it as for it, and the second word of a yes counts no more than the first', () => {
  const w = courted(() => [SILVER]).days(20);
  expect(w.made('vow.made').some((f) => w.s.slices.court.vows[f.data.vow]!.by === well)).toBe(true);
  expect(w.made('yielded')).toEqual([]);
  expect(under(courted(() => []).days(20), WELL)).toBe(ME);
});
it('what was weighed on the day of the yes holds on the wedding day', () => {
  const w = courted(() => [marries]).days(20);
  w.s.slices.land.places['l:two-ovens']!.households = 420;
  expect(under(weds(w), WELL)).toBe(ME);
});
it('a deal that was called off is over, and a wedding afterwards is no more than a wedding', () => {
  const w = courted(() => [marries]).days(20);
  writesTo(w, YOU, { verb: 'refuse', about: WELL }).days(10);
  expect(under(weds(w), WELL)).toBeNull();
});
it('a prisoner who has said yes keeps his word as soon as he can', () => {
  const w = courted(() => []);
  w.s.slices.war.taken[well] = { by: ME, since: w.now } as never;
  w.days(8);
  delete w.s.slices.war.taken[well];
  expect(under(w.days(20), WELL)).toBe(ME);
});
it('a yes that is taken back is none, and the headman writes to the next one', () => {
  const w = land((who) => (who === far ? 'refuses' : 'stalls'), likes(YOU, far));
  while (letters(w).length === 0) w.days(1);
  const letter = w.made('asked').find((f) => f.by === elder)!;
  writesTo(w, YOU, { verb: 'refuse', to: [elder], about: letter.id, venue: 'letter' }).days(45);
  expect(letters(w).map((x) => x.to)).toEqual([YOU, far]);
});
it('nobody offers their land to somebody who has none', () => {
  const w = land(() => 'refuses', likes(headOf('low-boats'), far)).days(62);
  expect(letters(w)[0]!.to).toBe(far);
});
it('what the headman wishes for stands in the letter only if it is the other one who can grant it', () => {
  const w = land(() => 'refuses', likes(sarn));
  w.wants(elder, { that: 'marries', who: elder, what: well });
  expect(letters(w.days(62))[0]!.act.want).toContainEqual({ that: 'dies', who: well, what: null, not: true });
});
it('a raid counts as something to be kept safe from, and so does nothing that is only feared for somebody', () => {
  const w = land(() => null, likes(sarn)), ask = (): string[] => w.inside((c) => bows(c, well, offer(far, well, [], [stays(well, FAR)]))).map((r) => r.line.slice(8));
  for (const p of Object.values(w.s.slices.land.places)) if (p.answersTo === FAR) p.households = 9000;
  w.s.slices.mind.cards[well]!.fear = { that: 'dies', who: sarn, what: null };
  expect(ask()).not.toContain('kept-off');
  w.soon({ at: w.now + 1, to: 'war', what: 'test.raid', data: { of: SARN, at: ELMS } }).days(1);
  expect(ask()).toContain('kept-off');
});
it('nobody is offered a cousin, and a ruler only if nobody else is there', () => {
  const w = courted(() => []), { people } = w.s.slices.court, pair = (): unknown => w.inside((c) => couple(c, well, YOU));
  for (const k of people[well]!.kin) if (k.who !== 'p:well-son') people[k.who]!.born = w.now - 60 * 360 * DAY;
  expect(pair()).toEqual(['p:well-son', 'p:your-sister']);
  people['p:well-son']!.kin.push({ who: 'p:both', as: 'parent' });
  people['p:your-sister']!.kin.push({ who: 'p:both', as: 'parent' });
  expect(pair()).not.toEqual(['p:well-son', 'p:your-sister']);
});
it('a deal that was called off can be made again, and so can one for another couple', () => {
  const deal = offer(YOU, well, [marries], [stays(well, ME)]);
  const again = courted(() => [marries]).days(20);
  writesTo(again, YOU, { verb: 'refuse', about: WELL }).days(10);
  writesTo(again, YOU, deal).days(20);
  expect(under(weds(again), WELL)).toBe(ME);
  const other = courted(() => [{ ...marries, what: 'p:another' }]).days(20);
  writesTo(other, YOU, deal).days(20);
  expect(under(weds(other), WELL)).toBe(ME);
});
it('a no to another letter between the two leaves the deal as it was', () => {
  const w = courted(() => [marries]).days(20);
  writesTo(w, well, { verb: 'offer', say: sentence({ aim: 'guard' }), about: FAR, give: [{ that: 'stays', who: well, what: ME }], want: [stays(YOU, WELL)], venue: 'letter' }).days(8);
  const letter = w.made('asked').find((f) => f.by === well)!;
  writesTo(w, YOU, { verb: 'refuse', about: letter.id }).days(8);
  expect(under(weds(w), WELL)).toBe(ME);
});
it('nobody inherits the promise, and nobody is bound by what only the other one promised', () => {
  const w = courted(() => [marries]).days(20), chief = w.s.slices.rivals.powers[WELL]!;
  chief.head = 'p:well-son';
  expect(under(weds(w), WELL)).toBeNull();
  const alone = courted(() => [], () => 'refuses').days(10);
  writesTo(alone, YOU, { verb: 'promise', want: [stays(well, ME)] }).days(20);
  expect(under(alone, WELL)).toBeNull();
});
it('a marriage that there is already counts like one that is offered, and nobody asks for a second one', () => {
  const w = courted(() => [], () => 'refuses').days(10), act = offer(YOU, well, [], [stays(well, ME)]), ask = (): string[] => w.inside((c) => bows({ ask: c.ask, s: c.s }, well, act)).map((r) => r.line.slice(8));
  expect(ask()).not.toContain('marriage');
  weds(w);
  expect(ask()).toContain('marriage');
  expect(w.inside((c) => lacks({ ask: c.ask, s: c.s }, well, act))).toBeNull();
});
it('others can ask for the reasons, for what is missing, and for who came over', () => {
  const w = courted(() => [], () => 'refuses').days(10), act = offer(YOU, well, [], [stays(well, ME)]);
  w.inside((c) => {
    const k = { ask: c.ask, s: c.s }, rivals = service({ ask: c.ask } as Kit);
    expect(rivals.bows(well, act, c.s)).toEqual(bows(k, well, act));
    expect(rivals.bows(well, act, c.s).length).toBeGreaterThan(0);
    expect(rivals.lacks(well, act, c.s)).toEqual(lacks(k, well, act));
    expect(rivals.came(ME, well, c.s)).toEqual([]);
  });
});
