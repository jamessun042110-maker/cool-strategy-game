/** Section 8 of docs/plan/time-and-trouble.md: the four protections of the door, over all campaigns, and its switch. Any that is broken refuses the work. */
import { describe, expect, it } from 'vitest';
import type { Act, Fact, FactId, FactKind, FactOf, Int, Kit, LineKey, Minute, PersonId, PlaceId, Setup, State, View, Whereabouts } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { part } from '@holds/whole';
import { AUTHORS, DAY, SEEDS, SETUP, STUBBED, TIMEOUT, YEAR, actOf, campaign, campaigns, kernelWith, nextMorning, open, played, wait, type See, type Small } from './helper.ts';

const MONTH = 43200;
type News = Pick<Fact, 'id' | 'at' | 'who' | 'by' | 'cause'>;
const isA = <K extends FactKind>(kind: K) => (f: Fact): f is FactOf<K> => f.kind === kind;

// ------------------------------------------------------------------ 1. Four kinds stop the clock

/** `beside`: the minute in which somebody beside the leader, or the leader, first knew. `seat`: the same for the leader's town while the leader is away. */
interface Alarm { fact: FactId; beside: Minute | null; seat: Minute | null; rider: Minute | null }
/** "Four kinds stop the clock in the minute somebody beside you knows. If only your seat knows, a rider leaves within 240 minutes." A breath may end first, and in the field it takes 30 minutes. */
function sleptThrough(alarms: readonly Alarm[], wakes: readonly News[], stops: readonly Minute[], end: Minute): string[] {
  return alarms.flatMap(({ fact, beside, seat, rider }) => {
    const woke = wakes.some((w) => w.at === beside && w.cause.includes(fact)) && stops.some((t) => t >= beside! && t <= beside! + 30);
    const late = seat !== null && seat + 240 < Math.min(end, beside ?? end) && (rider === null || rider > seat + 240);
    return [...(beside !== null && !woke ? [`${fact} was known beside you at ${beside} and the clock ran on`] : []), ...(late ? [`${fact} was known at your seat at ${seat} and no rider left`] : [])];
  });
}

// ------------------------------------------------------------------ 2. Everything held is told

/** "Every `Held` is told within 43,200 minutes, with `by` and the first reason of `because`, which rests on a real fact." */
function untold(held: readonly FactOf<'held'>[], told: readonly FactOf<'told-late'>[], exists: (id: FactId) => boolean, end: Minute): string[] {
  return held.filter((h) => h.at + MONTH < end).flatMap((h) => {
    const t = told.find((x) => x.data.news === h.data.news && x.at >= h.at), rests = t?.because?.[0].fact;
    if (!t || t.at > h.at + MONTH) return [`${h.data.news}, held at ${h.at}, was not told within thirty days`];
    return [...(h.by && (t.by === h.by || t.who.includes(h.by)) ? [] : [`${t.id} does not name who held it`]), ...(rests && exists(rests) ? [] : [`${t.id} has no reason that rests on a fact`])];
  });
}

// ------------------------------------------------------------------ 3. Two signs, and both stay

interface Shown { fact: FactId | null; key: LineKey; day: Int }
interface Look { at: Minute; shows: Shown[] }
const shows = (l: Look, s: FactOf<'sign'>): boolean => l.shows.some((x) => x.day === Math.floor(s.at / DAY) && (x.fact === s.id || (x.fact === null && x.key === s.data.line)));
/**
 * "For every `Held`, two facts of kind `sign` caused by it are seen before the telling. For every two such signs, one with an innocent cause appears. Each is
 * written under Meanwhile with its day and stays there for thirty days. After a new one the run slows to one day a second for two days. The screen that brings
 * the telling still shows both. The test counts the views that `run` yields." So each of the two mornings after a sign needs a view.
 */
function poorSigns(held: readonly FactOf<'held'>[], told: readonly FactOf<'told-late'>[], signs: readonly FactOf<'sign'>[], innocent: (s: FactOf<'sign'>) => boolean, looks: readonly Look[], end: Minute): string[] {
  const of = (h: FactOf<'held'>) => signs.filter((s) => s.cause.includes(h.id) || s.cause.includes(h.data.news)), bad: string[] = [];
  const mine = held.flatMap(of), others = signs.filter((s) => !mine.includes(s) && innocent(s));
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
    const next = nextMorning(s.at);
    for (const m of [next, next + DAY]) if (m + DAY <= end && !looks.some((l) => l.at >= m && l.at < m + DAY)) bad.push(`no view on the morning ${m} after the sign ${s.id}`);
  }
  return bad;
}
const steps = new Set([...content.affairs.flatMap((k) => k.ways.map((w) => w.sign)), ...content.stones.flatMap((s) => s.signs)]);

// ------------------------------------------------------------------ what a campaign is watched for

const town = (at: Whereabouts): string => (typeof at === 'string' ? at.split('/')[0]! : JSON.stringify(at));
/** Court alone can say who is under a roof. */
const court = part('court', STUBBED);
const tune: Kit['tune'] = (id) => content.knobs.find((k) => k.id === id)?.value ?? 0;
type Under = (roof: PlaceId, s: State) => PersonId[];
const first = (at: readonly Minute[]): Minute | null => (at.length > 0 ? Math.min(...at) : null);
/** Feed `see` to a campaign, and ask afterwards what was broken. */
function watch(under: Under = court({ ask: {} as Kit['ask'], content, tune }).api.under) {
  const facts = new Map<FactId, Fact>(), alarms = new Map<FactId, Alarm>(), over = new Set<FactId>(), looks: Look[] = [];
  let place = '', since = 0, roof: PersonId[] = [];
  const see: See = (s, v, fresh) => {
    const me = v.me.id, { time: { bodies }, court: { people, heard } } = s.slices, home = people[me]?.home ?? 'l:none', here = bodies[me] ? town(bodies[me].at) : 'nowhere';
    const now = under(home, s), family = [...now, ...roof, ...(people[me]?.kin.map((k) => k.who) ?? [])];
    roof = now; // Whoever died is no longer under it, and was at the last look.
    if (here !== place) { place = here; since = v.now; }
    const counts = (f: Fact): boolean =>
      f.kind === 'enemy-in-sight' ? f.where !== null && [here, home].includes(town(f.where))
      : f.kind === 'fire' ? f.where !== null && town(f.where) === here
      : f.kind === 'person.died' ? f.who.some((p) => p !== me && family.includes(p))
      : f.kind === 'office' && f.who.includes(me);
    for (const f of fresh) {
      facts.set(f.id, f);
      if (f.at >= 0 && counts(f)) alarms.set(f.id, { fact: f.id, beside: null, seat: null, rider: null });
      if (f.kind === 'set-out' && f.where && town(f.where) === home) for (const id of f.cause) { const a = alarms.get(id); if (a) a.rider ??= f.at; }
    }
    const at = (who: PersonId, fact: FactId): Minute[] => (heard[who] ?? []).filter((h) => h.fact === fact).map((h) => h.at);
    const knew = (where: string, fact: FactId): Minute[] => (Object.keys(bodies) as PersonId[]).filter((p) => p !== me && town(bodies[p]!.at) === where).flatMap((p) => at(p, fact));
    for (const a of alarms.values()) if (!over.has(a.fact)) {
      const others = knew(here, a.fact), known = [...at(me, a.fact), ...others.filter((t) => t >= since)];
      if (known.length > 0) a.beside = Math.min(...known);
      else if (here !== home) a.seat ??= first(knew(home, a.fact));
      // Whoever comes to a place that knows it already has stopped by coming.
      if (others.length > 0 || known.length > 0 || facts.get(a.fact)!.at < v.now - 60 * DAY) over.add(a.fact);
    }
    looks.push({ at: v.now, shows: v.meanwhile.flatMap((l) => (l.at === undefined ? [] : [{ fact: l.fact, key: l.key, day: Math.floor(l.at / DAY) }])) });
  };
  const all = <K extends FactKind>(kind: K): FactOf<K>[] => [...facts.values()].filter(isA(kind));
  const broken = (stops: readonly Minute[], end: Minute): Record<'slept' | 'untold' | 'signs' | 'source', string[]> => ({
    slept: sleptThrough([...alarms.values()], all('wake'), stops, end),
    untold: untold(all('held'), all('told-late'), (id) => facts.has(id), end),
    signs: poorSigns(all('held'), all('told-late'), all('sign'), (s) => !steps.has(s.data.line), looks, end),
    source: selfNamed(all('held'), all('told-late'), (id) => facts.get(id)),
  });
  return { see, broken, all, facts };
}
/** Section 12: if the news is about the doorkeeper, "the telling names somebody else as its source". */
function selfNamed(held: readonly FactOf<'held'>[], told: readonly FactOf<'told-late'>[], fact: (id: FactId) => News | undefined): string[] {
  return told.filter((t) => {
    const by = held.find((h) => h.data.news === t.data.news)?.by, news = fact(t.data.news);
    return by && news && (news.by === by || news.who.includes(by)) && !t.who.some((p) => p !== by);
  }).map((t) => `${t.id} names nobody but the doorkeeper it is about`);
}
let kept: ReturnType<ReturnType<typeof watch>['broken']>[] | undefined;
function all() {
  if (kept) return kept;
  kept = [];
  let w = watch();
  for (const c of campaigns(() => (w = watch()).see)) kept.push(w.broken(c.stops.map((s) => s.at), c.end));
  return kept;
}

describe('the protections of section 8, over all campaigns', () => {
  const none = (which: 'slept' | 'untold' | 'signs' | 'source') => () => expect(all().flatMap((b) => b[which])).toEqual([]);
  played('1. an enemy, a fire, a death under your roof and a move against your office stop the clock', none('slept'), TIMEOUT);
  played('2. everything held is told within thirty days, by name and with a reason', none('untold'), TIMEOUT);
  played('3. two signs come before the telling, an innocent one beside them, and all stay thirty days', none('signs'), TIMEOUT);
  played('and news about the doorkeeper names another source', none('source'), TIMEOUT);

  played('4. a standing word, an open watch or another doorkeeper changes what happens to the next such matter', () => {
    const k = kernelWith(), word: string[] = [], watches: boolean[] = [], keepers: boolean[] = [];
    for (const seed of SEEDS) {
      const before = fate(k, seed, AUTHORS.waits());
      expect(before.news, `the first letter of world ${seed} is held`).not.toBeNull();
      const news = before.news!, morning = nextMorning(before.at) - DAY, names: unknown[] = [news.by, news.where, news.act?.about, ...news.who];
      /** The same world with one act more. Null: it was not offered. */
      const instead = (at: Minute, act: (v: View) => Act | null): string | null => { const who = changing(at, act), after = fate(k, seed, who, news); return who.did ? after.how : null; };
      const woken = instead(morning, (v) => {
        const known = [...names, ...v.powers.filter((p) => p.head === news.by).map((p) => p.id)];
        const f = open(v, 'order').find((x) => x.aims.includes('wake-me') && x.about.some((r) => known.includes(r)));
        return f ? actOf(v, f, { about: f.about.find((r) => known.includes(r))! }, 'wake-me') : null;
      });
      if (woken) word.push(woken);
      const leaveOpen = (v: View) => { const f = open(v, 'see').find((x) => x.to.length === 0); return f ? actOf(v, f) : null; };
      // In the watch in which it comes, or on the next morning, while the bearer may still be there.
      for (const at of [Math.floor((before.at - 120) / 240) * 240 + 120, morning + DAY]) { const how = instead(at, leaveOpen); if (how) watches.push(how !== before.how); }
      for (let i = 0; i < 4; i++) {
        const how = instead(morning, (v) => { const f = open(v, 'appoint').find((x) => x.about.some((r) => r.startsWith('j:doorkeeper'))), who = f?.to[i]; return f && who ? actOf(v, f, { to: [who] }) : null; });
        if (how) keepers.push(how !== before.how);
      }
    }
    // "A standing word 'wake me for this' is always obeyed."
    expect([word.length > 0, word.filter((how) => how !== THROUGH)]).toEqual([true, []]);
    expect({ watch: watches.includes(true), keeper: keepers.includes(true) }).toEqual({ watch: true, keeper: true });
  }, TIMEOUT);

  played('with the switch at 0 nothing is held', () => {
    for (const seed of SEEDS) expect(fate(kernelWith({ 'door.decides': 0 }), seed, AUTHORS.waits()).how).toBe(THROUGH);
  }, TIMEOUT);
});

const THROUGH = 'not held';
/** The first reign of a browser: section 9 makes sure that its first letter is held. */
const FIRST: Setup = { ...SETUP, first: true };
/** What became of the first thing that was held, or of `news` from another run of the same world. */
function fate(k: ReturnType<typeof kernelWith>, seed: Int, who: Small, news?: Fact): { news: Fact | null; at: Minute; how: string } {
  const w = watch();
  campaign(k, seed, who, { until: 50 * DAY, setup: FIRST, see: w.see });
  const same = (f: Fact | undefined) => f !== undefined && (!news || (f.kind === news.kind && f.by === news.by && f.where === news.where && Math.abs(f.at - news.at) < DAY));
  const h = w.all('held').find((x) => same(w.facts.get(x.data.news))), told = w.all('told-late').find((x) => x.data.news === h?.data.news);
  return { news: (h && w.facts.get(h.data.news)) ?? null, at: h?.at ?? 0, how: h ? `held by ${h.by} until ${told?.at}` : THROUGH };
}
/** Waits, does one thing at that minute, and waits on. */
function changing(at: Minute, act: (v: View) => Act | null): Small & { did: boolean } {
  let asked = false;
  const who = { name: 'waits', did: false, choose(v: View): Act {
    if (asked || v.scene.kind !== 'map') return wait(v);
    if (v.now < at) return wait(v, at);
    asked = true;
    const a = act(v);
    who.did = a !== null;
    return a ?? wait(v);
  } };
  return who;
}

// ------------------------------------------------------------------ the measures themselves, on small lists made by hand

const fact = <K extends FactKind>(kind: K, id: FactId, day: number, more: Partial<Record<keyof FactOf<K>, unknown>> = {}): FactOf<K> =>
  ({ id, kind, at: day * DAY, by: 'p:door', who: [], where: 'l:home', act: null, charges: [], cause: [], seenBy: [], data: null, ...more }) as unknown as FactOf<K>;
const HELD = fact('held', 'f:held', 10, { data: { news: 'f:letter' } });
const told = (day: number, more: Partial<FactOf<'told-late'>> = {}) => fact('told-late', 'f:told', day, { data: { news: 'f:letter', heldFor: 0 }, because: [{ fact: 'f:real' }], ...more });

it('1. wants the clock to stop in the same minute, or a rider within a watch', () => {
  const wake = [fact('wake', 'f:w', 5, { cause: ['f:fire'] })], at = 5 * DAY, alarm = (more: Partial<Alarm>): Alarm => ({ fact: 'f:fire', beside: null, seat: null, rider: null, ...more });
  const say = (more: Partial<Alarm>, stops: Minute[] = []) => sleptThrough([alarm(more)], wake, stops, YEAR).length;
  expect([say({ beside: at }, [at + 5]), say({ beside: at }), say({ beside: at - 1 }, [at])]).toEqual([0, 1, 1]);
  expect([say({ seat: at, rider: at + 240 }), say({ seat: at, rider: at + 241 }), say({ seat: at }), say({ seat: at, beside: at + 100 }, [at + 100])]).toEqual([0, 1, 1, 1]);
});

it('1. finds out who knew it, and leaves alone what happened far away', () => {
  const w = watch(() => ['p:groom']), v = (now: Minute) => ({ now, me: { id: 'p:you' }, meanwhile: [] }) as unknown as View;
  const s = (heard: object) => ({ slices: { time: { bodies: { 'p:you': { at: 'l:home' }, 'p:door': { at: 'l:home/gate' }, 'p:far': { at: 'l:far' } } }, court: { people: { 'p:you': { home: 'l:home', kin: [] } }, heard } } }) as unknown as State;
  const facts = [fact('fire', 'f:fire', 5), fact('fire', 'f:other', 5, { where: 'l:far' }), fact('person.died', 'f:groom', 5, { who: ['p:groom'], where: 'l:far' })];
  w.see(s({}), v(4 * DAY), []);
  w.see(s({ 'p:door': [{ fact: 'f:fire', at: 5 * DAY }], 'p:far': [{ fact: 'f:groom', at: 5 * DAY }] }), v(6 * DAY), facts);
  expect(w.broken([], YEAR).slept).toEqual([`f:fire was known beside you at ${5 * DAY} and the clock ran on`]);
});

it('2. wants the telling within thirty days, a name and a real reason', () => {
  const say = (list: FactOf<'told-late'>[]) => untold([HELD], list, (id) => id === 'f:real', YEAR).length;
  expect([say([told(40)]), say([told(41)]), say([]), say([told(20, { by: 'p:other' })]), say([told(20, { by: 'p:other', who: ['p:door'] })])]).toEqual([0, 1, 1, 1, 0]);
  expect(untold([HELD], [told(20)], () => false, YEAR)).toEqual(['f:told has no reason that rests on a fact']);
  expect(untold([HELD], [], () => true, 30 * DAY)).toEqual([]);
});

it('3. wants two signs before the telling, one innocent beside them, and all of them shown', () => {
  const sign = (id: FactId, day: number, cause: FactId) => fact('sign', id, day, { data: { line: id }, cause: [cause] });
  const signs = [sign('f:bowl', 12, 'f:held'), sign('f:mud', 14, 'f:letter'), sign('f:dog', 15, 'f:nothing')];
  const looks = Array.from({ length: 60 }, (_, i): Look => ({ at: i * DAY + 360, shows: signs.filter((s) => s.at <= i * DAY && i - s.at / DAY < 30).map((s) => ({ fact: s.id, key: 'x', day: s.at / DAY })) }));
  const say = (list = signs, seen = looks, on = 20) => poorSigns([HELD], [told(on)], list, () => true, seen, 60 * DAY);
  expect(say()).toEqual([]);
  expect(say(signs.slice(0, 2))).toEqual(['0 innocent signs beside 2 true ones']);
  expect(say(signs, looks, 13)).toHaveLength(2);
  expect(say(signs, looks.filter((l) => l.at !== 13 * DAY + 360))).toEqual([`no view on the morning ${13 * DAY + 360} after the sign f:bowl`]);
  expect(say(signs, looks.map((l) => (l.at > 30 * DAY ? { ...l, shows: [] } : l)))).toHaveLength(3);
});

it('names a telling that hides behind its own subject', () => {
  const news = (about: PersonId) => () => ({ ...HELD, by: null, who: [about] });
  expect([selfNamed([HELD], [told(20)], news('p:door')).length, selfNamed([HELD], [told(20)], news('p:x')).length, selfNamed([HELD], [told(20, { who: ['p:groom'] })], news('p:door')).length]).toEqual([1, 0, 0]);
});
