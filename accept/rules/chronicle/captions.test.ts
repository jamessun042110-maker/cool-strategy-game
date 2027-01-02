/** What the old woman writes under a picture, and how what she thinks of people shows in it. */
import { describe, expect } from 'vitest';
import type { Fact, PersonId, Picture } from '@holds/contracts';
import { because, crowd, deeds, HESSA, noon, proof, reasonsOnFront, Reign, RIVER, shows, TESKE, wrongWords, YOU, type Options } from './stage.ts';

type Mind = 'debt' | 'nothing' | 'injury';
/** The same deed of yours, sewn by somebody who owes you, by somebody who does not care, and by somebody you have hurt. */
function sewnBy(mind: Mind, make: (r: Reign) => Fact, seed = 1): Picture {
  const r = new Reign({ seed, watched: false }).until(noon(5)), before = r.deed(deeds.judged(TESKE, { seenBy: [YOU, HESSA] }));
  r.holds(HESSA, mind, before);
  const f = make(r.until(noon(20)));
  return r.until(noon(200)).sewn(f);
}
const MINDS: readonly Mind[] = ['debt', 'nothing', 'injury'];
const KINDS: readonly [string, (r: Reign) => Fact][] = [
  ['a town burned', (r) => r.deed(deeds.burned('l:iron-stair', YOU, { because: because('injury') }), crowd(16))],
  ['a field won', (r) => r.deed(deeds.won('l:high-cut'), crowd(16))],
  ['a field lost', (r) => r.deed(deeds.lost('l:nearly-there'), crowd(16))],
  ['a wedding', (r) => r.deed(deeds.married('p:river-9', 'p:camp-4'), crowd(16))],
  ['a judgement', (r) => r.deed(deeds.judged('p:river-17', { because: because('order') }), crowd(16))],
  ['a death', (r) => r.deed(deeds.died('p:river-10', 'illness'), crowd(16))],
  ['hunger', (r) => r.deed(deeds.starved('l:sallow-weir', ['p:river-11', 'p:river-12']), crowd(16))],
  ['a bridge', (r) => r.deed(deeds.built('l:cold-kitchen'), crowd(16))],
  ['an open gate', (r) => r.deed(deeds.opened('l:sallow-weir', 'p:river-9', { because: because('fear') }), crowd(16))],
  ['a broken oath', (r) => { const { vow, words } = r.swear('p:river-1'); return r.deed(deeds.broken(vow, words), crowd(16)); }],
];

describe('a caption', () => {
  // PLAN.md 2.13, VERDICTS.md 16, look-sound-words.md 4 and 7: 54 stitched capitals in three lines, "no reason given", never HERE, never a word for what somebody is like.
  proof('can be sewn, does not begin with HERE, gives no reason and says of nobody what they are like, whatever has happened', () => {
    const wrong = KINDS.flatMap(([what, make]) => MINDS.flatMap((mind, i) => {
      const p = sewnBy(mind, make, 1 + i), wrong = [...wrongWords(p.caption.text), ...reasonsOnFront(p).map((r) => `it gives the reason ${r}`)];
      return wrong.map((w) => `${what}, ${mind}, "${p.caption.text}": ${w}`);
    }));
    expect(wrong).toEqual([]);
  });

  // look-sound-words.md 7: there is a fond, a flat and a sour one, and what she holds decides. Only a deed in which you are the main figure by every reading, and
  // none of those that docs/taste/words.md lets her say flatly: the next proof has them.
  proof('says the same deed in three ways: as somebody who owes you, who does not care, or whom you have hurt', () => {
    const three = (make: (r: Reign) => Fact): number => new Set(MINDS.map((m) => sewnBy(m, make).caption.text)).size;
    for (const [what, make] of KINDS.filter(([x]) => /won/.test(x))) expect(three(make), what).toBe(3);
  });

  // docs/taste/words.md, "A caption": "Of the heaviest things one caption in three says the deed itself, with a name or a place and the cause, as flat as a tally:
  // a town burned, a town gone, an oath broken, a death." It does not say which one in three, so the first may be, or one here and there by dice. Whoever says
  // all of them alike has no opinions.
  proof('of the heaviest deeds, a town burned and an oath broken, one in three may be said as flat as a tally, and others are said in three ways like everything else', () => {
    const where = ['l:iron-stair', 'l:nearly-there', 'l:oxwait', 'l:sallow-weir'] as const, whom = ['p:river-1', 'p:river-9', 'p:river-12', 'p:river-4'] as const;
    const heavy: [string, (r: Reign, i: number) => Fact][] = [
      ['a town burned', (r, i) => r.deed(deeds.burned(where[i]!), crowd(16))],
      ['an oath broken', (r, i) => { const { vow, words } = r.swear(whom[i]!); return r.deed(deeds.broken(vow, words), crowd(16)); }],
    ];
    // Four of a kind in one reign, more than a year apart, so that each of them is sewn.
    const four = (make: (r: Reign, i: number) => Fact, mind: Mind, seed: number): string[] => {
      const r = new Reign({ seed, watched: false }).until(noon(5)), before = r.deed(deeds.judged(TESKE, { seenBy: [YOU, HESSA] }));
      r.holds(HESSA, mind, before);
      const all = where.map((_, i) => make(r.until(noon(20 + 400 * i)), i)), { hem } = r.until(noon(1400)).view;
      return all.map((f) => { const p = hem.find((x) => shows(x, f)); expect(p, `${f.kind} of day ${Math.floor(f.at / 1440)}`).toBeDefined(); return p!.caption.text; });
    };
    const all = heavy.map(([what, make]) => {
      const ways = [1, 2, 3, 4].flatMap((seed) => {
        const each = MINDS.map((mind) => four(make, mind, seed));
        return where.map((_, i) => new Set(each.map((texts) => texts[i])).size);
      });
      expect(ways.filter((n) => n === 3).length, `${what}: ${ways.join(' ')} ways`).toBeGreaterThan(0);
      return ways;
    }).flat();
    // Dice that say one in three flatly say more than eighteen of thirty-two flatly in two cases out of a thousand. Whoever says all of them so has thirty-two.
    expect(all.filter((n) => n === 1).length, `${all.join(' ')} ways`).toBeLessThanOrEqual(18);
  });
});

describe('the old woman has opinions', () => {
  // look-sound-words.md 7: a tenth larger if she is fond of you, "sour a fifth smaller".
  proof('whoever likes you sews you larger, and whoever you have hurt sews you smaller', () => {
    let fonder = 0;
    for (const [what, make] of KINDS.filter(([x]) => /burned|judgement|won/.test(x))) {
      const [fond, flat, sour] = MINDS.map((m) => { const p = sewnBy(m, make); return p.sizes[p.cast.indexOf(YOU)]; });
      // She may think you do not belong in a picture, or that she cannot stand you.
      if (fond !== undefined && flat !== undefined) { fonder++; expect(fond, what).toBeGreaterThan(flat); }
      if (sour !== undefined && flat !== undefined) expect(sour, what).toBeLessThan(flat);
    }
    expect(fonder, 'you are in none of these pictures').toBeGreaterThan(0);
  });

  // look-sound-words.md 7: "She leaves out whoever she cannot stand."
  proof('whom she cannot stand is missing from the picture, and whom she can is there', () => {
    const brold = RIVER[8]!;
    const cast = (hates: boolean): PersonId[] => {
      const o: Options = hates ? { mind: { contact: (from, to) => (from === HESSA && to === brold ? -8 : 0) } } : {};
      const r = new Reign(o).until(noon(5)), hurt = r.deed(deeds.opened('l:sallow-weir', brold));
      r.holds(HESSA, hates ? 'injury' : 'nothing', hurt, brold);
      const f = r.until(noon(20)).deed(deeds.judged(brold), crowd(16));
      return r.until(noon(200)).sewn(f).cast;
    };
    expect(cast(false)).toContain(brold);
    expect(cast(true)).not.toContain(brold);
  });
});
