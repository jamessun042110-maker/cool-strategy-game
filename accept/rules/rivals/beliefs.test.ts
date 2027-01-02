/**
 * A ruler plans from what they believe and never from what is so. This is the dearest mistake the package could make: a ruler who sees through walls
 * plays well, and nobody notices for months why the game feels unfair.
 */
import { describe, expect } from 'vitest';
import type { FactId, Minute, PersonId, PlaceId, PowerId, State } from '@holds/contracts';
import {
  attacks, blows, captainOf, count, DAY, fond, names, once, proof, rulerAt, RULED, seat, seeds, Stage, tell, townsOf, TRUTH, voiceOf, WANTS, wills, type Options,
} from './stage.ts';

const lived = once((seed: number) => new Stage({ seed }).until(360));
/** Since the first day this place has gone from one ruler to another. */
const moved = (x: Stage, at: PlaceId): Minute => Math.min(Infinity, ...x.facts('place.joined', 'place.left').filter((f) => f.where === at && f.at >= 0).map((f) => f.at));
/** Places that somebody else has ruled all along, as far as this world goes. */
const strangers = (x: Stage, w: PowerId): PlaceId[] => townsOf(x.o).filter((t) => t.of !== null && t.of !== w && moved(x, t.id) === Infinity).map((t) => t.id);

describe('what a ruler believes', () => {
  // Rivals 11, step 1: with source and date. The contract on `Belief`: never the truth. A date that is made younger would hide an old rumour.
  proof('stands with the name of whoever said it, and with a date no younger than the last word about that place', () => {
    for (const seed of seeds(2)) for (const w of RULED) {
      const x = lived(seed), abroad = strangers(x, w), far = (x.s.slices.rivals.beliefs[w] ?? []).filter((b) => abroad.includes(b.place));
      expect(far.length, `${w} has thought about hardly anybody's places`).toBeGreaterThanOrEqual(Math.min(3, abroad.length));
      expect(2 * count(far, (b) => b.from !== null && b.from in x.s.slices.court.people), `${w} cannot say from whom`).toBeGreaterThanOrEqual(far.length);
      const { places } = x.k.view(x.s, rulerAt(w));
      for (const b of far) {
        const said = places.find((p) => p.id === b.place)!.whose.asOf, heard = (x.s.about[b.place] ?? []).map((id) => x.known.get(`${rulerAt(w)} ${id}`) ?? -Infinity);
        expect(b.asOf, `${w} about ${b.place}`).toBeLessThanOrEqual(Math.max(said, ...heard));
      }
    }
  });

  // Rivals 1 and 11, step 1: what is only guessed changes no belief. The same words from somebody who gains nothing do.
  // The table is brought up to date when a ruler sits down to think, and that is eight times a year at most, however much there is to hear. So everybody gets
  // more than a year for it, and whoever has not sat down since is not asked.
  proof('changes when somebody is told, and not when somebody only guesses', () => {
    const DAY_TOLD = 200, LATER = DAY_TOLD + 400;
    let heard = 0;
    for (const seed of seeds(2)) {
      const before = new Stage({ seed }).until(DAY_TOLD), quiet = before.twin().until(LATER);
      const says = (x: Stage, w: PowerId, at: PlaceId): PersonId | null | undefined => x.s.slices.rivals.beliefs[w]?.find((b) => b.place === at)?.holder;
      const thought = (x: Stage, w: PowerId): boolean => x.turns(w).some((d) => d > DAY_TOLD);
      // Somewhere that belongs to a neighbour all the time, and is not that neighbour's seat.
      const about = new Map(RULED.map((w) => [w, strangers(quiet, w).find((p) => !RULED.some((v) => seat(v) === p) && says(before, w, p))]));
      const rumour = (how: 'told' | 'guessed'): Stage => before.twin((s) => {
        for (const [w, p] of about) if (p) tell(s, w, p, { holder: voiceOf(p), how, from: how === 'told' ? voiceOf(seat(w)) : 'p:steward' });
      }).until(LATER);
      const told = rumour('told'), guessed = rumour('guessed');
      for (const [w, at] of about) {
        if (!at || !strangers(told, w).includes(at) || !strangers(guessed, w).includes(at) || !thought(told, w) || !thought(guessed, w)) continue;
        heard++;
        expect(says(told, w, at), `${w} was told who holds ${at}`).toBe(voiceOf(at));
        expect(says(guessed, w, at), `${w} took a guess about ${at} for news`).toBe(says(quiet, w, at));
      }
    }
    expect(heard, 'nobody had a belief that could be tested').toBeGreaterThanOrEqual(3);
  });
});

describe('a plan rests on beliefs', () => {
  /** The first plan or deed of a ruler. A fact stands in it by what it is, because its number depends on what everybody else has done by then. */
  const first = (x: Stage, w: PowerId): { at: Minute; what: string } | null => {
    const m = x.moves.find((y) => (y.plans[w]?.length ?? 0) > 0 || y.acts.some((a) => a.by === rulerAt(w)));
    if (!m) return null;
    const acts = m.acts.filter((a) => a.by === rulerAt(w)).map(({ verb, to, about, say }) => ({ verb, to, about, say }));
    return { at: m.at, what: JSON.stringify({ plans: m.plans[w] ?? [], acts }).replace(/f:[\w-]+/g, (id) => told(x, id as FactId)) };
  };
  const told = (x: Stage, id: FactId): string => { const f = x.all.get(id); return `${f?.kind} by ${f?.by} at ${f?.where} on ${f?.at}`; };
  /** All that had reached a ruler from elsewhere by some minute. What their own thought set off in that very minute is left out, or no two could ever differ. */
  const news = (x: Stage, w: PowerId, until: Minute): string => [...x.known].flatMap(([key, at]) => {
    const [who, id] = key.split(' ') as [PersonId, FactId], f = x.all.get(id);
    const elsewhere = f !== undefined && (f.at < until || (f.by !== null && !x.houses(f.by).has(w)));
    return who === rulerAt(w) && (at < until || (at === until && elsewhere)) ? [`${at}: ${told(x, id)}`] : [];
  }).sort().join('\n');
  /**
   * The same ruler in the same world, with something else true that nobody has told them. Later the world itself would show it, so only the first thought
   * counts, and only if nobody has struck, written or done anything by then that this ruler heard of in one of the two worlds alone.
   */
  const known = once((seed: number) => new Stage({ seed }).until(130));
  function secretly(change: (s: State, w: PowerId) => void): void {
    let compared = 0;
    const war = (x: Stage): Minute => Math.min(Infinity, ...blows(x).map((b) => b.at));
    for (const seed of seeds(3)) {
      const open = known(seed);
      for (const w of RULED) {
        const was = first(open, w), shut = new Stage({ seed, change: (s) => change(s, w) }).until(130);
        if (!was || was.at >= war(open) || was.at >= war(shut) || news(open, w, was.at) !== news(shut, w, was.at)) continue;
        compared++;
        expect(first(shut, w), `${w} knew what nobody had told them (seed ${seed})`).toEqual(was);
      }
    }
    // Whoever plans first in a world has heard nothing from the others yet.
    expect(compared, 'nobody planned anything before the first blow').toBeGreaterThanOrEqual(3);
  }
  const isTheirs = (s: State, who: PersonId, w: PowerId): boolean => {
    const home = s.slices.court.people[who]?.home;
    return home !== undefined && s.slices.land.places[home]?.answersTo === w;
  };

  // Rivals 1 and 11: Ctx.view of the ruler and nothing else. PLAN 2.8: they work with news that arrives late and wrong.
  proof('a neighbour who secretly has four times the men, a new wall and full stores changes nothing', () => secretly((s, w) => {
    for (const b of Object.values(s.slices.war.bands)) if (b.of !== w) b.men *= 4;
    for (const p of Object.values(s.slices.land.places)) if (p.answersTo !== w) { p.wall = 2; p.households += 200; p.stock.grain *= 3; p.stock.silver *= 3; }
  }));

  // Rivals 11: from View and Heard only. What is on somebody's Card is theirs until they say it, for the player and for rivals (PLAN 3.1).
  proof('what people of other houses secretly want and fear changes nothing either', () => secretly((s, w) => {
    for (const [who, card] of Object.entries(s.slices.mind.cards) as [PersonId, State['slices']['mind']['cards'][PersonId]][]) if (!isTheirs(s, who, w)) {
      card.want = { that: 'gets', who, what: 's:grain', n: 500 };
      card.settlesFor = { that: 'stays', who, what: null };
      card.fear = { that: 'loses', who, what: 'l:kettle' };
      Object.assign(s.slices.court.people[who]!, { honesty: 0, courage: 0 });
    }
  }));

  // Rivals 1 and 5: what holds a neighbour counts as this ruler has heard of it, not as the neighbour's people know it. Here all of them have heard that the
  // captain who carries their tie of Force is dead, so each stands looser than the ruler can know.
  proof('what the people of a neighbour have heard about their own captain, and the ruler has not, changes nothing', () => secretly((s, w) => {
    for (const v of RULED) if (v !== w) {
      const id: FactId = `f:whispered-${v.slice(2)}`, who = [captainOf(v)], at = s.slices.time.now;
      const hears = Object.values(s.slices.land.places).filter((p) => p.answersTo === v).flatMap((p) => [p.holder, p.voice])
        .filter((p) => p !== null && p !== rulerAt(v)) as PersonId[];
      s.facts[id] = { id, at, where: null, by: null, who, act: null, charges: [], cause: [], seenBy: hears, kind: 'person.died', data: { of: 'illness' } };
      (s.about[who[0]!] ??= []).push(id);
      for (const p of hears) (s.slices.court.heard[p] ??= []).push({ fact: id, as: { of: 'illness' }, from: null, at, how: 'told' });
    }
  }));

  // Rivals 20, item 1: the plan asks for this test, with a report that is false. PLAN 2.8: they look at what they believe about the map.
  proof('a false report that the wished place is theirs already keeps a ruler from reaching for it', () => {
    // Once the place has changed hands in truth there is news of its own about it.
    const reaches = (o: Options): boolean[] => seeds(4).flatMap((seed) => {
      const x = new Stage({ ...o, seed, says: fond('arms') }).until(360);
      return RULED.map((w) => attacks(x, w).some(({ a, m }) => names(a.say!, WANTS[w]![0]) && m.at < moved(x, WANTS[w]![0])));
    });
    const lie = (s: State): void => { for (const w of RULED) tell(s, w, WANTS[w]![0], { whose: w, holder: voiceOf(WANTS[w]![0]), at: -DAY }); };
    expect(count(reaches({}), Boolean), 'without the lie nobody reached for what they want').toBeGreaterThanOrEqual(2);
    expect(count(reaches({ change: lie }), Boolean), 'somebody sent men to take what they believe to hold').toBe(0);
  });

  // PLAN 2.8: a plan comes from what they believe. If five men are said to stand where nine hundred stood, something has to change.
  proof('other news about the men of all neighbours makes other plans, for somebody at least', () => {
    const all = (men: number): string[] => seeds(3).flatMap((seed) => {
      const change = (s: State): void => { for (const w of RULED) for (const t of townsOf({})) if (t.of && t.of !== w) tell(s, w, t.id, { men, at: -DAY }); };
      const x = new Stage({ seed, change }).until(130);
      return RULED.map((w) => JSON.stringify(wills(x, w)));
    });
    const few = all(5), many = all(900);
    expect(count(few, (x) => x !== '[]')).toBeGreaterThan(0);
    expect(few.filter((x, i) => x !== many[i]).length, 'a hundred times the men, and every plan stayed the same').toBeGreaterThan(0);
  });
});

describe('through whose eyes', () => {
  // Rivals 1: Ctx.view(head), and nothing else. The contract on `Ctx.view`: there is no other source for a plan.
  proof('a ruler looks at the map only as they see it, and never as the player does', () => {
    for (const seed of seeds(3)) {
      const x = lived(seed), saw = new Set(x.moves.flatMap((m) => m.saw));
      for (const w of RULED) expect([...saw], `${w} never looked at the map at all`).toContain(rulerAt(w));
      expect([...saw].filter((p) => !x.rulers.has(p))).toEqual([]);
    }
  });

  // Rivals 5 and 11, step 3: LandApi.ties with the ruler as knower. Left out, it would be what the holder knows, and that is the truth about the holder.
  proof('ties are asked for as the ruler has heard of them', () => {
    // Only while a ruler sits and thinks. When heirs quarrel, what the holders themselves know is what counts.
    const thought = seeds(3).flatMap((seed) => lived(seed).moves.filter((m) => m.saw.length > 0));
    const asked = thought.flatMap((m) => m.asked.filter((a) => a.what === 'land.ties').map((a) => ({ who: a.args[3] ?? a.args[0], m })));
    expect(asked.length, 'nobody asked what holds a neighbour to a neighbour').toBeGreaterThan(0);
    expect([...new Set(asked.filter(({ who, m }) => !m.saw.includes(who as PersonId)).map(({ who }) => who))]).toEqual([]);
  });

  // War 3: `strength` tells the truth, and only the thirty years after may ask for it. For everything else there is `wouldCome`.
  proof('nobody asks War how strong a place really is', () => {
    const asked = seeds(3).flatMap((seed) => lived(seed).moves.flatMap((m) => m.asked));
    expect(asked.length, 'nobody asked anything').toBeGreaterThan(0);
    expect(asked.filter((a) => TRUTH.includes(a.what))).toEqual([]);
  });
});
