/** Mind on the calendar: who gets a life at the deal, what everybody makes of the news that reaches them, and what weeks, seasons and years do. */
import type { Ctx, Due, Fact, FactId, Fn, Heard, Inner, Int, Kit, NewFact, Outcome, PersonId, Silence, Slices, Stance, System } from '@holds/contracts';
import { fnAt, fresh } from './shs/rules.ts';
import {
  bandsOf, between, clamp, codeOf, DAY, holds, homeOf, innerOf, leaderOf, marks, MONTH, pairKey, placeIn, postsOf, QUARTER, type S, serves, SITTING, some, stanceOf, stranger, whereIs, write, YEAR,
} from './who.ts';
import { costs, through } from './between/knots.ts';
import { holdsBack, unheard } from './between/rooms.ts';
import { aloud, finishes, isHalf } from './between/pairs.ts';
import { council, falls, lately, strife, wantsOut } from './between/quarrels.ts';
import { backBy, keepIt, repays, wasItRight } from './between/asks-you.ts';
import { behind, beside, company, fades, present, seasonOf, spent, WEEK, weekOf, yearOf } from './between/seasons.ts';
import { begins, closes, down, known, opens, says, told, weekly, without } from './between/silence.ts';
import { makeCard, renew, type Known } from './person/card.ts';
import { decide, gather } from './person/decide.ts';
import { instead, moment, turns } from './person/moments.ts';
import { carries, own, picks } from './person/own.ts';
import { impact, read } from './person/read.ts';
import { reason, sentence } from './person/reasons.ts';
import * as customs from './usages/index.ts';

type C = Ctx<'mind'>;
type Out = Outcome<'mind'>;
type Made = NewFact<'quarrel' | 'broke-down' | 'person.changed' | 'sign'>;
/** A sign to be noticed later. Without a `fact` there is nothing behind it. */
type Trace = { who: PersonId; fact: FactId | null; because: Silence['because'] };
/** Weeks begin in the morning, when people are at home. */
const HALF_A_DAY = 6 * 60, MORNING = 7 * 60, FIRST = 12, KEPT = 40, MIDWINTER = 315;
const nothing = (c: C): Out => ({ mine: c.mine, facts: [], dues: [], acts: [] });
const lives = (who: PersonId, s: S): boolean => who !== leaderOf(s) && s.slices.court.people[who]?.dead === null && codeOf(who, s) !== null;

/** The people who see you every day: at your table, at your door, under your roof, and whoever comes after you. Twelve at most. */
export function household(s: S): PersonId[] {
  const { seats, doorkeeper, posts, people } = s.slices.court, leader = leaderOf(s), roof = homeOf(leader, s), all: (PersonId | null)[] = [...seats, doorkeeper];
  for (const id in s.slices.rivals.powers) { const w = s.slices.rivals.powers[id as `w:${string}`]!; if (w.head === leader) all.push(w.heir); }
  for (const id in posts) { const p = posts[id as `j:${string}`]!; if (roof && p.at.some((x) => placeIn(x) === placeIn(roof)) && (p.givenBy === leader || p.givenBy === null)) all.push(p.who); }
  for (const k of people[leader]?.kin ?? []) if (homeOf(k.who, s) === roof) all.push(k.who);
  return [...new Set(all.filter((x): x is PersonId => x !== null && lives(x, s)))].slice(0, FIRST);
}
/** Whoever rules, advises, holds a place, speaks for one, or leads men. */
function weighty(s: S): PersonId[] {
  const all: (PersonId | null)[] = [];
  for (const id in s.slices.rivals.powers) { const w = s.slices.rivals.powers[id as `w:${string}`]!; all.push(w.head, w.heir, ...w.council); }
  for (const id in s.slices.land.places) { const p = s.slices.land.places[id as `l:${string}`]!; all.push(p.holder, p.voice); }
  for (const id in s.slices.war.bands) all.push(s.slices.war.bands[id as `b:${string}`]!.captain);
  return [...new Set(all.filter((x): x is PersonId => x !== null && lives(x, s)))];
}

/** Under way since before the season began. Whoever is on the road only this morning has lived through it like everybody else. */
function awayAll(who: PersonId, s: S): boolean {
  if (whereIs(who, s) !== null) return false;
  const mine = s.about[who] ?? [], since = s.slices.time.now - QUARTER;
  for (let i = mine.length - 1; i >= 0; i--) { const f = s.facts[mine[i]!]; if (!f || f.at < since) return true; if (f.by === who && (f.kind === 'came' || f.kind === 'set-out')) return false; }
  return true;
}
/**
 * At midwinter a picture fades by one step in every function that person has not shown them all year. And what has been mended, or was with somebody who
 * is dead, or has moved nobody for three years, is let go.
 */
function forgets(who: PersonId, c: C): void {
  const now = c.s.slices.time.now, heard = c.s.slices.court.heard[who] ?? [], shown = new Set<string>(), leader = leaderOf(c.s);
  for (let i = heard.length - 1; i >= 0 && now - heard[i]!.at < YEAR; i--) { const f = c.s.facts[heard[i]!.fact]; for (const x of f?.charges ?? []) shown.add(`${f!.by} ${x.fn}`); }
  const less = (side: Stance['picture']['far'], about: PersonId): Stance['picture']['far'] => {
    const out = { ...side };
    for (const fn of Object.keys(out) as Fn[]) if (out[fn] !== 0 && !shown.has(`${about} ${fn}`)) out[fn] -= Math.sign(out[fn]);
    return out;
  };
  const at = (id: FactId): Int => c.s.facts[id]?.at ?? -YEAR, list = c.mine.stances[who]!.flatMap((x) => {
    const y: Stance = { ...x, picture: { far: less(x.picture.far, x.about), near: less(x.picture.near, x.about) }, injuries: x.injuries.filter((i) => !i.repairedBy || now - at(i.repairedBy) < YEAR) };
    const last = Math.max(-YEAR, ...[...y.sentence.from, ...y.owes.map((o) => o.fact), ...y.injuries.map((i) => i.fact), ...y.seenDoneToOthers].map(at)), open = y.injuries.some((i) => !i.repairedBy);
    const gone = x.about !== leader && !open && now - last > 3 * YEAR && !c.mine.pairs[pairKey(who, x.about)];
    return gone || JSON.stringify(y) === JSON.stringify(stranger(x.about)) ? [] : [y];
  });
  if (list.length > 0) c.mine.stances[who] = list; else delete c.mine.stances[who];
}

/** Two people begin to have to do with each other. When the two turn against their nature is rolled once, here. */
function meet(a: PersonId, b: PersonId, since: Int, c: C): Slices['mind']['pairs'][string] {
  const key = pairKey(a, b);
  return (c.mine.pairs[key] ??= { since, hardship: null, flipsAt: c.dice.int(30, 54, 'pair', key, 'turns'), parts: c.dice.int(0, 9, 'pair', key, 'parts') });
}
/** What is known of somebody who really lived. */
const lived = (k: Kit, who: PersonId): Known | undefined => k.content.figures?.find((x) => x.id === who)?.card;
/** Makes somebody's life, if they have none yet. Whoever comes nearer now reads again what they had only heard. */
function comes(k: Kit, who: PersonId, c: C, but?: FactId): boolean {
  if (c.mine.cards[who] || !lives(who, c.s)) return false;
  const me = c.s.slices.court.people[who]!, card = makeCard(me, c.s, c.dice, undefined, lived(k, who)), left = (list: PersonId[]): PersonId[] => list.filter((x) => c.s.slices.court.people[x]?.dead === null);
  // Their life is the one the deal gave them. What the years have done to it since comes on top.
  c.mine.cards[who] = renew({ ...card, talksTo: left(card.talksTo), trusts: left(card.trusts), watches: left(card.watches), caresFor: left(card.caresFor) }, me, c.s, c.dice, Math.floor(c.s.slices.time.now / QUARTER));
  for (const h of (c.s.slices.court.heard[who] ?? []).slice(-KEPT)) if (h.fact !== but) take(k, who, h, c, nothing(c), true);
  return true;
}
const keep = (c: C, who: PersonId, x: Stance): void => {
  if (JSON.stringify(x) === JSON.stringify(stranger(x.about))) return;
  const list = (c.mine.stances[who] ??= []), i = list.findIndex((y) => y.about === x.about);
  if (i >= 0) list[i] = x; else list.push(x);
};
const settle = (c: C, who: PersonId, x: Inner): void => { if (JSON.stringify(x) === JSON.stringify(fresh())) delete c.mine.inner[who]; else c.mine.inner[who] = x; };

/** One piece of news reaches one person: they read it, and it changes what they hold about somebody and how they are. */
function take(k: Kit, who: PersonId, h: Heard, c: C, out: Out, late: boolean = false): void {
  const f = c.s.facts[h.fact], now = c.s.slices.time.now;
  if (!f) return;
  if (!late) customs.heeds(k, who, f, c, out);
  if (!late && unheard(who, f, c.s)) return;
  const seen = customs.takes(k, who, { ...f, data: h.as } as Fact, c.s), first = household(c.s).includes(who);
  if (f.by !== who && seen.charges.length > 0) {
    if (f.by && h.from && h.from !== f.by) hearsay(who, f.by, h.from, c);
    const r = read(k, who, seen, c.s, !first), before = c.mine.landed[who];
    // Several acts in one sitting weigh no more together than the heaviest could alone.
    const same = before && c.s.facts[before.fact]?.by === f.by && sitting(who, before.fact, h.at, c.s), had = same ? before.load ?? 0 : 0;
    const was = innerOf(who, c.s).load, adds = clamp(had + r.inner.load - was, -3, 3) - had, load = adds > 0 && spent(who, c.s) ? 0 : adds;
    // Whoever could not go on is out of everybody's reach for a season: an act can help them, and none can weigh on them.
    // Old news read late says what they think of somebody. It has long since stopped weighing on them.
    if (!late) settle(c, who, { ...r.inner, load: clamp(was + load, 0, 10) });
    keep(c, who, r.stance);
    // A sign seen in between is no word to them. What was said last still stands when they answer.
    if (!late && f.kind !== 'sign') c.mine.landed[who] = { fact: f.id, step: r.step, load: had + load };
    const order = f.act && f.by ? f.cause.map((id) => c.s.facts[id]).find((x) => x?.kind === 'order.given' && x.by !== f.by && x.by !== who && x.who.includes(f.by!)) : undefined;
    if (order?.by && c.s.slices.court.heard[who]?.some((x) => x.fact === order.id)) keep(c, who, read(k, who, seen, c.s, !first, order.by).stance);
    if (!late) turning(who, f, c, out);
    if (load >= 2 && !late) shared(who, f, c);
    if (was < 10 && was + load >= 10 && !late) out.facts.push(breaks(who, c, f.id));
    quiet(who, f, r, c, out);
  } else quiet(who, f, null, c, out);
  if (f.by && f.by !== who && f.act?.to.includes(who)) meet(who, f.by, now, c);
}
/** Whether this reached them in the same sitting. */
function sitting(who: PersonId, fact: FactId, now: Int, s: S): boolean {
  const heard = s.slices.court.heard[who] ?? [];
  for (let i = heard.length - 1; i >= 0 && now - heard[i]!.at < SITTING; i--) if (heard[i]!.fact === fact) return true;
  return false;
}
/** Somebody they have never had to do with begins as half of what the teller has seen in them. */
function hearsay(who: PersonId, about: PersonId, from: PersonId, c: C): void {
  if (c.mine.stances[who]?.some((x) => x.about === about)) return;
  const half = (side: Stance['picture']['far']): Stance['picture']['far'] => {
    const out = { ...side };
    for (const fn of Object.keys(out) as Fn[]) out[fn] = Math.trunc(out[fn] / 2) + 0;
    return out;
  };
  const { far, near } = stanceOf(from, about, c.s).picture;
  keep(c, who, { ...stranger(about), picture: { far: half(far), near: half(near) } });
}
/** Whoever worked through the days when everything came at once has been through it together. It costs everybody something, and those more who were fast together on one job. */
function gotThrough(c: C, out: Out): void {
  for (const knot of through(c.s)) for (const who of knot.who) {
    for (const other of knot.who) if (who < other) meet(who, other, c.s.slices.time.now, c).hardship ??= knot.fact;
    if (spent(who, c.s)) continue;
    const x = innerOf(who, c.s), load = clamp(x.load + (knot.jobs.some((job) => job.includes(who) && job.some((y) => y !== who && costs(who, y, c.s))) ? 2 : 1), 0, 10);
    settle(c, who, { ...x, load });
    if (x.load < 10 && load >= 10) out.facts.push(breaks(who, c, knot.fact));
  }
}
/** Something has turned in their life: they answer it on the spot or within three days, and at your own hearth they notice whether you do anything. */
function turning(who: PersonId, f: Fact, c: C, out: Out): void {
  const now = c.s.slices.time.now, m = c.mine.cards[who] ? turns(who, f, c.s) : null, code = codeOf(who, c.s), asks = m && code && instead(who, code, f, c.s);
  if (!m) return;
  if (asks) { out.acts.push(asks); return; }
  out.dues.push({ at: now + c.dice.int(6, 60, 'moment', who, ...marks(f)) * 60, to: 'mind', what: 'moment', data: who });
  if (m.is === 'death' && homeOf(who, c.s) === homeOf(leaderOf(c.s), c.s)) out.dues.push({ at: now + 10 * DAY, to: 'mind', what: 'left-alone', data: { who, fact: f.id } });
}
/** One thing hit two people in one place hard. They have been through it together. */
function shared(who: PersonId, f: Fact, c: C): void {
  const at = whereIs(who, c.s);
  for (const id in c.mine.landed) {
    const x = c.mine.landed[id as PersonId]!, there = id === who || x.fact !== f.id || (x.load ?? 0) < 2 ? null : whereIs(id as PersonId, c.s);
    if (at && there && placeIn(there) === placeIn(at)) meet(who, id as PersonId, f.at, c).hardship ??= f.id;
  }
}
/** What a new fact does to the things somebody keeps back, and whether it is one of them itself. */
function quiet(who: PersonId, f: Fact, r: ReturnType<typeof read> | null, c: C, out: Out): void {
  const list = (c.mine.silences[who] ?? []).filter((x) => !known(who, x, c.s)).map((x) => {
    const rung = opens(who, x, f, c.s);
    if (rung !== 1) return rung !== null ? { ...x, rung } : r && closes(who, x, f, r, c.s) ? down(who, x, c.s) : x;
    const open = told(x), act = f.act?.verb === 'ask' ? null : says(who, open, c.s);
    if (act) customs.brings(act, c, out);
    return open;
  });
  const first = begins(who, f, leaderOf(c.s), c.s), mine = first && customs.begins(who, first, c.s);
  if (mine && !list.some((x) => x.fact === f.id)) {
    const others = Object.values(c.mine.silences).some((all) => all.some((x) => x.fact === f.id && x.rung === 1)), act = others ? null : says(who, mine, c.s);
    list.push(mine);
    if (act) customs.brings(act, c, out); else if (mine.rung > 1 && !Object.entries(c.mine.silences).some(([y, all]) => y !== who && all.some((x) => x.fact === f.id))) traces(who, mine, c, out);
  }
  store(c, who, list);
}
/** Whoever is the first to keep something back gives it away twice in small things. Somebody with nothing to hide does the same about as often. */
function traces(who: PersonId, x: Silence, c: C, out: Out): void {
  const now = c.s.slices.time.now, day = Math.floor(now / DAY) * DAY + MORNING, you = leaderOf(c.s);
  const what = marks(c.s.facts[x.fact]);
  const others = (Object.keys(c.mine.cards) as PersonId[]).filter((y) => y !== who && !c.mine.silences[y] && lives(y, c.s) && serves(y, you, c.s));
  const put = (id: PersonId, fact: FactId | null, n: Int): void => {
    const days = n !== 2 ? c.dice.int(1, 6, 'sign', id, ...what, String(n)) : c.dice.int(9, 24, 'sign', id, ...what, '2');
    out.dues.push({ at: day + days * DAY, to: 'mind', what: 'sign', data: { who: id, fact, because: x.because } satisfies Trace });
  };
  for (const n of [1, 2]) put(who, x.fact, n);
  if (others.length > 0) for (const n of [1, 2, 3]) put(c.dice.pick(others, 'sign', who, ...what, String(n)), null, n);
}
/** The day has come. Nothing is seen if it has been said by now, or if you are not there to see it: then it stands in their letter. */
function sign(t: Trace, c: C): Made | null {
  const all = c.mine.silences[t.who] ?? [], x = all.find((y) => y.fact === t.fact), you = leaderOf(c.s), here = whereIs(t.who, c.s), there = whereIs(you, c.s), now = c.s.slices.time.now;
  if (!lives(t.who, c.s) || (t.fact ? !x || x.rung < 2 : all.length > 0) || !here || !there) return null;
  if (noted(t.who, now, c.s)) return null;
  const near = placeIn(here) === placeIn(there), line = `sign.quiet.${x?.because ?? t.because}${near ? '' : '.letter'}` as const;
  return { kind: 'sign', at: now, where: here, by: null, who: [t.who], act: null, data: { line }, charges: [], cause: x ? [x.fact] : behind(t.who, null, c.s), seenBy: [you] };
}
/** One such thing in two weeks is as much as anybody notices about one person. */
const noted = (who: PersonId, now: Int, s: S): boolean => (s.about[who] ?? []).slice(-20).some((id) => { const f = s.facts[id]; return f?.kind === 'sign' && (f.data as { line: string }).line.startsWith('sign.quiet.') && now - f.at < 14 * DAY; });
const store = (c: C, who: PersonId, list: Slices['mind']['silences'][PersonId]): void => { if (list.length > 0) c.mine.silences[who] = list.slice(-6); else delete c.mine.silences[who]; };

/** The type stops at its brake: one sharp push at whoever stands nearest, and then nothing more for anybody. */
function breaks(who: PersonId, c: C, straw?: FactId): Made {
  const at = whereIs(who, c.s), code = codeOf(who, c.s)!, there = present(at, c.s).filter((x) => x !== who), brake = fnAt(code.type, 7), last = touched(who, brake, c.s);
  const near = company({ ask: c.ask, content: c.content, tune: c.tune }, who, c.s).find((x) => there.includes(x)) ?? there.find((x) => x !== leaderOf(c.s));
  return {
    kind: 'broke-down', at: c.s.slices.time.now, where: at, by: who, who: near ? [near] : [], act: null, data: null, cause: [...new Set([last, straw ?? null].filter(some))], seenBy: [who, ...there],
    because: [{ ...reason(who, 'load', -3, last, c.s), fn: brake }], charges: near ? [{ fn: brake, size: 1, sign: 0, mode: 'pressed', on: [near] }] : [],
  };
}
/** What touched their brake last, if it was this season. That is what everybody says it was about. If nothing did, they were simply worn out. */
function touched(who: PersonId, brake: Fn, s: S): FactId | null {
  const heard = s.slices.court.heard[who] ?? [], since = s.slices.time.now - QUARTER;
  for (let i = heard.length - 1; i >= 0 && heard[i]!.at >= since; i--) {
    const f = s.facts[heard[i]!.fact];
    if (f && f.by !== who && f.charges.some((x) => x.fn === brake && x.mode !== 'gave' && x.on.includes(who))) return f.id;
  }
  return null;
}
/** Some things between two people pass by themselves. */
function passes(who: PersonId, gone: readonly FactId[], c: C): void {
  if (gone.length > 0) c.mine.stances[who] = c.mine.stances[who]!.map((x) => ({ ...x, injuries: x.injuries.map((i) => (gone.includes(i.fact) && !i.repairedBy ? { ...i, repairedBy: i.fact } : i)) }));
}

export function system(k: Kit): System<'mind'> {
  const week = (c: C): Out => {
    const out = nothing(c), n = Math.floor(c.s.slices.time.now / WEEK), first = household(c.s);
    for (const who of Object.keys(c.mine.inner) as PersonId[]) if (lives(who, c.s)) settle(c, who, weekOf(who, c.s));
    for (const who of Object.keys(c.mine.silences) as PersonId[]) {
      store(c, who, c.mine.silences[who]!.filter((x) => !known(who, x, c.s)).map((x) => {
        const next = weekly(who, x, c.s), act = says(who, next, c.s);
        if (act) customs.brings(act, c, out);
        return next;
      }));
    }
    for (const who of Object.keys(c.mine.stances) as PersonId[]) if (lives(who, c.s)) passes(who, fades(who, c.s), c);
    for (const who of Object.keys(c.mine.cards) as PersonId[]) {
      if (!lives(who, c.s) || n % 4 !== c.dice.int(0, 3, 'strife', who)) continue;
      const { facts, acts, ends } = strife(k, who, c.s);
      out.facts.push(...facts);
      out.acts.push(...acts);
      passes(who, ends, c);
    }
    for (const who of Object.keys(c.mine.cards) as PersonId[]) {
      const near = first.includes(who), every = near ? 4 : 13;
      if (!lives(who, c.s) || n % every !== c.dice.int(0, every - 1, 'own', who)) continue;
      const did = own(k, who, c.s, undefined, near ? undefined : every * WEEK), foe = did || !near ? null : picks(k, who, c.s, (x) => lately(who, x, c.s) || out.facts.some((f) => f.kind === 'quarrel' && [f.by, ...f.who].includes(who) && [f.by, ...f.who].includes(x)));
      // Whoever has asked to be let go this morning because of somebody does not ask again for another reason.
      if (did && !(wantsOut(did.does) && out.acts.some((a) => a.by === who && wantsOut(a))) && !holdsBack(who, did.does, Math.floor(n / every), c.s)) out.acts.push(did.does);
      if (near) asks(who, c, out);
      if (!foe) continue;
      // What breaks out now needs no sign of something that is still to come.
      out.facts = out.facts.filter((f) => !(f.kind === 'sign' && f.who.includes(who) && f.who.includes(foe)));
      out.facts.push(falls(who, foe, c.s, 'load'));
    }
    gotThrough(c, out);
    customs.week(c, out, c.s.slices.time.now + WEEK);
    return { ...out, dues: [...out.dues, next('week', c.s.slices.time.now + WEEK)] };
  };
  const quarter = (c: C): Out => {
    const out = nothing(c), first = household(c.s), { people } = c.s.slices.court;
    for (const who of Object.keys(c.mine.cards) as PersonId[]) {
      const card = c.mine.cards[who]!, gone = (x: PersonId): boolean => { const died = people[x]?.dead ?? null; return died !== null && died < c.s.slices.time.now - 10 * DAY; };
      // Whom they loved they mourn first, and then the season lets go of them.
      if (card.caresFor.some(gone)) c.mine.cards[who] = { ...card, caresFor: card.caresFor.filter((x) => !gone(x)) };
      if (!lives(who, c.s) || awayAll(who, c.s)) continue;
      const near = first.includes(who), was = innerOf(who, c.s).load;
      for (const x of company(k, who, c.s, near ? 3 : 1)) meet(who, x, c.s.slices.time.now, c);
      settle(c, who, seasonOf(k, who, c.s, near ? 3 : 1));
      c.mine.cards[who] = renew(c.mine.cards[who]!, c.s.slices.court.people[who]!, c.s, c.dice, Math.floor(c.s.slices.time.now / QUARTER));
      if (was < 10 && innerOf(who, c.s).load >= 10) out.facts.push(breaks(who, c));
    }
    return { ...out, dues: [next('season', c.s.slices.time.now + QUARTER)] };
  };
  const year = (c: C): Out => {
    const out = nothing(c), now = c.s.slices.time.now, n = String(Math.floor(now / YEAR));
    for (const who of Object.keys(c.mine.stances) as PersonId[]) if (lives(who, c.s)) forgets(who, c);
    if (c.tune('mind.drift') > 0) for (const who of Object.keys(c.mine.cards) as PersonId[]) {
      if (!lives(who, c.s)) continue;
      const code = write(yearOf(who, c.s, (m, key) => c.dice.int(0, m - 1, 'drift', who, n, key)));
      if (code !== c.s.slices.court.people[who]!.code) out.facts.push({ kind: 'person.changed', at: now, where: null, by: null, who: [who], act: null, data: { code }, charges: [], cause: [], seenBy: [] });
    }
    return { ...out, dues: [next('year', now + YEAR)] };
  };
  const seen = (t: Trace, c: C): Out => { const f = sign(t, c); return { ...nothing(c), facts: f ? [f] : [] }; };
  /** Ten days under one roof after a death, and not a word or a deed. */
  const alone = ({ who, fact }: { who: PersonId; fact: FactId }, c: C): Out => {
    const you = leaderOf(c.s), here = whereIs(who, c.s), there = whereIs(you, c.s), since = c.s.slices.time.now - 10 * DAY, code = codeOf(who, c.s);
    if (!code || !lives(who, c.s) || !here || !there || placeIn(here) !== placeIn(there)) return nothing(c);
    for (const f of between(who, you, c.s)) { if (f.at < since) break; if (f.by === you && f.act?.to.includes(who) && f.act.verb !== 'order') return nothing(c); }
    keep(c, who, { ...stanceOf(who, you, c.s), sentence: { line: sentence(code, 'R', false), from: [fact] } });
    return nothing(c);
  };
  /** Something has turned in their life, and now they do something about it. */
  const soon = (who: PersonId, c: C): Out => { const did = lives(who, c.s) && moment(who, c.s) ? own(k, who, c.s) : null; return { ...nothing(c), acts: did ? [did.does] : [] }; };
  const halves = (id: FactId, c: C): Out => { const f = c.s.facts[id], rest = f ? finishes(f, c.s) : null; return { ...nothing(c), acts: rest ? [rest] : [] }; };
  /** A word given in the leader's name, and whether that was right. */
  const asks = (who: PersonId, c: C, out: Out): void => { const act = lives(who, c.s) ? wasItRight(who, leaderOf(c.s), c.s) : null; if (act) out.acts.push(act); };
  const repay = (id: FactId, c: C): Out => { const f = c.s.facts[id], act = f && repays(f, c.s); return { ...nothing(c), acts: act ? [act] : [] }; };
  const usage = (d: Due, c: C): Out => { const out = nothing(c); customs.day(k, d, c, out); return out; };
  const next = (what: string, at: Int): Out['dues'][number] => ({ at, to: 'mind', what, data: null });

  return {
    owns: 'mind',
    begin(_setup, c) {
      const now = c.s.slices.time.now, first = household(c.s), leader = leaderOf(c.s), day = Math.floor(now / DAY) * DAY + MORNING;
      for (const who of new Set([...first, ...weighty(c.s)])) c.mine.cards[who] = makeCard(c.s.slices.court.people[who]!, c.s, c.dice, undefined, lived(k, who));
      for (const [i, a] of first.entries()) {
        meet(a, leader, now, c);
        const load = c.dice.int(0, 5, 'load', a) - 2;
        if (load > 0) c.mine.inner[a] = { ...fresh(), load };
        // They have worked together for one to six years, and some of them have been through something.
        for (const b of first.slice(i + 1)) {
          const pair = meet(a, b, -c.dice.int(12, 72, 'pair', pairKey(a, b), 'since') * MONTH, c);
          const hard = (c.s.about[a] ?? []).find((id) => { const f = c.s.facts[id]; return f && f.at >= pair.since && f.at <= 0 && [a, b].every((x) => f.seenBy.includes(x) && impact(k, x, codeOf(x, c.s)!, f, undefined, c.s).load >= 2); });
          if (hard) pair.hardship = hard;
        }
      }
      for (const who of Object.keys(c.mine.cards) as PersonId[]) {
        for (const x of first.includes(who) ? [] : company(k, who, c.s, 1)) meet(who, x, -c.dice.int(12, 144, 'pair', pairKey(who, x), 'since') * MONTH, c);
      }
      return { ...nothing(c), dues: [next('week', day + WEEK), next('season', day + QUARTER), next('year', day + MIDWINTER * DAY)] };
    },
    due: (d, c) => (d.what === 'moment' ? soon(d.data as PersonId, c) : d.what === 'left-alone' ? alone(d.data as { who: PersonId; fact: FactId }, c) : d.what === 'week' ? week(c) : d.what === 'season' ? quarter(c) : d.what === 'year' ? year(c) : d.what === 'sign' ? seen(d.data as Trace, c) : d.what === 'usage' ? usage(d, c) : d.what === 'other-half' ? halves(d.data as FactId, c) : d.what === 'repay' ? repay(d.data as FactId, c) : nothing(c)),
    hear(f, c) {
      const out = nothing(c);
      if (f.kind === 'person.died') for (const who of f.who) {
        // What the dead thought of you stays.
        for (const part of [c.mine.cards, c.mine.inner, c.mine.silences, c.mine.landed]) delete part[who];
        for (const id in c.mine.cards) {
          const card = c.mine.cards[id as PersonId]!, without = (list: PersonId[]): PersonId[] => list.filter((x) => x !== who);
          if ([card.talksTo, card.trusts, card.watches].some((x) => x.includes(who))) {
            c.mine.cards[id as PersonId] = { ...card, talksTo: without(card.talksTo), trusts: without(card.trusts), watches: without(card.watches) };
          }
        }
      }
      if ((f.kind === 'post.given' || f.kind === 'seat.moved' || f.kind === 'hired' || f.kind === 'person.married') && f.at >= 0) for (const who of f.who) {
        comes(k, who, c, f.id);
        for (const x of new Set([...beside(who, c.s), ...company(k, who, c.s)])) if (c.mine.cards[x]) meet(who, x, f.at, c);
      }
      customs.answers(k, f, c, out);
      const hot = council(k, f, c.s);
      out.facts.push(...hot.facts);
      out.acts.push(...hot.acts);
      const day = backBy(f, c.s);
      if (day !== null) out.dues.push({ at: Math.max(f.at, day - 2 * DAY), to: 'mind', what: 'repay', data: f.id });
      // Whoever comes home to the leader brings up what they have promised meanwhile.
      if (f.kind === 'came' && f.by) asks(f.by, c, out);
      if (f.kind === 'answered' && f.by && f.act) {
        const asker = f.act.by, x = stanceOf(f.by, asker, c.s), yes = f.data.does === 'as-you-would' || f.data.does === 'own-way' || f.data.does === 'usual';
        const paid = yes && x.owes.length > 0 ? gather(k, f.by, f.act, c.s).on.find((r) => r.kind === 'owed')?.fact : undefined;
        if (paid) keep(c, f.by, { ...x, owes: x.owes.filter((o) => o.fact !== paid) });
        if (f.data.does === 'says-yes-does-little' || f.data.does === 'stalls') {
          const { hides } = decide(k, f.by, f.act, c.s), list = c.mine.silences[f.by] ?? [];
          if (hides && hides.about !== f.by && !list.some((y) => y.fact === hides.fact)) store(c, f.by, [...list, hides]);
        }
      }
      return out;
    },
    news(who, h, c) {
      const out = nothing(c), f = c.s.facts[h.fact], leader = leaderOf(c.s);
      if (!f) return out;
      if (who === leader) {
        const kept = h.from ? c.mine.silences[h.from]?.find((x) => x.about === leader && x.fact === h.fact && !without(h, x.part)) : undefined, quiet = kept && keepIt(h.from!, kept, leader, c.s);
        if (quiet) out.acts.push(quiet);
        for (const id of Object.keys(c.mine.silences) as PersonId[]) store(c, id, c.mine.silences[id]!.filter((x) => x.about !== leader || x.fact !== h.fact || without(h, x.part)));
        if ((f.kind === 'order.done' || f.kind === 'order.bent') && f.by) asks(f.by, c, out);
        const first = !(c.s.slices.court.heard[who] ?? []).some((x) => x.fact === h.fact && !(x.at === h.at && x.from === h.from && x.how === h.how)), adds = first ? aloud(f, c.s) : null;
        if (adds) out.facts.push(adds);
        return out;
      }
      if (!lives(who, c.s)) return out;
      if (!c.mine.cards[who]) {
        if (!(f.by === leader && f.act?.to.includes(who)) && holds(who, c.s).length + postsOf(who, c.s).length + bandsOf(who, c.s).length === 0) return out;
        comes(k, who, c, f.id);
      }
      // Hearsay from somebody who gains by it waits for a second voice. And what is known is not read twice.
      const before = (c.s.slices.court.heard[who] ?? []).filter((x) => x.fact === h.fact && !(x.at === h.at && x.from === h.from && x.how === h.how));
      if (before.some((x) => x.how !== 'guessed') || (h.how === 'guessed' && before.length === 0)) return out;
      take(k, who, h, c, out);
      // What my customer begins before my eyes I take up the same day.
      if (h.at === c.s.slices.time.now && carries(who, f, c.s)) { const did = own(k, who, c.s); if (did) out.acts.push(did.does); }
      const late = f.kind === 'came' && f.by === who ? aloud(f, c.s) : null;
      if (late) out.facts.push(late);
      // Until then it is clear what has been dropped.
      if (isHalf(who, f, c.s) && !c.s.slices.time.queue.some((x) => 'due' in x.what && x.what.due.to === 'mind' && x.what.due.what === 'other-half' && x.what.due.data === f.id)) out.dues.push({ at: c.s.slices.time.now + HALF_A_DAY, to: 'mind', what: 'other-half', data: f.id });
      return out;
    },
  };
}

