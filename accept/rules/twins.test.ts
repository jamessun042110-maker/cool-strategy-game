/** Twin runs measure whether choices matter. A tool that finds differences everywhere would say yes to anything, so most of this is about finding none. */
import { describe, expect, it } from 'vitest';
import type { Act, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { apart, campaign, family, held, houseOf, playerCalled, twins, world, wouldComeAgain, type Reign } from '@holds/robots';
import { copy, diceOf, same, whole } from '@holds/whole';

const k = whole(content);
const reign = async (id: string, days: number): Promise<Reign> => campaign(k, { world: world(5), who: await playerCalled(id), days });
/** Each act with the world as it stood before it. */
function walk(r: Reign, each: (s: State, act: Act, rest: { act: Act; at: number }[], nth: number) => void): void {
  let s = k.begin(r.world.seed, r.world.setup);
  const begun = r.acts.map((act, i) => ({ act, at: r.at[i]! }));
  r.acts.forEach((act, nth) => { each(s, act, begun.slice(nth + 1), nth); s = k.play(s, copy(act)).state; });
}

describe('twin runs', () => {
  it.each(['sends-the-best', 'attacks-the-weakest', 'every-free-act', 'monkey'])('find no difference where %s does the same, or says the same in other words', async (id) => {
    // Five acts are looked at, and forty-five days after each. Somebody who acts every day has shown five in the first two weeks.
    const r = await reign(id, id === 'every-free-act' || id === 'monkey' ? 60 : 120), found: string[] = [];
    let looked = 0;
    walk(r, (s, act, rest, nth) => {
      // Going on with an interrupted act in other words is another act.
      if (act.verb === 'wait' || looked === 5 || nth % 3 !== 0 || r.acts.slice(Math.max(0, nth - 9), nth).some((x) => same(x, act))) return;
      looked++;
      for (const now of [act, { ...act, words: 'Other words' }]) found.push(...apart(k, s, act, now, rest, 45).seen);
    });
    expect(looked).toBeGreaterThan(2);
    expect(found).toEqual([]);
  }, 30_000);

  it('see that a march was called off, also in what neither act has named', async () => {
    const r = await reign('attacks-the-weakest', 200), marches: number[] = [];
    walk(r, (s, act, rest) => { if (act.verb === 'go' && act.say?.aim === 'take') marches.push(apart(k, s, act, null, rest, 60).seen.length); });
    expect(marches.length).toBeGreaterThan(0);
    expect(Math.max(...marches)).toBeGreaterThan(3);
  }, 30_000);

  it('are the same every time, and each names one act that was really played', async () => {
    const r = await reign('sends-the-best', 360), once = twins(k, r, 9, diceOf(1)), again = twins(k, r, 9, diceOf(1));
    expect(once.length).toBeGreaterThan(5);
    expect(again).toEqual(once);
    for (const x of once) { expect(x.was).toEqual(r.acts[x.nth]); expect(x.seen).toEqual(expect.arrayContaining(x.further)); expect(x.was).not.toEqual(x.now); }
  }, 30_000);
});

describe('the score', () => {
  const s = k.begin(3, world(3).setup), me = s.slices.court.leader, mine = Object.values(s.slices.rivals.powers).find((p) => p.head === me)!;
  it('counts the households of the house, of whoever serves it, and of the family', () => {
    const x = copy(s), places = Object.values(x.slices.land.places), own = places.filter((p) => p.answersTo === mine.id), other = places.find((p) => p.answersTo !== mine.id)!;
    expect(held(x)).toMatchObject({ places: own.length, households: own.reduce((n, p) => n + p.households, 0) });
    x.slices.rivals.powers['w:cousin'] = { ...copy(mine), id: 'w:cousin', head: 'p:cousin', under: null, sewn: undefined } as unknown as typeof mine;
    other.answersTo = 'w:cousin';
    expect(houseOf(x).has('w:cousin')).toBe(false);
    x.slices.court.people[me]!.kin.push({ who: 'p:cousin', as: 'sibling' });
    expect(family(x).has('p:cousin')).toBe(true);
    expect(held(x).households).toBe(held(s).households + other.households);
    x.slices.court.people[me]!.kin.pop();
    x.slices.rivals.powers['w:cousin']!.under = mine.id;
    expect(held(x).places).toBe(own.length + 1);
  });
  it('counts who would come again: something is owed, and nothing is left unrepaired', () => {
    const x = copy(s), who = Object.values(x.slices.court.people).filter((p) => p.id !== me && p.dead === null).map((p) => p.id), before = wouldComeAgain(x);
    const stance = { about: me, sentence: { line: 'x', from: [] }, owes: [{ fact: 'f:1' as const, size: 2 as const }], injuries: [], seenDoneToOthers: [], picture: { far: {}, near: {} }, pleased: {} };
    x.slices.mind.stances[who[0]!] = [stance] as unknown as State['slices']['mind']['stances'][`p:${string}`];
    expect(wouldComeAgain(x)).toBe(before + 1);
    x.slices.mind.stances[who[0]!]![0]!.injuries.push({ fact: 'f:2', repairedBy: null });
    expect(wouldComeAgain(x)).toBe(before);
    x.slices.mind.stances[who[0]!]![0]!.injuries[0]!.repairedBy = 'f:3';
    expect(wouldComeAgain(x)).toBe(before + 1);
  });
});
