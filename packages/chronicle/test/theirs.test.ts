import { describe, expect, it } from 'vitest';
import type { Fact, Heard, PersonId, Stance } from '@holds/contracts';
import { byNames } from '../src/bynames.ts';
import { captions, hash } from '../src/caption.ts';
import { theirCloth, theirsOf } from '../src/theirs.ts';
import { act, AWAY, bench, comes, content, DAY, grain, HOME, YOU, type Bench } from './bench.ts';

const HEAD: PersonId = 'p:head-grey-stairs', [KIT, MARSH] = AWAY as [PersonId, PersonId];
const words = captions(content.lines), their = theirCloth(words, byNames(content.lines, words));
const cloth = (b: Bench) => (): void => their.midwinter(b.c);
const hears = (b: Bench, who: PersonId, f: Fact, more: Partial<Heard> = {}): void => their.hears(who, b.hears(who, f, more), b.c);
const met = (b: Bench, who: PersonId) => b.fact('met', null, { by: YOU, who: [who], act: act('see', YOU, [who], { venue: 'table' }) });
/** A promise to come that was not kept. */
function late(b: Bench, to: PersonId) {
  const v = b.vow(act('promise', YOU, [to], { give: [comes(YOU, HOME)] }), { state: 'broken' });
  return b.fact('vow.broken', { vow: v.id }, { by: YOU, who: [to] });
}

describe("a rival's cloth of the same years", () => {
  it('is begun by the one who has heard most of the leader, and holds only what they have heard', () => {
    const b = bench(), sew = cloth(b), known = late(b, HEAD);
    met(b, KIT);
    sew();
    expect(theirsOf(b.s), 'nobody has heard anything').toBeUndefined();
    hears(b, HEAD, known);
    sew();
    expect(theirsOf(b.s)).toMatchObject({ of: HEAD, pictures: [{ shows: 'arriving-late', cast: [YOU, HEAD], behind: [known.id], finished: true }] });
    sew();
    expect(theirsOf(b.s)!.pictures, 'nothing is sewn twice').toHaveLength(1);
    expect(b.mine.pictures, "the leader's own cloth is another one").toHaveLength(0);
  });
  it('sews one or two each midwinter, first what was done to them, in the order in which it happened', () => {
    const b = bench(), sew = cloth(b);
    for (const f of [met(b, KIT), met(b, MARSH), late(b, HEAD)]) { hears(b, HEAD, f); f.at = b.later(1); }
    sew();
    const { pictures } = theirsOf(b.s)!;
    expect(pictures.map((p) => p.shows)).toEqual(['arriving-late']);
    b.later(300);
    const oath = b.vow(act('swear', YOU, [HEAD]), { kind: 'oath' });
    for (const f of [late(b, HEAD), b.fact('vow.made', { vow: oath.id }, { by: YOU, who: [HEAD] }), b.fact('person.married', null, { by: YOU, who: [HEAD] }), met(b, KIT)]) { hears(b, HEAD, f); f.at = b.later(1); }
    sew();
    expect(pictures.slice(1).map((p) => p.shows)).toEqual(['oath', 'marriage']);
  });
  it('knows the leader by the name their people have for them, small if they were hurt, and never as the warden', () => {
    const b = bench(), sew = cloth(b), { people } = b.s.slices.court.people[HEAD]!, line = content.lines.find((l) => l.key === 'byname.vow-broken' && l.slots.length === 0)!, f = late(b, KIT);
    b.s.slices.mind.stances[HEAD] = [{ about: YOU, sentence: { line: 'sentence.none', from: [] }, owes: [], injuries: [{ fact: f.id, repairedBy: null }], seenDoneToOthers: [], picture: { far: {}, near: {} }, pleased: {} } as unknown as Stance];
    b.mine.byNames.push({ who: YOU, people, line: `${line.key}#${hash(line.text).toString(36)}`, from: f.id, told: 9 });
    const names = new Set<string>();
    for (let i = 0; i < 40; i++) {
      delete (b.mine as { theirs?: unknown }).theirs;
      b.c.dice = bench(i).c.dice;
      hears(b, HEAD, f);
      sew();
      const [p] = theirsOf(b.s)!.pictures;
      expect(p!.sizes).toEqual([6, 10]);
      expect(p!.said!.who, 'somebody of their house').toBe(p!.sewnBy);
      if (p!.said!.slots.a) names.add(p!.said!.slots.a);
    }
    expect([...names]).toEqual([line.text]);
  });
  it('goes on with whoever has their place, and rests if nobody has', () => {
    const b = bench(), sew = cloth(b), { powers } = b.s.slices.rivals, w = Object.values(powers).find((x) => x.head === HEAD)!, next: PersonId = 'p:captain-grey-stairs';
    hears(b, HEAD, late(b, HEAD));
    sew();
    b.s.slices.court.people[HEAD]!.dead = b.later(10);
    const again = late(b, next);
    w.head = null;
    hears(b, next, again);
    sew();
    expect(theirsOf(b.s)!.pictures).toHaveLength(1);
    w.head = next;
    b.s.slices.court.people[next]!.home = 'l:thin-acre';
    hears(b, next, again);
    sew();
    expect(theirsOf(b.s)).toMatchObject({ of: next });
    expect(theirsOf(b.s)!.pictures).toHaveLength(2);
    expect(b.s.slices.time.now).toBeGreaterThan(9 * DAY);
  });
  it('remembers what arrived in spring, however much was heard after it, and what arrives late', () => {
    const b = bench(), sew = cloth(b), spring = late(b, HEAD);
    hears(b, HEAD, spring);
    for (let i = 0; i < 200; i++) { b.later(1); hears(b, HEAD, met(b, i % 2 ? KIT : MARSH)); }
    b.s.slices.court.heard[HEAD] = [];
    sew();
    expect(theirsOf(b.s)!.pictures.map((p) => p.behind[0])).toEqual([spring.id]);
    const before = late(b, HEAD);
    b.later(1);
    sew();
    b.later(20);
    hears(b, HEAD, before);
    b.later(340);
    sew();
    expect(theirsOf(b.s)!.pictures.at(-1)!.behind[0], 'it happened before the last midwinter').toBe(before.id);
  });
  it('holds what was done in the name of the power, and of one event the side that concerns them', () => {
    const b = bench(), sew = cloth(b), { powers } = b.s.slices.rivals, theirs = Object.values(powers).find((x) => x.head === HEAD)!.id, own = Object.values(powers).find((x) => x.head === YOU)!.id;
    const to = b.fact('vow.broken', { vow: b.vow(act('promise', YOU, [KIT], { give: [comes(YOU, HOME)] })).id }, { by: YOU, who: [KIT] });
    hears(b, HEAD, late(b, HEAD));
    hears(b, HEAD, to);
    sew();
    expect(theirsOf(b.s)!.pictures.map((p) => p.cast)).toEqual([[YOU, HEAD]]);
    b.later(5);
    hears(b, HEAD, b.fact('place.left', { from: theirs, to: own } as never, { by: KIT, who: [KIT], where: 'l:cold-kitchen' }));
    sew();
    expect(theirsOf(b.s)!.pictures.at(-1)).toMatchObject({ shows: 'town-leaving', cast: [KIT, HEAD] });
  });
  it('tells a death as they have heard of it', () => {
    const b = bench(), sew = cloth(b), f = b.fact('person.died', { of: 'violence', old: false } as never, { by: YOU, who: [KIT] });
    hears(b, HEAD, f, { as: { of: 'fever', old: false } as never, how: 'told' });
    sew();
    expect(theirsOf(b.s)!.pictures[0]!.said!.key).not.toMatch(/violence/);
    expect(b.s.slices.chronicle).toHaveProperty('ears', {});
  });
  it('tires of the same thing, and leaves a year empty rather than sew it once more', () => {
    const b = bench(), sew = cloth(b), years: number[] = [];
    for (let i = 0; i < 8; i++) {
      b.later(360);
      hears(b, HEAD, b.fact('met', null, { by: YOU, who: [HEAD], act: act('see', YOU, [HEAD], { venue: 'table' }), where: 'l:grey-stairs' }));
      const before = theirsOf(b.s)?.pictures.length ?? 0;
      sew();
      years.push(theirsOf(b.s)!.pictures.length - before);
    }
    expect(years).toEqual([1, 1, 1, 0, 0, 1, 1, 1]);
  });
  it('gives nothing to half a sentence', () => {
    const b = bench(5), own = captions(content.lines.filter((l) => !l.key.startsWith('caption.gift.') || /\{a\}/.test(l.text)));
    const f = b.fact('shared', null, { by: YOU, who: [KIT], act: act('share', YOU, [KIT], { give: [grain(12, KIT)] }) }), said = (leader: string | null): string[] =>
      Array.from({ length: 60 }, (_, i) => own.text(own.choose({ shows: 'gift', cast: [YOU, KIT], marks: [], n: 12 }, 'sour', { ...f, id: `f:x${i}` }, b.c, { pictures: [], sewer: HEAD, leader })));
    expect(said(null).some((x) => x.includes("'S COOK"))).toBe(true);
    expect(said('OWES US A LOAF').filter((x) => x.includes("LOAF'S"))).toEqual([]);
  });
});
