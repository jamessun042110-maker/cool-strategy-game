/** The stage itself, without the package. The toy stands in for Rivals, so these always run, and say whether a proof that fails can be believed. */
import { describe, expect, it } from 'vitest';
import type { Make } from '@holds/contracts';
import {
  attacks, blows, causes, DAY, dies, happens, event, holderNow, isHarm, once, rulerAt, RULED, seat, Stage, tell, townsOf, voiceOf, WANTS, wills, YOU,
} from './stage.ts';
import { toy } from './toy.ts';

const lived = once((seed: number) => new Stage({ seed, rivals: toy }).until(75));
/**
 * The toy with bad habits: it looks through your eyes, asks War for the truth and knows what is locked in your store. If told to, it reaches into the slice of
 * Land too.
 */
const cheat = (reaches: boolean): Make<'rivals'> => (kit) => {
  const { system } = toy(kit);
  return { system: { ...system, due(d, c) {
    c.view(YOU);
    c.ask.war.strength('l:saltby', c.s);
    if (reaches) c.s.slices.land.places['l:saltby']!.households = 1;
    const out = system.due(d, c), secret = c.s.about['l:two-ovens']!.at(-1)!;
    for (const a of out.acts) a.cause = [secret];
    return out;
  } } };
};

describe('the country', () => {
  it('has sixteen places, five rulers at their seats, families, and an old wrong for each of them', () => {
    const { s } = new Stage({ rivals: toy }), { land, rivals, court, mind } = s.slices;
    expect(Object.keys(land.places)).toHaveLength(16);
    for (const w of RULED) {
      const head = rulerAt(w), [wish] = WANTS[w]!;
      expect(rivals.powers[w]).toMatchObject({ head, seat: seat(w) });
      expect(holderNow(new Stage({ rivals: toy }), seat(w))).toBe(head);
      expect(court.people[head]!.kin.map((k) => k.as).sort()).toEqual(['child', 'child', 'sibling']);
      expect(mind.cards[head]!.want).toMatchObject({ that: 'gets', what: wish });
      expect(land.places[wish]!.answersTo).not.toBe(w);
      expect(Object.values(s.facts).some((f) => f?.kind === 'place.left' && f.where === wish && f.by === head), `${head} never lost ${wish}`).toBe(true);
    }
    expect(townsOf({ seed: 1 })).not.toEqual(townsOf({ seed: 2 }));
  });

  it('shows a ruler what they were told, with the name of the teller, while something else is true', () => {
    const w = 'w:kettle', x = new Stage({ rivals: toy, change: (s) => { s.slices.land.places['l:oxen']!.households = 5000; } }),
      look = () => x.k.view(x.s, rulerAt(w)).places.find((p) => p.id === 'l:oxen')!;
    expect(look().households?.value).toBeLessThan(400);
    tell(x.s, w, 'l:oxen', { whose: 'w:harrow', holder: 'p:steward', from: 'p:voice-kettle' });
    expect(look().whose).toMatchObject({ value: 'w:harrow', saidBy: 'p:voice-kettle', how: 'told' });
    expect(look().holder?.value).toBe('p:steward');
    expect(x.s.slices.land.places['l:oxen']!.answersTo).toBeNull();
  });
});

describe('time on the stage', () => {
  it('lets things happen on their day, and whoever is there hears of them', () => {
    const x = new Stage({ seed: 2, rivals: toy });
    dies(x.s, 5, rulerAt('w:kettle'));
    happens(x.s, 6, event('raid.done', { where: seat('w:harrow'), data: { of: 'w:kettle', took: { grain: 5 } }, seenBy: [rulerAt('w:harrow')] }));
    x.until(4);
    expect(x.facts('person.died')).toEqual([]);
    x.until(8);
    expect(x.facts('person.died', 'raid.done').map((f) => Math.floor(f.at / DAY))).toEqual([5, 6]);
    expect(x.s.slices.court.people[rulerAt('w:kettle')]!.dead).not.toBeNull();
    expect(x.known.has(`${voiceOf(seat('w:kettle'))} ${x.facts('person.died')[0]!.id}`)).toBe(true);
    expect(x.known.has(`${rulerAt('w:harrow')} ${x.facts('raid.done')[0]!.id}`)).toBe(true);
  });

  it('goes on when your reign is over', () => {
    const x = new Stage({ seed: 2, rivals: toy });
    dies(x.s, 2, YOU);
    expect(x.until(9).s.slices.chronicle.end).not.toBeNull();
    expect(x.day).toBe(9);
  });

  it('is the same for a world and its twin, until something is changed in one of them', () => {
    const x = new Stage({ seed: 1, rivals: toy }).until(10), twin = x.twin().until(40), other = x.twin((s) => dies(s, 12, rulerAt('w:ferrow'))).until(40);
    x.until(40);
    expect(twin.k.hash(twin.s)).toBe(x.k.hash(x.s));
    expect(other.k.hash(other.s)).not.toBe(x.k.hash(x.s));
  });

  it('opens the whole game with the same spy in it', () => {
    const x = new Stage({ seed: 1, rivals: toy, game: true }).until(20);
    expect(x.day).toBe(20);
    expect(x.moves.some((m) => m.saw.length > 0)).toBe(true);
  });
});

describe('the spy', () => {
  it('writes down plans, orders and eyes, and finds the blow and what led to it', () => {
    const x = lived(1), [b] = blows(x), { a, m } = attacks(x)[0]!;
    expect(isHarm(a)).toBe(true);
    expect(m.unheard).toEqual([]);
    expect(m.asked.length + x.moves.flatMap((y) => y.asked).length).toBeGreaterThan(0);
    expect(x.moves.flatMap((y) => y.saw).every((p) => x.rulers.has(p))).toBe(true);
    expect(wills(x, b!.by).some((y) => y.aim === 'take' && y.about === b!.where)).toBe(true);
    expect(causes(x, b!.from).some((f) => f.kind === 'order.given' && f.by === rulerAt(b!.by))).toBe(true);
    expect(x.turns(b!.by).length).toBeGreaterThan(0);
  });

  it('catches a ruler who looks through your eyes, asks for the truth, or knows what nobody has told them', () => {
    const x = new Stage({ seed: 1, rivals: cheat(false) });
    happens(x.s, 1, event('store.short', { where: 'l:two-ovens', data: { sacks: 9 } }));
    x.until(75);
    expect(x.moves.flatMap((m) => m.saw)).toContain(YOU);
    expect(x.moves.flatMap((m) => m.asked).map((a) => a.what)).toContain('war.strength');
    expect(x.moves.flatMap((m) => m.unheard).length).toBeGreaterThan(0);
  });

  it('stops a ruler who changes what belongs to somebody else', () => {
    expect(() => new Stage({ seed: 1, rivals: cheat(true), watched: true }).until(20)).toThrow(/rivals/i);
    expect(new Stage({ seed: 1, rivals: toy, watched: true }).until(10).day).toBe(10);
  });
});
