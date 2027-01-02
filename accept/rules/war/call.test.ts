/** The call: who answers it, with how many, who stands on the field on the day, and how a war ends that nobody has fought. */
import { describe, expect } from 'vitest';
import type { PersonId, PlaceId, Scene } from '@holds/contracts';
import { ACRE, DAY, type Does, FORD, HOME, KITCHEN, made, MARSH, morning, type Options, origin, OURS, proof, Reign, YOU } from './stage.ts';

const PELL: PersonId = 'p:holder-thin-acre', SIVRA: PersonId = 'p:holder-cold-kitchen', DORRIM: PersonId = 'p:holder-long-marsh', ALL = [PELL, SIVRA, DORRIM];
const HOUSES: Record<PersonId, PlaceId> = { [PELL]: ACRE, [SIVRA]: KITCHEN, [DORRIM]: MARSH };
/** Three towns answer to you, each a day from your seat, with 210, 260 and 340 hands. */
const three = (o: Options = {}): Reign => { const r = new Reign(o); return r.place(KITCHEN, { answersTo: OURS }).place(MARSH, { answersTo: OURS }); };
const says = (...does: Does[]): Options => ({ says: Object.fromEntries(ALL.map((p, i) => [p, does[i]!])) });
/** What War holds to be the truth about who said what. Nothing written down is the same as nothing said. */
const answers = (r: Reign): string[] => { const call = r.war.calls.find((x) => x.by === YOU); return ALL.map((p) => call?.answers[p] ?? 'silent'); };
const levy = (r: Reign, p: PersonId): number => Object.values(r.war.bands).filter((b) => b.from === HOUSES[p]).reduce((n, b) => n + b.men, 0);
/** The most men who were ever under arms from each of the three, until the day after the muster. */
const most = (r: Reign, days: number): number[] => {
  const best = [0, 0, 0];
  for (let i = 0; i < days; i++) { ALL.forEach((p, x) => { best[x] = Math.max(best[x]!, levy(r, p)); }); r.until(morning(Math.floor(r.now / DAY) + 1)); }
  return best;
};

describe('a call', () => {
  // PLAN.md 2.7: people answer a call, and each for what they think of it. War.md 3, the first table.
  proof('is answered by each of them in their own way: in full, short, with an excuse, or not at all', () => {
    const said = (...does: Does[]): string[] => { const r = three(says(...does)); r.until(morning(1)); r.call(ALL, FORD); r.until(morning(6)); return answers(r); };
    expect(said('as-you-would', 'says-yes-does-little', 'refuses')).toEqual(['full', 'short', 'excuse']);
    expect(said('own-way', 'stalls', 'leaves')).toEqual(['full', 'silent', 'silent']);
  });

  // War.md 3, the last column: one hand in three, one in two for those who want it or are afraid, one in six from those who only write that they come.
  proof('brings a third of the hands, half where somebody wants it themselves, and a sixth where they only say so', () => {
    const r = three({ says: { [PELL]: ['as-you-would', 'want'], [SIVRA]: 'as-you-would', [DORRIM]: 'says-yes-does-little' } });
    r.until(morning(1));
    r.call(ALL, FORD);
    const found = most(r, 14);
    [105, 86, 56].forEach((n, i) => { expect(Math.abs(found[i]! - n), `${ALL[i]} brought ${found[i]}, and ${n} were to come`).toBeLessThanOrEqual(1); });
  });

  // War.md 3: the margins set the best answer possible, and the poorer of the two counts. Land-and-rivals.md 6: a place that wavers comes short.
  proof('is never answered better than the town stands to you, whatever its holder says', () => {
    const margin = (holder: number, voice: number) => ({ holder, voice }), margins: Partial<Record<PlaceId, { holder: number; voice: number }>> =
      { [ACRE]: margin(1, 0), [KITCHEN]: margin(2, -1), [MARSH]: margin(2, 2) };
    const r = three({ ...says('as-you-would', 'as-you-would', 'refuses'), land: { margins: (at) => margins[at] ?? { holder: 1, voice: 1 } } });
    r.until(morning(1));
    r.call(ALL, FORD);
    r.until(morning(6));
    expect(answers(r)).toEqual(['short', 'excuse', 'excuse']);
  });
});

describe('the muster', () => {
  // War.md 3: whoever has not come is named, and everybody there sees the same. The scene stands in the contract.
  proof('shows the standards that came and names those that did not, and all who came can count', () => {
    const r = three(says('as-you-would', 'refuses', 'as-you-would'));
    r.until(morning(1));
    const facts = r.call(ALL, FORD);
    let scene: Extract<Scene, { kind: 'muster' }> | null = null;
    const all = (): boolean => [PELL, DORRIM].every((p) => scene?.came.some((x) => x.standard === p));
    while (r.now < morning(20) && !all()) { const s = r.view.scene; if (s.kind === 'muster') scene = s; facts.push(...r.wait(r.now + 120)); }
    expect(scene, 'a day on which you stand before your men').not.toBeNull();
    expect(scene!.came.map((x) => x.standard)).toEqual(expect.arrayContaining([PELL, DORRIM]));
    expect(scene!.missing).toEqual([SIVRA]);
    for (const { men } of scene!.came) if (men.how === 'guessed') expect(men.value % 50).toBe(0);
    // The count may be taken as soon as you stand there, or when the last of them is in.
    const [mustered] = made([...facts, ...r.days(3)], 'mustered');
    expect(mustered?.seenBy).toEqual(expect.arrayContaining([PELL, DORRIM]));
    expect(mustered?.seenBy).not.toContain(SIVRA);
  });

  // War.md 3, and land-and-rivals.md 7: whoever came last time and is not asked again thinks their part about it.
  // By the tenth month everybody is back from the cut, and that war is over.
  proof('hurts whoever came last time and was not asked again', () => {
    const r = three(says('as-you-would', 'as-you-would', 'refuses'));
    r.until(morning(1));
    r.call(ALL, FORD);
    r.until(morning(290));
    const left = made([...r.call([PELL], FORD), ...r.days(20)], 'call.not-asked'), names = left.flatMap((f) => [...f.who, ...f.seenBy]);
    expect(names).toContain(SIVRA);
    expect(left.flatMap((f) => f.who)).not.toContain(DORRIM);
  });
});

describe('the end of a war', () => {
  // War.md 13: when no host has marched for ninety days, it is over. War.md 1: the end leads back to the call.
  // Your own town may stand under arms until the cut on day 180, so it takes until the tenth month to be sure.
  proof('comes by itself when nobody has followed the call', () => {
    const r = three(says('refuses', 'refuses', 'stalls'));
    r.until(morning(1));
    const facts = [...r.call(ALL, FORD), ...r.until(morning(290))], over = made(facts, 'war.over');
    expect(over).toHaveLength(1);
    expect(['gone-home', 'nobody-marched']).toContain(over[0]!.data.how);
    expect(origin(r.s, over[0]!, 'war.called')?.by).toBe(YOU);
  });

  // War.md 4: they go home for the cut, on the first day of the seventh month, less the days home. The guard has no harvest.
  proof('is the harvest for everybody who has a field at home, and not for the paid guard', () => {
    const r = three(says('as-you-would', 'as-you-would', 'as-you-would')), guard = r.guard(OURS).men;
    r.place(HOME, { stock: { grain: 5000, silver: 2000, hands: 420 } }).until(morning(150));
    r.call(ALL, FORD, 10);
    r.until(morning(163));
    const called = Object.values(r.war.bands).filter((b) => b.of === OURS && b.from && ALL.some((p) => HOUSES[p] === b.from));
    expect(called.length).toBeGreaterThanOrEqual(3);
    for (const b of called) { expect(b.homeBy, `${b.id} may be kept for ever`).toBeLessThan(morning(180)); r.war.bands[b.id]!.food += 60 * b.men; }
    r.until(morning(182));
    for (const { id, from } of called) { const b = r.war.bands[id]; expect(b === undefined || b.at === from, `${id} is still under arms on the second day of the cut`).toBe(true); }
    expect(r.guard(OURS).men).toBe(guard);
  });
});
