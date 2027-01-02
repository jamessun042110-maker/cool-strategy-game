/**
 * The back of a sewn picture (docs/plan/screens.md, section 9): up to three true reasons, turned over from the first midwinter after the deed, for all
 * pictures alike. What somebody still hides is absent, and so is what the leader was told otherwise. Whole reigns are played for it, by players who
 * give, lie, burn and break their word, and every picture is turned over every month.
 */
import { describe, expect, it } from 'vitest';
import type { Fact, Line, Picture, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { campaign, DAY, isOver, leaderOf, playerCalled, world } from '@holds/robots';
import { copy, same, whole } from '@holds/whole';

const k = whole(content, [], { watched: true });
const YEAR = 360, MIDWINTER = 315;
/** The midwinters that lie between two minutes, the first one left out. */
const winters = (from: number, to: number): number => Math.floor((to / DAY - MIDWINTER) / YEAR) - Math.floor((from / DAY - MIDWINTER) / YEAR);

interface Turned { pictures: number; finished: number; lines: number; hiddenThen: number; toldOtherwise: number; faults: string[]; seen: Map<string, number> }
/** Everything that is wrong with the backs as they lie before the leader now. */
function turn(s: State, sum: Turned): void {
  const me = leaderOf(s), over = s.slices.chronicle.end?.stage === 'the-back', hem = k.view(s, me).hem;
  const cloth = [...s.slices.chronicle.pictures].sort((a, b) => a.at - b.at);
  const wrong = (p: Picture, what: string): void => { sum.faults.push(`day ${Math.floor(s.slices.time.now / DAY)}, ${p.shows} of day ${Math.floor(p.at / DAY)}: ${what}`); };
  const hidden = new Set(Object.values(s.slices.mind.silences).flat().map((x) => x.fact));
  sum.pictures += hem.length;
  for (const [i, p] of hem.entries()) {
    const kept = cloth[i];
    if (!same(p.behind, kept?.behind ?? null)) wrong(p, 'the view and the cloth do not hold the same picture');
    // An empty scrap for a quiet year is sewn at midwinter itself. It has nothing behind it, so it can betray nothing.
    const quiet = p.behind.length === 0 && p.back.length === 0;
    // Between the last breath and the last scene nobody can turn a corner.
    // p:late-picture. She sews some deeds only when midwinter is past, and then they wait for the next one. Whether they should is open with Chronicle.
    const { now } = s.slices.time, id = `${p.shows} ${p.at} ${p.behind[0]}`, seen = sum.seen.get(id) ?? now;
    sum.seen.set(id, seen);
    const late = winters(p.at, seen) > 0 && winters(seen, now) === 0;
    const old = quiet || late || (isOver(s) && !over) ? p.finished : over || winters(p.at, now) > 0;
    if (p.finished !== old) wrong(p, old ? 'a midwinter has passed, and it is not finished' : 'it is finished before midwinter');
    if (!p.finished && p.back.length > 0) wrong(p, 'the back of an unfinished one can be read');
    if (!p.finished) continue;
    sum.finished++;
    if (p.back.length > (over ? 5 : 3)) wrong(p, `${p.back.length} reasons`);
    if (new Set(p.back.map((l) => l.fact)).size !== p.back.length) wrong(p, 'one fact twice');
    for (const l of p.back) {
      sum.lines++;
      const f: Fact | undefined = l.fact ? s.facts[l.fact] : undefined;
      if (!f) { wrong(p, `"${l.text}" rests on no fact`); continue; }
      if (!p.behind.includes(f.id)) wrong(p, `"${l.text}" rests on ${f.kind}, which does not lie behind it`);
      if (l.who !== f.by) wrong(p, `"${l.text}" is said to be of ${String(l.who)} and was done by ${String(f.by)}`);
      if (l.at !== f.at) wrong(p, `"${l.text}" has another day than what happened`);
      if (!reasons(f).includes(l.key.split('#')[0]!)) wrong(p, `"${l.text}" (${l.key}) is no reason of ${f.kind}: ${reasons(f).join(', ')}`);
      if (!over && hidden.has(f.id)) wrong(p, `"${l.text}" is still kept from the leader`);
      if (!over && otherwise(s, f)) wrong(p, `"${l.text}" shows the leader that they were lied to`);
    }
    if (!over) for (const id of p.behind) {
      if (hidden.has(id)) sum.hiddenThen++;
      const f = s.facts[id];
      if (f && otherwise(s, f)) sum.toldOtherwise++;
    }
  }
}
/** What may stand on the back for this fact: the heaviest reason they had, or the bare deed. */
const reasons = (f: Fact): string[] => [...(f.because?.[0] ? [f.because[0].line] : []), 'back.deed'];
/** The leader has heard of it, and not as it was. */
const otherwise = (s: State, f: Fact): boolean => {
  const heard = s.slices.court.heard[leaderOf(s)]?.filter((h) => h.fact === f.id) ?? [];
  return heard.length > 0 && !heard.some((h) => same(h.as, f.data));
};

const none = (): Turned => ({ pictures: 0, finished: 0, lines: 0, hiddenThen: 0, toldOtherwise: 0, faults: [], seen: new Map() });
/** Where the ten reigns stood after three years. */
const played: { id: string; s: State }[] = [];
const first = (faults: string[]): string[] => [...new Set(faults)].slice(0, 8);

describe('the back of a picture', () => {
  it.each([
    ['sends-the-best', 1], ['every-free-act', 2], ['one-costly-promise', 3], ['burns-one-town', 4], ['tells-every-rival', 5], ['hoards-grain', 6],
    ['monkey', 7], ['attacks-the-weakest', 8], ['one-kindness-early', 9], ['way-hand', 10],
  ])('tells only true reasons, and nothing before midwinter: %s, seed %i', async (id, seed) => {
    const sum = none();
    let next = 0;
    const r = campaign(k, { world: world(seed), who: await playerCalled(id), days: 3 * YEAR, each: ({ s }) => {
      if (s.slices.time.now < next) return;
      next = s.slices.time.now + 30 * DAY;
      turn(s, sum);
    } });
    turn(r.s, sum);
    played.push({ id, s: r.s });
    expect(first(sum.faults)).toEqual([]);
    expect(sum.finished).toBeGreaterThan(0);
  }, 60_000);

  it('loses a reason as soon as somebody keeps it from the leader, or the leader was told otherwise', () => {
    let hid = 0, lied = 0;
    for (const { id, s } of played) {
      const me = leaderOf(s);
      for (const [i, p] of k.view(s, me).hem.entries()) for (const l of p.back) {
        const f = s.facts[l.fact!]!;
        // Nobody can hide from the leader what the leader did.
        if (f.by === me) continue;
        const now = (x: State): (string | null)[] => k.view(x, me).hem[i]!.back.map((b) => b.fact);
        const keeper = Object.keys(s.slices.court.people).find((who) => who !== me)! as typeof me;
        const forgot = (x: State): State => { x.slices.court.heard[me] = (x.slices.court.heard[me] ?? []).filter((h) => h.fact !== f.id); return x; };
        const kept = forgot(copy(s));
        (kept.slices.mind.silences[keeper] ??= []).push({ fact: f.id, about: me, rung: 3, because: 'fear' });
        expect(now(kept), `${id}: "${l.text}", and somebody keeps it from the leader`).not.toContain(f.id);
        hid++;
        const told = forgot(copy(s));
        told.slices.court.heard[me]!.push({ fact: f.id, as: { said: 'something else' } as never, from: keeper, at: s.slices.time.now, how: 'told' });
        expect(now(told), `${id}: "${l.text}", and the leader was told otherwise`).not.toContain(f.id);
        lied++;
      }
    }
    expect([hid, lied].every((n) => n > 2), `${hid} hidden, ${lied} told otherwise`).toBe(true);
  }, 60_000);

  it('holds back nothing once the reign is over', async () => {
    const sum = none();
    let { s } = campaign(k, { world: world(5), who: await playerCalled('tells-every-rival'), after: 30 });
    // The visitors take a day or two before the thirty years begin.
    for (let v = k.view(s, leaderOf(s)); s.slices.chronicle.end?.stage !== 'the-back'; v = k.view(s, leaderOf(s))) {
      const f = v.can.find((x) => x.verb === 'wait')!;
      s = k.play(s, { by: v.me.id, verb: 'wait', to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: s.slices.time.now + YEAR * DAY }).state;
    }
    turn(s, sum);
    expect(first(sum.faults)).toEqual([]);
    expect(sum.lines).toBeGreaterThan(0);
  }, 60_000);
});
