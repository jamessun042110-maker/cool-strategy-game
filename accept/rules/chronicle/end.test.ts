/** The end: the last caption, those who come, thirty years without you, and the cloth turned over. */
import { describe, expect } from 'vitest';
import type { Code, EndScene, EndStage, Fact, PersonId, Picture, View } from '@holds/contracts';
import {
  codeIn, crowd, deeds, DORREM, endOf, HESSA, HOUSEHOLD, MIP, noon, OUTSIDE, proof, Reign, RIVAL, RIVER, HILLS, CAMP, shows, TESKE, wait, YEAR, YOU,
  type Holds, type Options,
} from './stage.ts';
import { month } from './month.ts';

const WORDS = 'IT HELD WHILE SOMEBODY WAS THERE.';
const ORDER: readonly EndStage[] = ['last-words', 'they-come', 'years-after', 'the-back'];
interface End { r: Reign; died: Fact; seen: View[]; last: EndScene; holds: ReadonlyMap<PersonId, Holds> }
/** Fourteen people inside and outside the house. */
const FOURTEEN: readonly PersonId[] = [TESKE, RIVER[2]!, HILLS[4]!, DORREM, RIVER[11]!, CAMP[5]!, HESSA, RIVER[18]!, HILLS[9]!,
  CAMP[8]!, 'p:nessit', RIVER[6]!, CAMP[3]!, 'p:bannet'];
/** Everybody but you. How the visitors are chosen is nowhere said, so in a whole reign everybody holds something. */
const EVERYBODY: readonly PersonId[] = [...new Set([...FOURTEEN, ...HOUSEHOLD, ...OUTSIDE])];
/** Three years of deeds, then your death, and everything after it. In the thirty years there is a loud deed every sixteen months, by those who are left. */
function play(mind: (i: number) => Holds, o: Options = {}): End {
  const r = new Reign({ watched: false, ...o }), holds = new Map(EVERYBODY.map((who, i): [PersonId, Holds] => [who, mind(i)]));
  for (let n = 0; n < 10; n++) r.plan(noon(12 + 100 * n), month(n), crowd(16));
  const bad = r.until(noon(30)).deed(deeds.lost('l:nearly-there', YOU, { seenBy: [YOU, ...EVERYBODY] })),
        good = r.deed(deeds.judged(DORREM, { seenBy: [YOU, ...EVERYBODY] }));
  for (const [who, what] of holds) r.holds(who, what, what === 'debt' ? good : bad, YOU, good);
  const died = r.until(noon(1100)).deed(deeds.died(YOU, 'illness', { seenBy: [...FOURTEEN, MIP] }));
  for (let n = 0; n < 22; n++) r.plan(noon(1700 + 480 * n), month(10 + n, RIVAL), crowd(16), { who: [MIP] });
  const seen = r.end(WORDS);
  return { r, died, seen, last: endOf(seen.at(-1)!)!, holds };
}
const once = <T>(make: () => T): (() => T) => { let x: { is: T } | undefined; return () => (x ??= { is: make() }).is; };
const mixed = once(() => play((i) => (i % 2 ? 'debt' : 'injury'))), hurt = once(() => play(() => 'injury')), glad = once(() => play(() => 'debt')),
      settled = once(() => play(() => 'repaired'));
/** The first or the last View of a stage. */
const shown = (seen: readonly View[], stage: EndStage, last = false): View => {
  const v = seen.filter((x) => endOf(x)?.stage === stage).at(last ? -1 : 0);
  if (!v) throw new Error(`The end went by without "${stage}".`);
  return v;
};
const stages = (seen: readonly View[]): (EndStage | undefined)[] => seen.map((v) => endOf(v)?.stage);

describe('the end begins', () => {
  // PLAN.md 2.11: "Unless a field kills you first". Losing your seat does not end anything.
  proof('when you die, in the second year too, and not when somebody else dies, a field is lost or your own town burns', () => {
    const r = new Reign().until(noon(300));
    for (const f of [deeds.died(TESKE, 'violence'), deeds.died('p:hill-1'), deeds.lost('l:high-cut'), deeds.burned('l:town', 'p:hill-2')]) r.deed(f, crowd(16));
    r.until(noon(400));
    expect(r.view.scene.kind).toBe('map');
    expect(r.mine.end).toBeNull();
    r.deed(deeds.died(YOU, 'battle', { where: 'l:nearly-there' }));
    expect(endOf(r.view)?.stage).toBe('last-words');
  });

  // PLAN.md 2.11, look-sound-words.md 8: four stages in this order.
  proof('with the last caption, and then come the people, the thirty years and the back, in this order and each of them once', () => {
    const seen = stages(mixed().seen);
    expect(seen.filter((x, i) => x !== seen[i - 1])).toEqual(ORDER);
    // land-and-rivals.md 18: one wait of thirty years, not of twenty and not of forty.
    const { r, seen: views } = mixed(), years = (r.now - views[seen.indexOf('years-after')]!.now) / YEAR;
    expect(years).toBeGreaterThan(29);
    expect(years).toBeLessThan(31.5);
  });
});

describe('the last caption', () => {
  // PLAN.md 2.11, look-sound-words.md 8: you write it, and it is sewn, perhaps with another "beside it".
  proof('is on the cloth in your own words, as long as there is a cloth', () => {
    const { seen } = mixed(), has = (v: View): boolean => v.hem.some((p) => p.caption.text.replace(/\s+/g, ' ').includes(WORDS));
    expect(has(seen[0]!)).toBe(false);
    expect(has(shown(seen, 'years-after'))).toBe(true);
    expect(has(seen.at(-1)!)).toBe(true);
  });
});

describe('they come', () => {
  // PLAN.md 2.11, SITUATIONS.md 8: six to nine, each with something for or against you. A refusal is an empty stool, so not all who were asked must have done something.
  proof('six to nine people are asked, each of them once, all of them alive when you die, and you are not among them', () => {
    const { r, died, last } = mixed(), { visitors } = r.mine.end!, { people } = r.s.slices.court;
    expect(EVERYBODY.filter((who) => people[who]!.dead !== null).length).toBeGreaterThan(0);
    expect(visitors.filter((who) => (people[who]!.dead ?? Infinity) < died.at)).toEqual([]);
    expect(visitors.length).toBeGreaterThanOrEqual(6);
    expect(visitors.length).toBeLessThanOrEqual(9);
    expect(new Set(visitors).size).toBe(visitors.length);
    expect(visitors).not.toContain(YOU);
    expect(last.did.length).toBeGreaterThan(0);
    expect(last.did.map((d) => d.who).filter((who) => !visitors.includes(who))).toEqual([]);
    expect(new Set(last.did.map((d) => d.who)).size).toBe(last.did.length);
  });

  // SITUATIONS.md 8 puts the six to nine under "Always". A short reign, in which nobody owes you anything yet, is no exception.
  proof('six to nine come also when you die on the third day, and nobody has anything for or against you', () => {
    const r = new Reign({ watched: false }).until(noon(2)), f = r.deed(deeds.judged(DORREM, { seenBy: [YOU, ...FOURTEEN] }));
    for (const who of FOURTEEN) r.holds(who, 'nothing', f);
    r.deed(deeds.died(YOU, 'violence'));
    r.thirtyYears();
    expect(r.mine.end!.visitors.length).toBeGreaterThanOrEqual(6);
    expect(r.mine.end!.visitors.length).toBeLessThanOrEqual(9);
  });

  // look-sound-words.md 8: "singly". screens.md 3: "one person at a time", with what they do in words and on the cloth.
  proof('one at a time: whoever did something to the cloth has stood there alone, and did it once', () => {
    const { seen, last } = mixed(), come = seen.map(endOf).filter((e) => e?.stage === 'they-come') as EndScene[];
    expect(come.filter((e) => e.who.length > 1)).toEqual([]);
    const alone = new Set(come.flatMap((e) => e.who.map((x) => x.id)));
    expect(last.did.length).toBeGreaterThan(0);
    expect(last.did.map((d) => d.who).filter((who) => !alone.has(who))).toEqual([]);
    for (const e of come) for (const d of e.did) expect(last.did).toContainEqual(d);
  });

  // PLAN.md 2.11: they come to you after your death, and nobody comes after their own.
  proof('nobody comes who has died, however much they held against you', () => {
    const r = new Reign({ watched: false }).until(noon(20)), f = r.deed(deeds.lost('l:nearly-there', YOU, { seenBy: [YOU, ...FOURTEEN] })),
          dead = FOURTEEN.filter((_, i) => i % 3 === 1);
    for (const who of FOURTEEN) r.holds(who, dead.includes(who) ? 'injury' : 'debt', f);
    for (const who of dead) r.deed(deeds.died(who, 'illness'));
    r.deed(deeds.died(YOU, 'battle'));
    r.thirtyYears();
    expect(r.mine.end!.visitors.length).toBeGreaterThanOrEqual(6);
    expect(r.mine.end!.visitors.filter((who) => dead.includes(who))).toEqual([]);
  });

  // PLAN.md 2.11, look-sound-words.md 8, SITUATIONS.md 8: one thing each, and it comes from the debts and injuries they carry. What is cut out is a town.
  proof('whoever owes you takes a needle and whoever you have hurt takes the scissors, and never the other way round', () => {
    const does = ({ last, holds }: End, what: Holds) => last.did.filter((d) => holds.get(d.who) === what);
    for (const e of [mixed(), hurt(), glad()]) {
      expect(does(e, 'injury').filter((d) => d.how === 'sewed' || d.how === 'mended')).toEqual([]);
      expect(does(e, 'debt').filter((d) => d.how === 'cut' || d.how === 'unpicked')).toEqual([]);
      for (const d of e.last.did.filter((x) => x.how === 'cut')) expect(Object.keys(e.r.s.slices.land.places), d.who).toContain(d.at);
    }
    expect(does(hurt(), 'injury').some((d) => d.how !== 'stood'), 'all whom you have hurt only stood there').toBe(true);
    expect(does(glad(), 'debt').some((d) => d.how !== 'stood'), 'all who owe you only stood there').toBe(true);
  });

  // PLAN.md 2.4 and 2.11: some injuries stay "until you make it good", and they decide "from what they really hold". The contracts on `Stance.injuries`: `repairedBy`.
  proof('nobody cuts or unpicks because of an injury that you have made good', () => {
    const { last } = settled();
    expect(last.did.length).toBeGreaterThan(0);
    expect(last.did.filter((d) => d.how === 'cut' || d.how === 'unpicked')).toEqual([]);
  });
});

describe('thirty years', () => {
  // land-and-rivals.md 18, time-and-trouble.md 2: a `wait` until thirty years later is your last act.
  proof('are one single wait, if you do not stop it', () => {
    const r = new Reign({ watched: false }).until(noon(20)), f = r.deed(deeds.lost('l:nearly-there', YOU, { seenBy: [YOU, ...FOURTEEN] }));
    for (const who of FOURTEEN) r.holds(who, 'injury', f);
    r.deed(deeds.died(YOU, 'battle'));
    r.thirtyYears();
    r.play(wait(r.now + 30 * YEAR));
    // They may have begun a little after the last visitor left.
    for (let n = 0; n < 5 && endOf(r.view)?.stage !== 'the-back'; n++) r.play(wait(r.now + 1440));
    expect(endOf(r.view)?.stage).toBe('the-back');
  });

  // look-sound-words.md 8: "six to eight pictures by the apprentice".
  proof('are six to eight pictures on the hem, and the child has sewn them', () => {
    const { r, died, seen } = mixed(), before = shown(seen, 'they-come', true), last = seen.at(-1)!, id = (p: Picture): string => `${p.at} ${p.caption.text}`;
    const old = new Set(before.hem.map(id)), more = last.hem.filter((p) => !old.has(id(p))), later = more.filter((p) => p.at > before.now);
    // Your death may be one of them, or a picture of its own that was still being sewn.
    expect([more.length, later.length].some((n) => n >= 6 && n <= 8), `${more.length} new ones, ${later.length} of what happened after you`).toBe(true);
    expect([...new Set(later.map((p) => p.sewnBy))]).toEqual([MIP]);
    for (const p of later) expect(r.log.facts.some((f) => f.at > died.at && shows(p, f)) || p.cast.length === 0, p.caption.text).toBe(true);
  });
});

describe('the cloth is turned over', () => {
  // screens.md 9 and 15, look-sound-words.md 8: "Codes appear on no other screen." PLAN.md 2.11: "what code each of them had."
  proof('and only then does a code stand anywhere, everybody\'s own beside the name of each who came', () => {
    const { r, seen, last } = mixed(), early = seen.filter((v) => endOf(v)!.stage !== 'the-back'), { people } = r.s.slices.court;
    expect(early.filter((v) => Object.keys(endOf(v)!.codes).length > 0 || endOf(v)!.nearest !== null)).toEqual([]);
    expect(early.map(codeIn).filter((x) => x !== null)).toEqual([]);
    expect(last.did.length).toBeGreaterThan(0);
    for (const { who } of last.did) expect(last.codes[who], who).toBe(people[who]!.code);
    for (const [who, code] of Object.entries(last.codes) as [PersonId, Code][]) expect(code, who).toBe(people[who]?.code);
  });

  // people.md 16: `nearestCode` on the pictures of everybody who came. A code of the stage's own shows where the answer went.
  proof('and you read which code you came nearest to, as Mind finds it in what they saw', () => {
    let asked = 0;
    const { seen, last } = play((i) => (i % 2 ? 'debt' : 'injury'),
      { mind: { nearestCode: (pictures) => { asked = pictures.length; return 'NTS-HCND'; } }, coded: () => 'SEE-CNHD' });
    expect(last.nearest).toBe('NTS-HCND');
    expect(asked).toBeGreaterThan(0);
    expect(seen.slice(0, -1).filter((v) => endOf(v)!.stage !== 'the-back' && endOf(v)!.nearest !== null)).toEqual([]);
  });
});
