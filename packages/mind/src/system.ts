/** Mind on the calendar: who gets a life at the deal, what everybody makes of the news that reaches them, and what weeks, seasons and years do. */
import type { Ctx, Fact, FactId, Heard, Inner, Int, Kit, NewFact, Outcome, PersonId, Silence, Slices, Stance, System } from '@holds/contracts';
import { fnAt, fresh } from './shs/rules.ts';
import {
  bandsOf, clamp, codeOf, DAY, holds, homeOf, innerOf, leaderOf, MONTH, pairKey, placeIn, postsOf, QUARTER, type S, serves, stanceOf, stranger, whereIs, write, YEAR,
} from './who.ts';
import { behind, company, fades, lately, present, quarrels, seasonOf, starts, WEEK, weekOf, yearOf } from './between/seasons.ts';
import { begins, closes, down, known, opens, says, told, weekly } from './between/silence.ts';
import { makeCard, renew } from './person/card.ts';
import { decide } from './person/decide.ts';
import { own } from './person/own.ts';
import { read } from './person/read.ts';
import { reason } from './person/reasons.ts';

type C = Ctx<'mind'>;
type Out = Outcome<'mind'>;
type Made = NewFact<'quarrel' | 'broke-down' | 'person.changed' | 'sign'>;
/** A sign to be noticed later. Without a `fact` there is nothing behind it. */
type Trace = { who: PersonId; fact: FactId | null; because: Silence['because'] };
/** Weeks begin in the morning, when people are at home. */
const MORNING = 7 * 60, FIRST = 12, KEPT = 40;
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

/** Two people begin to have to do with each other. When the two turn against their nature is rolled once, here. */
function meet(a: PersonId, b: PersonId, since: Int, c: C): Slices['mind']['pairs'][string] {
  const key = pairKey(a, b);
  return (c.mine.pairs[key] ??= { since, hardship: null, flipsAt: c.dice.int(30, 54, 'pair', key, 'turns'), parts: c.dice.int(0, 9, 'pair', key, 'parts') });
}
/** Makes somebody's life, if they have none yet. Whoever comes nearer now reads again what they had only heard. */
function comes(k: Kit, who: PersonId, c: C, but?: FactId): boolean {
  if (c.mine.cards[who] || !lives(who, c.s)) return false;
  c.mine.cards[who] = makeCard(c.s.slices.court.people[who]!, c.s, c.dice);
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
  const seen = { ...f, data: h.as } as Fact, first = household(c.s).includes(who);
  if (f.by !== who && f.charges.length > 0) {
    const r = read(k, who, seen, c.s, !first), before = c.mine.landed[who];
    // Several acts in one breath weigh no more together than the heaviest could alone.
    const same = before && c.s.slices.court.heard[who]?.some((x) => x.fact === before.fact && x.at === h.at), had = same ? before.load ?? 0 : 0;
    const was = innerOf(who, c.s).load, load = clamp(had + r.inner.load - was, -3, 3) - had;
    settle(c, who, { ...r.inner, load: clamp(was + load, 0, 10) });
    keep(c, who, r.stance);
    if (!late) c.mine.landed[who] = { fact: f.id, step: r.step, load: had + load };
    const order = f.act && f.by ? f.cause.map((id) => c.s.facts[id]).find((x) => x?.kind === 'order.given' && x.by !== f.by && x.by !== who && x.who.includes(f.by!)) : undefined;
    if (order?.by && c.s.slices.court.heard[who]?.some((x) => x.fact === order.id)) keep(c, who, read(k, who, seen, c.s, !first, order.by).stance);
    if (load >= 2 && !late) shared(who, f, c);
    if (was < 10 && was + load >= 10 && !late) out.facts.push(breaks(who, c));
    quiet(who, f, r, c, out);
  } else quiet(who, f, null, c, out);
  if (f.by && f.by !== who && f.act?.to.includes(who)) meet(who, f.by, now, c);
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
  const list = (c.mine.silences[who] ?? []).filter((x) => !known(x, c.s)).map((x) => {
    const rung = opens(who, x, f, c.s);
    if (rung !== 1) return rung !== null ? { ...x, rung } : r && closes(who, x, f, r, c.s) ? down(who, x, c.s) : x;
    const open = told(x), act = f.act?.verb === 'ask' ? null : says(who, open, c.s);
    if (act) out.acts.push(act);
    return open;
  });
  const mine = begins(who, f, leaderOf(c.s), c.s);
  if (mine && !list.some((x) => x.fact === f.id)) {
    const others = Object.values(c.mine.silences).some((all) => all.some((x) => x.fact === f.id && x.rung === 1)), act = others ? null : says(who, mine, c.s);
    list.push(mine);
    if (act) out.acts.push(act); else if (mine.rung > 1 && !Object.entries(c.mine.silences).some(([y, all]) => y !== who && all.some((x) => x.fact === f.id))) traces(who, mine, c, out);
  }
  store(c, who, list);
}
/** Whoever is the first to keep something back gives it away twice in small things. Somebody with nothing to hide does the same about as often. */
function traces(who: PersonId, x: Silence, c: C, out: Out): void {
  const now = c.s.slices.time.now, day = Math.floor(now / DAY) * DAY + MORNING, you = leaderOf(c.s);
  const others = (Object.keys(c.mine.cards) as PersonId[]).filter((y) => y !== who && !c.mine.silences[y] && lives(y, c.s) && serves(y, you, c.s));
  const put = (id: PersonId, fact: FactId | null, n: Int): void => {
    const days = n !== 2 ? c.dice.int(1, 6, 'sign', id, x.fact, String(n)) : c.dice.int(9, 24, 'sign', id, x.fact, '2');
    out.dues.push({ at: day + days * DAY, to: 'mind', what: 'sign', data: { who: id, fact, because: x.because } satisfies Trace });
  };
  for (const n of [1, 2]) put(who, x.fact, n);
  if (others.length > 0) for (const n of [1, 2, 3]) put(c.dice.pick(others, 'sign', who, x.fact, String(n)), null, n);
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
const noted = (who: PersonId, now: Int, s: S): boolean => (s.about[who] ?? []).slice(-20).some((id) => { const f = s.facts[id]; return f?.kind === 'sign' && now - f.at < 14 * DAY; });
const store = (c: C, who: PersonId, list: Slices['mind']['silences'][PersonId]): void => { if (list.length > 0) c.mine.silences[who] = list.slice(-6); else delete c.mine.silences[who]; };

/** The type stops at its brake: one sharp push at whoever stands nearest, and then nothing more for anybody. */
function breaks(who: PersonId, c: C): Made {
  const at = whereIs(who, c.s), code = codeOf(who, c.s)!, there = present(at, c.s).filter((x) => x !== who), brake = fnAt(code.type, 7);
  const near = company({ ask: c.ask, content: c.content, tune: c.tune }, who, c.s).find((x) => there.includes(x));
  return {
    kind: 'broke-down', at: c.s.slices.time.now, where: at, by: who, who: near ? [near] : [], act: null, data: null, cause: behind(who, null, c.s), seenBy: [who, ...there],
    because: [{ ...reason(who, 'load', -3, c.mine.landed[who]?.fact ?? null, c.s), fn: brake }], charges: near ? [{ fn: brake, size: 1, sign: 0, mode: 'pressed', on: [near] }] : [],
  };
}
function falling(a: PersonId, b: PersonId, c: C): Made {
  const [from, to] = starts(a, b, c.s), at = whereIs(from, c.s);
  return {
    kind: 'quarrel', at: c.s.slices.time.now, where: at, by: from, who: [to], act: null, data: null, cause: behind(from, to, c.s), seenBy: [...new Set([from, to, ...present(at, c.s)])],
    because: [reason(from, 'habit', -1, null, c.s)], charges: [{ fn: 'R', size: 2, sign: -1, mode: 'pressed', on: [to], harm: true }],
  };
}

export function system(k: Kit): System<'mind'> {
  const week = (c: C): Out => {
    const out = nothing(c), n = Math.floor(c.s.slices.time.now / WEEK), first = household(c.s);
    for (const who of Object.keys(c.mine.inner) as PersonId[]) if (lives(who, c.s)) settle(c, who, weekOf(who, c.s));
    for (const who of Object.keys(c.mine.silences) as PersonId[]) {
      store(c, who, c.mine.silences[who]!.filter((x) => !known(x, c.s)).map((x) => {
        const next = weekly(who, x, c.s), act = says(who, next, c.s);
        if (act) out.acts.push(act);
        return next;
      }));
    }
    for (const who of Object.keys(c.mine.stances) as PersonId[]) {
      const gone = lives(who, c.s) ? fades(who, c.s) : [];
      if (gone.length > 0) c.mine.stances[who] = c.mine.stances[who]!.map((x) => ({ ...x, injuries: x.injuries.map((i) => (gone.includes(i.fact) ? { ...i, repairedBy: i.fact } : i)) }));
    }
    for (const who of Object.keys(c.mine.cards) as PersonId[]) {
      const near = first.includes(who), every = near ? 4 : 13;
      if (!lives(who, c.s) || n % every !== c.dice.int(0, every - 1, 'own', who)) continue;
      if (near) for (const x of company(k, who, c.s)) if (who < x || !first.includes(x)) if (quarrels(k, who, x, c.s) && !lately(who, x, c.s)) out.facts.push(falling(who, x, c));
      const did = own(k, who, c.s);
      if (did) out.acts.push(did.does);
    }
    return { ...out, dues: [next('week', c.s.slices.time.now + WEEK)] };
  };
  const quarter = (c: C): Out => {
    const out = nothing(c), first = household(c.s);
    for (const who of Object.keys(c.mine.cards) as PersonId[]) {
      if (!lives(who, c.s) || whereIs(who, c.s) === null) continue;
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
    if (c.tune('mind.drift') > 0) for (const who of Object.keys(c.mine.cards) as PersonId[]) {
      if (!lives(who, c.s)) continue;
      const code = write(yearOf(who, c.s, (m, key) => c.dice.int(0, m - 1, 'drift', who, n, key)));
      if (code !== c.s.slices.court.people[who]!.code) out.facts.push({ kind: 'person.changed', at: now, where: null, by: null, who: [who], act: null, data: { code }, charges: [], cause: [], seenBy: [] });
    }
    return { ...out, dues: [next('year', now + YEAR)] };
  };
  const seen = (t: Trace, c: C): Out => { const f = sign(t, c); return { ...nothing(c), facts: f ? [f] : [] }; };
  const next = (what: string, at: Int): Out['dues'][number] => ({ at, to: 'mind', what, data: null });

  return {
    owns: 'mind',
    begin(_setup, c) {
      const now = c.s.slices.time.now, first = household(c.s), leader = leaderOf(c.s), day = Math.floor(now / DAY) * DAY + MORNING;
      for (const who of new Set([...first, ...weighty(c.s)])) c.mine.cards[who] = makeCard(c.s.slices.court.people[who]!, c.s, c.dice);
      for (const [i, a] of first.entries()) {
        meet(a, leader, now, c);
        const load = c.dice.int(0, 5, 'load', a) - 2;
        if (load > 0) c.mine.inner[a] = { ...fresh(), load };
        // They have worked together for one to six years, and some of them have been through something.
        for (const b of first.slice(i + 1)) {
          const pair = meet(a, b, -c.dice.int(12, 72, 'pair', pairKey(a, b), 'since') * MONTH, c);
          const hard = [...(c.s.about[a] ?? [])].find((id) => { const f = c.s.facts[id]; return f && f.at >= pair.since && f.at <= 0 && f.seenBy.includes(a) && f.seenBy.includes(b) && f.charges.some((x) => x.harm && x.size >= 2); });
          if (hard) pair.hardship = hard;
        }
      }
      for (const who of Object.keys(c.mine.cards) as PersonId[]) {
        for (const x of first.includes(who) ? [] : company(k, who, c.s, 1)) meet(who, x, -c.dice.int(12, 144, 'pair', pairKey(who, x), 'since') * MONTH, c);
      }
      return { ...nothing(c), dues: [next('week', day + WEEK), next('season', day + QUARTER), next('year', day + YEAR)] };
    },
    due: (d, c) => (d.what === 'week' ? week(c) : d.what === 'season' ? quarter(c) : d.what === 'year' ? year(c) : d.what === 'sign' ? seen(d.data as Trace, c) : nothing(c)),
    hear(f, c) {
      const out = nothing(c);
      if (f.kind === 'person.died') for (const who of f.who) {
        // What the dead thought of you stays.
        for (const part of [c.mine.cards, c.mine.inner, c.mine.silences, c.mine.landed]) delete part[who];
        for (const id in c.mine.cards) {
          const card = c.mine.cards[id as PersonId]!, without = (list: PersonId[]): PersonId[] => list.filter((x) => x !== who);
          if ([card.talksTo, card.trusts, card.caresFor, card.watches].some((x) => x.includes(who))) {
            c.mine.cards[id as PersonId] = { ...card, talksTo: without(card.talksTo), trusts: without(card.trusts), caresFor: without(card.caresFor), watches: without(card.watches) };
          }
        }
      }
      if ((f.kind === 'post.given' || f.kind === 'seat.moved' || f.kind === 'hired' || f.kind === 'person.married') && f.at >= 0) for (const who of f.who) {
        comes(k, who, c, f.id);
        for (const x of company(k, who, c.s)) if (c.mine.cards[x]) meet(who, x, f.at, c);
      }
      if (f.kind === 'answered' && f.by && f.act) {
        const asker = f.act.by, x = stanceOf(f.by, asker, c.s), paid = f.because?.find((r) => r.kind === 'owed')?.fact;
        if (paid && x.owes.some((o) => o.fact === paid)) keep(c, f.by, { ...x, owes: x.owes.filter((o) => o.fact !== paid) });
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
        for (const id of Object.keys(c.mine.silences) as PersonId[]) store(c, id, c.mine.silences[id]!.filter((x) => x.about !== leader || x.fact !== h.fact));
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
      return out;
    },
  };
}

