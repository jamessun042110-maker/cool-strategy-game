/**
 * The book of the reign: every decision of the leader, written in the minute in which it is made, and below it what comes of it, also years later. It follows
 * the causes of a fact and the reasons people have. Almost everything that comes late comes as somebody's reason.
 */
import type { Act, BookAsk, BookPage, Content, Fact, FactId, FactKind, Heard, Int, Minute, Note, PersonId, PlaceId, ReasonKind, Ref } from '@holds/contracts';
import { alive, base, causes, DAY, homeOf, leaderOf, powerOf, uniq, YEAR, type C, type S } from '../look.ts';
import { actSlots, askOf, deedOf, noteOf, roleOf, wordsOf } from './notes.ts';
import { telling } from './tell.ts';
import { bare, twins, type Came, type Entry, type Kept } from './types.ts';

/** So many links away something still came of a decision. So many entries one fact belongs to, and so many lines one entry has. */
const DEEP = 5, TWO = 2, LINES = 24, PAGE = 30, KNEW = 3, LATELY = 60 * DAY, WAITS = 3 * DAY;
/** These say that an act was done. */
const DONE: readonly Fact['kind'][] = ['order.given', 'asked', 'vow.made', 'said', 'judged', 'named', 'shared', 'war.called', 'yielded', 'post.given', 'post.taken', 'seat.moved'];
const DECIDES: readonly Act['verb'][] = ['order', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'tell', 'appoint', 'dismiss', 'seat', 'judge', 'share', 'name', 'call', 'yield'];
const RIDES: readonly (string | undefined)[] = ['take', 'raid', 'burn', 'chase', 'cross'];
/** What comes over somebody of itself. It is told if the entry is about that person, and nothing that follows from it is. */
const ENDS = /^(?:quarrel|broke-down|person\.changed|omen|fire|body\.|sky\.)/;
/** That somebody said yes and did what they were told is no news. */
const HOLLOW: readonly Fact['kind'][] = ['answered', 'order.done', 'post.given', 'asked'];
/** The leader said the same again. */
const SAME = 'book.came.again', SPOKE = 'book.came.said.you.tell.about';
/** Nobody says no because of something good. Somebody may say yes out of fear. */
const GOOD: readonly ReasonKind[] = ['sentence-good', 'owed', 'kept-word'], DREAD: readonly ReasonKind[] = ['fear', 'others-punished'];
const AGREES: readonly string[] = ['as-you-would', 'own-way', 'usual', 'says-yes-does-little'];

const kept = (c: C): Required<Kept> => { const k = c.mine as unknown as Kept; k.book ??= []; k.traces ??= {}; k.asks ??= {}; return k as Required<Kept>; };
const factOf = (num: string, s: S): Fact | undefined => s.facts[`f:${num}` as FactId];
/** What is kept is always a copy, because acts and facts belong to others. */
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** Names of facts go, or the kernel would keep those facts for ever. */
const nameless = (_: string, v: unknown): unknown => (typeof v === 'string' && v.startsWith('f:') ? null : v);
/** An act without its empty parts. */
function lean(a: Act): Partial<Act> {
  const empty = (v: unknown): boolean => v === null || v === undefined || (Array.isArray(v) && v.length === 0) || (typeof v === 'string' && v.startsWith('f:'));
  const { by: _by, cause: _cause, words: _words, ...rest } = a, say = a.say && Object.fromEntries(Object.entries(a.say).filter(([k, v]) => !empty(v) && k !== 'because' && !(k === 'means' && Object.values(v as object).every((x) => Object.keys(x as object).length === 0))));
  return JSON.parse(JSON.stringify(Object.fromEntries(Object.entries({ ...rest, say }).filter(([, v]) => !empty(v)))), nameless) as Partial<Act>;
}
/** A word given, what became of it, and something handed over. */
const WORDS: readonly (string | undefined)[] = ['promise', 'swear'], FATE = /^book\.came\.vow\.(?:kept|broken|released)/, GAVE = 'book.came.gave';
/** Is it all there? */
const covers = (gift: Partial<Act>, word: Partial<Act>): boolean => !!word.give?.every((g) => gift.give?.some((h) => h.what === g.what && (h.n ?? 1) === (g.n ?? 1)));
/** The same said to the same people. */
const same = (a: Partial<Act>, b: Partial<Act>): boolean => JSON.stringify([a.to, a.give ?? [], a.claims ?? null]) === JSON.stringify([b.to, b.claims ? [] : b.give ?? [], b.claims ?? null]);
/** Who says the same again within a season has not decided anew. It is one line below the first time. */
const AGAIN: readonly (string | undefined)[] = ['order', 'tell', 'offer', 'name', 'refuse'], SEASON = 90 * DAY;
const sense = (a: Partial<Act>): string => JSON.stringify([a.verb, a.to, a.about ?? null, a.give ?? [], a.want ?? [], a.claims ?? null, a.say?.aim, a.say?.about ?? null, a.say?.at ?? null, a.say?.means ?? null]);
/** What is asked, whoever asks it for themselves. */
const alike = (ask: Note): string => JSON.stringify({ ...ask.slots, by: '' }).replaceAll(ask.who ?? ' ', '');
const peopleIn = (e: Entry): PersonId[] => [...(e.act.to ?? []), ...(e.by?.who ? [e.by.who] : []), ...(e.asked?.who ? [e.asked.who] : []), ...(e.act.about?.startsWith('p:') ? [e.act.about as PersonId] : [])];

export function bookOf(content: Content) {
  const words = wordsOf(content.lines), begins = content.sheets?.find((x) => x.begins)?.begins;

  /** Did the leader decide this? What an officer does in the leader's name has a cause, and a free choice has none. */
  const decided = (f: Fact, s: S): f is Fact & { act: Act } => {
    const a = f.act, you = leaderOf(s);
    if (!a || a.by !== you || a.cause?.length) return false;
    if (a.verb === 'go') return f.kind === 'set-out' && f.by === you && RIDES.includes(a.say?.aim);
    return f.by === you && DONE.includes(f.kind) && DECIDES.includes(a.verb) && !(a.verb === 'appoint' && !a.about) && !(a.verb === 'tell' && !a.claims);
  };
  const roles = (who: readonly (string | null | undefined)[], e: Entry, s: S): void => {
    for (const p of uniq(who) as PersonId[]) {
      if (!p?.startsWith('p:') || e.roles?.[p]) continue;
      // Whoever has died has lost their work too, before anybody hears of it. What they were stands in an older entry.
      const is = (alive(p, s) ? null : kept({ mine: s.slices.chronicle } as C).book.findLast((x) => x.roles?.[p])?.roles?.[p]) ?? roleOf(p, s);
      if (is) (e.roles ??= {})[p] = is;
    }
  };
  /** Everybody who is named in a line, in its wishes too. */
  const all = (e: Came | Entry['asked']): string[] => (e ? [e.who ?? '', ...Object.values(e.slots).flatMap((v) => (v.startsWith('g:') ? v.split(' ') : v.split('+')))] : []);

  /** What the leader had been told of it before: of the same people and places, the nearest first. */
  function knew(f: Fact, e: Entry, c: C): Came[] {
    const { s } = c, you = leaderOf(s), home = homeOf(you, s), a = e.act, refs = new Set<string>([...(a.to ?? []), a.about ?? '', a.say?.about ?? '', ...[...(a.give ?? []), ...(a.want ?? []), ...(a.claims ? [a.claims] : [])].flatMap((g) => [g.who, g.what ?? ''])].map((r) => r.split('/')[0]!).filter((r) => /^[pl]:/.test(r) && r !== you && r !== home && r !== powerOf(you, s)));
    const got: [Int, Came][] = [], before = kept(c).book.slice(-KNEW * 3).flatMap((x) => x.knew);
    for (const h of [...(s.slices.court.heard[you] ?? [])].reverse()) {
      const x = s.facts[h.fact];
      if (h.at < f.at - LATELY || got.length >= 12) break;
      if (!x || x.by === you || x.act?.by === you || bare(x.id) === e.of || HOLLOW.includes(x.kind) || x.id === (f.act?.about as string)) continue;
      const near = [x.by, ...x.who, x.where && base(x.where), x.act?.about].filter((r) => r && refs.has(r)).length, n = near > 0 ? noteOf(words, x, h.as, s, true) : null;
      // What stood in one of the last entries need not stand in this one too.
      if (n && n.key !== SPOKE && !got.some(([, y]) => y.key === n.key && y.who === n.who) && !before.some((y) => y.key === n.key && y.who === n.who && y.at === n.at)) got.push([near, { ...n, heard: h.at, ...(h.from && { from: h.from }) }]);
    }
    return got.sort(([m, x], [n, y]) => n - m || y.at - x.at).slice(0, KNEW).map(([, x]) => x).sort((x, y) => x.at - y.at);
  }
  /** A decision is written down, or, if `act` is null, that the leader gave no answer. */
  function open(of: string, f: Fact, a: Act | null, asked: Fact | undefined, c: C): void {
    const k = kept(c), { s } = c, ask = asked ? askOf(words, asked, s) : null, is = a ? deedOf(words, a, s) : ask?.who ? { key: [`book.left.${asked!.act?.verb}`, 'book.left'].find((x) => words.has(x))!, slots: { by: ask.who } } : null;
    if (!is) return;
    const answers = (n: Int): void => { if (asked) { delete k.asks[bare(asked.id)]; (k.traces[bare(asked.id)] ??= { to: [] }).to.push([n, 0]); } };
    const act = a ? lean(a) : {}, now = s.slices.time.now, old = AGAIN.includes(act.verb) && !asked ? k.book.slice(-PAGE).findLast((x) => x.how === 'did' && (x.came.find((y) => y.key === SAME)?.last ?? x.at) > now - SEASON && sense(x.act) === sense(act)) : undefined;
    if (old) {
      row(old, { at: now, who: a!.by, key: SAME, slots: {}, heard: now }, false);
      k.traces[of] = { to: [[old.n, 0]] };
      return;
    }
    // What was promised is handed over. That belongs to the promise.
    const owed = act.verb === 'share' ? k.book.filter((x) => WORDS.includes(x.act.verb) && !x.came.some((y) => FATE.test(y.key)) && x.act.to?.some((p) => act.to?.includes(p)) && x.act.give?.some((g) => act.give?.some((h) => h.what === g.what))) : [];
    const word = owed.find((x) => covers(act, x.act)) ?? owed[0];
    if (word && is.slots['gift']) {
      k.traces[of] = { to: [[word.n, 0]], row: [[word.n, row(word, { at: now, who: a!.by, key: GAVE, slots: { who: word.act.to![0]!, gift: is.slots['gift'] }, heard: now }, false)]] };
      answers(word.n);
      return;
    }
    // Two people wanted the same on one day, and neither got an answer.
    const last = k.book.at(-1);
    if (!a && ask?.who && last?.how === 'left' && Math.floor(last.at / DAY) === Math.floor(now / DAY) && last.asked?.key === ask.key && alike(last.asked) === alike(ask)) {
      last.asked.slots['by'] = last.is.slots['by'] = `${last.asked.slots['by']}+${ask.who}`;
      roles([ask.who], last, s);
      answers(last.n);
      return;
    }
    const e: Entry = { n: k.book.length + 1, at: now, where: f.where ? base(f.where) : null, how: a ? 'did' : 'left', act, is, of, asked: ask, knew: [], by: null, came: [] };
    if (a) e.knew = knew(f, e, c);
    roles([...(act.verb === 'seat' ? [] : act.to ?? []), act.about, act.say?.about, ...(act.give ?? []).map((g) => g.who), ...all(e.asked), ...e.knew.flatMap(all)], e, s);
    k.book.push(e);
    (k.traces[of] ??= { to: [] }).to = [[e.n, 0]];
    answers(e.n);
  }

  /** A ruler calls people to war for a place, and then gives the order to take it. War does not write the one down as the cause of the other. */
  const called = (f: Fact, s: S): FactId[] => (f.kind !== 'order.given' || !f.by || !f.act || !RIDES.includes(f.act.say?.aim) ? [] : (s.about[f.by] ?? []).filter((id) => { const x = s.facts[id], at = x?.act?.about, to = f.act!.about ?? f.act!.say?.about; return x?.kind === 'war.called' && x.by === f.by && x.at > f.at - SEASON && !!at && !!to && at.split('/')[0] === to.split('/')[0]; }).slice(-1));
  interface Link { n: Int; links: Int; why?: 'aloud' | 'silent'; reason?: ReasonKind }
  /** Which entries a fact came of, the nearest first. By its causes, and by the first reason of whoever did it. */
  function cameOf(f: Fact, k: Required<Kept>, s: S): Link[] {
    const by = new Map<Int, Link>(), reason = f.because?.find((r) => r.fact && r.kind !== 'manner');
    for (const id of [...f.cause, ...called(f, s)]) for (const [n, l] of k.traces[bare(id)]?.to ?? []) if (l < DEEP && l + 1 < (by.get(n)?.links ?? DEEP + 1)) by.set(n, { n, links: l + 1 });
    // A promise is kept or broken by its words. Two of them can be given to the same person in one minute.
    const word = f.kind.startsWith('vow.') && f.act ? [...by.values()].flatMap((x) => k.book.filter((e) => e.at === k.book[x.n - 1]!.at && e.act.verb === f.act!.verb && same(e.act, f.act!)))[0] : undefined;
    if (word) return [{ n: word.n, links: 1 }, ...[...by.values()].filter((x) => x.n !== word.n && k.book[x.n - 1]!.act.verb !== f.act!.verb).slice(0, 1)];
    const caused = [...by.values()].sort((a, b) => a.links - b.links || b.n - a.n).slice(0, TWO);
    const you = leaderOf(s), why = reason?.fact ? factOf(bare(reason.fact), s) : undefined;
    // Why an order was not carried out is why the other side said no, and not what the messenger felt. And a feeling about somebody else is no feeling about you.
    if (!reason?.fact || !f.by || f.by === you || f.kind.startsWith('order.') || ![why?.by, why?.act?.by, f.act?.by, ...f.who].includes(you) || !words.has(`book.why.${reason.kind}`)) return caused;
    if (f.kind === 'answered' && AGREES.includes(f.data.does) !== GOOD.includes(reason.kind) && !(AGREES.includes(f.data.does) && DREAD.includes(reason.kind))) return caused;
    // Who agrees gives no reason, and who keeps something back does not name it either.
    const quiet = (f.kind === 'answered' && AGREES.includes(f.data.does)) || (s.slices.mind.silences[f.by] ?? []).some((x) => x.fact === reason.fact && x.rung >= 3);
    const [n, l] = [...(k.traces[bare(reason.fact)]?.to ?? [])].sort((a, b) => a[1] - b[1])[0] ?? [];
    return n === undefined || l! >= DEEP || caused.some((x) => x.n === n) ? caused : [...caused, { n, links: l! + 1, why: quiet ? 'silent' : 'aloud', reason: reason.kind }];
  }
  /** Is it heavy for the leader, whoever did it? */
  function weighs(f: Fact, k: Required<Kept>, s: S): boolean {
    const you = leaderOf(s), mine = powerOf(you, s), d = (f.data ?? {}) as Record<string, unknown>, at = f.where ? base(f.where) : null, ours = !!at && s.slices.land.places[at]?.answersTo === mine;
    if (f.by === you || f.act?.by === you) return false;
    const lately = k.book.slice(-2 * PAGE).filter((e) => e.at > f.at - YEAR), touched = (x: PlaceId): boolean => lately.some((e) => [e.where, e.act.about, e.act.say?.about].some((y) => y?.split('/')[0] === x));
    const near = (p: PersonId): boolean => lately.some((e) => /^(?:job |job\.at|holder|seat|child|parent|sibling|spouse)/.test(e.roles?.[p] ?? ''));
    const sides: Partial<Record<FactKind, readonly unknown[]>> = { 'ruler.under': [d['of'], d['from'], d['to']], 'people.accepted': [d['from'], d['to']], 'title.raised': [d['of']], 'title.offered': [d['of']], 'border.sworn': (d['between'] as unknown[]) ?? [], 'border.ended': (d['between'] as unknown[]) ?? [], 'border.crossed': [d['of']], 'league.made': [d['over']], 'field.won': [d['of']], 'field.lost': [d['of']] };
    switch (f.kind) {
      case 'war.called': return !!f.act && (f.act.to.includes(you) || (!!f.act.about?.startsWith('l:') && s.slices.land.places[base(f.act.about as PlaceId)]?.answersTo === mine));
      case 'siege.set': case 'raid.done': case 'place.burned': return ours;
      case 'place.left': case 'place.joined': case 'place.held': return d['from'] === mine || d['to'] === mine || (!!at && touched(at));
      case 'person.died': case 'person.taken': return f.who.some(near);
      default: return (sides[f.kind] ?? []).includes(mine);
    }
  }
  /** What came of a decision gets its line below it. `only`: below this entry and no other. */
  function below(f: Fact, c: C, only?: Int): void {
    const k = kept(c), { s } = c, num = bare(f.id), you = leaderOf(s);
    const from = cameOf(f, k, s).filter((x) => only === undefined || x.n === only), ends = ENDS.test(f.kind), truth = from.length > 0 ? noteOf(words, f, f.data, s) : null, rows: [Int, Int][] = [];
    // Somebody who acts of their own accord for an old reason goes on from there. If something nearer moved them, the old reason gets its line and no more.
    if (from.length > 0 && !ends) k.traces[num] = { ...k.traces[num], to: [...(only === undefined ? [] : k.traces[num]?.to ?? []), ...from.filter((x) => !x.why || (from.every((y) => y.why) && x.why === 'aloud')).map((x): [Int, Int] => [x.n, x.links])] };
    if (!truth) return;
    for (const { n, links, why, reason } of from) {
      const e = k.book[n - 1]!, gave = f.kind === 'vow.kept' ? e.came.findIndex((x) => x.key === GAVE && x.at === f.at) : -1;
      if (gave >= 0 && e.came[gave]!.slots['gift'] === actSlots(words, e.act, s)['gift']) { e.came[gave]!.key = 'book.came.vow.kept.gift'; continue; }
      // Whoever has carried out an order comes and says so.
      if (truth.key === SPOKE && e.by?.who === f.by) continue;
      if (ends && ![f.by, ...f.who].some((p) => p && peopleIn(e).includes(p))) continue;
      // Nobody has to tell the leader that a promise is kept by what the leader has just done.
      const sees = f.kind === 'vow.kept' && f.by === you && causes(f, s).some((x) => x.at === f.at && (x.by === you || x.act?.by === you));
      const at = row(e, { ...(why ? noteOf(words, f, f.data, s, false, true) ?? truth : copy(truth)), heard: sees ? f.at : null, ...(why && { why, reason: reason! }) }, links <= TWO && (f.kind === 'order.done' || f.kind === 'order.bent') && !!f.by && (e.act.to ?? []).includes(f.by));
      if (at >= -1) { rows.push([n, at]); roles(all(truth), e, s); }
    }
    if (rows.length > 0) (k.traces[num] ??= { to: [] }).row = [...(k.traces[num]?.row ?? []), ...rows];
  }
  /** The leader has heard of something that has a line. */
  function learnt(f: Fact, h: Heard, c: C): void {
    const k = kept(c), { s } = c;
    for (const mark of k.traces[bare(f.id)]?.row ?? []) {
      const [n, at] = mark, e = k.book[n - 1]!, x = at < 0 ? e.by! : e.came[at]!, as = noteOf(words, f, h.as, s, true, !!x.why);
      if (x.heard !== null) continue;
      x.heard = h.at;
      if (h.from && h.from !== f.by) x.from = h.from;
      if (as && (as.key !== x.key || JSON.stringify(as.slots) !== JSON.stringify(x.slots))) x.told = { key: as.key, slots: as.slots };
      roles([h.from, ...(as ? all({ ...as }) : [])], e, s);
      const y = at < 0 ? -1 : e.came.findIndex((z, i) => i !== at && z.heard !== null && twins(z, x));
      if (y >= 0) { more(e.came[y]!, x); e.came[at] = { at: x.at, who: null, key: '', slots: {}, heard: h.at }; mark[1] = y; }
    }
  }
  /** Everything that came of it so far, the oldest first. Whoever has to do with it leads to the next ones. */
  function followed(f: Fact, s: S): Fact[] {
    const near = (x: Fact): Ref[] => [x.by, ...x.who, x.where, x.act?.about, x.act?.say?.about, ...Object.values(x.data ?? {})].filter((r): r is Ref => typeof r === 'string' && /^[plw]:/.test(r)), refs = new Set(near(f)), found = new Map<FactId, Fact>([[f.id, f]]);
    for (let before = 0; before < found.size;) {
      before = found.size;
      for (const ref of refs) for (const id of s.about[ref] ?? []) {
        const x = s.facts[id];
        if (!x || x.at < f.at || found.has(id) || ![...x.cause, ...called(x, s), ...(x.because ?? []).flatMap((r) => r.fact ?? [])].some((y) => found.has(y))) continue;
        found.set(id, x);
        for (const r of near(x)) refs.add(r);
      }
    }
    return [...found.values()].slice(1).sort((a, b) => a.at - b.at || a.id.length - b.id.length || (a.id < b.id ? -1 : 1));
  }
  /** Something heavy has no decision behind it that stands in the book. It gets a page of its own, and what comes of it stands below. */
  function befell(f: Fact, h: Heard, c: C): void {
    const k = kept(c), { s } = c, x = noteOf(words, f, h.as, s, true), num = bare(f.id);
    if (!x) return;
    const e: Entry = { n: k.book.length + 1, at: h.at, where: f.where ? base(f.where) : null, how: 'came', act: {}, is: { key: x.key, slots: { ...x.slots, ...(Math.floor(f.at / DAY) !== Math.floor(h.at / DAY) && { on: `@${f.at}` }) } }, of: num, asked: null, knew: [], by: null, came: [] };
    // What the leader was told of it was not quite so. The truth stands below it when the reign is over.
    const truth = noteOf(words, f, f.data, s);
    if (truth && (truth.key !== x.key || JSON.stringify(truth.slots) !== JSON.stringify(x.slots))) row(e, { ...truth, heard: null }, false);
    roles(all(x as Came), e, s);
    k.book.push(e);
    (k.traces[num] ??= { to: [] }).to.push([e.n, 0]);
    // It happened some days ago, and some of what came of it has happened too.
    const since = followed(f, s), heard = new Map((s.slices.court.heard[leaderOf(s)] ?? []).map((y) => [y.fact, y]));
    for (const y of since) {
      if (k.traces[bare(y.id)]?.to.some(([, l]) => l === 0)) continue;
      const had = k.traces[bare(y.id)]?.row?.length ?? 0, x = heard.get(y.id);
      below(y, c, e.n);
      if (x && (k.traces[bare(y.id)]?.row?.length ?? 0) > had) learnt(y, x, c);
    }
  }
  /** One line below an entry. Full is full, except for the end of a promise. A line that has gone into another leaves its place to a new one. */
  function row(e: Entry, x: Came, by: boolean): Int {
    if (by && !e.by) { e.by = x; return -1; }
    const y = x.heard === null ? -1 : e.came.findIndex((z) => z.heard !== null && twins(z, x)), free = e.came.findIndex((z) => !z.key);
    if (y >= 0) { more(e.came[y]!, x); return y; }
    if (free >= 0) { e.came[free] = x; return free; }
    return e.came.length < LINES || FATE.test(x.key) || x.key === GAVE ? e.came.push(x) - 1 : -2;
  }
  /** The same person doing the same again is one line that counts on. */
  function more(y: Came, x: Came): void {
    y.times = (y.times ?? 1) + (x.times ?? 1);
    y.last = Math.max(y.last ?? y.at, x.last ?? x.at);
    y.at = Math.min(y.at, x.at);
  }

  return {
    hear(f: Fact, c: C): void {
      const k = kept(c), { s } = c, num = bare(f.id), you = leaderOf(s);
      if (f.at < 0) return;
      // Somebody was asked to take a post, said yes, and got it. That is one decision, and the post is what came of it.
      const again = (): boolean => f.cause.some((id) => k.traces[bare(id)]?.to.some(([n, l]) => l === 0 && sense(k.book[n - 1]!.act) === sense(lean(f.act!))));
      if (decided(f, s) && !again()) {
        const about = [f.act.about, ...f.cause].flatMap((id) => (id?.startsWith('f:') ? s.facts[id as FactId] ?? [] : [])).find((x) => x.by !== you && x.who.includes(you) && (x.kind === 'asked' || x.kind === 'said'));
        // Whoever answers by doing it has answered too.
        const done = about ?? Object.keys(k.asks).flatMap((id) => factOf(id, s) ?? []).find((x) => x.by && f.act.to.includes(x.by) && ((!!x.act?.about && x.act.about.split('/')[0] === f.act.about?.split('/')[0]) || !!x.act?.want.some((w) => w.what && f.act.give.some((g) => g.what === w.what))));
        open(num, f, f.act, done, c);
        return;
      }
      if (f.kind === 'unattended') {
        const d = factOf(bare(f.data.demand), s);
        if (!f.data.word && d && !k.traces[bare(d.id)]?.to.some(([, l]) => l === 0)) open(bare(d.id), d, null, d, c);
        k.traces[num] = { to: [...(k.traces[bare(f.data.demand)]?.to ?? [])] };
        return;
      }
      // Whoever gave their word and did not say for what can neither keep nor break it.
      if (f.kind.startsWith('vow.') && f.by === you && f.act && f.act.verb !== 'tell' && !f.act.give?.length && !f.act.want?.length) return;
      below(f, c);
    },
    /** The leader hears of it. Until the reign is over the book says no more than that. */
    news(who: PersonId, h: Heard, c: C): { at: Minute; num: string } | null {
      const { s } = c, k = kept(c), f = s.facts[h.fact], num = bare(h.fact);
      if (who !== leaderOf(s) || !f) return null;
      learnt(f, h, c);
      if (!k.traces[num]?.row && weighs(f, k, s)) befell(f, h, c);
      if (f.kind !== 'asked' || f.by === who || f.act?.by === who || !f.who.includes(who) || k.asks[num] !== undefined || k.traces[num]?.to.some(([, l]) => l === 0)) return null;
      k.asks[num] = h.at;
      return { at: h.at + WAITS, num };
    },
    /** Three days have gone by, and a question has no answer. */
    unanswered(num: string, c: C): void {
      const k = kept(c), f = factOf(num, c.s);
      if (k.asks[num] === undefined) return;
      delete k.asks[num];
      if (f) open(num, f, null, f, c);
    },
    /** The leader's own words, as Voice made them after the entry was written. */
    quote(c: C): void {
      const e = kept(c).book.at(-1), id = e && `f:${e.of}`;
      if (!e || e.how !== 'did' || e.act.words !== undefined) return;
      const said = c.s.slices.voice.said.findLast((x) => x.fact === id && x.key === 'own')?.slots['text'];
      if (said && !/\s[.,?!]|\s\s/.test(said)) e.act.words = said;
    },
    /** In which entry a deed stands, for the picture of it. Null: in none, or nobody has told the leader yet that it came of anything. */
    entryOf(id: FactId, c: C): Int | null {
      const k = kept(c), t = k.traces[bare(id)];
      return t?.to.find(([, l]) => l === 0)?.[0] ?? t?.row?.find(([n, at]) => (at < 0 ? k.book[n - 1]!.by! : k.book[n - 1]!.came[at]!).heard !== null)?.[0] ?? null;
    },
    /** What the kernel has dropped leads nowhere any more. */
    forget(c: C): void {
      const k = kept(c);
      for (const num in k.traces) if (!factOf(num, c.s)) delete k.traces[num];
    },
    page(ask: BookAsk, c: C): BookPage {
      const k = kept(c), found: BookPage = { entries: [], more: false };
      for (let i = Math.min(k.book.length, (ask.before ?? Infinity) - 1) - 1; i >= 0; i--) {
        const w = telling(words, c.s, k.book[i]!, !!c.mine.end, begins);
        if ((ask.about && !w.about.includes(ask.about)) || (ask.sort && !w.sorts.includes(ask.sort)) || (ask.open && w.vow?.state !== 'open')) continue;
        if (found.entries.length === PAGE) return { ...found, more: true };
        found.entries.push(w);
      }
      return found;
    },
  };
}
