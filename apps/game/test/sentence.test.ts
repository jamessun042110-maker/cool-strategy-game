/** The sentence builder: every form of every canned View can be filled by choosing what it offers, and gives an act that keeps to the form. */
import { describe, expect, it, test } from 'vitest';
import type { Form, View } from '@holds/contracts';
import { PIECES, begin, byWhens, clear, explained, isBare, isOpen, keyOf, lacks, mayStayOpen, mend, notsFor, offers, price, rideOf, same, toAct, toggleGoal, type Piece } from '../src/game/draft.ts';
import type { Draft } from '../src/game/types.ts';
import { canned, view } from './canned.ts';

/** The `n`th value that the page offers for a piece. */
function choose(v: View, f: Form, d: Draft, p: Piece, n: number): Draft {
  const at = <T>(list: readonly T[]): T => list[n % list.length]!;
  switch (p) {
    case 'to': return { ...d, to: [at(f.to)] };
    case 'aim': return { ...d, aim: at(f.aims) };
    case 'about': return f.about.length ? { ...d, about: at(f.about) } : d;
    case 'claim': return { ...d, claims: at(f.goals!.claim!) };
    case 'give': case 'want': return toggleGoal(d, p, at(f.goals![p]!));
    case 'until': return { ...d, until: at(f.untils!) };
    case 'at': return { ...d, parts: { ...d.parts, at: at(v.places).id } };
    case 'by': return { ...d, parts: { ...d.parts, by: at(byWhens(v)) } };
    case 'means': return { ...d, parts: { ...d.parts, means: { stock: f.means!.stock.grain ? { grain: 1 } : {}, bands: f.means!.bands.slice(0, 1), people: [] } } };
    case 'doNot': return notsFor(f, d).length ? { ...d, parts: { ...d.parts, doNot: at(notsFor(f, d)) } } : d;
    case 'ifThen': return { ...d, parts: { ...d.parts, ifThen: { sign: at(f.goals!.sign!), then: at(f.aims) } } };
    case 'tellMe': return { ...d, parts: { ...d.parts, tellMe: 'when-done' } };
    case 'why': return { ...d, parts: { ...d.parts, why: at(f.goals!.why!) } };
  }
}
const forms = canned.flatMap(([name, v]) => v.can.map((f, i) => [`${name} ${i} ${f.verb}`, v, f] as const));

describe('every form', () => {
  it.each(forms)('%s', (_, v, f) => {
    for (const all of [false, true]) for (let n = 0; n < 3; n++) {
      let d = begin(f);
      for (let p = lacks(f, d), turn = 0; p; p = lacks(f, d)) { expect(turn++).toBeLessThan(12); d = choose(v, f, d, p, n); }
      if (all) for (const p of PIECES) if (offers(f, p) && isOpen(d, p)) d = choose(v, f, d, p, n);
      const a = toAct(v, f, d), say = a.say;
      expect([a.verb, a.venue, a.at, a.before]).toEqual([f.verb, f.venue, f.at, f.seenBy]);
      expect(a.to.every((p) => f.to.includes(p)) && a.to.length <= (f.upTo ?? 1) && (f.to.length === 0 || a.to.length > 0)).toBe(true);
      expect(a.about === null || f.about.includes(a.about)).toBe(true);
      expect(say !== null).toBe(f.aims.length > 0);
      if (say) {
        expect(f.aims).toContain(say.aim);
        // A gap is a part that was offered and left open, and nothing else.
        for (const p of say.left) { expect(f.parts).toContain(p); expect(p === 'about' ? say.about : p === 'means' ? null : say[p]).toBeNull(); }
        for (const p of ['at', 'by', 'doNot', 'ifThen', 'tellMe', 'why'] as const) if (say[p] !== null) expect(f.parts).toContain(p);
      }
      expect(mend(v, f, d)).toEqual({ draft: d, went: [] });
      expect(price(f, d)).toBe(explained(d) ? f.full ?? f.costs : f.costs);
      for (const p of PIECES) if (offers(f, p) && mayStayOpen(f, p)) expect(isOpen(clear(d, p), p)).toBe(true);
    }
  });
  it.each(canned)('%s: has a key of its own', (_, v) => expect(new Set(v.can.map(keyOf)).size).toBe(v.can.length));
});

test('one press is enough only where nothing is left to choose', () => {
  const v = view('cellar-hall');
  for (const f of v.can) if (isBare(f)) expect(lacks(f, begin(f))).toBeNull();
  expect(isBare(v.can.find((f) => f.verb === 'offer')!)).toBe(false);
});
test('what a form cannot take is not carried into it', () => {
  const f = view('night-map').can.find((x) => x.verb === 'order')!;
  expect(begin(f, { about: 'f:nowhere', to: ['p:nobody'] })).toEqual(begin(f));
});
test('what the world has taken away since goes out of the draft, and the page says so', () => {
  const v = view('supper'), f = v.can.find((x) => x.verb === 'order')!, d: Draft = { ...begin(f), aim: 'feed', about: 'l:cold-kitchen', parts: { by: v.now + 100, means: { stock: { grain: 5000 }, bands: [], people: [] } } };
  const { draft, went } = mend({ ...v, now: v.now + 200 }, { ...f, about: ['l:eel-weir/granary'] }, d);
  expect(went).toEqual(['about', 'by', 'means']);
  expect(draft.aim).toBe('feed');
});
test('a third letter of the same minute to the same place takes no rider of its own', () => {
  const v = view('woken'), f = v.can.find((x) => x.venue === 'letter')!, d = begin(f);
  expect(rideOf(v, f, [], d)).toMatchObject({ needs: true, along: false, left: v.riders.free - 1 });
  expect(rideOf(v, f, [`${v.now}|${f.at}`], d)).toMatchObject({ along: true, left: v.riders.free });
});
test('a goal is put in and taken out again, whatever amount was chosen for it', () => {
  const g = { that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 40 } as const, one = toggleGoal({ parts: {} }, 'give', g);
  expect(one.give).toEqual([g]);
  expect(toggleGoal({ ...one, give: [{ ...g, n: 7 }] }, 'give', g).give).toEqual([]);
  expect(same(one, toggleGoal({ parts: {} }, 'give', g))).toBe(true);
});
