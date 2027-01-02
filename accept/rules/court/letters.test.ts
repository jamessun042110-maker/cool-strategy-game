/** Letters, riders, and the order in which something is heard, read, answered and done. The numbers stand in time-and-trouble.md, section 3. */
import { describe, expect } from 'vitest';
import type { Charge, Fact, PersonId, PlaceId, Verb } from '@holds/contracts';
import { ACRE, day, DAY, FORD, goal, holder, HOME, KITCHEN, MARSH, MORL, proof, RADDA, sentence, Stage, STAIRS, ULPET, YOU } from './stage.ts';
import { ITS_VERBS } from './walk.ts';

const ELSEWHERE: readonly PlaceId[] = [ACRE, KITCHEN, MARSH, FORD, STAIRS];
/** What a letter of theirs has become where it was read. */
const read = (g: Stage, by: PersonId, to?: PersonId): Fact[] =>
  g.facts.filter((f) => f.act?.venue === 'letter' && f.act.by === by && f.by === by && f.kind !== 'cannot' && (to === undefined || f.act.to.includes(to)));

describe('a letter', () => {
  // time-and-trouble.md 3, first table: "0, after T", with 480 minutes for a rider per marching day. Section 2: whoever carries letters does not wait for the morning.
  // All of them come by day, because nothing says whether somebody is woken for a letter.
  proof('is read in the minute in which a horse can be there, and by nobody before', () => {
    for (const [at, hour, arrives] of [[ACRE, 10, 18], [ACRE, 23, 31], [FORD, 14, 30], [STAIRS, 10, 34]] as const) {
      const g = new Stage({ from: day(8, hour) }), way = g.minutes(HOME, at), sent = g.write(holder(at)), which = `${at} at ${hour}`;
      expect([sent, sent + way], which).toEqual([day(8, hour), day(8, arrives)]);
      g.run(way - 1);
      expect(read(g, YOU), `${which}, a minute early`).toEqual([]);
      g.run(1);
      const f = read(g, YOU, holder(at))[0];
      expect(f?.at, which).toBe(sent + way);
      expect(g.news(holder(at), f!.id)[0]?.now, which).toBe(sent + way);
    }
  });

  // time-and-trouble.md 3: asking by letter costs nothing, "answer after 2 T".
  proof('that asks something is answered with the same rider, after twice the way', () => {
    for (const at of [ACRE, STAIRS]) {
      const g = new Stage(), sent = g.write(holder(at), ['ask']), way = g.minutes(HOME, at);
      g.run(2 * way - 1);
      const f = g.made('answered', (x) => x.by === holder(at))[0]!;
      expect(f.at, at).toBe(sent + way);
      expect(g.knows(YOU, f.id), at).toBe(false);
      g.run(1);
      expect(g.news(YOU, f.id)[0]?.now, at).toBe(sent + 2 * way);
    }
  });
});

describe('riders', () => {
  // PLAN.md 2.2 "A letter needs a rider, and you have four", and time-and-trouble.md 3: away for 2 T. With none at home the form is blocked.
  // Gifts and calls by letter are forms of Land and of War, so only the verbs that Court answers count here.
  proof('are four, each is away for the way there and back, and without one no letter goes', () => {
    const g = new Stage(), back: number[] = [];
    expect(g.view.riders).toEqual({ free: 4, back: [] });
    for (const at of [STAIRS, FORD, KITCHEN, MARSH]) back.push(g.write(holder(at)) + 2 * g.minutes(HOME, at));
    expect(g.view.riders.free).toBe(0);
    expect([...g.view.riders.back].sort((a, b) => a - b)).toEqual(back.sort((a, b) => a - b));
    g.run(1);
    const letters = g.view.can.filter((f) => f.venue === 'letter' && ITS_VERBS.includes(f.verb));
    expect(letters.length).toBeGreaterThan(0);
    expect(letters.filter((f) => !f.blocked)).toEqual([]);
    g.until(back[0]!);
    expect(g.view.riders.free).toBeGreaterThanOrEqual(1);
    g.write(holder(ACRE));
  });

  // time-and-trouble.md 3: any number of letters written in one minute to one place.
  proof('carry any number of letters that are written in one minute to one place', () => {
    const g = new Stage(), verbs: Verb[] = ['ask', 'promise', 'tell'], sent = g.now, way = g.minutes(HOME, ACRE);
    for (const verb of verbs) g.write(holder(ACRE), [verb]);
    expect(g.view.riders.free).toBe(3);
    g.run(1);
    g.write(holder(ACRE), ['tell']);
    expect(g.view.riders.free).toBe(2);
    g.run(way);
    // Some letters may make two facts, such as something said and the vow in it.
    const came = [...new Set(read(g, YOU, holder(ACRE)).map((f) => `${f.act!.verb} after ${f.at - sent}`))].sort();
    expect(came).toEqual([...verbs.map((verb) => `${verb} after ${way}`), `tell after ${way + 1}`].sort());
  });

  // time-and-trouble.md 3: any other holder, captain or holder of a post has one. Whether the second letter waits or is lost stands nowhere, so it is not asked.
  proof('are one for anybody else who holds a place, so a second letter cannot be on the road with the first', () => {
    const g = new Stage({ from: day(8, 14) }), by = holder(MARSH), at = g.now, way = g.minutes(MARSH, KITCHEN), claims = goal('comes', by, HOME);
    expect(g.minutes(MARSH, FORD)).toBe(way);
    for (const to of [KITCHEN, FORD]) g.does(by, 'tell', { at: MARSH, venue: 'letter', to: [holder(to)], claims });
    g.until(at + 2 * way - 1);
    expect([...new Set(read(g, by).map((f) => `to ${f.act!.to.join()} at ${f.at}`))]).toEqual([expect.stringMatching(new RegExp(` at ${at + way}$`))]);
  });
});

describe('something that is asked of somebody', () => {
  const order = (says: 'as-you-would' | 'refuses' | 'stalls' | 'usual', mind = {}): Stage => {
    const g = new Stage({ says: (who) => (who === RADDA ? says : 'as-you-would'), mind });
    return g.does(YOU, 'order', { to: [RADDA], before: [MORL], say: sentence('leave', { about: ACRE, at: ACRE }) }).run(DAY);
  };
  // people.md 6: Court makes the fact, Mind reads it, and Court asks for the answer in the same minute. PLAN.md 3.4: a decision without a reason does not exist.
  proof('is heard first and answered afterwards, in one minute, with a reason, before the same people', () => {
    const g = order('as-you-would'), given = g.made('order.given')[0]!, said = g.made('answered', (f) => f.by === RADDA)[0]!;
    expect(g.news(RADDA, given.id)[0]?.now).toBe(given.at);
    expect(said).toMatchObject({ at: given.at, data: { does: 'as-you-would' } });
    expect(said.who).toContain(YOU);
    expect(said.because?.[0]).toMatchObject({ kind: 'habit' });
    expect(said.cause).toContain(given.id);
    for (const who of [MORL, YOU]) expect([g.knows(who, given.id), g.knows(who, said.id)], who).toEqual([true, true]);
    expect(g.knows(ULPET, said.id)).toBe(false);
    const weighed = g.decided.filter((x) => x.who === RADDA && x.asked.verb === 'order'), heard = g.told.findIndex((x) => x.who === RADDA && x.news.fact === given.id);
    expect(weighed.length).toBeGreaterThan(0);
    for (const x of weighed) expect([x.now, x.read > heard]).toEqual([given.at, true]);
  });

  // people.md 6, last table, and time-and-trouble.md 3, "What a carried sentence does": the work begins after a yes, and only then.
  proof('is done after a yes and not after a no', () => {
    const went = (g: Stage): boolean => g.made('set-out', (f) => f.by === RADDA).length > 0;
    expect((['as-you-would', 'usual', 'refuses', 'stalls'] as const).map((x) => went(order(x)))).toEqual([true, true, false, false]);
  });

  // time-and-trouble.md 3, "What a carried sentence does", the row `bring`: whoever is to be fetched is asked first. By which road he then comes is not said, only that he comes.
  proof('is asked of whoever is to be fetched as well, and they come after a yes and stay after a no', () => {
    const lord = holder(KITCHEN);
    for (const says of ['as-you-would', 'refuses'] as const) {
      const g = new Stage({ says: (who) => (who === lord ? says : 'as-you-would') }), at = (): PlaceId | undefined => {
        const x = g.s.slices.time.bodies[lord]!.at;
        return typeof x === 'string' ? (x.split('/')[0] as PlaceId) : undefined;
      };
      g.does(YOU, 'order', { to: [RADDA], say: sentence('bring', { about: lord, at: KITCHEN }) });
      let left: number | null = null, here = false;
      for (let i = 0; i < 40; i++) { g.run(240); if (at() !== KITCHEN) left ??= g.now; if (at() === HOME) here = true; }
      const asked = g.decided.filter((x) => x.who === lord)[0]?.now ?? null;
      expect(asked, says).not.toBeNull();
      if (says === 'refuses') { expect([left, here]).toEqual([null, false]); continue; }
      expect(here).toBe(true);
      expect(left!).toBeGreaterThanOrEqual(asked!);
    }
  });

  // contracts, `FactBase.charges`, and people.md 4, last lines: only the fact that says an act was done is read for what it was made of.
  proof('weighs once: the answer to it and what follows from it carry no charges', () => {
    const charge: Charge = { fn: 'T', size: 2, sign: 1, mode: 'asked', on: [RADDA] }, g = order('as-you-would', { charge: () => [charge] });
    expect(g.made('order.given')[0]?.charges).toEqual([charge]);
    const after = g.facts.filter((f) => ['answered', 'set-out', 'came', 'order.done'].includes(f.kind));
    expect(after.length).toBeGreaterThan(2);
    expect(after.filter((f) => f.charges.length > 0)).toEqual([]);
  });
});
