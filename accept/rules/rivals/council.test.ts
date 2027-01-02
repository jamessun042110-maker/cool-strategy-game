/** What a ruler wants comes from their own life, and what comes of it depends on the people who have to carry it. */
import { describe, expect } from 'vitest';
import type { Act, Goal, Int, PlaceId, PowerId, State } from '@holds/contracts';
import {
  attacks, blows, count, DAY, dies, fond, goal, HARM, holderNow, isCouncil, isHarm, names, once, proof, rulerAt, RULED, seat, seeds, Stage, tell, townsOf, voiceOf,
  WANTS, wills, type Move, type Options,
} from './stage.ts';

const N = 3, YEARS = 2;
interface Life { x: Stage; w: PowerId }
/** Fifteen rulers for two years. */
const lives = (o: Options): Life[] => seeds(N).map((seed) => new Stage({ ...o, seed }).until(YEARS * 360)).flatMap((x) => RULED.map((w) => ({ x, w })));
const armed = once((_: 'all') => lives({ says: fond('arms') }));
const wars = (of: Life[]): (Life & { a: Act; m: Move })[] => of.flatMap(({ x, w }) => attacks(x, w).map((o) => ({ x, w, ...o })));

describe('the council', () => {
  // Rivals 11, step 6 asks a council, and the contract gives each power one. PLAN 2.8: it covers the weak spot of its ruler.
  proof('is there: living people, not the ruler, who live in the realm', () => {
    const { rivals, court, land } = new Stage().s.slices;
    for (const w of RULED) {
      const { council, head } = rivals.powers[w]!;
      expect(council.length, `${w} has nobody to ask`).toBeGreaterThan(0);
      expect(new Set(council).size).toBe(council.length);
      expect(council).not.toContain(head);
      for (const p of council) {
        expect(court.people[p]?.dead, `${p} of ${w}`).toBeNull();
        expect(land.places[court.people[p]!.home]?.answersTo).toBe(w);
      }
    }
  });

  // PLAN 2.8: the loss of one adviser can matter more than a battle. PLAN 8 looks for dead people who still have a say.
  proof('loses whoever dies: nobody asks the dead, or keeps their seat for them', () => {
    const x = new Stage({ seed: 1 }).until(3), gone = RULED.map((w) => ({ w, who: x.s.slices.rivals.powers[w]!.council[0]! }));
    expect(gone.map(({ who }) => who).filter((who) => !who), 'there is a ruler without a council').toEqual([]);
    for (const { who } of gone) dies(x.s, 5, who);
    x.until(5 + 200);
    // Two weeks are enough for the news, wherever in the realm they lived. After that every ruler has at least one season to sit down with the others.
    const asked = x.moves.filter((m) => m.at > 19 * DAY).flatMap((m) => m.asked).filter((q) => q.what === 'mind.decide').map((q) => q.args[0]);
    expect(asked.length, 'nobody was asked about anything for half a year').toBeGreaterThan(0);
    for (const { w, who } of gone) {
      expect(asked, `${who} is dead and was asked`).not.toContain(who);
      expect(x.s.slices.rivals.powers[w]!.council).not.toContain(who);
    }
  });

  // Rivals 11, step 6: first `show`, to the council, then `order`, to the carriers. A war may also come out of a league they agreed to.
  proof('has been asked before anybody is ordered to march', () => {
    const all = wars(armed('all'));
    expect(all.length, 'nobody was ever ordered to march').toBeGreaterThan(0);
    for (const { x, w, a, m } of all) {
      const about = (b: Act | undefined): boolean => b?.say?.aim === 'bring' || (b?.say?.aim === a.say!.aim && names(b.say, a.about, a.say!.about, a.say!.at));
      const asked = (y: Move): boolean => y.acts.some((b) => b.verb === 'show' && b.by === a.by && about(b))
        || y.asked.some((q) => q.what === 'mind.decide' && x.sat.get(w)!.has(q.args[0] as never) && about(q.args[1] as Act));
      expect(x.moves.some((y) => y.at <= m.at && y.at > m.at - 360 * DAY && asked(y)), `${w} sent men to ${a.say!.about} and had told nobody`).toBe(true);
    }
  });

  // Rivals 11, step 6: a carrier's refusal kills it. Only a ruler who rides out in person needs nobody to carry it.
  proof('no captain marches against their will, whatever their ruler wants', () => {
    const none = lives({ says: fond('arms', (who, a) => (a.by !== who && isHarm(a) && a.verb !== 'show' ? 'refuses' : null)) });
    expect(armed('all').flatMap(({ x }) => blows(x)).length, 'even with everybody willing nothing happens').toBeGreaterThan(0);
    expect(none.flatMap(({ x }) => blows(x).filter((b) => !x.rulers.has(b.from.act!.by)))).toEqual([]);
  });

  // Rivals 11, step 6: half the council kills it, and one overruling a year is possible.
  proof('can stop a war: against it a ruler sends men at most once a year', () => {
    // Every place but the seats is held by nine hundred men nobody has heard of, so nobody gets what they want by a single war and could stop after it.
    const change = (s: State): void => {
      for (const p of Object.values(s.slices.land.places)) if (p.answersTo && p.holder && !RULED.some((w) => seat(w) === p.id)) {
        const id = `b:hidden-${p.id.slice(2)}` as const;
        s.slices.war.bands[id] = { id, of: p.answersTo, captain: p.holder, from: null, men: 900, mounted: false, at: p.id, homeBy: null, food: 999999, unpaid: 0 };
      }
    };
    const against = lives({ change, says: fond('arms', (who, a, s) => (a.by !== who && isHarm(a) && (a.verb === 'show' || isCouncil(who, s)) ? 'refuses' : null)) });
    expect(wars(armed('all')).length, 'even with everybody willing nothing happens').toBeGreaterThan(0);
    for (const { x, w } of against) {
      // A call, the march after the muster and a second try belong together: whatever is ordered within four months of the first order is one war.
      const begun = attacks(x, w).reduce<Int[]>((all, { m }) => (all.length > 0 && m.at - all.at(-1)! <= 120 * DAY ? all : [...all, m.at]), []);
      expect(begun.length, `${w} went against everybody again and again`).toBeLessThanOrEqual(YEARS);
    }
  });

  // PLAN 2.8: whoever has to do it must want to, and that is how the second-best plan often wins.
  proof('makes a ruler look for another way, and most find one', () => {
    const none = lives({ says: fond('arms', (who, a) => (a.by !== who && isHarm(a) ? 'refuses' : null)) });
    const fought = armed('all').map(({ x, w }) => attacks(x, w).length > 0), other = none.map(({ x, w }) => wills(x, w).some((p) => !HARM.includes(p.aim)));
    expect(count(fought, Boolean)).toBeGreaterThan(0);
    expect(2 * fought.filter((yes, i) => yes && other[i]).length, 'whoever may not fight does nothing at all').toBeGreaterThanOrEqual(count(fought, Boolean));
  });
});

describe('the wish', () => {
  const place = (w: PowerId, i: 0 | 1): PlaceId => WANTS[w]![i];
  const wanting = (i: 0 | 1): Life[] => lives({ wants: Object.fromEntries(RULED.map((w): [PowerId, Goal] => [w, goal('gets', rulerAt(w), place(w, i))])) });
  /** Which of the two places a ruler first planned or did something about, or about somebody who counts there. Null: neither. */
  const reached = ({ x, w }: Life): 0 | 1 | null => {
    const about = (i: 0 | 1): ((y: ReturnType<typeof wills>[number]) => boolean) =>
      (y) => { const p = place(w, i); return names(y, p, holderNow(x, p), voiceOf(p), `p:holder-${p.slice(2)}`); };
    const first = wills(x, w).find((y) => about(0)(y) || about(1)(y));
    return first ? (about(0)(first) ? 0 : 1) : null;
  };

  // Rivals 11, steps 2 and 3: the want on the Card, and serving it counts most. PLAN 2.8: the particular thing they want comes from their own life.
  proof('decides where a ruler looks: with another wish the same people in the same place reach for something else first', () => {
    const [one, two] = [wanting(0).map(reached), wanting(1).map(reached)], of = (list: typeof one, i: 0 | 1): number => count(list, (r) => r === i);
    expect(of(one, 0), 'nobody does anything about what they want').toBeGreaterThan(0);
    expect(of(one, 0)).toBeGreaterThan(of(two, 0));
    expect(of(two, 1)).toBeGreaterThan(of(one, 1));
  });

  // PLAN, card 16: what they want is particular, and sometimes they get enough. Rivals 11, step 3: serving the want is worth three times what any place is.
  proof('can be met: whoever has what they wanted leaves the house it came from in peace more often', () => {
    const give = (s: State): void => {
      for (const w of RULED) {
        s.slices.land.places[place(w, 0)]!.answersTo = w;
        for (const v of RULED) tell(s, v, place(w, 0), { whose: w, at: -DAY });
      }
    };
    const towns = townsOf({}), old = (w: PowerId): PowerId | null => towns.find((t) => t.id === place(w, 0))!.of;
    const quarrels = (of: Life[]): number => count(wars(of), ({ w, a }) => names(a.say!, ...towns.filter((t) => t.of === old(w)).map((t) => t.id)));
    expect(quarrels(armed('all')), 'nobody fights for what they want').toBeGreaterThan(0);
    expect(quarrels(lives({ says: fond('arms'), change: give })), 'they have what they wanted and fight on').toBeLessThan(quarrels(armed('all')));
  });

  // Rivals 11, step 5: style enters through Mind alone, with the ruler as speaker and hearer.
  proof('is followed in a way of their own: who likes arms begins with arms, and who likes words tries words first', () => {
    // Only the first way counts. If words fail, the same ruler may well come to arms in the end. A look round beforehand is no way of either kind.
    const harsh = (of: Life[]): number => count(of, ({ x, w }) => HARM.includes(wills(x, w).find((p) => p.aim !== 'find-out' && p.aim !== 'count')?.aim ?? 'hold'));
    const talkers = lives({ says: fond('words') });
    expect(harsh(armed('all')), 'arms are liked and never used').toBeGreaterThan(harsh(talkers));
    expect(count(talkers, ({ x, w }) => wills(x, w).some((p) => !HARM.includes(p.aim))), 'words are liked and never used').toBeGreaterThan(0);
  });

  // PLAN 2.8: each looks for the particular thing they want. The player is one power among others, and here nobody wants what is yours.
  proof('is their own, and so you are not the one they all come for', () => {
    const all = wars(armed('all'));
    expect(all.length).toBeGreaterThan(0);
    expect(2 * count(all, ({ a }) => names(a.say!, 'l:two-ovens')), 'most of the wars of five rulers are against you').toBeLessThanOrEqual(all.length);
  });
});
