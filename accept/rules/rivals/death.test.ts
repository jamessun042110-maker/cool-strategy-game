/** A ruler dies, or loses everything. What follows is custom, takes its days, and is no end of anybody but the dead. */
import { describe, expect } from 'vitest';
import type { BandId, FactOf, PersonId, PlaceId, PowerId, State } from '@holds/contracts';
import { captainOf, causes, count, DAY, dies, event, happens, once, proof, rulerAt, RULED, seat, seeds, Stage, voiceOf, YOU } from './stage.ts';

const DEATH = 40;
/** Four of the five rulers die within a week, each with two grown children, a sister and her son. The fifth has nothing to do with it. */
const DEAD: readonly PowerId[] = ['w:kettle', 'w:saltby', 'w:harrow', 'w:dunmoor'];
/** `head` is whoever headed the house when the funerals were over. */
interface Death { x: Stage; w: PowerId; head: PersonId | null; died: number; named: FactOf<'ruler.named'>[]; claimed: FactOf<'claim.made'>[] }
const mourned = once((seed: number): Death[] => {
  const x = new Stage({ seed }).until(DEATH - 2);
  DEAD.forEach((w, i) => dies(x.s, DEATH + 2 * i, rulerAt(w)));
  const heads = new Map(DEAD.map((w) => [w, x.until(DEATH + 20).head(w)]));
  x.until(DEATH + 130);
  return DEAD.map((w) => ({
    x, w, head: heads.get(w) ?? null, died: x.s.slices.court.people[rulerAt(w)]!.dead!, named: x.facts('ruler.named').filter((f) => f.data.of === w),
    claimed: x.facts('claim.made').filter((f) => f.data.of === w),
  }));
});
const deaths = (): Death[] => seeds(3).flatMap(mourned);

describe('a ruler dies', () => {
  // Rivals 14: day 10 is the funeral, and then custom speaks. The contract on `ruler.named`: of which power, after whom, by which custom.
  proof('on the tenth day somebody of the realm is named by the custom of that house, and not before', () => {
    // One custom lets the ruler name the heir, and none of these four has had the time. Then nobody is named, but the family does not keep silent.
    expect(3 * count(deaths(), (d) => d.named.length > 0), 'most houses have nobody to follow their ruler').toBeGreaterThanOrEqual(deaths().length);
    for (const { x, w, head, died, named, claimed } of deaths()) {
      const [f] = named, { people } = x.s.slices.court;
      if (!f) { expect(claimed.length, `nobody ever follows ${rulerAt(w)}`).toBeGreaterThan(0); continue; }
      const days = (f.at - died) / DAY;
      expect(days, `${w}`).toBeGreaterThan(8.9);
      expect(days, `${w}`).toBeLessThan(12);
      expect(f.data).toEqual({ of: w, after: rulerAt(w), custom: x.s.slices.rivals.powers[w]!.custom });
      expect(causes(x, f).some((c) => c.kind === 'person.died' && c.who.includes(rulerAt(w))), 'nothing connects the name with the death').toBe(true);
      expect(head && people[head]?.dead, `${w} is headed by ${head}`).toBeNull();
      expect([...x.houses(head!)], `${head} comes from nowhere near ${w}`).toContain(w);
      expect(head).not.toBe(YOU);
    }
  });

  // Rivals 14: others may claim whom custom could have chosen, or who have two holders' word. Rivals 17 reckons with six deaths in ten that split a realm.
  // The contract on `Power.claims`: they head a power until it is settled.
  proof('sometimes somebody else claims the seat, and heads a side of their own', () => {
    // So that nobody lacks the means, the younger child and the nephew each hold a place of the realm.
    const change = (s: State): void => {
      for (const w of DEAD) {
        const held = Object.values(s.slices.land.places).filter((p) => p.answersTo === w && p.id !== seat(w));
        held.forEach((p, i) => { p.holder = `${rulerAt(w)}-${i === 0 ? 'younger' : 'nephew'}`; });
      }
    };
    let claims = 0;
    for (const seed of seeds(6)) {
      const x = new Stage({ seed, change }).until(DEATH - 2), seen = new Set<string>();
      DEAD.forEach((w, i) => dies(x.s, DEATH + 2 * i, rulerAt(w)));
      // Looked at on the day itself, because a claim may be settled within weeks, and then nothing of that side has to be left.
      for (let day = DEATH + 8; day <= DEATH + 50; day++) for (const f of x.until(day).facts('claim.made')) {
        if (seen.has(f.id)) continue;
        seen.add(f.id);
        claims++;
        const side = x.s.slices.rivals.powers[f.data.as], who = side?.head;
        expect(DEAD).toContain(f.data.of);
        expect(f.data.as).not.toBe(f.data.of);
        expect(side?.claims, `${f.data.as} is no side in this`).toBe(f.data.of);
        expect(who && x.s.slices.court.people[who]?.dead, `${f.data.as} is headed by ${who}`).toBeNull();
        expect(who).not.toBe(x.head(f.data.of));
      }
    }
    expect(claims, 'twenty-four deaths in houses full of heirs, and nobody ever disagreed').toBeGreaterThan(0);
  });

  // PLAN 8: the monkey looks for dead people giving orders. Rivals 11: a turn comes each season, for whoever rules now.
  proof('the dead plan nothing more, and whoever follows looks at the map with their own eyes within the season', () => {
    for (const { x, w, head, died, named } of deaths()) {
      expect(x.acts.filter(({ a, m }) => a.by === rulerAt(w) && m.at > died).map(({ a }) => `${a.by} ${a.verb}`)).toEqual([]);
      expect(x.moves.filter((m) => m.at > died + DAY && m.saw.includes(rulerAt(w))).length, `${w} is still seen through dead eyes`).toBe(0);
      if (named.length === 0) continue;
      expect(head, `nobody rules ${w} after the funeral`).not.toBeNull();
      // Whoever won a quarrel in the meantime counts as well.
      expect(x.moves.some((m) => m.at >= named[0]!.at && m.saw.some((p) => p === head || p === x.head(w))), `${head} rules ${w} and has never looked round`).toBe(true);
    }
    expect(count(deaths(), (d) => d.named.length > 0)).toBeGreaterThan(0);
  });

  // PLAN 3.4, item 3: a screen cannot show what the leader has not been told. News from the far houses takes days to your town.
  proof('your map names the old ruler until word of the new one has come', () => {
    let before = 0, after = 0;
    for (const seed of seeds(2)) {
      const x = new Stage({ seed }).until(DEATH - 2), heads = new Map(DEAD.map((w) => [w, new Set<PersonId | null>()]));
      DEAD.forEach((w, i) => dies(x.s, DEATH + 2 * i, rulerAt(w)));
      for (let day = DEATH + 9; day <= DEATH + 40; day++) {
        const { powers } = x.until(day).k.view(x.s, YOU);
        for (const w of DEAD) {
          const named = x.facts('ruler.named').filter((f) => f.data.of === w), told = named.filter((f) => x.known.has(`${YOU} ${f.id}`)),
            shown = powers.find((p) => p.id === w)?.head;
          if (named.length === 0) continue;
          heads.get(w)!.add(x.head(w));
          if (told.length === 0) { before++; expect(heads.get(w), `on day ${day} you know a name in ${w} that nobody has brought you`).not.toContain(shown); }
          if (told.length === named.length) { after++; expect(heads.get(w), `on day ${day} your map still names the dead in ${w}`).toContain(shown); }
        }
      }
    }
    expect(before, 'nobody follows anywhere, or word is there at once').toBeGreaterThan(0);
    expect(after, 'word never comes').toBeGreaterThan(0);
  });

  // Rivals 18: once you are gone the same systems run on, and rulers take one turn a year. Four a year for thirty years would never fit into its 15 seconds.
  // Twice as many are allowed here, because news may still wake somebody.
  proof('after your own death the others go on, and think about once a year', () => {
    const x = new Stage({ seed: 2 }).until(20);
    dies(x.s, 22, YOU);
    x.until(22 + 4 * 360);
    for (const w of RULED) {
      if (x.head(w) !== rulerAt(w)) continue;
      const later = count(x.turns(w), (d) => d > 22 + 360);
      expect(later, `${w} has stopped thinking`).toBeGreaterThan(0);
      expect(later, `${w} thinks as often as ever`).toBeLessThanOrEqual(6);
    }
    expect(count(RULED, (w) => x.head(w) === rulerAt(w)), 'nobody was left to look at').toBeGreaterThan(0);
  });
});

describe('a ruler is beaten', () => {
  const who = rulerAt('w:ferrow');
  /** Saltby takes both places of Ferrow and keeps men in them. `since`: when the last of them was gone. */
  const beaten = once((seed: number) => {
    const x = new Stage({ seed }).until(38), took: PlaceId[] = ['l:ferrow-end', 'l:ferrow'], by = captainOf('w:saltby');
    took.forEach((where, i) => {
      const id: BandId = `b:hold-${i}`;
      x.s.slices.war.bands[id] = { id, of: 'w:saltby', captain: by, from: null, men: 150, mounted: false, at: where, homeBy: null, food: 99999, unpaid: 0 };
      happens(x.s, 40 + i, event('gate.opened', { where, by, data: null, seenBy: [voiceOf(where), who, rulerAt('w:saltby')] }));
    });
    const lost = x.until(400).facts('place.joined').filter((f) => f.data.from === 'w:ferrow');
    expect(lost.length, 'the stage could not beat them').toBeGreaterThanOrEqual(2);
    return { x, since: lost.at(-1)!.at };
  });

  // Rivals 14: they live. A victor decides about them, or they flee to somebody's court, with a new want. The plan never lets them sit still.
  proof('and lives on, and something becomes of them within the year: they go somewhere, do something, or somebody decides about them', () => {
    const fate = seeds(3).map((seed) => {
      const { x, since } = beaten(seed), { bodies } = x.s.slices.time, at = bodies[who]?.at;
      expect(x.s.slices.court.people[who]!.dead).toBeNull();
      const acts = x.acts.filter(({ a, m }) => m.at >= since && (a.by === who || a.about === who || a.say?.about === who || a.to.includes(who)));
      return acts.length > 0 || who in x.s.slices.war.taken || (at !== undefined && at !== 'l:ferrow');
    });
    expect(count(fate, Boolean), 'they sit in what was their hall, and nobody minds').toBeGreaterThan(0);
  });
});
