/** Section 8 of docs/plan/time-and-trouble.md: the four protections of the door, over all campaigns, and its switch. Any that is broken refuses the work. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, FactId, FactKind, FactOf, Int, Kit, LineKey, Minute, PersonId, PlaceId, Setup, State, View, Whereabouts } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { part } from '@holds/whole';
import { AUTHORS, DAY, SEEDS, SETUP, STUBBED, TIMEOUT, YEAR, actOf, campaign, campaigns, kernelWith, nextMorning, open, played, wait, type See, type Small } from './helper.ts';

/** The game opens in the evening of day 0. What people knew before that wakes nobody. */
const MONTH = 43200, OPENS = 1320;

/** When it was first known beside the leader, the leader included, and at the leader's `seat` without the leader. From `over` on no rider is needed. */
interface Alarm { fact: FactId; beside: Minute | null; seat: Minute | null; rider: Minute | null; over: Minute | null }
/** "Four kinds stop the clock in the minute somebody beside you knows. If only your seat knows, a rider leaves within 240 minutes." A breath may end first, and in the field it takes 30 minutes. */
function sleptThrough(alarms: readonly Alarm[], wakes: readonly Fact[], stops: readonly Minute[], end: Minute): string[] {
  return alarms.flatMap(({ fact, beside, seat, rider, over }) => {
    const woke = wakes.some((w) => w.at === beside && w.cause.includes(fact)) && stops.some((t) => t >= beside! && t <= beside! + 30);
    const late = seat !== null && seat + 240 < Math.min(end, over ?? end) && (rider === null || rider > seat + 240);
    return [...(beside !== null && !woke ? [`${fact} was known beside you at ${beside} and the clock ran on`] : []), ...(late ? [`${fact} was known at your seat at ${seat} and no rider left`] : [])];
  });
}

/**
 * "Every `Held` is told within 43,200 minutes, with `by` and the first reason of `because`, which rests on a real fact." Whoever takes over the door tells it too.
 * And section 12: if the news is about the doorkeeper, "the telling names somebody else as its source".
 */
function untold(held: readonly FactOf<'held'>[], told: readonly FactOf<'told-late'>[], fact: (id: FactId) => Pick<Fact, 'by' | 'who'> | undefined, end: Minute): string[] {
  return held.filter((h) => h.at + MONTH < end).flatMap((h) => {
    const t = told.find((x) => x.data.news === h.data.news && x.at >= h.at), rests = t?.because?.[0].fact;
    if (!t || t.at > h.at + MONTH) return [`${h.data.news}, held at ${h.at}, was not told within thirty days`];
    const news = fact(h.data.news), own = t.by && (news?.by === t.by || news?.who.includes(t.by)) && t.who.every((p) => p === t.by);
    return [
      ...(t.by ? [] : [`${t.id} does not name who held it`]), ...(rests && fact(rests) ? [] : [`${t.id} has no reason that rests on a fact`]),
      ...(own ? [`${t.id} names nobody but the doorkeeper it is about`] : []),
    ];
  });
}

interface Look { at: Minute; shows: { fact: FactId | null; key: LineKey; day: Int }[] }
const shows = (l: Look, s: FactOf<'sign'>): boolean => l.shows.some((x) => x.day === Math.floor(s.at / DAY) && (x.fact === s.id || (x.fact === null && x.key === s.data.line)));
/**
 * "For every `Held`, two facts of kind `sign` caused by it are seen before the telling. For every two such signs, one with an innocent cause appears. Each is
 * written under Meanwhile with its day and stays there for thirty days. After a new one the run slows to one day a second for two days. The screen that brings
 * the telling still shows both. The test counts the views that `run` yields." So each of the two mornings after a sign needs a view.
 */
function poorSigns(held: readonly FactOf<'held'>[], told: readonly FactOf<'told-late'>[], signs: readonly FactOf<'sign'>[], innocent: (s: FactOf<'sign'>) => boolean, looks: readonly Look[], end: Minute): string[] {
  const of = (h: FactOf<'held'>) => signs.filter((s) => s.cause.includes(h.id) || s.cause.includes(h.data.news)), bad: string[] = [];
  // "An innocent one has another" cause (contracts). The signs of the sky have none, and are Land's.
  const mine = held.flatMap(of), others = signs.filter((s) => s.cause.length > 0 && !mine.includes(s) && innocent(s));
  for (const h of held) {
    const t = told.find((x) => x.data.news === h.data.news && x.at >= h.at);
    if (!t) continue;
    if (of(h).filter((s) => looks.some((l) => l.at < t.at && shows(l, s))).length < 2) bad.push(`fewer than two signs of ${h.data.news} were seen before ${t.at}`);
    const telling = looks.find((l) => l.at >= t.at);
    if (telling && of(h).filter((s) => shows(telling, s)).length < 2) bad.push(`the telling ${t.id} does not show two signs`);
  }
  if (others.length < Math.floor(mine.length / 2)) bad.push(`${others.length} innocent signs beside ${mine.length} true ones`);
  for (const s of [...mine, ...others]) {
    const gone = looks.find((l) => l.at >= s.at && l.at < s.at + 30 * DAY && !shows(l, s));
    if (gone) bad.push(`the sign ${s.id} of ${s.at} is not shown at ${gone.at}`);
    for (const m of [nextMorning(s.at), nextMorning(s.at) + DAY]) if (m + DAY <= end && !looks.some((l) => l.at >= m && l.at < m + DAY)) bad.push(`no view on the morning ${m} after the sign ${s.id}`);
  }
  return bad;
}
const steps = new Set([...content.affairs.flatMap((k) => k.ways.map((w) => w.sign)), ...content.stones.flatMap((s) => s.signs)]);

// ------------------------------------------------------------------ what a campaign is watched for

/** The town of a spot, or the link of a road that people walk together. */
const town = (at: Whereabouts): string => (typeof at === 'string' ? at.split('/')[0]! : `${at.road.join('>')} ${at.due}`);
/** Court alone can say who is under a roof. */
const court = () => part('court', STUBBED)({ ask: {} as Kit['ask'], content, tune: (id) => content.knobs.find((k) => k.id === id)?.value ?? 0 }).api;
/** Feed `see` to a campaign, and ask afterwards what was broken. */
function watch(under: (roof: PlaceId, s: State) => PersonId[] = court().under) {
  const facts = new Map<FactId, Fact>(), alarms = new Map<FactId, Alarm>(), came = new Map<PersonId, Minute>(), known = new Set<FactId>(), looks: Look[] = [];
  let roof: PersonId[] = [];
  const see: See = (s, v, fresh) => {
    const me = v.me.id, { time: { bodies }, court: { people, heard } } = s.slices, home = people[me]?.home ?? 'l:none', here = bodies[me] ? town(bodies[me].at) : 'nowhere';
    const now = under(home, s), family = [...now, ...roof, ...(people[me]?.kin.map((k) => k.who) ?? [])];
    roof = now; // Whoever died is no longer under it, and was at the last look.
    const counts = (f: Fact): boolean =>
      f.kind === 'enemy-in-sight' ? f.where !== null && [here, home].includes(town(f.where))
      : f.kind === 'fire' ? f.where !== null && town(f.where) === here
      : f.kind === 'person.died' ? f.who.some((p) => p !== me && family.includes(p))
      : f.kind === 'office' && f.who.includes(me);
    for (const f of fresh) {
      facts.set(f.id, f);
      if (f.kind === 'came' && f.by) came.set(f.by, f.at);
      if (f.at >= 0 && counts(f)) alarms.set(f.id, { fact: f.id, beside: null, seat: null, rider: null, over: null });
      if (f.kind === 'set-out' && f.where && town(f.where) === home) for (const id of f.cause) { const a = alarms.get(id); if (a) a.rider ??= f.at; }
    }
    for (const h of heard[me] ?? []) known.add(h.fact);
    /** When it was first known there: somebody heard it there, or came and had heard it. Infinity: nobody knows it. */
    const knew = (where: string, fact: FactId): Minute => Math.min(...(Object.keys(bodies) as PersonId[]).filter((p) => town(bodies[p]!.at) === where)
      .flatMap((p) => (heard[p] ?? []).filter((h) => h.fact === fact).map((h) => Math.max(h.at, came.get(p) ?? 0))));
    for (const a of alarms.values()) if (a.over === null) {
      const at = knew(here, a.fact), seat = here === home ? Infinity : knew(home, a.fact), since = came.get(me) ?? OPENS;
      if (seat < Infinity) a.seat ??= seat;
      if (at < Infinity) {
        a.over = Math.max(at, since);
        if (at >= since) a.beside = at; // Otherwise the leader came to a place that knew it, and coming was the stop.
      } else if (facts.get(a.fact)!.at < v.now - 60 * DAY) a.over = v.now;
    }
    looks.push({ at: v.now, shows: v.meanwhile.flatMap((l) => (l.at === undefined ? [] : [{ fact: l.fact, key: l.key, day: Math.floor(l.at / DAY) }])) });
  };
  const all = <K extends FactKind>(kind: K): FactOf<K>[] => [...facts.values()].filter((f): f is FactOf<K> => f.kind === kind);
  const broken = (stops: readonly Minute[], end: Minute): Record<'slept' | 'untold' | 'signs', string[]> => ({
    slept: sleptThrough([...alarms.values()], all('wake'), stops, end),
    untold: untold(all('held'), all('told-late'), (id) => facts.get(id), end),
    signs: poorSigns(all('held'), all('told-late'), all('sign'), (s) => !steps.has(s.data.line), looks, end),
  });
  return { see, broken, all, facts, known };
}
let w: ReturnType<typeof watch>, kept: ReturnType<typeof w.broken>[] | undefined;
const all = () => (kept ??= Array.from(campaigns(() => (w = watch()).see), (c) => w.broken(c.stops.map((s) => s.at), c.end)));

describe('the protections of section 8, over all campaigns', () => {
  const none = (which: 'slept' | 'untold' | 'signs') => () => expect(all().flatMap((b) => b[which])).toEqual([]);
  played('1. an enemy, a fire, a death under your roof and a move against your office stop the clock', none('slept'), TIMEOUT);
  played('2. everything held is told within thirty days, by name, with a reason, and with another source if it is about the doorkeeper', none('untold'), TIMEOUT);
  played('3. two signs come before the telling, an innocent one beside them, and all stay thirty days', none('signs'), TIMEOUT);

  played('4. a standing word, an open watch or another doorkeeper changes what happens to the next such matter', () => {
    const k = kernelWith(), word: string[] = [], lost: string[] = [], changed = { watch: false, keeper: false };
    for (const seed of SEEDS) {
      const before = fate(k, seed, AUTHORS.waits());
      expect(before.news, `the first letter of world ${seed} is held`).not.toBeNull();
      const news = before.news!, morning = nextMorning(before.at - 1) - DAY, names: unknown[] = [news.by, news.where, news.act?.about, ...news.who];
      /** The same world with one act more. Empty: it was not offered. */
      const instead = (at: Minute, act: (v: View) => Act | null): string[] => { const who = changing(at, act), { how } = fate(k, seed, who, news); return who.did ? [how] : []; };
      word.push(...instead(morning, (v) => {
        const known = [...names, ...v.powers.filter((p) => p.head === news.by).map((p) => p.id)];
        const f = open(v, 'order').find((x) => x.aims.includes('wake-me') && x.about.some((r) => known.includes(r)));
        return f ? actOf(v, f, { about: f.about.find((r) => known.includes(r))! }, 'wake-me') : null;
      }));
      // In the watch in which it comes, or on the next morning, while the bearer may still be there.
      const watch = [Math.floor((before.at - 121) / 240) * 240 + 120, nextMorning(before.at)].flatMap((at) => instead(at, (v) => {
        const f = open(v, 'see').find((x) => x.to.length === 0);
        return f ? actOf(v, f) : null;
      }));
      const keeper = [0, 1, 2, 3].flatMap((i) => instead(morning, (v) => {
        const f = open(v, 'appoint').find((x) => x.about.some((r) => r.startsWith('j:doorkeeper'))), who = f?.to[i];
        return f && who ? actOf(v, f, { to: [who] }) : null;
      }));
      changed.watch ||= watch.some((how) => how !== before.how);
      changed.keeper ||= keeper.some((how) => how !== before.how);
      lost.push(...[...watch, ...keeper].filter((how) => how === LOST));
    }
    // "A standing word 'wake me for this' is always obeyed."
    expect([word.length > 0, word.filter((how) => how !== WOKE)]).toEqual([true, []]);
    expect([changed, lost]).toEqual([{ watch: true, keeper: true }, []]);
  }, TIMEOUT);

  played('with the switch at 0 nothing is held, and what was held stops the clock', () => {
    for (const seed of SEEDS) {
      const { news } = fate(kernelWith(), seed, AUTHORS.waits()), off = fate(kernelWith({ 'door.decides': 0 }), seed, AUTHORS.waits(), news ?? undefined);
      expect([news !== null, off.how, off.held], `world ${seed}`).toEqual([true, WOKE, 0]);
    }
  }, TIMEOUT);
});

const WOKE = 'stopped the clock', LOST = 'reached nobody';
/** The first reign of a browser: section 9 makes sure that its first letter is held. */
const FIRST: Setup = { ...SETUP, first: true };
/** What became of the first thing that was held, or of `news` from another run of the same world. Who held it is no difference in itself. */
function fate(k: ReturnType<typeof kernelWith>, seed: Int, who: Small, news?: Fact): { news: Fact | null; at: Minute; how: string; held: Int } {
  const w = watch();
  campaign(k, seed, who, { until: 50 * DAY, setup: FIRST, see: w.see });
  const same = (f: Fact | undefined) => f !== undefined && (!news || (f.kind === news.kind && f.by === news.by && f.where === news.where && Math.abs(f.at - news.at) < DAY));
  const held = w.all('held'), h = held.find((x) => same(w.facts.get(x.data.news))), told = w.all('told-late').find((x) => x.data.news === h?.data.news);
  const it = h ? w.facts.get(h.data.news) : news && [...w.facts.values()].find(same), woke = it && w.all('wake').some((x) => x.cause.includes(it.id));
  const how = h ? `held until ${told?.at}` : woke ? WOKE : it && w.known.has(it.id) ? 'came in' : LOST;
  return { news: it ?? null, at: h?.at ?? 0, how, held: held.length };
}
/** Waits, does one thing at that minute, and waits on. */
function changing(at: Minute, act: (v: View) => Act | null): Small & { did: boolean } {
  let asked = false;
  const who = { name: 'waits', did: false, choose(v: View): Act {
    const now = !asked && v.now >= at && v.scene.kind === 'map', a = now ? act(v) : null;
    asked ||= now;
    who.did ||= a !== null;
    return a ?? wait(v, v.now < at ? at : null);
  } };
  return who;
}

// ------------------------------------------------------------------ the measures themselves, on small lists made by hand

const fact = <K extends FactKind>(kind: K, id: FactId, day: number, more: Partial<Record<keyof FactOf<K>, unknown>> = {}): FactOf<K> =>
  ({ id, kind, at: day * DAY, by: 'p:door', who: [], where: 'l:home', act: null, charges: [], cause: [], seenBy: [], data: null, ...more }) as unknown as FactOf<K>;
const HELD = fact('held', 'f:held', 10, { data: { news: 'f:letter' } });
const told = (day: number, more: Partial<FactOf<'told-late'>> = {}) => fact('told-late', 'f:told', day, { data: { news: 'f:letter', heldFor: 0 }, because: [{ fact: 'f:real' }], ...more });

it('1. wants the clock to stop in the same minute, or a rider within a watch', () => {
  const wake = [fact('wake', 'f:w', 5, { cause: ['f:fire'] })], at = 5 * DAY, alarm = (more: Partial<Alarm>): Alarm => ({ fact: 'f:fire', beside: null, seat: null, rider: null, over: more.beside ?? null, ...more });
  const say = (more: Partial<Alarm>, stops: Minute[] = []) => sleptThrough([alarm(more)], wake, stops, YEAR).length;
  expect([say({ beside: at }, [at + 5]), say({ beside: at }), say({ beside: at - 1 }, [at])]).toEqual([0, 1, 1]);
  expect([say({ seat: at, rider: at + 240 }), say({ seat: at, rider: at + 241 }), say({ seat: at }), say({ seat: at, over: at + 100 }), say({ seat: at, over: at + 300 })]).toEqual([0, 1, 1, 0, 1]);
});

const seen = (now: Minute) => ({ now, me: { id: 'p:you' }, meanwhile: [] }) as unknown as View;
const state = (at: Record<PersonId, PlaceId>, heard: Record<PersonId, [FactId, Int][]> = {}) => ({ slices: {
  time: { bodies: Object.fromEntries(Object.entries(at).map(([p, place]) => [p, { at: place }])) },
  court: { people: { 'p:you': { home: 'l:home', kin: [] } }, heard: Object.fromEntries(Object.entries(heard).map(([p, hs]) => [p, hs.map(([f, day]) => ({ fact: f, at: day * DAY }))])) },
} }) as unknown as State;
const died = fact('person.died', 'f:groom', 5, { who: ['p:groom'], where: 'l:far' }), came = (by: PersonId, day: number) => fact('came', 'f:came', day, { by });

it('1. finds out who knew it beside the leader, and leaves alone what happened far away', () => {
  const roof: PersonId[] = ['p:groom'], w = watch(() => [...roof]), at = { 'p:you': 'l:home', 'p:door': 'l:home/gate', 'p:far': 'l:far' } as const;
  w.see(state(at), seen(4 * DAY), []);
  roof.pop();
  const other = [fact('fire', 'f:other', 5, { where: 'l:far' }), fact('person.died', 'f:stranger', 5, { who: ['p:stranger'] }), fact('said', 'f:said', 5)];
  w.see(state(at, { 'p:door': [['f:fire', 5], ['f:other', 5], ['f:stranger', 5], ['f:said', 5]], 'p:far': [['f:groom', 5]] }), seen(6 * DAY), [fact('fire', 'f:fire', 5), died, ...other]);
  expect(w.broken([], YEAR).slept).toEqual([`f:fire was known beside you at ${5 * DAY} and the clock ran on`]);
  // The witness knew it for two days. It is known beside the leader from the minute the witness comes.
  w.see(state({ ...at, 'p:far': 'l:home' }, { 'p:far': [['f:groom', 5]] }), seen(8 * DAY), [came('p:far', 7)]);
  expect(w.broken([], YEAR).slept[1]).toBe(`f:groom was known beside you at ${7 * DAY} and the clock ran on`);
});
it('1. finds out that a rider left too late, also if the rider was there before anybody looked, and none is missed if the leader came home', () => {
  const w = watch(() => ['p:groom']), away = { 'p:you': 'l:mill', 'p:door': 'l:home' } as const, why = { cause: ['f:groom'] };
  w.see(state(away, { 'p:door': [['f:groom', 5]], 'p:you': [['f:groom', 5.5]] }), seen(5.5 * DAY), [died, fact('set-out', 'f:rode', 5.4, why), fact('wake', 'f:wake', 5.5, why)]);
  expect(w.broken([5.5 * DAY], YEAR).slept).toEqual([`f:groom was known at your seat at ${5 * DAY} and no rider left`]);
  const back = watch(() => ['p:groom']);
  back.see(state(away, { 'p:door': [['f:groom', 5]] }), seen(5 * DAY), [died]);
  back.see(state({ ...away, 'p:you': 'l:home' }, { 'p:door': [['f:groom', 5]] }), seen(5.1 * DAY), [came('p:you', 5.1)]);
  expect(back.broken([], YEAR).slept).toEqual([]);
});

it('2. wants the telling within thirty days, a name and a real reason', () => {
  const some = { by: null, who: [] }, about = (who: PersonId) => (id: FactId) => (id === 'f:real' ? some : { by: null, who: [who] });
  const say = (list: FactOf<'told-late'>[], fact = about('p:one')) => untold([HELD], list, fact, YEAR).length;
  expect([say([told(40)]), say([told(41)]), say([]), say([told(20, { by: null })]), say([told(20, { by: 'p:other' })])]).toEqual([0, 1, 1, 1, 0]);
  expect(untold([HELD], [told(20)], () => undefined, YEAR)).toEqual(['f:told has no reason that rests on a fact']);
  expect(untold([HELD], [], () => some, 30 * DAY)).toEqual([]);
  expect([say([told(20)], about('p:door')), say([told(20, { who: ['p:groom'] })], about('p:door'))]).toEqual([1, 0]);
});

it('3. wants two signs before the telling, one innocent beside them, and all of them shown', () => {
  const sign = (id: FactId, day: number, cause: FactId) => fact('sign', id, day, { data: { line: id }, cause: [cause] });
  const signs = [sign('f:bowl', 12, 'f:held'), sign('f:mud', 14, 'f:letter'), sign('f:dog', 15, 'f:nothing')];
  const looks = Array.from({ length: 60 }, (_, i): Look => ({ at: i * DAY + 360, shows: signs.filter((s) => s.at <= i * DAY && i - s.at / DAY < 30).map((s) => ({ fact: s.id, key: 'x', day: s.at / DAY })) }));
  const say = (list = signs, seen = looks, on = 20) => poorSigns([HELD], [told(on)], list, () => true, seen, 60 * DAY);
  expect(say()).toEqual([]);
  expect(say(signs.slice(0, 2))).toEqual(['0 innocent signs beside 2 true ones']);
  expect(say([...signs.slice(0, 2), { ...signs[2]!, cause: [] }])).toEqual(['0 innocent signs beside 2 true ones']);
  expect(say(signs, looks, 13)).toHaveLength(2);
  expect(say(signs, looks.map((l) => ({ ...l, shows: l.shows.map((x) => ({ ...x, day: x.day + 1 })) })))).not.toEqual([]);
  expect(say(signs, looks.filter((l) => l.at !== 13 * DAY + 360))).toEqual([`no view on the morning ${13 * DAY + 360} after the sign f:bowl`]);
  expect(say(signs, looks.map((l) => (l.at > 30 * DAY ? { ...l, shows: [] } : l)))).toHaveLength(3);
});
