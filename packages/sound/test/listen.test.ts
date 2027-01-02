import { describe, expect, it } from 'vitest';
import type { Face, PersonId, PlaceId, View } from '@holds/contracts';
import { view as afternoon } from '@holds/contracts/canned/afternoon';
import { view as battle } from '@holds/contracts/canned/battle-breath-four';
import { view as winter } from '@holds/contracts/canned/late-winter-no-grain';
import { view as musterView } from '@holds/contracts/canned/muster';
import { view as nightDoor } from '@holds/contracts/canned/night-door';
import { view as nightName } from '@holds/contracts/canned/night-name';
import { view as supper } from '@holds/contracts/canned/supper';
import { view as theyCome } from '@holds/contracts/canned/they-come';
import { view as wave } from '@holds/contracts/canned/wave';
import { view as woken } from '@holds/contracts/canned/woken';
import { listener, type Heard } from '../src/listen.ts';
import { THING_NAMES, materialOf } from '../src/things.ts';

const YEAR = 518400;
const all: Record<string, View> = { afternoon, battle, winter, muster: musterView, nightDoor, nightName, supper, theyCome, wave, woken };
const does = (h: Heard) => h.things.map((s) => s.make.does);
/** What is heard when one View follows another. */
const then = (a: View, b: View, running = false): Heard => { const l = listener(); l.next(a, false, 0); return l.next(b, running, 30); };
const calm = (v: View, more: Partial<View> = {}): View => ({ ...v, scene: { kind: 'map' }, woken: null, pause: null, captive: null, ...more });
const away = (v: View, ...ids: PersonId[]): View => ({ ...v, table: v.table.map((f) => (f && ids.includes(f.id) ? null : f)) });
/** Nobody can say any more where they are. */
const without = (v: View, ...ids: PersonId[]): View => ({ ...away(v, ...ids), people: v.people.map((p) => (ids.includes(p.who.id) ? { ...p, at: null } : p)) });
const lost = (v: View, ids: PlaceId[], to: string | null = 'w:other'): View => ({ ...v, places: v.places.map((p) => (ids.includes(p.id) ? { ...p, whose: { ...p.whose, value: to as never, asOf: v.now } } : p)) });

describe('every View we have', () => {
  it.each(Object.entries(all))('%s: opening it makes no sound but the hammering, and standing still makes none at all', (name, v) => {
    const l = listener(), first = l.next(v, false, 0), again = l.next(v, false, 9);
    expect(does(first)).toEqual(name === 'nightDoor' ? ['hammering'] : []);
    expect(first.waits).toEqual({});
    expect(again.things).toEqual([]);
    expect(again.strokes).toEqual([]);
    expect(again.wake).toBeNull();
  });
  it('any View may follow any other, and no sound begins in the past or later than ten seconds', () => {
    for (const a of Object.values(all)) for (const b of Object.values(all)) for (const running of [false, true]) {
      const h = then(a, b, running);
      for (const s of [...h.things, ...h.strokes]) { expect(s.at).toBeGreaterThanOrEqual(0); expect(s.at).toBeLessThan(14); expect(s.gain).toBeGreaterThan(0); expect(Math.abs(s.pan)).toBeLessThan(0.5); }
      for (const w of Object.values(h.waits)) { expect(w).toBeGreaterThan(0.9); expect(w).toBeLessThan(5); }
      expect(h.piece!.look.root).toBeGreaterThanOrEqual(110);
      expect(h.piece!.look.root).toBeLessThan(148);
    }
  });
  it('the title is silent', () => {
    const h = listener().next(null, false, 0);
    expect(h).toEqual({ piece: null, mood: { seats: [], how: 'still' }, things: [], strokes: [], wake: null, remember: [], rest: false, waits: {} });
  });
});

describe('somebody comes in', () => {
  it('whoever hammered is let in, and is heard before she is seen', () => {
    const h = then(nightDoor, nightName);
    expect(does(h)).toEqual(['arrival']);
    expect(Object.keys(h.waits)).toEqual(['p:nessit']);
    expect(h.waits['p:nessit']).toBeGreaterThanOrEqual(h.things[0]!.at + 1);
  });
  it('a stranger brings nothing but the latch', () => {
    const at = { ...supper.table[1]!, id: 'p:stranger' as PersonId, name: 'a carter' }, quiet = calm(supper, { door: [] });
    const h = then(quiet, { ...quiet, door: [{ who: at, since: quiet.now }] });
    expect(h.things[0]!.make).toMatchObject({ does: 'arrival', thing: null, latch: true });
  });
  it('whoever was at the door already does not come in twice', () => {
    const one = supper.table[1]!, quiet = calm(supper, { door: [{ who: one, since: supper.now }] });
    const talk: View = { ...quiet, scene: { kind: 'meeting', venue: 'hall', who: [one.id], leaving: false, said: [] } };
    expect(does(then(quiet, talk))).toEqual([]);
    expect(does(then({ ...quiet, door: [] }, talk))).toEqual(['arrival']);
  });
  it('on a road there is no door, and a letter brings nobody', () => {
    const one = supper.table[1]!, quiet = calm(supper, { door: [] }), meet = (venue: 'road' | 'letter'): View => ({ ...quiet, scene: { kind: 'meeting', venue, who: [one.id], leaving: false, said: [] } });
    expect(then(quiet, meet('road')).things[0]!.make).toMatchObject({ latch: false });
    expect(does(then(quiet, meet('letter')))).toEqual([]);
  });
  it('when the whole table is called, three are heard, one after the other, and the rest come in behind them', () => {
    const h = then(calm(supper, { door: [] }), supper), at = h.things.map((s) => s.at);
    expect(does(h)).toEqual(['arrival', 'arrival', 'arrival']);
    expect(at[1]! - at[0]!).toBeGreaterThan(0.7);
    expect(Object.keys(h.waits)).toHaveLength(supper.scene.kind === 'meeting' ? supper.scene.who.length : 0);
    expect(Math.max(...Object.values(h.waits))).toBeLessThan(3.2);
  });
  it('while days fly by, nobody comes in on top of somebody else', () => {
    const l = listener(), quiet = calm(supper, { door: [] }), begins: number[] = [];
    l.next(quiet, true, 0);
    for (let i = 0; i < 40; i++) {
      const who: Face = { ...supper.table[1]!, id: `p:guest${i}` as PersonId };
      begins.push(...l.next({ ...quiet, now: quiet.now + i * 1440, door: [{ who, since: quiet.now }] }, true, 1 + i * 0.166).things.map((s) => 1 + i * 0.166 + s.at));
    }
    begins.forEach((b, i) => { if (i > 0) expect(b - begins[i - 1]!).toBeGreaterThanOrEqual(0.79); });
    expect(begins.length).toBeGreaterThan(3);
  });
});

describe('what everybody brings', () => {
  it('no two at one table have the same material, whoever they are', () => {
    for (let n = 0; n < 300; n++) {
      const l = listener(), v = calm(supper, { table: Array.from({ length: 7 }, (_, i) => ({ ...supper.table[0]!, id: `p:${n}-${i}` as PersonId })) });
      l.next(v, false, 0);
      const b = Object.values(l.kept().brings);
      expect(new Set(b.map(materialOf)).size).toBe(7);
    }
  });
  it('is theirs for life, over a new page, a new seat and new neighbours', () => {
    const l = listener(), v = calm(supper);
    l.next(v, false, 0);
    const { brings } = l.kept(), again = listener(JSON.parse(JSON.stringify(l.kept())));
    const moved: View = { ...v, table: [...v.table].reverse() };
    again.next({ ...moved, table: moved.table.map((f, i) => f ?? { ...supper.table[0]!, id: `p:new${i}` as PersonId }) }, false, 0);
    expect(again.kept().brings).toMatchObject(brings);
  });
  it('things are dealt evenly, so that no reign begins with keys', () => {
    const many: Record<string, number> = {};
    for (let n = 0; n < 1200; n++) { const l = listener(); l.next(calm(supper, { table: [{ ...supper.table[0]!, id: `p:${n}` as PersonId }] }), false, 0); const t = Object.values(l.kept().brings)[0]!; many[t] = (many[t] ?? 0) + 1; }
    expect(Object.keys(many)).toHaveLength(THING_NAMES.length);
    for (const c of Object.values(many)) { expect(c).toBeGreaterThan(60); expect(c).toBeLessThan(150); }
  });
  it.each([null, 7, 'x', [], { brings: { 'p:a': 'trumpet' }, gone: 'x' }, { brings: null }])('nonsense that was kept does no harm: %j', (x) => {
    const l = listener(x);
    l.next(supper, false, 0);
    expect(Object.values(l.kept().brings).every((t) => THING_NAMES.includes(t))).toBe(true);
  });
});

describe('somebody goes', () => {
  const v = calm(supper, { door: [] }), who = supper.table[1]!.id;
  it('the shears are heard once, and nothing else is heard with them', () => {
    const h = then(v, without(v, who));
    expect(does(h)).toEqual(['cut']);
    expect(h.wake).toBe('going');
  });
  it('whoever only rides out is not gone, and whoever dies on that road is, when the news arrives', () => {
    const l = listener();
    l.next(v, false, 0);
    expect(does(l.next(away(v, who), false, 9))).toEqual([]);
    expect(l.next(v, false, 19)).toMatchObject({ things: [], wake: null });
    l.next(away(v, who), false, 29);
    expect(does(l.next(without(v, who), false, 39))).toEqual(['cut']);
    expect(does(l.next(without(v, who), false, 49))).toEqual([]);
  });
  it('whoever loses their post leaves, too', () => {
    const post = (p: string | null): View => ({ ...away(v, who), people: v.people.map((x) => (x.who.id === who ? { ...x, post: p } : x)) });
    expect(does(then(v, post(null)))).toEqual(['cut']);
    expect(does(then(v, post('keeps the stores')))).toEqual([]);
  });
  it('whoever loses their post on their stool is gone when the stool is empty, or somebody else has it', () => {
    const post = (x: View, p: string | null): View => ({ ...x, people: x.people.map((y) => (y.who.id === who ? { ...y, post: p } : y)) }), served = post(v, 'keeps the stores');
    for (const seat of [null, { ...supper.table[0]!, id: 'p:new' as PersonId }]) {
      const l = listener(), empty = { ...served, table: served.table.map((f) => (f?.id === who ? seat : f)) };
      l.next(served, false, 0);
      expect(does(l.next(post(served, null), false, 9))).toEqual([]);
      // Also when the page was opened anew in between.
      const again = listener(JSON.parse(JSON.stringify(l.kept())));
      again.next(post(served, null), false, 0);
      for (const x of [l, again]) { const h = x.next(post(empty, null), false, 19); expect(does(h)).toEqual(['cut']); expect(h.wake).toBe('going'); }
      // Whoever has the post back before that only rides out.
      const back = listener();
      for (const x of [served, post(served, null), served]) back.next(x, false, 0);
      expect(does(back.next(empty, false, 9))).not.toContain('cut');
    }
  });
  it('a guest at the table of whom nothing more is known has ridden on', () => {
    const guest: View = { ...v, people: v.people.map((p) => (p.who.id === who ? { ...p, post: null } : p)) };
    expect(does(then(guest, { ...away(guest, who), people: guest.people.filter((p) => p.who.id !== who) }))).toEqual([]);
  });
  it('a part that was silent does not begin again while the words are said', () => {
    const l = listener(), part = supper.table.findIndex((f) => f?.id === who), line: View = { ...without(v, who), woken: { by: supper.table[0]!.id, came: v.now, news: { who: null, text: '', key: 'tell.person.died', fact: null } } };
    l.next(v, false, 0);
    expect(l.next(away(v, who), false, 9).mood.seats[part]).toBeNull();
    expect(l.next(line, false, 19).mood.seats[part]).toBeNull();
    expect(does(l.next(without(v, who), false, 29))).toEqual(['cut']);
  });
  it('a page that is opened anew while the words are said does not forget the shears', () => {
    const l = listener(), line: View = { ...without(v, who), woken: { by: supper.table[0]!.id, came: v.now, news: { who: null, text: '', key: 'tell.person.died', fact: null } } };
    l.next(v, false, 0);
    l.next(line, false, 9);
    const again = listener(JSON.parse(JSON.stringify(l.kept())));
    expect(does(again.next(line, false, 0))).toEqual([]);
    expect(does(again.next(without(v, who), false, 9))).toEqual(['cut']);
  });
  it('if days are taken back, whoever was gone by then is not gone yet', () => {
    const l = listener(), later: View = { ...without(v, who), now: v.now + 9000 };
    l.next(v, false, 0);
    l.next(later, false, 9);
    const again = listener(JSON.parse(JSON.stringify(l.kept())));
    again.next(v, false, 0);
    expect(again.next({ ...v, now: v.now + 10 }, false, 9).wake).toBeNull();
    expect(does(again.next(later, false, 19))).toEqual(['cut']);
  });
  it('a whole table that is not there is another place, and no massacre', () => expect(does(then(v, { ...v, people: [], table: v.table.map(() => null) }))).toEqual([]));
  it('whoever only takes another stool is not gone', () => {
    const h = then(v, { ...v, table: [...v.table].reverse() });
    expect(does(h)).toEqual([]);
    expect(h.wake).toBeNull();
  });
  it('the shears come after the words: not while the news is told, and the part goes with them and not before', () => {
    const l = listener(), rider: Face = { ...supper.table[0]!, id: 'p:rider' }, after = without(v, who), part = supper.table.findIndex((f) => f?.id === who);
    const told: View = { ...after, door: [{ who: rider, since: v.now }], scene: { kind: 'meeting', venue: 'hall', who: [rider.id], leaving: false, said: [] } };
    const line: View = { ...after, woken: { by: supper.table[0]!.id, came: v.now, news: { who: null, text: '', key: 'tell.person.died', fact: null } } };
    for (const words of [told, line]) {
      const l = listener();
      l.next(v, false, 0);
      const h = l.next(words, false, 9);
      expect(does(h)).not.toContain('cut');
      expect(h.wake).toBeNull();
      expect(h.mood.seats[part]).toBe(who);
      const put = l.next(after, false, 40);
      expect(does(put)).toEqual(['cut']);
      expect(put.wake).toBe('going');
      expect(put.mood.seats[part]).toBeNull();
      expect(does(l.next(after, false, 50))).toEqual([]);
    }
    // And if somebody else comes in just then, they are in the room before it is heard.
    l.next(v, false, 0);
    const both = l.next({ ...after, door: [{ who: rider, since: v.now }] }, false, 9), at = Object.fromEntries(both.things.map((s) => [s.make.does, s.at]));
    expect(at.cut).toBeGreaterThan(at.arrival! + 1.2);
  });
  it('after a battle every death is heard, one after the other', () => {
    const three = supper.table.flatMap((f) => f?.id ?? []).slice(0, 3), h = then(v, without(v, ...three));
    expect(does(h)).toEqual(['cut', 'cut', 'cut']);
    expect(h.things[2]!.at - h.things[1]!.at).toBeGreaterThan(1);
  });
  it('a year later, and once, their notes come back', () => {
    const l = listener(), after = without(v, who);
    l.next(v, false, 0);
    l.next(after, false, 9);
    expect(l.next({ ...after, now: v.now + YEAR - 1 }, false, 99).remember).toEqual([]);
    const later = listener(JSON.parse(JSON.stringify(l.kept())));
    later.next({ ...after, now: v.now + YEAR - 1 }, false, 0);
    expect(later.next({ ...after, now: v.now + YEAR }, false, 9).remember).toEqual([{ who, seat: supper.table.findIndex((f) => f?.id === who) }]);
    expect(later.next({ ...after, now: v.now + YEAR + 9 }, false, 19).remember).toEqual([]);
  });
  it('an older copy brings them back without a sound', () => {
    const h = then({ ...without(v, who), now: v.now + 1440 }, v);
    expect(h.things).toEqual([]);
    expect(h.wake).toBeNull();
  });
  it('a stool that is filled wakes the music', () => {
    const l = listener(), guest: Face = { ...supper.table[0]!, id: 'p:new' };
    l.next(v, false, 0);
    expect(l.next({ ...v, table: v.table.map((f) => f ?? guest) }, false, 9).wake).toBe('coming');
    expect(l.next(v, false, 19).wake).not.toBe('coming');
  });
});

describe('what somebody brings', () => {
  const v = calm(supper), here = v.table.flatMap((f) => f?.id ?? []), who = here.at(-1)!;
  it('is theirs for life, also when they were away for years and others have come', () => {
    for (let n = 0; n < 40; n++) {
      const l = listener(), guest: Face = { ...supper.table[0]!, id: `p:new${n}` }, gone = without(v, who), filled: View = { ...gone, table: gone.table.map((f, i) => f ?? (i === v.table.findIndex((x) => x?.id === who) ? guest : null)) };
      let now = v.now;
      const go = (x: View) => { now += YEAR; l.next({ ...x, now }, false, now); };
      l.next(v, false, 0);
      const before = { ...l.kept().brings };
      for (const x of [gone, filled, filled]) go(x);
      const his = l.kept().brings[guest.id];
      expect(THING_NAMES).toContain(his);
      expect(l.kept().brings[who]).toBe(before[who]);
      // They come back and take the first stool that is free, or the first of all.
      go({ ...filled, table: [v.table.find((f) => f?.id === who)!, ...filled.table.slice(1)] });
      for (const id of here) expect(l.kept().brings[id]).toBe(before[id]);
      expect(l.kept().brings[guest.id]).toBe(his);
    }
  });
});

describe('thread', () => {
  const v = calm(wave, { door: [] }), mine = v.places.filter((p) => p.whose.value !== null).map((p) => p.id);
  it('a town that is lost is unpicked, and the new thread follows', () => {
    const h = then(v, lost(v, mine.slice(0, 1)));
    expect(does(h)).toEqual(['unpick', 'stitch']);
    expect(does(then(v, lost(v, mine.slice(0, 1), null)))).toEqual(['unpick']);
  });
  it('a wave goes town by town, no nearer than the eye can follow, and is over in six seconds', () => {
    const h = then(v, lost(v, mine)), at = h.things.filter((s) => s.make.does === 'unpick').map((s) => s.at);
    expect(at).toHaveLength(mine.length);
    at.forEach((t, i) => { if (i > 0) expect(t - at[i - 1]!).toBeGreaterThan(0.3); });
    expect(Math.max(...h.things.map((s) => s.at))).toBeLessThan(5);
  });
  it('rests while somebody speaks, and what has changed is heard when the map lies open again', () => {
    const l = listener(), talk: View = { ...lost(v, mine.slice(0, 2)), scene: { kind: 'meeting', venue: 'hall', who: [], leaving: false, said: [] } };
    l.next(v, false, 0);
    expect(does(l.next(talk, false, 5))).toEqual([]);
    expect(does(l.next(lost(v, mine.slice(0, 2)), false, 9)).filter((d) => d === 'unpick')).toHaveLength(2);
  });
  it('is not heard on a page without a map: over the words of somebody who wakes you, or over the accounts at midwinter', () => {
    const word: View['woken'] = { by: supper.table[0]!.id, came: v.now, news: { who: null, text: '', key: 'tell.place.left', fact: null } };
    for (const page of [{ woken: word }, { pause: 'midwinter' as const }]) {
      const after: View = { ...lost(v, mine.slice(0, 1)), hem: [...v.hem, { ...v.hem[0]!, at: v.now }] }, l = listener(), told = listener();
      for (const x of [l, told]) { x.next(v, false, 0); expect(does(x.next({ ...after, ...page }, false, 9))).not.toEqual(expect.arrayContaining(['unpick'])); }
      expect(does(l.next(after, false, 19)).slice(0, 2)).toEqual(['unpick', 'stitch']);
      // If the page says when the map lies open, it is heard then and there, and once.
      expect(does(told.next({ ...after, ...page }, false, 12, true)).slice(0, 2)).toEqual(['unpick', 'stitch']);
      expect(does(told.next({ ...after, ...page }, false, 14, true))).toEqual([]);
      expect(does(told.next(after, false, 19))).toEqual([]);
    }
  });
  it('stops when the map is put away, but not when nothing has changed', () => {
    const l = listener(), torn = lost(v, mine), talk: View = { ...torn, scene: { kind: 'meeting', venue: 'hall', who: [], leaving: false, said: [] } };
    l.next(v, false, 0);
    expect(l.next(torn, false, 9).rest).toBe(false);
    expect(l.next(torn, true, 9.2).rest).toBe(false);
    expect(l.next(talk, false, 10).rest).toBe(true);
    expect(l.next(talk, true, 10.1).rest).toBe(false);
  });
  it('sews what is new, tight if somebody saw it and loose if it was only said', () => {
    const first = v.places.find((p) => p.whose.value !== null)!;
    for (const proven of [true, false]) {
      const h = then({ ...v, places: v.places.filter((p) => p.id !== first.id) }, { ...v, places: v.places.map((p) => (p.id === first.id ? { ...p, proven } : p)) });
      expect(h.things).toHaveLength(3);
      for (const s of h.things) expect(s.make).toMatchObject({ does: 'stitch', tight: proven });
    }
  });
  it('a picture on the hem is sewn in three slow stitches, once, and one that came while days flew by is heard when they stop', () => {
    const l = listener(), one = { ...v.hem[0]!, at: v.now, loose: true }, more: View = { ...v, hem: [...v.hem, one] };
    l.next(v, false, 0);
    expect(does(l.next(more, true, 9))).toEqual([]);
    const h = l.next({ ...more, now: v.now + 1440 }, false, 19);
    expect(does(h)).toEqual(['stitch', 'stitch', 'stitch']);
    expect(h.things[0]!.make).toMatchObject({ tight: false });
    expect(h.things[2]!.at - h.things[0]!.at).toBeGreaterThan(1.5);
    expect(does(l.next({ ...more, now: v.now + 2880 }, false, 29))).toEqual([]);
  });
  it('a reign that is opened again in the middle of a talk has nothing to sew when the talk is over', () => {
    const l = listener();
    l.next({ ...v, scene: { kind: 'meeting', venue: 'hall', who: [], leaving: false, said: [] } }, false, 0);
    expect(does(l.next(v, false, 9))).toEqual([]);
  });
  it('in the thirty years after, the needle goes on, and towns that leave day after day are never a rattle', () => {
    if (theyCome.scene.kind !== 'end') throw new Error('no end');
    const l = listener(), scene = { ...theyCome.scene, stage: 'years-after' as const, who: [], did: [] }, begins: number[] = [];
    let stitches = 0;
    l.next(theyCome, false, 0);
    for (let i = 0; i < 120; i++) {
      const at = 1 + i * 0.166, places = theyCome.places.map((p, k) => (k === i % theyCome.places.length ? { ...p, whose: { ...p.whose, value: `w:${i}` as never, asOf: theyCome.now + i } } : p));
      const h = l.next({ ...theyCome, scene, now: theyCome.now + i * 129600, places, hem: i < 60 ? theyCome.hem : [...theyCome.hem, { ...theyCome.hem[0]!, at: theyCome.now + 1, loose: false }] }, true, at);
      begins.push(...h.things.filter((s) => s.make.does === 'unpick').map((s) => at + s.at));
      stitches += h.things.filter((s) => s.make.does === 'stitch').length;
    }
    expect(stitches).toBe(3);
    expect(begins.length).toBeGreaterThan(10);
    begins.forEach((b, i) => { if (i > 0) expect(b - begins[i - 1]!).toBeGreaterThan(0.29); });
  });
  it('in the thirty years after every picture is sewn before the next one comes', () => {
    if (theyCome.scene.kind !== 'end') throw new Error('no end');
    const l = listener(), scene = { ...theyCome.scene, stage: 'years-after' as const, who: [], did: [] }, rows: { at: number; from: number; to: number }[] = [];
    l.next(theyCome, false, 0);
    let clock = 0, hem = theyCome.hem;
    for (let i = 1; i <= 120; i++) {
      clock = i * 0.166;
      if (i % 16 === 0) hem = [...hem, { ...theyCome.hem[0]!, at: theyCome.now + i, loose: false }];
      const h = l.next({ ...theyCome, scene, now: theyCome.now + i * 129600, hem }, true, clock);
      expect(h.rest).toBe(false);
      const at = h.things.filter((s) => s.make.does === 'stitch').map((s) => clock + s.at);
      if (at.length > 0) rows.push({ at: clock, from: at[0]!, to: at.at(-1)! });
    }
    expect(rows).toHaveLength(7);
    for (const r of rows) { expect(r.from - r.at).toBeLessThan(0.5); expect(r.to - r.at).toBeLessThan(2.6); }
    expect(l.next({ ...theyCome, scene: { ...scene, stage: 'the-back' }, hem }, false, clock + 0.2).rest).toBe(true);
  });
  it('does not rattle while days fly by', () => {
    const l = listener();
    let heard = 0;
    l.next({ ...v, places: [] }, true, 0);
    v.places.forEach((_, i) => { heard += l.next({ ...v, now: v.now + i * 1440, places: v.places.slice(0, i + 1) }, true, 0.166 * (i + 1)).things.length; });
    expect(heard).toBeLessThanOrEqual(3);
  });
});

describe('what the music is told', () => {
  it('nobody plays in a talk who is not in the room', () => {
    const h = listener().next(afternoon, false, 0);
    expect(h.mood.how).toBe('talk');
    expect(h.mood.here).toContain('p:dorrem');
    expect(h.mood.here).not.toContain(afternoon.me.id);
  });
  it('the table, the days, the winter, the dark', () => {
    const l = listener(), v = calm(winter);
    expect(l.next(v, false, 0).mood).toMatchObject({ how: 'table', winter: true });
    expect(l.next(v, true, 0).mood.how).toBe('run');
    expect(listener().next(nightDoor, false, 0).mood.how).toBe('still');
  });
  it('a muster: a stroke for each standard, a silent beat for each that is missing, and a stroke at the end', () => {
    const s = musterView.scene, h = then(calm(musterView), musterView);
    if (s.kind !== 'muster') throw new Error('no muster');
    expect(h.strokes).toHaveLength(s.came.length);
    const beats = (h.strokes.at(-1)!.at - 0.5) / (60 / 66) + 1;
    expect(Math.round(beats)).toBe(s.came.length + s.missing.length);
  });
  it('at the end those who come bring their part back, and whoever cuts does not', () => {
    const h = listener().next(theyCome, false, 0);
    expect(h.mood.how).toBe('vigil');
    expect(h.mood.seats[1]).toBe('p:teske');
    expect(h.mood.seats).toContain('p:pell');
    expect(h.mood.seats).not.toContain('p:oslet-son');
    expect(h.mood.seats).not.toContain('p:nessit');
  });
  it('a visitor comes in, and only then touches the cloth', () => {
    if (theyCome.scene.kind !== 'end') throw new Error('no end');
    const before: View = { ...theyCome, scene: { ...theyCome.scene, who: [], did: theyCome.scene.did.slice(0, 2) } }, h = then(before, theyCome);
    expect(does(h)).toEqual(['arrival', 'stitch', 'stitch', 'stitch', 'stitch']);
    expect(h.things[1]!.at).toBeGreaterThan(h.waits['p:teske']!);
  });
  it('in thirty years one after the other falls silent', () => {
    if (theyCome.scene.kind !== 'end') throw new Error('no end');
    const l = listener(), { scene } = theyCome;
    l.next(theyCome, false, 0);
    const many = Array.from({ length: 121 }, (_, i) => l.next({ ...theyCome, now: theyCome.now + i * (YEAR / 4), scene: { ...scene, stage: 'years-after', who: [], did: [] } }, true, i * 0.166).mood.seats.filter((x) => x !== null).length);
    expect(many[0]).toBe(2);
    expect(many.at(-1)).toBe(0);
    many.forEach((m, i) => { if (i > 0) expect(m).toBeLessThanOrEqual(many[i - 1]!); });
  });
});
