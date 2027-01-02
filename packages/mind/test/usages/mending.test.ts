/** The two customs that mend what nothing else mends: content/world/customs.md, Mind, `decide`. */
import { describe, expect, it } from 'vitest';
import type { Act, PersonId } from '@holds/contracts';
import { DAY, goal, YOU } from '../world.ts';
import { ANN, BO, FERRY, guard, HOUR, Village } from './village.ts';

describe('the dead in court', () => {
  const VOICE: PersonId = 'p:voice', CY: PersonId = 'p:cy';
  const place = (): Village => {
    const w = new Village('dead-in-court');
    w.place(FERRY, { holder: YOU, voice: VOICE, stock: { grain: 900, silver: 300, hands: 50 } });
    for (const x of [ANN, BO, VOICE, CY]) w.lives(x);
    w.now = 250 * DAY + 11 * HOUR;
    w.begin();
    return w;
  };
  const judges = (w: Village): Act[] => w.acts.filter((a) => a.verb === 'judge');
  /** Court makes this fact when somebody judges aloud. */
  const speaks = (w: Village, a: Act): string => { w.now = 269 * DAY + 10 * HOUR; return w.tell(w.does('judge', a.to, { ...a }, 'judged')).id; };
  it('sends word a week before, and hears the charge on the last day of the ninth month', () => {
    const w = place(), deed = w.hurts(ANN, YOU, 3);
    w.pass(12);
    const [asks] = w.acts.filter((a) => a.verb === 'ask');
    expect(asks).toMatchObject({ by: ANN, to: [YOU], about: deed.id, want: [{ that: 'comes', who: YOU, what: FERRY }], until: 269 * DAY + 10 * HOUR });
    expect(w.signs('custom.dead-in-court.told')).toHaveLength(1);
    expect(judges(w)).toEqual([]);
    w.pass(8);
    expect(judges(w)).toHaveLength(1);
    expect(judges(w)[0]).toMatchObject({ by: VOICE, to: [YOU], about: deed.id });
    expect(judges(w)[0]!.before).toEqual([ANN, BO, CY]);
  });
  it('is mended for all who were there once you have done what was decided', () => {
    const w = place(), deed = w.hurts(ANN, YOU, 3);
    w.s.slices.mind.stances[BO] = [{ ...w.s.slices.mind.stances[ANN]![0]! }];
    w.pass(20);
    const [a] = judges(w), want = a!.want[0]!;
    speaks(w, a!);
    expect(w.wounds(ANN)).toContain(deed.id);
    w.now += 5 * DAY;
    const half = w.does('share', [ANN], { give: [{ ...want, n: (want.n ?? 1) - 1 }] }, 'shared');
    if (want.n) { for (const x of [ANN, BO]) w.news(x, half); expect(w.wounds(ANN), 'less than was decided is not enough').toContain(deed.id); }
    const paid = w.does('share', [ANN], { give: [want] }, 'shared');
    for (const x of [ANN, BO]) w.news(x, paid);
    expect(w.wounds(ANN)).not.toContain(deed.id);
    expect(w.wounds(BO)).not.toContain(deed.id);
  });
  it('is broken by staying away, and that counts one more', () => {
    const w = place(), deed = w.hurts(ANN, YOU, 3);
    w.body(YOU, 'l:hill');
    w.pass(20);
    expect(judges(w)).toEqual([]);
    expect(w.signs('custom.dead-in-court.broken')).toHaveLength(1);
    w.body(YOU);
    const reasons = w.asks(ANN, guard).because.map((r) => r.line);
    expect(reasons).toContain('custom.dead-in-court.broken');
    expect(w.wounds(ANN)).toContain(deed.id);
  });
  it('charges the leader once a year, and others beside', () => {
    const w = place();
    w.hurts(ANN, YOU, 3);
    w.hurts(BO, YOU, 2);
    w.pass(20);
    expect(judges(w)).toHaveLength(1);
  });
  it('lets somebody of their own answer for the dead', () => {
    const w = place(), deed = w.hurts(ANN, BO, 3);
    w.s.slices.court.people[BO]!.dead = w.now;
    w.s.slices.court.people[CY]!.kin = [{ who: BO, as: 'parent' }];
    w.pass(20);
    expect(judges(w)).toHaveLength(1);
    expect(judges(w)[0]).toMatchObject({ by: VOICE, to: [CY], about: deed.id });
    speaks(w, judges(w)[0]!);
    expect(w.wounds(ANN, BO)).toEqual([]);
  });
  it('lets you bring your own worst deed yourself', () => {
    const w = place(), deed = w.hurts(ANN, YOU, 3);
    w.s.slices.court.people[ANN]!.home = 'l:hill';
    w.now = 269 * DAY + 9 * HOUR;
    w.tell(w.does('tell', [VOICE], { about: deed.id, before: [ANN, BO, CY] }));
    expect(judges(w)).toHaveLength(1);
    expect(judges(w)[0]).toMatchObject({ by: VOICE, to: [YOU], about: deed.id });
  });
});

describe('a day in the door', () => {
  const DOOR = 'l:ferry/door' as const;
  const hurt = (): Village => { const w = new Village('day-in-the-door'); w.lives(ANN); w.lives(BO); w.hurts(ANN, YOU, 1); w.hurts(ANN, YOU, 3); w.now = 20 * DAY; return w; };
  /** You keep a watch open there, and everybody who passes sees it. */
  const watch = (w: Village, hour: number, about: PersonId | null = ANN): void => {
    w.now = Math.floor(w.now / DAY) * DAY + hour * HOUR;
    w.body(YOU, DOOR);
    w.tell(w.fact('waited', null, { act: w.act('see', [], { at: DOOR, about }), seenBy: [YOU, ANN, BO] }));
  };
  const until = (w: Village, hour: number): void => { w.pass(0); const to = Math.floor(w.now / DAY) * DAY + hour * HOUR; while (w.now < to) { w.pass(1); w.now = to; } };
  it('mends the heaviest thing between you, once', () => {
    const w = hurt(), before = w.wounds(ANN);
    for (const h of [6, 10, 14]) watch(w, h);
    until(w, 18);
    expect(w.wounds(ANN)).toHaveLength(before.length - 1);
    expect(w.made).toEqual([]);
    w.hurts(ANN, YOU, 3);
    const now = w.wounds(ANN);
    w.now += DAY;
    for (const h of [6, 10, 14]) watch(w, h);
    until(w, 18);
    expect(w.wounds(ANN)).toEqual(now);
  });
  it('is broken by leaving before dusk', () => {
    const w = hurt(), before = w.wounds(ANN);
    for (const h of [6, 10]) watch(w, h);
    w.body(YOU);
    until(w, 18);
    expect(w.signs('custom.day-in-the-door.broken')).toHaveLength(1);
    expect(w.wounds(ANN)).toEqual(expect.arrayContaining(before));
  });
  it('does not count if you spoke, came with men, or came late', () => {
    for (const spoil of [
      (w: Village) => { watch(w, 6); watch(w, 10); w.now += HOUR; w.tell(w.does('ask', [BO], { about: FERRY }, 'asked')); watch(w, 14); },
      (w: Village) => { w.band('b:guard', YOU, 40); for (const h of [6, 10, 14]) watch(w, h); },
      (w: Village) => { for (const h of [10, 14]) watch(w, h); },
    ]) {
      const w = hurt(), before = w.wounds(ANN);
      spoil(w);
      until(w, 18);
      expect(w.wounds(ANN)).toEqual(before);
      expect(w.made).toEqual([]);
    }
  });
  it('finds whose door it is if nobody was named', () => {
    const w = hurt(), before = w.wounds(ANN).length;
    for (const h of [6, 10, 14]) watch(w, h, null);
    until(w, 18);
    expect(w.wounds(ANN)).toHaveLength(before - 1);
  });
  it('is said by whoever refuses you for it, the first time', () => {
    const w = hurt();
    Object.assign(w.s.slices.mind.cards[ANN]!, { fear: goal('is-asked', ANN), elsewhere: ['w:other'] });
    w.now += 11 * HOUR;
    const lines = [0, 1].map(() => { w.now += DAY; return w.asks(ANN, guard).because.map((r) => r.line); });
    expect(lines[0]).toContain('custom.day-in-the-door.told');
    expect(lines[1]).not.toContain('custom.day-in-the-door.told');
  });
});
