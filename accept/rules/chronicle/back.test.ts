/** The back of a picture: when it can be read, whose reasons stand on it, and what is missing. */
import { describe, expect } from 'vitest';
import type { Fact, FactId, Picture } from '@holds/contracts';
import {
  about, because, crowd, deeds, DORREM, gives, HESSA, midwinter, noon, proof, reasonsIn, Reign, RIVAL, shows, TESKE, wrongOnBack, YEAR, YOU, type Word,
} from './stage.ts';

const NESSIT = 'p:nessit';
/** Forty sacks were sworn to Sallow Weir. Teske sent fewer because she was afraid of the winter, Nessit let the news lie, and the oath broke. */
function sacks(o: { hidden?: boolean; toldYou?: Word['as']; watched?: boolean } = {}): { r: Reign; oath: Fact; bent: Fact; silent: Fact; broken: Fact; p: () => Picture } {
  const r = new Reign({ watched: o.watched ?? true }).until(noon(10)), { vow, words, made } = r.swear('p:river-9');
  r.until(noon(40));
  const bent = r.deed(about('order.bent', { by: TESKE, who: ['p:river-9'], data: { aim: 'feed' }, because: because('fear'), cause: [made.id], seenBy: [TESKE, HESSA] }));
  if (o.hidden) for (const who of [TESKE, HESSA]) r.hides(who, bent);
  else r.tell(YOU, bent, { from: TESKE });
  r.until(noon(60));
  const silent = r.deed(about('store.short', { by: NESSIT, data: { sacks: 25 }, because: because('door'), cause: [bent.id], seenBy: [NESSIT, HESSA] }));
  r.tell(YOU, silent, { from: NESSIT, ...(o.toldYou === undefined ? {} : { as: o.toldYou }) });
  r.until(noon(100));
  const broken = r.deed(deeds.broken(vow, words, { where: 'l:sallow-weir', cause: [bent.id, silent.id], seenBy: [YOU, HESSA] }), crowd(16));
  return { r, oath: made, bent, silent, broken, p: () => r.sewn(broken) };
}
const linksOf = (p: Picture): FactId[] => p.back.flatMap((l) => l.fact ?? []);
const lineOf = (p: Picture, f: Fact) => p.back.find((l) => l.fact === f.id);

describe('the corner', () => {
  // look-sound-words.md 7, screens.md 9: they are finished on one and the same day of the year, "all alike".
  proof('of every picture can be lifted from the first midwinter after the deed, and of none before', () => {
    const r = new Reign({ watched: false }), days = [12, 100, 200, 300, 330, 500, 640, 700];
    days.forEach((day, i) =>
      r.plan(noon(day), deeds.built((['l:oxwait', 'l:cold-kitchen'] as const)[i % 2]!, `p:river-${i + 1}`, { because: because('want') }), crowd(16)));
    let shut = 0, open = 0;
    for (const day of [90, 200, 310, 314, 316, 330, 500, 674, 676, 900, 1036]) {
      r.until(noon(day));
      for (const p of r.view.hem) {
        const { at } = r.log.facts.find((f) => shows(p, f))!, due = midwinter(Math.floor((at - midwinter(0)) / YEAR) + 1) <= r.now;
        expect(p.finished, `a deed of day ${Math.floor(at / 1440)}, seen on day ${day}`).toBe(due);
        expect(wrongOnBack(r, p)).toEqual([]);
        if (due) open++; else { shut++; expect(p.back).toEqual([]); }
      }
    }
    expect(Math.min(shut, open)).toBeGreaterThan(3);
    // An unfinished one betrays nothing, also when somebody hides what is behind it.
    const other = sacks({ hidden: true });
    other.r.until(noon(200));
    expect([other.p().finished, other.p().back]).toEqual([false, []]);
  });
});

describe('what stands on it', () => {
  // look-sound-words.md 7, PLAN.md 2.13: the links are true, and beside each stand its reason and "who knew it and when".
  proof('Forty sacks: Teske sent fewer, and why, with somebody who knew of it and the day beside each reason', () => {
    const { r, bent, silent, p } = sacks();
    r.until(noon(320));
    expect(p().behind).toEqual(expect.arrayContaining([bent.id, silent.id]));
    for (const [f, reason] of [[bent, 'because.fear.L4'], [silent, 'because.door.L4']] as const) {
      const l = lineOf(p(), f);
      expect(l, f.kind).toBeDefined();
      expect(gives(l!, reason) && reasonsIn(l!).length === 1, `${f.kind}: ${JSON.stringify(l)}`).toBe(true);
      expect(l!.who, f.kind).not.toBeNull();
      expect(l!.at, f.kind).toBeGreaterThanOrEqual(f.at);
      expect(l!.text.trim(), f.kind).not.toBe('');
    }
    expect(wrongOnBack(r, p())).toEqual([]);
  });

  // PLAN.md 4, card 17: whatever reason stands there can be found in a fact. What happened on the same day to the same people is no cause.
  proof('a reason that belongs to another deed never strays onto it', () => {
    const r = new Reign().until(noon(20)), same = { where: 'l:oxwait' as const, who: ['p:river-17' as const] };
    const cause = r.deed(about('order.bent', { ...same, by: DORREM, data: { aim: 'guard' }, because: because('load'), seenBy: [DORREM, HESSA, YOU] }));
    const beside = r.deed(about('order.bent', { ...same, by: DORREM, data: { aim: 'guard' }, because: because('injury'), seenBy: [DORREM, HESSA, YOU] }));
    const f = r.deed(deeds.burned('l:oxwait', DORREM, { who: ['p:river-17'], cause: [cause.id], seenBy: [DORREM, HESSA, YOU] }), crowd(16));
    // The contracts on `FactBase.cause`: a free choice has none. Then the back has nothing to say, and it does not make anything up.
    const free = r.deed(deeds.opened('l:oxwait', 'p:river-17', { seenBy: [HESSA, YOU] }), crowd(16));
    const after = r.deed(about('quarrel', { ...same, by: TESKE, because: because('tie'), cause: [f.id], seenBy: [DORREM, HESSA, YOU] }));
    const p = r.until(noon(320)).sewn(f);
    expect(linksOf(p)).toContain(cause.id);
    for (const x of [beside, after]) { expect(linksOf(p)).not.toContain(x.id); expect(p.behind).not.toContain(x.id); }
    expect([gives(p.back, 'because.injury.L4'), gives(p.back, 'because.tie.L4')]).toEqual([false, false]);
    expect(wrongOnBack(r, p)).toEqual([]);
    expect(r.sewn(free).back.flatMap(reasonsIn)).toEqual([]);
  });

  // look-sound-words.md 7: "up to three".
  proof('no more than three causes stand there, however many there were', () => {
    const r = new Reign().until(noon(20)), kinds = ['load', 'fear', 'cannot', 'owed', 'door', 'habit'] as const;
    const causes = kinds.map((kind) => r.deed(about('order.bent', { by: DORREM, data: { aim: 'guard' }, because: because(kind), seenBy: [DORREM, HESSA, YOU] })));
    const f = r.deed(deeds.lost('l:nearly-there', YOU, { cause: causes.map((x) => x.id), seenBy: [DORREM, HESSA, YOU] }), crowd(16));
    const p = r.until(noon(320)).sewn(f);
    expect(new Set(linksOf(p)).size).toBeGreaterThan(0);
    expect(new Set(linksOf(p)).size).toBeLessThanOrEqual(3);
    expect(wrongOnBack(r, p)).toEqual([]);
  });

  // time-and-trouble.md 2, "Forgetting": what a picture points to is kept. A back that empties itself after three years would be a loss nobody notices.
  proof('it reads the same six years later, when the rest of that year is forgotten', () => {
    const { r, bent, silent, p } = sacks({ watched: false }), read = (): unknown => p().back.map((l) => [l.fact, l.who, l.at, reasonsIn(l)]);
    r.until(noon(320));
    const then = read();
    expect(linksOf(p())).toEqual(expect.arrayContaining([bent.id, silent.id]));
    r.until(noon(6 * 360 + 330));
    expect(read()).toEqual(then);
    expect(p().back.every((l) => l.text.trim() !== '')).toBe(true);
  });
});

describe('what is missing from it', () => {
  // PLAN.md 2.13, look-sound-words.md 7: "What somebody still hides is simply missing."
  proof('what Teske still keeps from you is not there, and neither is her reason, but the rest is', () => {
    const { r, bent, silent, p } = sacks({ hidden: true });
    r.until(noon(320));
    expect(linksOf(p())).not.toContain(bent.id);
    expect(gives(p().back, 'because.fear.L4')).toBe(false);
    expect(linksOf(p())).toContain(silent.id);
    expect(wrongOnBack(r, p())).toEqual([]);
  });

  // screens.md 9 and 15: nothing may show "that something is being held back". So a back with a secret and a lie behind it reads like one that never had them.
  proof('and nothing shows that something is missing: the back reads as if there had been no more to say', () => {
    const read = (all: boolean): unknown => {
      const r = new Reign().until(noon(20)), [secret, open, lie] = (['fear', 'load', 'door'] as const).map((kind, i) =>
        r.deed(about('store.short', { by: TESKE, data: { sacks: 20 + i }, because: because(kind), seenBy: [TESKE, HESSA] }))) as [Fact, Fact, Fact];
      for (const who of [TESKE, HESSA]) r.hides(who, secret);
      r.tell(YOU, open, { from: TESKE });
      r.tell(YOU, lie, { from: TESKE, as: { sacks: 3 } });
      const f = r.deed(deeds.lost('l:nearly-there', YOU, { cause: (all ? [secret, open, lie] : [open]).map((x) => x.id) }), crowd(16)), p = r.until(noon(320)).sewn(f);
      expect([...new Set(linksOf(p))]).toEqual([open.id]);
      return p.back;
    };
    expect(read(true)).toEqual(read(false));
  });

  // PLAN.md 2.13: "as far as it has come out". So it is read afresh each time.
  proof('it is there from the day on which it has come out, in a later year too', () => {
    const { r, bent, p } = sacks({ hidden: true });
    r.until(noon(500));
    expect(linksOf(p())).not.toContain(bent.id);
    r.comesOut(bent, HESSA);
    r.until(noon(720));
    expect(linksOf(p())).toContain(bent.id);
    expect(gives(p().back, 'because.fear.L4')).toBe(true);
    expect(wrongOnBack(r, p())).toEqual([]);
  });

  // screens.md 9, look-sound-words.md 7: a lie is absent like a secret. Otherwise the back would find every liar for you.
  proof('where somebody told you another number than the true one, nothing is there', () => {
    const { r, bent, silent, p } = sacks({ toldYou: { sacks: 3 } });
    r.until(noon(320));
    expect(linksOf(p())).toContain(bent.id);
    expect(linksOf(p())).not.toContain(silent.id);
    expect(gives(p().back, 'because.door.L4')).toBe(false);
    expect(wrongOnBack(r, p())).toEqual([]);
  });

  // PLAN.md 2.13: "At the end nothing is." look-sound-words.md 8: "The cloth turned over, nothing hidden".
  proof('at the end nothing is missing: what was hidden to your last day stands there, and so does what you were lied to about', () => {
    const { r, bent, silent, broken } = sacks({ hidden: true, toldYou: { sacks: 3 }, watched: false });
    r.until(noon(330));
    expect(linksOf(r.sewn(broken))).not.toContain(bent.id);
    r.deed(deeds.died(YOU, 'illness'));
    const last = r.end('THIS WAS THE LAST.').at(-1)!, p = r.sewn(broken, last);
    expect(linksOf(p)).toEqual(expect.arrayContaining([bent.id, silent.id]));
    expect(gives(lineOf(p, bent)!, 'because.fear.L4')).toBe(true);
    expect(wrongOnBack(r, p)).toEqual([]);
  });

  // PLAN.md 3.1 and 3.4: a rival has "a player's limited view", and a View holds what that person knows. The contracts on `System.see` say the same.
  proof('and a rival who has heard of nothing reads nothing on your cloth, neither before the end nor after it', () => {
    const { r, broken } = sacks({ hidden: true, watched: false }), seen = (): string[] => {
      const { hem, myByNames, scene } = r.k.view(r.s, RIVAL);
      return JSON.stringify([hem, myByNames, scene]).match(/"f:[^"]+"/g) ?? [];
    };
    r.until(noon(320));
    expect(linksOf(r.sewn(broken)).length).toBeGreaterThan(0);
    expect(seen()).toEqual([]);
    r.deed(deeds.died(YOU, 'illness'));
    r.end();
    expect(seen()).toEqual([]);
  });
});
