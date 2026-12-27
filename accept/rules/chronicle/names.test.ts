/** What people outside call somebody, and who sews: the old woman, and after her the child. */
import { describe, expect } from 'vitest';
import type { Fact, LineKey, PeopleId, PersonId, Slices } from '@holds/contracts';
import {
  CAMP, codeIn, content, crowd, DAY, deeds, HESSA, HILLS, HOUSEHOLD, midwinter, MIP, motifsIn, noon, OUTSIDE, plainId, proof, Reign, RIVAL, RIVER, YEAR, YOU, type Word,
} from './stage.ts';

const POOL = new Set(content.lines.map((l) => l.key).filter((k) => k.startsWith('byname.')));
type Name = Slices['chronicle']['byNames'][number];
/** The name in use. An old one may still stand before it. */
const named = (r: Reign, who: PersonId, people: PeopleId): Name | undefined => r.mine.byNames.filter((n) => n.who === who && n.people === people).at(-1);
const told = (who: readonly PersonId[], more: Omit<Word, 'who'> = {}): Word => ({ who, ...more });
const known = (key: LineKey): boolean => POOL.has(key.split('#')[0]!);

describe('a by-name', () => {
  // look-sound-words.md 7: each people takes the one it retells most. Eight must have heard, and two of them from somebody else.
  proof('comes from the deed that a people tells, and from the words that World has written for it', () => {
    const r = new Reign().until(noon(20)), f = r.deed(deeds.burned('l:oxwait', YOU, { seenBy: [YOU, HESSA] }), told(RIVER.slice(0, 12)));
    r.until(noon(330));
    expect(named(r, YOU, 'n:river')).toMatchObject({ from: f.id });
    expect(known(named(r, YOU, 'n:river')!.line), named(r, YOU, 'n:river')!.line).toBe(true);
    expect(r.mine.byNames.filter((x) => x.from === f.id && x.people !== 'n:river')).toEqual([]);
  });

  // PLAN.md 2.13: every people has its own name for you, Lawgiver here and Shut the Gate there.
  proof('is another one in the hills than by the river, if other deeds are told there', () => {
    const r = new Reign().until(noon(20)), fire = r.deed(deeds.burned('l:iron-stair'), told(HILLS.slice(1, 12)));
    r.until(noon(60));
    const field = r.deed(deeds.won('l:nearly-there'), told(CAMP.slice(0, 11)));
    r.until(noon(330));
    expect(named(r, YOU, 'n:immery')?.from).toBe(fire.id);
    expect(named(r, YOU, 'n:walkers')?.from).toBe(field.id);
    expect(named(r, YOU, 'n:immery')!.line).not.toBe(named(r, YOU, 'n:walkers')!.line);
  });

  // look-sound-words.md 7: "It needs eight hearers and two retellings."
  proof('does not come from a deed that five people know, nor from one that everybody saw and nobody told', () => {
    const r = new Reign().until(noon(20)), few = r.deed(deeds.burned('l:oxwait', YOU, { seenBy: [YOU] }), told(RIVER.slice(0, 5)));
    const seen = r.deed(deeds.lost('l:iron-stair', YOU, { seenBy: [YOU, ...HILLS.slice(1, 13)] }));
    const enough = r.deed(deeds.won('l:nearly-there', YOU, { seenBy: [YOU] }), told(CAMP.slice(0, 10)));
    r.until(noon(400));
    expect(r.mine.byNames.filter((n) => n.from === few.id || n.from === seen.id)).toEqual([]);
    expect(named(r, YOU, 'n:walkers')?.from).toBe(enough.id);
  });

  // look-sound-words.md 7: another deed takes its place if it is "told half as much again".
  proof('stays when another deed is told as much, and goes when one is told twice as much', () => {
    const r = new Reign().until(noon(20)), first = r.deed(deeds.burned('l:oxwait', YOU, { seenBy: [YOU] }), told(RIVER.slice(0, 10)));
    r.until(noon(330));
    expect(named(r, YOU, 'n:river')?.from).toBe(first.id);
    r.until(noon(340)).deed(deeds.won('l:high-cut', YOU, { seenBy: [YOU] }), told(RIVER.slice(8, 18)));
    r.until(noon(690));
    expect(named(r, YOU, 'n:river')?.from).toBe(first.id);
    const louder = r.until(noon(700)).deed(deeds.lost('l:nearly-there', YOU, { seenBy: [YOU] }), told(RIVER.slice(0, 20)));
    r.until(noon(1050));
    expect(named(r, YOU, 'n:river')?.from).toBe(louder.id);
  });

  // look-sound-words.md 7: "Others earn them too." content/world/bynames.md: a rival can be Came at Night.
  proof('can be earned by a rival, and then it is not one of yours', () => {
    const r = new Reign().until(noon(20)), f = r.deed(deeds.burned('l:oxwait', RIVAL, { seenBy: [RIVAL] }), told(RIVER.slice(0, 12)));
    r.until(noon(330));
    expect(named(r, RIVAL, 'n:river')?.from).toBe(f.id);
    expect(r.mine.byNames.filter((n) => n.who === YOU && n.from === f.id)).toEqual([]);
    expect(r.view.myByNames.filter((l) => l.fact === f.id)).toEqual([]);
  });

  // The contracts on `View.myByNames`; content/world/bynames.md: at most 22 letters, and {place}, {who}, {n} come from the fact.
  proof('of yours is shown to you as words, without a gap in it, once you have heard it', () => {
    const r = new Reign().until(noon(20)),
          all = r.deed(deeds.burned('l:oxwait'), told([...RIVER.slice(0, 12), ...HILLS.slice(1, 12), ...CAMP.slice(0, 11)]),
            told([YOU, ...HOUSEHOLD], { from: 'p:river-3' }));
    const { myByNames } = r.until(noon(330)).view;
    expect(r.mine.byNames.filter((n) => n.who === YOU && n.from === all.id).length).toBeGreaterThanOrEqual(1);
    expect(myByNames.length).toBeGreaterThanOrEqual(1);
    for (const { text } of myByNames) { expect(text.trim()).not.toBe(''); expect(text).not.toMatch(/[{}]|byname\./); }
    expect(codeIn(myByNames)).toBeNull();
  });
});

describe('the old woman and the child', () => {
  // PLAN.md 2.13, look-sound-words.md 7: "The child, her apprentice, begins at nine."
  proof('at the beginning the old woman of your house sews, and the child beside her is nine', () => {
    const r = new Reign({ dealt: true }), { sewer, child } = r.mine, { people } = r.s.slices.court;
    expect([sewer, child]).toEqual([HESSA, MIP]);
    expect(Math.floor((r.now - people[child]!.born) / YEAR)).toBe(9);
  });

  // PLAN.md 2.13, look-sound-words.md 7: the apprentice takes over with the old woman's death, and whoever sews has only their own `Heard` to go by.
  proof('when the old woman dies the child goes on with what she herself has heard, and what was sewn before stays the old woman\'s', () => {
    const r = new Reign({ watched: false }).until(noon(20)), before = r.deed(deeds.won('l:high-cut'), crowd(16));
    r.until(noon(400)).deed(deeds.died(HESSA));
    r.until(noon(430));
    const after = r.deed(deeds.burned('l:oxwait', YOU, { seenBy: [YOU, MIP] }), crowd(16)),
          unheard = r.deed(deeds.lost('l:nearly-there', YOU, { seenBy: [YOU] }), crowd(30));
    r.until(noon(680));
    expect(r.sewn(before).sewnBy).toBe(HESSA);
    expect(r.sewn(after).sewnBy).toBe(MIP);
    expect(r.picture(unheard)).toBeUndefined();
  });

  // look-sound-words.md 7: spoons, boots and bent nails, no animals, and "never by code".
  proof('in the margin stand only things of the kitchen, and they are the same ones if everybody has another code', () => {
    const margins = (coded?: 'SEE-CNHD'): (string | null)[] => {
      const r = new Reign({ watched: false, seed: 4, ...(coded ? { coded: () => coded } : {}) });
      for (let n = 0; n < 24; n++) r.plan(noon(12 + 60 * n), n % 2 ? deeds.built('l:oxwait', OUTSIDE[n]!) : deeds.judged(OUTSIDE[n]!), crowd(16));
      return r.until(noon(1500)).view.hem.map((p) => p.margin && plainId(p.margin));
    };
    const usual = margins(), things = motifsIn('margin');
    expect(usual.length).toBeGreaterThan(10);
    expect(usual.filter((m) => m !== null && !things.includes(m))).toEqual([]);
    expect(margins('SEE-CNHD')).toEqual(usual);
  });
});
