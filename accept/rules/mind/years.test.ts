/**
 * What work, company and time do to people: people.md 9 to 12, step 5 of its section 21, and three rows of its section 22.
 * "§9" beside a number is that section of people.md, "TT 8" is section 8 of time-and-trouble.md.
 */
import { describe, expect } from 'vitest';
import type {
  Act, Code, Decision, Fact, FactId, Fn, Hold, Int, Letter, Outcome, Person, PersonId, PlaceId, Reason, Silence, SociType, Standing, State, Tie, TieKind, Venue,
} from '@holds/contracts';
import {
  act, charge, codes, content, ctx, DAY, day, dice, exchange, fact, FNS, goal, happen, hear, HOUSE, layers, LETTERS, live, mind, MONTH, ORDERS, POSTS,
  postKind, proof, read, sample, sentence, share, stage, stanceOf, TOWN, TYPES, withType, YOU,
} from './stage.ts';
import type { Mind, Pair, Somebody } from './stage.ts';

const RADDA: PersonId = 'p:radda', BREDO: PersonId = 'p:bredo', MORL: PersonId = 'p:morl';
const SEASON = 90 * DAY, QUARTER: Somebody = { code: 'SEE-CDHN', post: 'quartermaster' }; // Pays 4 a season (§9).
const upTo = (n: Int): Int[] => Array.from({ length: n }, (_, i) => i);
/** The codes of a small company, dealt blindly. */
const deal = (seed: Int, n: Int): Code[] => upTo(n).map((i) => dice(seed).pick(codes(), 'deal', String(i)));
const first = (code: Code): Letter => layers(code).letters[0];
/** `SociType` lists every type beside its dual. */
const dual = (t: SociType): SociType => TYPES[TYPES.indexOf(t) ^ 1]!;
const names = (f: Fact, ...who: PersonId[]): boolean => who.every((p) => f.by === p || f.who.includes(p));
/** UNCLEAR: the contracts do not say whether somebody at rest must stand in `mind.inner`; here whoever is missing has load 0. */
const loadOf = (s: State, who: PersonId = RADDA): Int => s.slices.mind.inner[who]?.load ?? 0;
/** The injuries from you that are still open. Half of the types let one pass by itself (§6). */
const hurts = (s: State): boolean => stanceOf(s, RADDA).injuries.some((i) => i.repairedBy === null);
const fit = (code: Code, job: string, more: Partial<Person> = {}) =>
  mind().api.fit({ ...stage({ [RADDA]: { code } }).slices.court.people[RADDA]!, ...more }, postKind(job));
const cost = (code: Code, job: string): Int => fit(code, job).loadPerSeason;

/** Goes on to the first noon after the next season has ended: it is reckoned up, and no week ends about then. Build the stage with `now: 0`. */
const season = (s: State, m: Mind = mind()): Fact[] =>
  live(s, Math.trunc(s.slices.time.now / SEASON + 1) * 90 + 0.5 - s.slices.time.now / DAY, m).facts;
/** As the kernel does it: Mind hears a fact, and then it is news for everybody whom it has reached. */
function reach(s: State, f: Fact): Fact {
  const m = mind(), keep = (o: Outcome<'mind'>): void => { s.slices.mind = o.mine; };
  keep(m.system.hear(f, ctx(s, m)));
  for (const p of Object.keys(s.slices.court.people) as PersonId[]) {
    const h = m.kit.ask.court.knows(p, f.id, s);
    if (h) keep(m.system.news!(p, h, ctx(s, m)));
  }
  return f;
}

describe('load and posts', () => {
  /** Alone at your table: the load after each season, and the seasons in which they broke down. */
  function alone(more: Somebody, seasons: Int): { loads: Int[]; broke: Int[]; s: State } {
    const s = stage({ [RADDA]: { seat: 1, ...more } }, { now: 0 }), broke: Int[] = [];
    const loads = upTo(seasons).map(() => {
      for (const f of season(s)) if (f.kind === 'broke-down' && names(f, RADDA)) broke.push(Math.round(f.at / SEASON));
      return loadOf(s);
    });
    return { loads, broke, s };
  }

  proof('News weighs on your own circle by its two loudest charges, as it is read, and on everybody further out by the loudest alone', () => {
    /** What the burning of her fields puts on her, by one charge or by both. In the middle ring she speaks for the ford. */
    const burned = (code: Code, ring: 'inner' | 'middle', how: 'news' | 'read', ...fns: ('S' | 'R')[]): Int => {
      const s = stage({ [RADDA]: { code, ...(ring === 'inner' ? { seat: 1 } : {}) }, [MORL]: {} }, { places: { 'l:ford': { voice: ring === 'middle' ? RADDA : null } } });
      const charges = fns.map((fn) => charge(`${fn}-3 pressed`, [RADDA], { harm: true })); // §4
      const f = fact(s, 'place.burned', { by: MORL, who: [RADDA], charges, data: { households: 9 } });
      if (how === 'read') return mind().api.read(RADDA, f, s).inner.load;
      reach(s, f);
      return loadOf(s);
    };
    const inner = sample(64).map((code) => [burned(code, 'inner', 'news', 'S', 'R'), burned(code, 'inner', 'read', 'S', 'R')] as const);
    expect(inner.map(([news]) => news)).toEqual(inner.map(([, read_]) => read_)); // §5: "keep the two loudest", "Load is the sum of both"
    const middle = sample(64).map((code) => ({ code, both: burned(code, 'middle', 'news', 'S', 'R'), one: (['S', 'R'] as const).map((fn) => burned(code, 'middle', 'news', fn)) }));
    for (const { code, both, one } of middle) expect(one, code).toContain(both); // §13: in the middle ring "`read` on the loudest charge only"
    expect(middle.some(({ both }, i) => both < inner[i]![0])).toBe(true);
  });

  proof('A post costs what the code makes of it, never what somebody can do, and leaves the gap of the fourth letter or none', () => {
    const all = sample(64).flatMap((code) => POSTS.map((p) => ({ code, job: p.id, ...fit(code, p.id) })));
    for (const x of all) {
      expect(x.loadPerSeason >= -3 && x.loadPerSeason <= 4 && Math.abs(x.says) <= 2, `${x.code} ${x.job}`).toBe(true); // §9, §14
      expect([layers(x.code).letters[3], null]).toContain(x.gap); // §9
      expect(FNS).toEqual(expect.arrayContaining([x.neglects, x.frets]));
    }
    expect(new Set(all.map((x) => x.gap === null)).size).toBe(2);
    // Without `says`: it may know the skill, because the sum of the two stays between 0 and 5 (§14).
    for (const { code, job, says: _, ...x } of all.filter((_, i) => i % 7 === 0)) expect(fit(code, job, { skill: { count: 5, command: 5 }, courage: 5 })).toMatchObject(x);
    // UNCLEAR: §9 tells of a trial in which 19 in 100 paid 3 or more, and not who took part; here every kind of code stands in every post, and 10 more or less will do.
    expect(Math.abs(share(all, (x) => x.loadPerSeason >= 3) - 19)).toBeLessThanOrEqual(10);
  });

  proof('A season adds what the post costs, a second post its whole cost and one more, and an open injury one', () => {
    let twice = 0, held = 0;
    const after = (code: Code, post: string | string[], more: Somebody = {}): Int => alone({ code, post, ...more }, 1).loads[0]!;
    for (const code of sample(16, 32)) { // §9, table of sources
      const jobs = POSTS.map((p) => p.id), hard = jobs.filter((job) => cost(code, job) >= 2), light = jobs.filter((job) => cost(code, job) <= 0), [one, other] = hard;
      for (const post of light.slice(0, 2)) expect(after(code, post)).toBe(0); // Never below 0, §2
      for (const post of hard.slice(0, 3)) {
        const its = cost(code, post), sore = alone({ code, post, stance: { injuries: ['f:shame'] } }, 1), open = hurts(sore.s) ? 1 : 0;
        held += open;
        expect([after(code, post), after(code, post, { stance: { injuries: [{ fact: 'f:shame', repairedBy: 'f:meal' }] } })]).toEqual([its, its]);
        expect(sore.loads, `${code} ${post}, ${open ? 'open' : 'passed'}`).toEqual([its + open]);
      }
      if (!one || !other) continue;
      twice++;
      expect(after(code, [one, other]), `${code} ${one} ${other}`).toBe(cost(code, one) + cost(code, other) + 1);
    }
    expect(Math.min(twice, held)).toBeGreaterThan(3);
  });

  proof('A gifted SEE-CDHN quartermaster flares after one season, is bare after two and breaks after five, or sooner if you add to it', () => {
    expect(cost('SEE-CDHN', 'quartermaster')).toBe(4); // §9
    const free = POSTS.find((p) => cost('SEE-CDHN', p.id) === 0)!.id;
    const five = alone({ ...QUARTER, skill: { count: 5 } }, 5), three = alone({ ...QUARTER, post: ['quartermaster', free] }, 3);
    // §9, table of sources: 4 a season, less 1 for whoever begins it with 4 or more, less 3 from 7 on. A second post that costs nothing adds 1.
    expect([five.loads.slice(0, 4), five.broke]).toEqual([[4, 7, 8, 9], [5]]);
    expect([three.loads.slice(0, 2), three.broke]).toEqual([[5, 9], [3]]);
    live(five.s, 30);
    expect(loadOf(five.s)).toBeLessThanOrEqual(7); // §9: once broken, load falls to 7. How soon is not said.
    const shown = upTo(11).map((load) => mind().api.manner(RADDA, 'hall', stage({ [RADDA]: { inner: load } })).state);
    expect(shown).toEqual(upTo(11).map((n) => (n < 4 ? 'steady' : n < 7 ? 'flaring' : n < 10 ? 'bare' : 'broken'))); // §9
  });

  proof('Rest takes a load off every week or every second one, half as much at work, and none while the post costs two or more', () => {
    const rested = (code: Code, days: Int, post: string[], inner = 6): Int => {
      const s = stage({ [RADDA]: { code, seat: 1, inner, post } }, { now: 0 });
      live(s, days);
      return loadOf(s);
    };
    const four = sample(16).map((code) => rested(code, 29, []));
    expect([...new Set(four)].sort()).toEqual([2, 4]); // §9: four weeks take 4 off a static type and 2 off the others.
    sample(16).forEach((code, i) => {
      const light = POSTS.find((p) => cost(code, p.id) < 2), hard = POSTS.find((p) => cost(code, p.id) >= 2);
      if (light) expect(rested(code, 57, [light.id])).toBe(four[i]); // Eight weeks at work do what four do at peace.
      if (hard) expect(rested(code, 57, [hard.id])).toBe(6);
      expect(rested(code, 92, [], 9)).toBe(0); // §9: twelve weeks take 6 at least, and a season without a post 3 more.
    });
  });

  proof('A gap that their strong side fills shows as what they leave out, and the gap of H as who was hurt: they keep both from you at rung 2', () => {
    /** The rung at which she keeps what her work, to feed the town, did to a widow. */
    const kept = (code: Code, fn: Fn, harm: boolean): Int | undefined => {
      const s = stage({ [RADDA]: { code, seat: 1, post: 'quartermaster' }, 'p:widow': {} }), on: PersonId[] = ['p:widow'];
      const work = reach(s, happen(s, act('order', { to: RADDA, say: sentence('feed', { about: TOWN }) }))), data = { from: TOWN, stock: 'grain', n: 20, to: null } as const;
      const f = reach(s, fact(s, 'stock.drawn', { by: RADDA, who: on, cause: [work.id], charges: [charge(`${fn}-2 pressed`, on, harm ? { harm } : {})], data }));
      return s.slices.mind.silences[RADDA]?.find((x) => x.fact === f.id)?.rung;
    };
    const gaps = sample(64).map((code) => {
      const { gap, neglects } = fit(code, 'quartermaster'), other = FNS.find((fn) => fn !== neglects)!;
      if (gap === null) expect(kept(code, neglects, false), code).toBe(2); // §9
      if (gap === null && !'SP'.includes(neglects)) expect(kept(code, other, false), code).toBeUndefined(); // To feed touches S and P by itself (§4).
      if (gap === 'H') expect([kept(code, other, true), kept(code, neglects, false)], code).toEqual([2, undefined]);
      return gap;
    });
    expect(gaps).toEqual(expect.arrayContaining([null, 'H']));
  });

  proof('Of seven posts, nine people in ten meet one that leaves them bare within four years', () => {
    const bare = (code: Code): Int => POSTS.filter((p) => alone({ code, post: p.id }, 16).loads.some((load) => load >= 7)).length;
    const meets = sample(64).map(bare).map((n) => 1 - upTo(7).reduce((none, i) => none * (Math.max(0, 18 - n - i) / (18 - i)), 1));
    // UNCLEAR: §21 does not say which seven of the eighteen; here it is the chance over all sevens, and nine in ten is a rounded number (its trial: 91 in 100).
    expect((100 * meets.reduce((a, b) => a + b, 0)) / meets.length).toBeGreaterThanOrEqual(85);
  }, 300_000);
});

/** How the two take to each other, both ways, so many months after they met. `shared`: they have been through a fire together. */
function takes(a: Code, b: Code, months: Int, shared = false, more: Partial<Pair> = {}): [Int, Int] {
  const s = stage({ [RADDA]: { code: a, near: shared ? [BREDO] : [] }, [BREDO]: { code: b, pair: { [RADDA]: { since: day(400) - months * MONTH, ...more } } } });
  return [mind().api.contact(RADDA, BREDO, s), mind().api.contact(BREDO, RADDA, s)];
}
/** The first two codes for which it holds, or the next ones. */
function twoWho(hold: (a: Code, b: Code) => boolean, skip: Int = 0): [Code, Code] {
  for (let i = 1000; i < 2000; i++) {
    const [a, b] = deal(i, 2) as [Code, Code];
    if (hold(a, b) && skip-- === 0) return [a, b];
  }
  throw new Error('There are no two such people.');
}

describe('two people', () => {
  proof('For three months they go by their first letters and by how their kinds seem at first', () => {
    // §10, counted from a dual (-1), and never above 8: one's own kind has 4 more, three kinds 3, nine 2, semi-dual 1, extinguishment as much.
    const kinds = [4, 3, 3, 3, ...Array<Int>(9).fill(2), 1, 0, 0], down = (list: Int[]): Int[] => list.sort((a, b) => b - a);
    sample(16).forEach((from, i) => {
      const { type } = layers(from), other = sample(1, 37 * i)[0]!, seems = (t: SociType): Int => takes(from, withType(other, t), 2)[0], low = seems(dual(type));
      expect(down(TYPES.map(seems)), from).toEqual(kinds.map((n) => Math.min(8, low + n)));
      expect(seems(type)).toBe(Math.min(8, low + 4));
      expect(Math.abs(low + 1) % 2, 'twice that of the two letters').toBe(0);
      expect(takes(exchange(from, 2, 3), withType(exchange(other, 2, 4), type), 2)[0], 'the second letters').toBe(seems(type));
      // My customer seems better to me (2) than I to them (1), and nothing else runs one way.
      expect(down(TYPES.map((t) => takes(from, withType(from, t), 2)).map(([there, back]) => there - back).filter((n) => n !== 0))).toEqual([1, -1]);
    });
    expect(new Set(ORDERS.slice(0, 4).map((letters) => takes('LSI-DCNH', `LSI-${letters}`, 1)[0])).size).toBeGreaterThan(1);
  });

  proof('After that they go by what they are to each other up close, from -8 to 8 and not the same both ways', () => {
    const pairs = sample(32).flatMap((a) => sample(16, 48).map((b): [Code, Code] => [a, b]));
    const now = pairs.map(([a, b]) => takes(a, b, 4)), before = pairs.map(([a, b]) => takes(a, b, 2));
    for (const n of [...now, ...before].flat()) expect(Number.isInteger(n) && Math.abs(n) <= 8).toBe(true); // §10
    expect(now.some(([there, back]) => there !== back)).toBe(true);
    for (const code of sample(4)) {
      const at = (t: SociType, months: Int): Int => takes(code, withType(code, t), months)[0] - takes(code, code, months)[0];
      // §10: quasi-identity has 1 less than one's own kind at first, as two others have, and 2 less up close.
      expect(TYPES.some((t) => at(t, 2) === -1 && at(t, 4) === -2), code).toBe(true);
    }
    const second = (letters: string): Int => takes('LSI-DCNH', `LSI-${letters}`, 4)[0]; // §10: after three months the second letters of both
    expect(new Set(['DCNH', 'DNCH', 'DHNC'].map(second)).size).toBeGreaterThan(1);
    for (const letters of ['CDNH', 'NDCH', 'HDNC']) expect(second(letters), 'the first letters').toBe(second('NDCH'));
  });

  proof('A dual pair takes only through a hardship, never through time', () => {
    for (const code of sample(16)) {
      const other = withType(code, dual(layers(code).type)), atFirst = takes(code, other, 1);
      for (const months of [4, 12, 28]) expect(takes(code, other, months), `${code} after ${months} months`).toEqual(atFirst);
      // §10: up close a dual is worth 6 and one's own kind 1, and nobody takes to anybody at more than 8.
      expect(takes(code, other, 12, true)).toEqual(takes(code, code, 12, true).map((own) => Math.min(8, own + 5)));
    }
  });

  proof('One night that weighs on both, where both are, is a hardship they share', () => {
    // S-3 pressed, hunger, weighs on LII and on their dual ESE: 2 load or more on each, whatever the first letter.
    const night = (on: PersonId[], at: Somebody['at'] = TOWN) => {
      const s = stage({ [RADDA]: { code: 'LII-DCNH' }, [BREDO]: { code: 'ESE-CDHN', at } }, { places: { 'l:ford': {} } }), seenBy = at === TOWN ? [RADDA, BREDO] : [RADDA];
      const f = fact(s, 'store.short', { who: on, seenBy, charges: [charge('S-3 pressed', on)], data: { sacks: 90 } });
      if (at !== TOWN) hear(s, BREDO, f, { from: RADDA });
      reach(s, f);
      const { hardship } = s.slices.mind.pairs[`${BREDO}|${RADDA}`]!;
      return { shared: hardship === null ? null : hardship === f.id, contact: mind().api.contact(RADDA, BREDO, s), loads: [loadOf(s), loadOf(s, BREDO)] };
    };
    const both = night([RADDA, BREDO]), one = night([RADDA]);
    expect([Math.min(...both.loads) >= 2, both.shared], `loads ${both.loads.join(' and ')}`).toEqual([true, true]); // §10
    expect(both.contact).toBeGreaterThan(one.contact);
    expect([one.shared, night([RADDA, BREDO], 'l:ford').shared], 'it weighed on one of them; one of them was elsewhere').toEqual([null, null]);
  });

  proof('A close pair turns against its nature for a year, and a dual pair whose letters clash stays turned', () => {
    // UNCLEAR: "its reverse" may turn the whole value, the part of the kinds, or make the two another kind; in each case that part, 6 for a dual, falls below 0.
    for (const [a, b, clash] of [['DCNH', 'CDHN', false], ['DCNH', 'DNCH', true], ['CDNH', 'NHDC', true], ['NDHC', 'HDNC', true], ['DCNH', 'HNDC', true]] as const) { // §10
      const letters = takes(`SEE-${a}`, `SEE-${b}`, 28)[0] - 1; // One's own kind is worth 1. The month is counted from `since`.
      const [before, first, last, ...after] = [28, 31, 41, 44, 60].map((n) => takes(`SEE-${a}`, `ILI-${b}`, n, true, { flipsAt: 30 })[0] - letters);
      expect([before, last], `${a} ${b}`).toEqual([6, first]);
      expect(first).toBeLessThan(0);
      expect(after, `${a} ${b}`).toEqual(clash ? [first, first] : [6, 6]);
    }
  });

  proof('One job takes two people longer or shorter by their kinds and by their letters, and the two add up', () => {
    const pace = (a: Code, b: Code, months: Int = 4, shared = false): Int => {
      const s = stage({ [RADDA]: { code: a, near: shared ? [BREDO] : [] }, [BREDO]: { code: b, pair: { [RADDA]: { since: day(400) - months * MONTH } } } });
      expect(mind().api.pace(BREDO, RADDA, s)).toBe(mind().api.pace(RADDA, BREDO, s));
      return mind().api.pace(RADDA, BREDO, s);
    };
    // §10, after two months and after four: the first letters count for three months and the second ones after that, as in `contact`.
    const rows = [
      ['DCNH', 'HNDC', 120, 120], ['DNCH', 'CHDN', 80, 80], ['DCNH', 'NHDC', 120, 100], ['DCNH', 'DCNH', 100, 100],
      ['DCNH', 'HDNC', 120, 80], ['DHCN', 'CDNH', 80, 120], ['CNDH', 'HNCD', 120, 100], ['DNCH', 'DHCN', 100, 80],
    ] as const;
    for (const [a, b, early, late] of rows) expect([2, 4].map((months) => pace(`LSI-${a}`, `LSI-${b}`, months)), `${a} ${b}`).toEqual([early, late]);
    for (const type of TYPES) {
      const seen = TYPES.map((t) => pace(`${type}-DCNH`, `${t}-DCNH`)), reviser = TYPES[seen.indexOf(120)]!;
      expect([...seen].sort((a, b) => b - a), type).toEqual([120, 120, ...Array<Int>(14).fill(100)]); // My reviser, and whoever I revise
      expect([pace(`${type}-DCNH`, `${reviser}-HNDC`), pace(`${type}-DNCH`, `${reviser}-CHDN`)]).toEqual([140, 100]);
      // §10: a dual pair is a fifth faster once it has taken, and a hardship does that for no other pair.
      const taken = ([['DCNH', 'DCNH'], ['DCNH', 'HNDC'], ['DNCH', 'CHDN']] as const).map(([a, b]) => pace(`${type}-${a}`, `${dual(type)}-${b}`, 4, true));
      expect([...taken, pace(`${type}-DCNH`, `${type}-DCNH`, 4, true)], type).toEqual([80, 100, 60, 100]);
    }
  });

  proof('There is one kind of person, my customer, whose order I begin against all reasons, until a doNot or a tellMe comes with it', () => {
    for (const code of sample(16)) {
      const begins = (t: SociType, more: Parameters<typeof sentence>[1] = {}): boolean => {
        const s = stage({ [RADDA]: { code, toward: { [BREDO]: { injuries: ['f:shame'], sentence: 'bad' } } }, [BREDO]: { code: withType(code, t) } });
        const { does } = mind().api.decide(RADDA, act('order', { by: BREDO, to: RADDA, say: sentence('count', { about: TOWN, ...more }) }), s);
        return does === 'own-way' || does === 'as-you-would'; // §10: never below `own-way`
      };
      const mine = TYPES.filter((t) => begins(t)), [there, back] = takes(code, withType(code, mine[0]!), 1);
      expect([mine.length, there - back], code).toEqual([1, 1]); // §10: at first my customer has 2 and my receiver 1.
      expect([begins(mine[0]!, { doNot: { aim: 'spend', about: null } }), begins(mine[0]!, { tellMe: 'when-done' })], code).toEqual([false, false]);
    }
  });
});

describe('seats and rooms', () => {
  const OLD = { [RADDA]: { since: -400 * DAY } };
  /** What one other person at your table adds to her load in a season. She pays 4 for her post, so nothing is hidden below 0 and no rest comes between. */
  const adds = (code: Code, seat: 4 | 5 = 4): { load: Int; contact: Int } => {
    const s = stage({ [RADDA]: { ...QUARTER, seat: 3 }, [BREDO]: { code, seat, pair: OLD } }, { now: 0 });
    season(s);
    return { load: loadOf(s) - 4, contact: mind().api.contact(RADDA, BREDO, s) };
  };

  proof('A room is counted by first letters, without you, and you take to everybody alike', () => {
    for (const seed of upTo(24)) {
      const cast = deal(seed, 2 + (seed % 6)), who = cast.map((_, i): PersonId => `p:guest-${i}`);
      const s = stage(Object.fromEntries(cast.map((code, i) => [who[i]!, { code }])));
      const sum = (up: string): Int => cast.reduce((n, code) => n + (up.includes(first(code)) ? 1 : -1), 0);
      expect(mind().api.room([YOU, ...who], s)).toEqual({ heat: sum('DC'), closure: sum('DN'), hearing: sum('DH') }); // §10
      expect(who.map((p) => mind().api.contact(YOU, p, s))).toEqual(who.map(() => 0)); // §16. What they make of you is in deal.test.ts.
    }
  });

  proof('A direct neighbour adds or takes a third of the contact each season, and an empty stool keeps it away', () => {
    const felt = sample(32).map((code) => {
      const { load, contact } = adds(code);
      // UNCLEAR: §19 rounds every division towards 0, but then 8 gives 2 and never the 3 of §9's table; here a third may be rounded either way.
      expect(Math.abs(3 * load + contact), `${code} at ${contact} adds ${load}`).toBeLessThan(3);
      expect(adds(code, 5).load).toBe(0);
      return Math.sign(load);
    });
    expect(felt).toEqual(expect.arrayContaining([1, -1])); // Some wear her out, and some do her good.
  });

  proof('Companions are the neighbours and a spouse, or for somebody without a seat the three strongest of those they work with', () => {
    let clear = 0;
    for (let seed = 0; seed < 6000 && clear < 6; seed++) {
      const cast = deal(seed, 4) as [Code, Code, Code, Code], [left, right, spouse, sister] = cast, home = 'l:town/radda' as const, pair = OLD;
      const seated = stage({
        [RADDA]: { ...QUARTER, seat: 4, kin: { 'p:spouse': 'spouse' } }, 'p:left': { code: left, seat: 3, pair }, 'p:right': { code: right, seat: 5, pair },
        'p:spouse': { code: spouse, home, pair }, 'p:sister': { code: sister, home, pair },
      }, { now: 0 });
      const { contact } = mind().api, roof: PersonId[] = [RADDA, 'p:spouse', 'p:sister'];
      if ((['p:left', 'p:right', 'p:spouse', 'p:sister'] as const).some((p) => Math.abs(contact(RADDA, p, seated)) < 3)) continue;
      // UNCLEAR: §9 counts trouble at home by itself and does not say what it is; here nobody at home takes to another at -3 or lower.
      if (roof.some((a) => roof.some((b) => a !== b && contact(a, b, seated) <= -3))) continue;
      const each = cast.map((code) => adds(code).load) as [Int, Int, Int, Int], all = [...each].sort((a, b) => Math.abs(b) - Math.abs(a)) as typeof each;
      if (all.includes(-all[3])) continue; // Whichever of the weakest is left out, the sum is the same.
      clear++;
      // UNCLEAR: §10 does not say who works with whom every day; here it is whoever holds a post in the same town. None of the four shares an aim with her.
      const guests = cast.map((code, i) => [`p:guest-${i}`, { code, post: ['priest', 'judge', 'engineer', 'side_captain'][i]!, pair }]);
      const standing = stage({ [RADDA]: QUARTER, ...Object.fromEntries(guests) }, { now: 0 }), sum = (...n: Int[]): Int => Math.max(0, n.reduce((a, b) => a + b, 4));
      for (const s of [seated, standing]) season(s);
      expect([loadOf(seated), loadOf(standing)], `${cast.join(' ')} add ${each.join(' ')}`).toEqual([sum(each[0], each[1], each[2]), sum(all[0], all[1], all[2])]); // §10
    }
    expect(clear).toBeGreaterThan(3);
  });

  proof('For a season the neighbours are those who sat beside them on most of its days', () => {
    /** He is given another seat, by the act and the fact that say so. */
    const sit = (s: State, seat: Int): void => {
      const { seats } = s.slices.court, was = seats.indexOf(BREDO);
      if (was >= 0) seats[was] = null;
      seats[seat - 1] = BREDO;
      reach(s, happen(s, act('seat', { to: BREDO, about: `j:seat-${seat}`, venue: 'table' })));
    };
    const code = sample(64).find((c) => adds(c).load >= 2)!, wears = 4 + adds(code).load;
    for (const [from, to, on, load] of [[6, 4, 20, wears], [6, 4, 70, 4], [4, 6, 20, 4], [4, 6, 70, wears]] as const) {
      const s = stage({ [RADDA]: { ...QUARTER, seat: 3 }, [BREDO]: { code, pair: OLD } }, { now: 0 });
      sit(s, from);
      live(s, on);
      sit(s, to);
      season(s);
      expect(loadOf(s), `Her load after 90 days on seat 3; ${code} moves from seat ${from} to seat ${to} on day ${on}`).toBe(load); // §10
    }
  });

  /** Two neighbours at your table who both build in your town: on which days of the first two years they quarrel. */
  const quarrels = ([a, b]: [Code, Code], change: Somebody = {}): { days: Int[]; s: State } => {
    const s = stage({ [RADDA]: { code: a, seat: 3, post: 'works' }, [BREDO]: { code: b, seat: 4, post: 'engineer', ...change } }, { now: 0, places: { 'l:ford': {} } });
    return { days: live(s, 720).facts.filter((f) => f.kind === 'quarrel' && names(f, RADDA, BREDO)).map((f) => Math.trunc(f.at / DAY)), s };
  };
  /** Four such pairs who can go on with the work, so that nobody is worn out before they quarrel. */
  const four = (hold: (a: Code, b: Code) => boolean): [Code, Code][] =>
    upTo(4).map((n) => twoWho((a, b) => cost(a, 'works') <= 1 && cost(b, 'engineer') <= 1 && hold(a, b), n));
  const bothD = (a: Code, b: Code): boolean => first(a) === 'D' && first(b) === 'D';

  proof('A quarrel needs one table, one territory, the same work and three months of it, and ends a month after one of them is gone', () => {
    const pairs = four(bothD), all = pairs.map((p) => quarrels(p));
    // UNCLEAR: §10 says what a quarrel needs, and not that it must come then; here one of four pairs with all of it quarrels within two years.
    expect(all.some(({ days }) => days.length > 0)).toBe(true);
    for (const n of all.flatMap(({ days }) => days)) expect(n).toBeGreaterThanOrEqual(90); // §10: three months of it
    for (const { s } of all) {
      const { seats } = s.slices.court, gone = s.slices.time.now + MONTH; // §10
      [seats[3], seats[5]] = [null, BREDO];
      expect(live(s, 360).facts.filter((f) => f.kind === 'quarrel' && names(f, RADDA, BREDO) && f.at > gone)).toEqual([]);
    }
    // UNCLEAR: the one territory may be that of the posts or the one where both are; here he builds at the ford and is there.
    const without: Somebody[] = [{ seat: 5 }, { post: { job: 'engineer', at: ['l:ford'] }, at: 'l:ford' }, { post: 'priest' }];
    for (const change of without) for (const p of pairs) expect(quarrels(p, change).days, `${p.join(' ')} ${JSON.stringify(change)}`).toEqual([]);
  }, 120_000);

  proof('A quarrel needs two who stand at -5 or lower one way, or who both have D first', () => {
    const worst = (a: Code, b: Code): Int => Math.min(...takes(a, b, 12)), calm = (a: Code, b: Code): boolean => Math.min(worst(a, b), ...takes(a, b, 1)) > -5;
    for (const p of four((a, b) => !bothD(a, b) && calm(a, b))) expect(quarrels(p).days, p.join(' ')).toEqual([]); // §10
    expect(four((a, b) => !bothD(a, b) && worst(a, b) <= -5).some((p) => quarrels(p).days.length > 0)).toBe(true);
  }, 120_000);

  proof('Another neighbour in place of one of two changes two years for a quarter of people', () => {
    /** Eight seasons of Radda: the state of her load, whether she quarrelled, and whether she speaks last beside a neighbour (-5 or lower, §10). */
    const years = (seed: Int, swap: boolean): string => {
      const [code, ...two] = deal(seed, 3) as [Code, Code, Code], post = (n: Int): string => POSTS[(5 * seed + 7 * n) % 18]!.id;
      if (swap) two[seed % 2] = deal(seed + 5000, 1)[0]!;
      const s = stage({ [RADDA]: { code, seat: 4, post: post(0) }, 'p:left': { code: two[0], seat: 3, post: post(1) }, 'p:right': { code: two[1], seat: 5, post: post(2) } }, { now: 0 });
      return upTo(8).map(() => {
        const quarrelled = season(s).some((f) => f.kind === 'quarrel' && names(f, RADDA));
        return [mind().api.manner(RADDA, 'hall', s).state, quarrelled, (['p:left', 'p:right'] as const).some((p) => mind().api.contact(RADDA, p, s) <= -5)].join();
      }).join();
    };
    expect(share(upTo(64), (i) => years(i, false) !== years(i, true))).toBeGreaterThanOrEqual(25); // §22; its trial, 57, was run with three
  }, 120_000);
});

describe('years at one table', () => {
  /** Seven people with seven posts at your table, who work in three yards. */
  const yard = (i: Int): PlaceId => `l:town/yard-${i % 3}`;
  const table = (seed: Int): State => stage(Object.fromEntries(deal(seed, 7).map((code, i): [PersonId, Somebody] =>
    [`p:seat-${i + 1}`, { code, seat: (i + 1) as NonNullable<Somebody['seat']>, post: { job: POSTS[(5 * seed + 7 * i) % 18]!.id, at: [yard(i)] } }])), { now: 0, seed });
  const told = (facts: Fact[]): string[] =>
    facts.filter((f) => f.kind === 'broke-down' || f.kind === 'quarrel').map((f) => `${f.kind} ${f.by} ${f.who.join()} ${Math.trunc(f.at / SEASON)}`);

  proof('With every relation set to none, at half of the tables somebody breaks down or quarrels otherwise within five years', () => {
    // UNCLEAR: §22 speaks of a knob in tuning/mind.json without its name; here its id contains "relation", and at one end no kind is anything to another.
    const knob = content.knobs.find((k) => k.id.includes('relation'));
    if (!knob) throw new Error('There is no knob for relations in tuning/mind.json.');
    const none = [knob.min, knob.max].map((value) => mind({ tune: { [knob.id]: value } })).find(({ api }) =>
      new Set(TYPES.map((t) => api.contact(RADDA, BREDO, stage({ [RADDA]: { code: 'SEE-CDHN' }, [BREDO]: { code: `${t}-DCNH` } })))).size === 1);
    if (!none) throw new Error(`"${knob.id}" sets no relation to none.`);
    const runs = (seed: Int, m: Mind): string => told(live(table(seed), 5 * 360, m).facts).join();
    expect(share(upTo(16), (seed) => runs(seed, mind()) !== runs(seed, none))).toBeGreaterThanOrEqual(50); // §22
  }, 120_000);

  proof('Ten years keep every load from 0 to 10, bring a quarrel only between neighbours or at one work, and never change a type', () => {
    for (const seed of [1, 2, 3]) {
      const s = table(seed), { people, seats, posts } = s.slices.court;
      const aims = (p: PersonId) => Object.values(posts).filter((x) => x.who === p).flatMap((x) => postKind(x.job).aims);
      seats[3] = null;
      for (const _ of upTo(40)) {
        const facts = season(s);
        for (const p of Object.values(s.slices.mind.inner)) expect(Number.isInteger(p.load) && p.load >= 0 && p.load <= 10).toBe(true); // §2
        for (const f of facts) {
          const [a, b] = [...new Set([...(f.by ? [f.by] : []), ...f.who])] as [PersonId, PersonId], [one, other] = [seats.indexOf(a), seats.indexOf(b)];
          // §10: the same work, and "neighbours at the table, or work side by side every day". Whoever has lost their stool (-1) can only be close by the work.
          const close = (one >= 0 && other >= 0 && Math.abs(one - other) === 1) || Object.values(posts).some((x) => x.who === a && Object.values(posts).some((y) => y.who === b && x.at.some((at) => y.at.includes(at))));
          if (f.kind === 'quarrel') expect([aims(a).some((x) => aims(b).includes(x)), close], `${a} and ${b}`).toEqual([true, true]);
          if (f.kind === 'person.changed') expect([f.seenBy, layers(f.data.code).type]).toEqual([[], layers(people[a]!.code!).type]); // §10
        }
      }
    }
  }, 120_000);

  proof('Two years pass in the same way again, also if somebody looks in every ten days', () => {
    const one = table(4), other = table(4), facts = told(live(one, 720).facts);
    expect(told(upTo(72).flatMap(() => live(other, 10).facts))).toEqual(facts);
    expect(other.slices.mind).toEqual(one.slices.mind);
  }, 120_000);

  proof('Left waiting twice in a year without a word, four in five hold an injury, and with one no more than one in five', () => {
    const injured = (code: Code, days: Int[], word: 'none' | 'a word' | 'a reason'): boolean => {
      const s = stage({ [RADDA]: { code } }, { now: 0 });
      for (const n of days) {
        live(s, n + 0.5 - s.slices.time.now / DAY); // Between two such days they rest (§9).
        const came = fact(s, 'came', { by: RADDA, where: HOUSE, data: { from: TOWN } });
        const sent = word === 'none' ? null : fact(s, 'said', { at: day(n + 1), by: YOU, who: [RADDA], data: { claims: null } }).id, why = word === 'a reason';
        s.slices.time.now = day(n + 6);
        // §4: T+2 asked, harm if nothing came; a reason that reached them adds its function, 1 gave. Here enemies stood at the ford.
        const charges = [charge('T+2 asked', [RADDA], { act: 'kept_waiting', ...(sent ? {} : { harm: true }) }), ...(why ? [charge('F-1 gave', [RADDA])] : [])];
        const data = { demand: came.id, waited: 3 * DAY, sent: null, word: sent, toldWhy: why ? sent : null };
        read(s, RADDA, fact(s, 'unattended', { by: YOU, who: [RADDA], cause: [came.id], seenBy: [RADDA], charges, data }));
      }
      return hurts(s);
    };
    const rate = (days: Int[], word: Parameters<typeof injured>[2]): Int => share(codes(), (code) => injured(code, days, word));
    expect(rate([110, 250], 'none')).toBeGreaterThanOrEqual(80); // §22, trial 100
    const [word, reason] = [rate([110, 250], 'a word'), rate([110, 250], 'a reason')];
    for (const n of [word, reason]) expect(n).toBeLessThanOrEqual(20); // §22, trial 0 to 4
    expect(rate([110, 170, 250], 'a reason')).toBeGreaterThan(reason); // §5: a reason counts 0 twice a year, and after that -1 like a mere word.
    expect([rate([110], 'none'), rate([110, 480], 'none')]).toEqual([0, 0]); // §5: the first time within a year leaves no injury.
  });
});

describe('bad news', () => {
  const SACKS: FactId = 'f:sacks', SEEN = { S: 1 };
  /** Somebody robs somebody at the ford. */
  const raid = (s: State, whom: PersonId, seenBy: PersonId[], by: PersonId = 'p:drusk', of: 'w:you' | null = null): Fact => reach(s, fact(s, 'raid.done', {
    where: 'l:ford', by, who: [whom], seenBy, charges: [charge('P-2 pressed', [whom], { harm: true })], data: { of, took: { grain: 20 } },
  }));
  /** Somebody of yours has robbed a widow at the ford. Radda knows it, and you do not. */
  function robbed(code: Code, life: Somebody = {}, by: PersonId = MORL): Pick<Silence, 'rung' | 'because'> {
    const s = stage({ [RADDA]: { code, seat: 1, ...life }, [MORL]: {}, 'p:widow': { at: 'l:ford' } }, { places: { 'l:ford': {} } });
    const f = raid(s, 'p:widow', [...new Set([by, RADDA])], by, 'w:you');
    const kept = (s.slices.mind.silences[RADDA] ?? []).filter((x) => x.fact === f.id);
    // UNCLEAR: §11 does not say what makes a fact unwelcome; a robbery by one of your own on your own land should be.
    expect(kept.map((x) => x.about), code).toEqual([YOU]);
    return { rung: kept[0]!.rung, because: kept[0]!.because };
  }

  proof('A silence starts at 2, one worse if it touches them, and honesty holds it from both ends', () => {
    // UNCLEAR: a fear that you learn of it (`learns`) may touch the start or not: in §18 such a silence stands at 2 at first. A loss of grain at the ford does.
    const protects: Somebody = { card: { protects: MORL } }, fear = goal('loses', 'l:ford', 's:grain');
    const starts = sample(64).map((code) => { // §11
      const { rung } = robbed(code), worse = rung + 1;
      expect([1, 2, 3]).toContain(rung); // One better or one worse than 2, by the code
      expect(robbed(code, protects)).toEqual({ rung: worse, because: 'protecting' });
      expect(robbed(code, {}, RADDA)).toEqual({ rung: worse, because: 'self' });
      expect(robbed(code, { card: { fear } })).toEqual({ rung: worse, because: 'fear' });
      expect(robbed(code, { card: { protects: MORL, fear } })).toEqual({ rung: worse, because: 'protecting' }); // The first reason that holds, and still one step
      expect(robbed(code, { honesty: 1 }).rung).toBe(Math.max(3, rung));
      expect([robbed(code, { honesty: 4 }).rung, robbed(code, { honesty: 4, ...protects }).rung]).toEqual([rung, Math.min(3, worse)]);
      return rung;
    });
    expect(starts).toContain(2);
    expect(new Set(starts).size).toBeGreaterThan(1);
  });

  /** Radda keeps the matter of the sacks from you. She has no seat, so she waits for no evening (§15), and unless you are a `stranger` she has seen a little of you. */
  function keeps(rung: Silence['rung'], because: Silence['because'], who: { near?: boolean; stranger?: boolean } = {}): State {
    const radda: Somebody = { near: who.near ? [YOU] : [], silences: [{ fact: SACKS, rung, because }], stance: who.stranger ? {} : { far: SEEN, near: SEEN }, card: { caresFor: ['p:child'] } };
    const s = stage({ [RADDA]: radda, [MORL]: {}, [BREDO]: {}, 'p:child': {}, 'p:drusk': {} }, { now: 0, places: { 'l:ford': {} } });
    live(s, 1); // The game opens on the evening of day 0 (TT 2).
    return s;
  }
  const rungOf = (s: State): Int => s.slices.mind.silences[RADDA]!.find((x) => x.fact === SACKS)!.rung;
  const alone = (verb: 'ask' | 'tell', more: Partial<Act> = {}): Act => act(verb, { venue: 'table', about: SACKS, ...more, to: RADDA });
  /** Somebody brings you the news of such a raid, and Radda is there. Within the hour you name his deed before her, or judge him for it. */
  function brings(s: State, bearer: PersonId, thanks: 'name' | 'judge'): void {
    const news = raid(s, 'p:drusk', [bearer]), telling = happen(s, act('tell', { by: bearer, to: YOU, before: [RADDA], about: news.id, cause: [news.id] }));
    hear(s, YOU, news, { from: bearer });
    reach(s, telling);
    s.slices.time.now += 60;
    const want = thanks === 'judge' ? [goal('loses', bearer, 's:silver', { n: 9 })] : [];
    reach(s, happen(s, act(thanks, { to: bearer, before: [RADDA], about: telling.id, cause: [telling.id], want })));
  }
  /** UNCLEAR: §11 says of the openers alone that they work at once; for every other step a week is given here. */
  const later = (s: State, change?: (s: State) => void): Int => { change?.(s); live(s, 8); return rungOf(s); };

  proof('Each reason has one opener, which lifts them to rung 1 at once, and purpose has none', () => {
    // UNCLEAR: no text says how an act names the part they kept back, shows "without blame", or makes somebody safe (`protecting`); here the first two are only `about` the matter.
    // UNCLEAR: "near to or alone with" may open them before others too, if they are near to you; whoever is asked in the hall here is not.
    const rows: [Silence['because'], 3 | 4, Act, Int][] = [ // §11, table of reasons
      ['kindness', 3, alone('ask'), 1], ['kindness', 4, alone('ask'), 1], ['ordered', 3, alone('ask'), 1], ['self', 3, alone('tell'), 1],
      ['kindness', 3, alone('tell'), 3], ['self', 3, alone('ask'), 3], ['fear', 3, alone('ask'), 3], ['purpose', 3, alone('ask'), 3], ['purpose', 3, alone('tell'), 3],
      ['kindness', 3, alone('ask', { venue: 'hall', before: [MORL, 'p:drusk'] }), 3],
    ];
    const then = (s: State, ...acts: Act[]): Int => { for (const a of acts) { reach(s, happen(s, a)); s.slices.time.now += 60; } return rungOf(s); };
    for (const [because, rung, a, now] of rows) expect(then(keeps(rung, because), a), `${because}: ${a.verb} at the ${a.venue}`).toBe(now);
    // Somebody was punished before her, and she sees something done for him.
    const more = { to: MORL, before: [RADDA] }, fine = act('judge', { ...more, want: [goal('loses', MORL, 's:silver', { n: 9 })] });
    const gift = act('share', { ...more, give: [goal('gets', MORL, 's:silver', { n: 20 })] });
    expect(then(keeps(3, 'fear', { near: true }), fine, gift)).toBe(1);
    expect(then(keeps(2, 'fear', { stranger: true }), alone('ask'))).toBe(3); // §5: asked to reveal something by somebody of whom they have no picture, they see a trap.
  });

  proof('A bearer punished puts the others a step down, and one treated well lifts them one, once for each, never above 2 and never against a purpose', () => {
    const after = (thanks: 'name' | 'judge', rung: Silence['rung'], because: Silence['because'] = 'fear'): Int => later(keeps(rung, because), (s) => brings(s, MORL, thanks));
    expect([after('judge', 3), after('name', 4), after('name', 3), after('name', 2), after('name', 3, 'purpose')]).toEqual([4, 3, 2, 2, 3]); // §11
    const s = keeps(4, 'fear');
    expect([MORL, MORL, BREDO].map((bearer) => later(s, () => brings(s, bearer, 'name')))).toEqual([3, 3, 2]);
  });

  proof('Harm near somebody they care for lifts them a step, and nobody climbs more than one a week', () => {
    const child = (s: State): void => { raid(s, 'p:child', [RADDA]); };
    expect([later(keeps(3, 'fear'), child), later(keeps(3, 'fear'), (s) => raid(s, 'p:drusk', [RADDA]))]).toEqual([2, 3]); // §11
    const s = keeps(4, 'fear');
    expect([later(s, () => { child(s); live(s, 1); child(s); }), later(s, child)]).toEqual([3, 2]);
  });

  /** They tell it, or something stays hidden. UNCLEAR: no text says how a Decision shows a dodge; here `hides` holds the silence. */
  const tells = (s: State, a: Act): boolean => {
    const { hides } = mind().api.decide(RADDA, a, s);
    if (hides) expect(hides.fact).toBe(SACKS);
    return hides === null;
  };

  proof('Rung 1 tells anywhere, 2 only alone and face to face, 3 and 4 nowhere', () => {
    const rooms: [Venue, PersonId[], Int][] = [['table', [], 2], ['road', [], 2], ['hall', [MORL, 'p:drusk'], 1], ['letter', [], 1]]; // §11, the worst rung that tells
    for (const [venue, before, worst] of rooms) for (const rung of [1, 2, 3, 4] as const) {
      expect(tells(keeps(rung, 'fear'), alone('ask', { venue, before })), `rung ${rung}, ${venue}`).toBe(rung <= worst);
    }
    const letter = (rung: 2 | 3): Decision['does'] => mind().api.decide(RADDA, alone('ask', { venue: 'letter' }), keeps(rung, 'fear')).does;
    expect(letter(2)).toBe(letter(3)); // §11: to a letter, rung 2 answers like rung 3.
  });

  proof('Beside a neighbour they cannot stand they count one rung lower, and beside one they like one higher', () => {
    // §10: at -5 or lower, and the reverse at 5. In the hall rung 1 tells and rung 2 does not (§11). Across an empty stool, with him on seat 5, nothing is added.
    const beside: [string, (n: Int) => boolean, Int][] = [['-5 or lower', (n) => n <= -5, 0], ['about 0', (n) => Math.abs(n) <= 2, 1], ['5 or higher', (n) => n >= 5, 2]];
    const wrong: string[] = [], since = day(400) - 12 * MONTH;
    for (const [at, is, worst] of beside) for (const rung of [1, 2] as const) for (const seat of [4, 5] as const) {
      const [a, b] = twoWho((x, y) => is(takes(x, y, 12, true)[0]));
      const s = stage({ [RADDA]: { code: a, seat: 3, near: [BREDO], silences: [{ fact: SACKS, rung }], stance: { far: SEEN } }, [BREDO]: { code: b, seat, pair: { [RADDA]: { since } } } });
      happen(s, act('see', { to: RADDA, venue: 'table' }), { at: day(390), charges: [] }); // Without an evening in sixty days she would stop at 2 (§15).
      const says = tells(s, alone('ask', { venue: 'hall', before: [BREDO] }));
      if (says !== rung <= (seat === 4 ? worst : 1)) wrong.push(`On seat 3 and rung ${rung}, with him on seat ${seat}, to whom she takes at ${at}, she ${says ? 'tells' : 'keeps'} it.`);
    }
    expect(wrong, wrong.join('\n')).toEqual([]);
  });
});

describe('ties', () => {
  const KINDS: readonly TieKind[] = ['force', 'need', 'word', 'office', 'name'];
  const tie = (kind: TieKind, firm: 1 | 2, ending: FactId | null = null): Tie => ({ kind, to: 'w:you', carrier: BREDO, firm, rests: ['f:deed'], ending });
  const lean = (weight: Int): Reason => ({ kind: weight < 0 ? 'others-gone' : 'presence', weight, fact: null, fn: null, line: 'because.presence' });
  /** An open injury from you, `sore`, is one of the burdens Land hands over (land-and-rivals.md, section 5). */
  function hold(who: Somebody, ties: Tie[], burden: Int = 0, door = false, leans: Reason[] = [], sore = false): Hold {
    const s = stage({ [RADDA]: sore ? { ...who, stance: { injuries: ['f:shame'] } } : who, [BREDO]: {} }, { powers: { 'w:hill': {} } }), news = upTo(burden).map((i): FactId => `f:burden-${i}`);
    for (const id of ['f:deed', 'f:ending', ...news] as FactId[]) fact(s, 'said', { id, at: day(300), who: [RADDA], data: { claims: null } });
    return mind().api.hold(RADDA, 'w:you', ties, sore ? ['f:shame', ...news] : news, door ? ['w:hill'] : [], leans, s);
  }

  proof('A firm tie counts 2 and a thin one 1, double where it is loud, and one less where nobody hears it', () => {
    const seen = KINDS.map((kind) => new Set(sample(64).map((code) => {
      const [firm, thin] = [hold({ code }, [tie(kind, 2)]).margin, hold({ code }, [tie(kind, 1)]).margin];
      // §12. A thin tie that counts 0 is no tie that counts, and then the margin is -1 at best (land-and-rivals.md, section 6).
      expect([[4, 2], [2, 1], [1, -1]], `${code} ${kind}`).toContainEqual([firm, thin]);
      return firm;
    })));
    for (const its of seen) expect(its).toContain(4);
    for (const n of [1, 2]) expect(seen.some((its) => its.has(n))).toBe(true);
  });

  proof('Ties add up, a burden takes 1, an open injury 2, and the leans of Land come as they are', () => {
    for (const code of sample(16)) {
      const ties = KINDS.map((kind, i) => tie(kind, i % 2 ? 1 : 2)), all = hold({ code }, ties), { margin } = all;
      expect(margin).toBe(ties.reduce((n, t) => n + Math.max(0, hold({ code }, [t]).margin), 0)); // -1 says that this one does not count.
      expect(all).toMatchObject({ who: RADDA, to: 'w:you', door: null, burdens: [] });
      expect(hold({ code }, ties, 3).margin).toBe(margin - 3); // §12
      expect([0, 1].map((n) => hold({ code }, ties, n, false, [], true).margin)).toEqual([margin - 2, margin - 3]);
      expect(hold({ code, stance: { injuries: [{ fact: 'f:shame', repairedBy: 'f:meal' }] } }, ties).margin).toBe(margin);
      expect(hold({ code }, ties, 0, false, [lean(-3), lean(1)]).margin).toBe(margin - 2);
    }
  });

  proof('Some take 1 more once a door is open and an end is in sight, and never for one of the two alone', () => {
    const lost = sample(64).map((code) => {
      const at = (ending: FactId | null, door: boolean): Int => hold({ code }, [tie('word', 2, ending), tie('office', 2)], 0, door).margin, calm = at(null, false);
      expect([at(null, true), at('f:ending', false)], code).toEqual([calm, calm]);
      return calm - at('f:ending', true);
    });
    expect([...new Set(lost)].sort()).toEqual([0, 1]); // §12
  });

  proof('Whoever is held mainly by Force and has it as a brake stays', () => {
    for (const code of codes().filter((c) => /^(LII|EII)/.test(c)).slice(0, 12)) { // §7: force is their brake.
      // UNCLEAR: "stays, and gets nothing done" has no number; here the margin is not below 0, however heavy the burdens are.
      expect(hold({ code }, [tie('force', 2)], 6).margin, code).toBeGreaterThanOrEqual(0);
      expect(hold({ code }, [tie('word', 2)], 6).margin, code).toBeLessThan(0);
    }
  });

  proof('How long they wait before they act on it stands in the first letter, and from load 7 they do not wait', () => {
    const waits: Record<Letter, Int> = { C: 0, D: 1440, H: 5760, N: 8640 }; // §12
    for (const code of sample(32)) for (const inner of [0, 6, 7, 9]) {
      expect(hold({ code, inner }, [], 1), `${code} at load ${inner}`).toMatchObject({ margin: -1, after: inner < 7 ? waits[first(code)] : 0 });
    }
  });
});

describe('the door', () => {
  const LAMP: PersonId = 'p:lamp', seenBy = [LAMP];
  const NEWS = {
    child: (s: State): Fact => fact(s, 'person.taken', { where: 'l:far', by: 'p:drusk', who: ['p:child'], seenBy, data: { by: 'w:hill' } }), // 4 points: the doorkeeper cares for the child.
    bank: (s: State): Fact => fact(s, 'work.stopped', { seenBy, data: { what: 'bank' } }), // 2 points: a place of yours.
    store: (s: State): Fact => fact(s, 'store.short', { where: 'l:far', seenBy, data: { sacks: 9 } }), // 0 points: nothing to do with anybody here.
  };
  function wake(letter: Letter, what: keyof typeof NEWS, standing: Standing[] = [], at = day(400, 15), earlier = 0) {
    const code: Code = `LSI-${ORDERS.find((o) => o[0] === letter)}`, places = { 'l:far': { answersTo: 'w:hill' as const } };
    const s = stage({ [LAMP]: { code, home: HOUSE, card: { caresFor: ['p:child'] } }, 'p:drusk': {} }, { now: at - earlier * DAY, doorkeeper: LAMP, places });
    if (earlier) NEWS[what](s);
    s.slices.time.now = at;
    // UNCLEAR: nothing says how Mind knows that you sleep; here it is the night, and you are in the middle of a `wait` (TT 2: at night it is sleep).
    if (at === NIGHT) s.slices.time.bodies[YOU]!.doing = { act: act('wait'), began: at - 240, ends: at + 240 };
    NEWS[what](s);
    return mind().api.wake(LAMP, s.slices.court.heard[LAMP]!.at(-1)!, standing, s);
  }
  const NIGHT = day(400, 2), woken = (what: keyof typeof NEWS, standing: Standing[] = [], at?: Int): string => LETTERS.filter((l) => wake(l, what, standing, at).wake).join('');

  proof('Three points wake you, and five if you sleep, but a standing word to wake you is always obeyed, and one to hold it takes off three', () => {
    // TT 8: C +1 if nothing like it came for 60 days, else -1. N -1 without a standing word. D -1, or -2 if one order would settle it. H +1 if the bearer is upset.
    expect(woken('child').replace('D', '')).toBe('CNH'); // C 5, N 3, H 4 or 5. D has 3 or 2.
    expect(woken('store')).toBe('');
    expect(woken('bank').replace('H', '')).toBe('C'); // C 3, N and D 1 at most. H has 2 or 3.
    expect([30, 90].map((days) => wake('C', 'bank', [], day(400, 15), days).wake)).toEqual([false, true]);
    expect(woken('child', [], NIGHT)).toBe('C'); // H has 1 less for bad news before noon.
    for (const at of [day(400, 15), NIGHT]) expect(woken('store', [{ does: 'wake', about: 'l:far', kind: null }], at)).toBe('DCNH'); // TT 8
    expect(woken('store', [{ does: 'wake', about: null, kind: 'store.short' }])).toBe('DCNH');
    expect(woken('child', [{ does: 'hold', about: 'p:child', kind: null }])).toBe(''); // 5 less 3 at most
  });

  proof('What is held is told after 7, 10 or 21 days or on the first of the month, by letter', () => {
    const days: Record<Letter, Int> = { D: 7, C: 21, N: 20, H: 10 }; // TT 8. Day 400 is the eleventh of its month, and day 420 the first of the next.
    for (const l of LETTERS) {
      expect(Math.trunc(wake(l, 'store').tellBy / DAY) - 400, l).toBe(days[l]);
      for (const n of [418, 419, 421]) { // TT 8: at least two days, and never later than thirty
        const { tellBy } = wake(l, 'store', [], day(n));
        expect(tellBy >= day(n + 2) && tellBy <= day(n + 30), `${l} on day ${n}`).toBe(true);
      }
    }
  });
});

proof('A date is as good as the type is with time, and practice in counting or scouting mends it', () => {
  // UNCLEAR: "the nearest full ten days" may count from today or in the calendar; on the first minute of day 400 it is the same.
  const today = day(400, 0);
  /** The days to go that somebody names. */
  const says = (type: SociType, days: Int, skill: NonNullable<Somebody['skill']> = {}, id: PersonId = RADDA): number =>
    (mind().api.when(id, today + days * DAY, stage({ [id]: { code: `${type}-DCNH`, skill } }, { now: today })).says - today) / DAY;
  const rows: [SociType[], Int, Int[], Int[]?][] = [ // TT 5: types, days to go, what they may say, and the same with skill 3 (times 2, divided by 5)
    [['IEI', 'ILI', 'LII', 'EII'], 80, [80], [80]], [['SEI', 'SLI'], 43, [40]], [['SEI', 'SLI'], 47, [50]],
    [['LSI', 'ESI'], 80, [60], [72]], [['LSI', 'ESI'], 28, [28], [28]], [['LSE', 'ESE'], 90, [60], [78]], [['ILE', 'IEE'], 80, [60, 100], [72, 88]],
    [['LIE', 'EIE'], 80, [80, 72]], // Right for their own plans, a tenth early for others'. `when` is not told whose it is.
  ];
  for (const [types, days, may, skilled] of rows) for (const type of types) {
    expect(may, `${type} ${days}`).toContain(says(type, days));
    if (skilled) expect(skilled, `${type} with skill`).toContain(says(type, days, { count: 3, scout: 1 }));
    expect(says(type, days, { scout: 5 })).toBe(days);
  }
  const wild = upTo(24).map((i) => [1, 2].map(() => says('ILE', 80, {}, `p:teller-${i}`)));
  for (const [one, again] of wild) expect(again).toBe(one); // TT 5: always the same way for one person
  expect(new Set(wild.flat())).toEqual(new Set([60, 100]));
});
