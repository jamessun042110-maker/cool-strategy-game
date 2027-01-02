/** Which deeds become pictures, how many, what a picture holds, and that the hem stays small. */
import { describe, expect } from 'vitest';
import type { Fact, FactKind, PersonId } from '@holds/contracts';
import { motifs } from '@holds/contracts/drawn';
import { month } from './month.ts';
import {
  about, copy, crowd, DAY, deeds, DORREM, HESSA, midwinter, motifsIn, noon, OUTSIDE, plainId, proof, Reign, shows, TESKE, wrongWords, YEAR, YOU,
} from './stage.ts';

const has = (r: Reign, f: Fact): boolean => r.view.hem.some((p) => shows(p, f));

describe('what is sewn', () => {
  // PLAN.md 2.13, look-sound-words.md 7: twelve or more outsiders within sixty days, and it is sewn.
  proof('a deed that sixteen people outside talk about is on the hem within the season, and only once', () => {
    const r = new Reign().until(noon(20)), f = r.deed(deeds.won('l:high-cut'), crowd(16));
    r.until(noon(115));
    expect(r.view.hem.filter((p) => shows(p, f))).toHaveLength(1);
    r.until(noon(500));
    expect(r.view.hem.filter((p) => shows(p, f))).toHaveLength(1);
  });

  // look-sound-words.md 7: "Twelve or more is sewn", counted within sixty days, and only without such a deed the highest score of the year.
  proof('in a year with a loud deed, one that few have heard of is left out, and so is one that most hear of only after a quarter of a year', () => {
    const r = new Reign().until(noon(10)), loud = r.deed(deeds.built('l:cold-kitchen', DORREM), crowd(16)), quiet = { seenBy: [YOU, HESSA] };
    r.until(noon(30));
    const small = r.deed(deeds.built('l:oxwait', 'p:river-17', quiet), crowd(5)),
          late = r.deed(deeds.built('l:sallow-weir', 'p:river-9', quiet), crowd(4), crowd(30, { after: 90 * DAY }));
    r.until(noon(345));
    expect([has(r, loud), has(r, small), has(r, late)]).toEqual([true, false, false]);
  });

  // look-sound-words.md 7: without a deed that qualifies, midwinter takes "the highest score".
  proof('a year without a loud deed gets a picture of the one that was talked about most', () => {
    const r = new Reign().until(noon(40)), less = r.deed(deeds.built('l:oxwait', 'p:river-17', { seenBy: [YOU, HESSA] }), crowd(2));
    r.until(noon(90));
    const more = r.deed(deeds.built('l:cold-kitchen', 'p:river-1', { seenBy: [YOU, HESSA] }), crowd(6));
    r.until(noon(345));
    expect([has(r, less), has(r, more)]).toEqual([false, true]);
  });

  // look-sound-words.md 7: 4 more for a vow kept or broken.
  proof('a broken oath is sewn where a wedding that as many people heard of is not', () => {
    const r = new Reign().until(noon(5)), first = r.swear('p:river-3'), second = r.swear('p:river-12');
    r.deed(deeds.broken(first.vow, first.words), crowd(16));
    r.deed(deeds.married('p:camp-7', 'p:camp-8', { seenBy: [YOU, HESSA] }), crowd(16));
    r.until(noon(60));
    const oath = r.deed(deeds.broken(second.vow, second.words), crowd(9)), wedding = r.deed(deeds.married('p:camp-9', 'p:camp-10', { seenBy: [YOU, HESSA] }), crowd(9));
    r.until(noon(345));
    expect([has(r, oath), has(r, wedding)]).toEqual([true, false]);
  });

  // look-sound-words.md 7: 3 more for the first of its kind, 2 more if somebody from the table is in it. Eleven outsiders alone are one too few.
  proof('the first gate that opens is sewn, the next one is not though as many heard of it, and a third is, because somebody from your table opened it', () => {
    const r = new Reign().until(noon(10));
    r.deed(deeds.built('l:cold-kitchen', DORREM), crowd(16));
    const [first, next, table] = ([['l:oxwait', 'p:river-17'], ['l:sallow-weir', 'p:river-9'], ['l:town', DORREM]] as const).map(([at, by], i) =>
      r.until(noon(30 * (i + 1))).deed(deeds.opened(at, by, { seenBy: [YOU, HESSA] }), crowd(11))) as [Fact, Fact, Fact];
    r.until(noon(345));
    expect([has(r, first), has(r, next), has(r, table)]).toEqual([true, false, true]);
  });

  // look-sound-words.md 7: "at most six a year". Nobody says where such a year begins, so spring and midwinter both pass, by the day of the deed or of the sewing.
  // "If nothing qualifies by midwinter, the highest score is": wherever a year begins, something has been sewn since the last midwinter when the next one comes.
  // Of which day the deed is says nothing here, because a deed may wait for its picture until a year has passed (`Talk` in the contracts).
  proof('in five years with twelve loud deeds each no more than six a year are sewn, and no year is empty', () => {
    const r = new Reign({ watched: false }), deed: number[] = [], sewn: number[] = [], known = new Set<string>();
    for (let n = 0; n < 60; n++) r.plan(noon(12 + 30 * n), month(n), crowd(16));
    const ends = [0, 1, 2, 3, 4].map((year) => midwinter(year) + 1), looks = Array.from({ length: 180 }, (_, i) => noon(10 * (i + 1)));
    for (const at of [...looks, ...ends].sort((a, b) => a - b)) {
      r.until(at);
      for (const p of r.mine.pictures) {
        const id = JSON.stringify([p.at, p.shows, p.cast, p.places, p.behind]);
        if (!known.has(id)) { known.add(id); deed.push(p.at); sewn.push(r.now); }
      }
    }
    const most = (list: number[], from: number): number => Math.max(...list.map((x) =>
      list.filter((y) => Math.floor((y - from) / YEAR) === Math.floor((x - from) / YEAR)).length));
    expect(sewn.length).toBeGreaterThanOrEqual(5);
    expect(Math.min(most(deed, 0), most(deed, midwinter(0)), most(sewn, 0), most(sewn, midwinter(0)))).toBeLessThanOrEqual(6);
    expect(ends.filter((end) => !sewn.some((x) => x > end - YEAR && x <= end)).map((end) => `nothing in the year before day ${Math.floor(end / DAY)}`)).toEqual([]);
  });
});

describe('whoever sews knows only what she has heard', () => {
  // look-sound-words.md 7: she knows "only her own `Heard` list". `Talk.known` in the contracts: a deed waits until she has heard.
  proof('a deed that nobody told the old woman of is not sewn, however loud it is, and it is sewn once somebody has told her', () => {
    const r = new Reign().until(noon(20)), quiet = { seenBy: [YOU] }, never = r.deed(deeds.burned('l:oxwait', YOU, quiet), crowd(30)),
          late = r.deed(deeds.lost('l:nearly-there', YOU, quiet), crowd(20));
    r.deed(deeds.built('l:cold-kitchen'), crowd(15));
    r.until(noon(50));
    expect([has(r, never), has(r, late)]).toEqual([false, false]);
    r.tell(HESSA, late, { from: YOU });
    r.until(noon(345));
    expect([has(r, never), has(r, late)]).toEqual([false, true]);
  });

  // `Talk.open` in the contracts: before you have heard of it too "it is not sewn, or the hem would tell the leader what somebody is keeping back".
  proof('a deed that the old woman knows and you have not heard of is not sewn, however loud it is, and it is sewn once somebody has told you', () => {
    const r = new Reign().until(noon(20)), quiet = { seenBy: ['p:river-9', HESSA] as PersonId[] },
          never = r.deed(deeds.burned('l:oxwait', 'p:river-9', quiet), crowd(30)), late = r.deed(deeds.built('l:sallow-weir', 'p:river-9', quiet), crowd(20));
    r.deed(deeds.lost('l:nearly-there'), crowd(15));
    r.until(noon(50));
    expect([has(r, never), has(r, late)]).toEqual([false, false]);
    r.tell(YOU, late, { from: HESSA });
    r.until(noon(345));
    expect([has(r, never), has(r, late)]).toEqual([false, true]);
  });

  // PLAN.md 2.13: tight if somebody reliable saw it, loose if somebody says so. A rumour from somebody who was not there is loose by every reading.
  proof('what she saw with her own eyes is sewn tight, and a rumour is sewn loose', () => {
    const r = new Reign().until(noon(20)), saw = r.deed(deeds.judged(TESKE), crowd(16));
    const rumour = r.deed(deeds.burned('l:nearly-there', 'p:hill-1', { seenBy: ['p:hill-1'] }),
      { who: [HESSA, YOU], from: 'p:camp-9', how: 'guessed', after: 3 * DAY }, crowd(16));
    r.until(noon(200));
    expect(r.sewn(saw).loose).toBe(false);
    expect(r.sewn(rumour).loose).toBe(true);
  });
});

describe('a picture', () => {
  // look-sound-words.md 15: `cast[0]` is the main figure. screens.md 9: a picture opens with caption, date and place.
  proof('shows somebody who had to do with the deed, nobody twice, each with a size, and the place where it was', () => {
    const r = new Reign().until(noon(20)), who = 'p:river-9' as PersonId;
    const made = [deeds.judged(who), deeds.married(who, 'p:camp-4'), deeds.opened('l:sallow-weir', who, { who: ['p:river-10'] })].map((f) => r.deed(f, crowd(16)));
    r.until(noon(345));
    for (const f of made) {
      const p = r.sewn(f);
      expect(p.cast.some((x) => x === f.by || f.who.includes(x)), f.kind).toBe(true);
      expect(new Set(p.cast).size).toBe(p.cast.length);
      expect(p.sizes).toHaveLength(p.cast.length);
      expect(p.sizes.every((n) => Number.isInteger(n) && n > 0)).toBe(true);
      expect(p.places, f.kind).toContain(f.where);
      expect(p.scrap).not.toBe('');
      expect(p.sewnBy).toBe(HESSA);
    }
  });

  // PLAN.md 4, card 17: "about 60 compositions". look-sound-words.md 15: twenty-four of them may be cut, and no more.
  proof('has at least thirty-six compositions to choose from', () => {
    expect(new Set(motifsIn('hem')).size).toBeGreaterThanOrEqual(36);
  });

  // look-sound-words.md 7: the compositions lie in content/motifs/hem/ and have "an anchor for each figure". These five kinds stand in five rows of its table.
  proof('can be drawn, with a place for every figure in it, and a wedding looks and reads otherwise than a fire, a bridge, a judgement or an open gate', () => {
    const r = new Reign({ watched: false });
    for (let n = 0; n < 45; n++) r.plan(noon(12 + 60 * n), month(n), crowd(16));
    const { hem } = r.until(noon(2800)).view, five: FactKind[] = ['person.married', 'place.burned', 'work.done', 'judged', 'gate.opened'];
    const of = five.map((kind) => hem.filter((p) => r.log.facts.some((f) => f.kind === kind && shows(p, f))));
    expect(hem.length).toBeGreaterThanOrEqual(20);
    expect(of.map((l) => l.length > 0)).toEqual(five.map(() => true));
    for (const what of [(p: (typeof hem)[number]) => plainId(p.shows), (p: (typeof hem)[number]) => p.caption.text]) {
      const each = of.map((l) => [...new Set(l.map(what))]);
      expect(new Set(each.flat()).size, JSON.stringify(each)).toBe(each.flat().length);
    }
    for (const p of hem) {
      const m = motifs.find((x) => /^hem[./]/.test(x.id) ? plainId(x.id) === plainId(p.shows) : x.id === p.shows);
      expect(m, p.shows).toBeDefined();
      expect(Object.keys(m!.anchors).length, p.shows).toBeGreaterThanOrEqual(p.cast.length);
    }
  });

  // The contracts on `Slices.chronicle.pictures`: the caption is chosen once. What is sewn stays, whatever she thinks later.
  proof('stays as it was sewn when the old woman changes her mind about you', () => {
    const r = new Reign().until(noon(20)), f = r.deed(deeds.judged(TESKE), crowd(16));
    r.until(noon(200));
    const { finished: _f, back: _b, behind: _c, margin: _m, loose: _l, caption, ...sewn } = r.sewn(f);
    r.holds(HESSA, 'injury', f);
    r.until(noon(700));
    expect(r.sewn(f)).toMatchObject(copy(sewn));
    expect(r.sewn(f).caption.text).toBe(caption.text);
    expect(wrongWords(caption.text)).toEqual([]);
  });
});

describe('the hem stays small', () => {
  // time-and-trouble.md 2, "Forgetting": a state of twenty years is under 15 MB. At six pictures a year Chronicle needs far less than a thirtieth of that.
  proof('after twenty-four years with loud and small deeds the slice, the hem and the facts that are kept for it are still small', () => {
    const r = new Reign({ watched: false }), small: number[] = [];
    for (let n = 0; n < 24 * 12; n++) {
      const cause = noon(3 + 30 * n) + 1;
      r.plan(noon(12 + 30 * n), month(n), crowd(16));
      for (let i = 0; i < 12; i++) { small.push(cause + i);
        r.plan(cause + i, about('said', { by: OUTSIDE[(n + i) % 52]!, seenBy: [OUTSIDE[(n + i) % 52]!, OUTSIDE[(n + i + 1) % 52]!], data: { claims: null } })); }
    }
    r.until(noon(24 * 360));
    const { pictures, talk } = r.mine, kept = small.filter((at) => at < r.now - 5 * YEAR && Object.values(r.s.facts).some((f) => f.at === at));
    expect(pictures.length).toBeGreaterThanOrEqual(24);
    expect(pictures.length).toBeLessThanOrEqual(6 * 25);
    expect(JSON.stringify(r.mine).length).toBeLessThan(500_000);
    expect(JSON.stringify(r.view.hem).length).toBeLessThan(500_000);
    // Each person still remembers the last sixty things, so a few old ones stay for their sake.
    const heard = new Set(Object.values(r.s.slices.court.heard).flatMap((l) => l.map((h) => r.s.facts[h.fact]?.at)));
    expect(kept.filter((at) => !heard.has(at))).toEqual([]);
    // `Talk` in the contracts: until a year has passed. Whoever tidies up at midwinter only may be a year late with it.
    expect((talk ?? []).filter((x) => r.now - r.log.facts.find((f) => f.id === x.fact)!.at > 2 * YEAR + 32 * DAY)).toEqual([]);
  });

  // PLAN.md 3.1: seed and acts are the whole campaign. Whatever Chronicle remembers has to stand in the State.
  proof('a reign that was put away and opened again goes on to the same hem', () => {
    const plan = (r: Reign): Reign => { for (let n = 0; n < 30; n++) r.plan(noon(12 + 30 * n), month(n), crowd(n % 3 ? 7 : 16)); return r; };
    const one = plan(new Reign({ seed: 5 })).until(noon(200)), other = new Reign({ seed: 5 });
    other.s = copy(one.s);
    one.until(noon(900));
    for (const day of [260, 320, 500, 505, 900]) other.until(noon(day));
    expect(one.mine.pictures.length).toBeGreaterThan(0);
    expect(other.mine).toEqual(one.mine);
    expect(other.view.hem).toEqual(one.view.hem);
  });
});
