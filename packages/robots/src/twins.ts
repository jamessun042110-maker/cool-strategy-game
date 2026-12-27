/**
 * The same world twice, with one act changed. Nobody chooses again afterwards: the acts that were played are played once more, each at its own
 * time, and one that has become impossible falls away. So a difference comes from the change, and never from a robot that thinks anew.
 */
import type { Act, Dice, Fact, FactId, Int, Kernel, Minute, PersonId, Ref, State, View } from '@holds/contracts';
import { copy, same } from '@holds/whole';
import { fillIn } from '@holds/whole/robot';
import { DAY, isOver, leaderOf, since, type Reign } from './campaign.ts';

export const CHANGES = ['left out', 'somebody else', 'something else'] as const;
export type Change = (typeof CHANGES)[number];
export interface Twin {
  /** The act that was changed, counted from 0, and the day it was done. */
  nth: Int;
  day: Int;
  change: Change;
  was: Act;
  now: Act | null;
  /** What the leader could see in one of the two and not in the other, apart from the act itself and what happened in the same minutes. */
  seen: string[];
  /** Those of them that name neither a person nor a place that either act has named. */
  further: string[];
}
/** One difference in words for us, and whom and what it is about. */
type Notes = Map<string, readonly Ref[]>;

const named = (a: Act | null): Ref[] => (a ? [...a.to, a.at, a.about, a.say?.about, ...[...a.give, ...a.want].flatMap((g) => [g.who, g.what])].filter((x): x is Ref => !!x && x !== a.by) : []);

/** How the known world stands. Days, amounts and distances are left out, because later, more or nearer is no other story. */
function stands(v: View): Notes {
  const all: Notes = new Map(), put = (about: readonly (Ref | null | undefined)[], ...words: unknown[]): void => void all.set(words.join(' '), about.filter((x): x is Ref => !!x));
  for (const p of v.places) put([p.id], 'place', p.id, p.whose.value, p.holder?.value, p.voice?.value, p.garrisoned.value, p.works?.value.join('+'));
  for (const p of v.powers) put([p.id, p.head], 'power', p.id, p.head);
  for (const p of v.people) put([p.who.id], 'person', p.who.id, p.post);
  for (const { vow, state } of v.vows) put([vow.by, ...vow.to], 'vow', vow.kind, vow.by, vow.to.join('+'), state.value);
  for (const x of v.table) if (x) put([x.id], 'face', x.id, x.bearing.pose, x.bearing.tired);
  for (const x of v.myByNames) put([], 'by-name', x.key);
  return all;
}

type Hears = (f: Fact, s: State) => void;
/** One of the two worlds, on its way from the act that was changed. */
class Branch {
  readonly news: Notes = new Map();
  private readonly known: Set<FactId>;
  private readonly k: Kernel;
  private readonly leader: PersonId;
  private readonly each: Hears | undefined;
  s: State;
  constructor(k: Kernel, from: State, first: Act | null, each?: Hears) {
    this.k = k;
    this.each = each;
    this.s = copy(from);
    this.leader = leaderOf(this.s);
    if (first) this.s = k.play(this.s, copy(first)).state;
    this.known = new Set(this.heard.map((h) => h.fact));
  }
  get now(): Minute { return this.s.slices.time.now; }
  private get heard() { return this.s.slices.court.heard[this.leader] ?? []; }
  view(): View { return this.k.view(this.s, leaderOf(this.s)); }
  do(act: Act): void {
    const seen = this.s.slices.time.seq;
    this.s = this.k.play(this.s, copy(act)).state;
    if (this.each) for (const f of since(this.s, seen)) this.each(f, this.s);
    for (const h of this.heard) {
      if (this.known.has(h.fact)) continue;
      this.known.add(h.fact);
      const f = this.s.facts[h.fact];
      // What the leader does is the same list in both worlds, so far as it can be done at all.
      if (f && f.by !== this.leader) this.note(f);
    }
  }
  private note(f: Fact): void {
    const what = f.data && 'aim' in f.data ? f.data.aim : f.data && 'does' in f.data ? f.data.does : f.data && 'line' in f.data ? f.data.line : '';
    const who = [...new Set([f.by, ...f.who])].filter((p): p is PersonId => p !== null && p !== this.leader).sort();
    this.news.set(['heard', f.kind, what, f.where ?? '', ...who].join(' '), [...who, ...(f.where ? [f.where] : [])]);
  }
  wait(until: Minute): void {
    for (let still = 0; this.now < until && !isOver(this.s) && still < 50;) {
      const before = this.now, v = this.view(), f = v.can.find((x) => x.verb === 'wait' && !x.blocked);
      if (!f) throw new Error('A dead end: nobody can wait here.');
      this.do({ by: v.me.id, verb: 'wait', to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until });
      still = this.now === before ? still + 1 : 0;
    }
  }
  follow(rest: readonly Begun[], until: Minute): void {
    for (const { act, at } of rest) {
      if (at >= until) break;
      this.wait(at);
      if (this.now >= until || isOver(this.s)) break;
      // Waiting ends a talk. Apart from that it only lets time pass, and the next act knows its own time.
      if (act.verb !== 'wait' || this.s.slices.affairs.meeting) this.do(act);
    }
    this.wait(until);
  }
}
interface Begun { act: Act; at: Minute }

/** What the leader could see in only one of the two within so many days. `now` is null if nothing is done instead. */
export function apart(k: Kernel, from: State, was: Act, now: Act | null, rest: readonly Begun[], days: Int): Pick<Twin, 'seen' | 'further'> {
  const until = from.slices.time.now + days * DAY, a = new Branch(k, from, was), b = new Branch(k, from, now), about = new Set([...named(was), ...named(now)]);
  a.follow(rest, until);
  b.follow(goingOn(was, now, rest), until);
  // A long ride may have carried one of them past the last day.
  const news = [a.news, b.news], end = Math.max(a.now, b.now);
  for (const x of [a, b]) x.wait(end);
  const differ = ([p, q]: Notes[]): [string, readonly Ref[]][] => [...[...p!].filter(([w]) => !q!.has(w)).map(([w, r]) => [`- ${w}`, r] as const), ...[...q!].filter(([w]) => !p!.has(w)).map(([w, r]) => [`+ ${w}`, r] as const)].map(([w, r]) => [w, r]);
  const all = [...differ(news), ...(isOver(a.s) || isOver(b.s) ? [] : differ([stands(a.view()), stands(b.view())]))];
  return { seen: all.map(([w]) => w), further: all.filter(([, refs]) => refs.length > 0 && !refs.some((r) => about.has(r))).map(([w]) => w) };
}

/** An interrupted act is finished by playing it again. In the changed world the changed act is finished, or nothing. */
function goingOn(was: Act, now: Act | null, rest: readonly Begun[]): readonly Begun[] {
  let end = rest.findIndex((x) => !same(x.act, was) && ['go', 'see', 'share', 'wait'].includes(x.act.verb));
  if (end < 0) end = rest.length;
  return rest.flatMap((x, i) => (i < end && same(x.act, was) ? (now ? [{ ...x, act: now }] : []) : [x]));
}

/** Another act that could have been played instead, or undefined if there is none of that sort. */
export function other(k: Kernel, s: State, was: Act, change: Change, dice: Dice, key: string): Act | null | undefined {
  if (change === 'left out') return null;
  const v = k.view(s, leaderOf(s)), open = v.can.filter((f) => !f.blocked && f.verb !== 'wait');
  for (let n = 0; n < 12; n++) {
    const forms = open.filter((f) => (change === 'something else') === (f.verb !== was.verb));
    if (forms.length === 0) return undefined;
    const f = dice.pick(forms, key, 'form', String(n)), to = f.to.filter((p) => !was.to.includes(p));
    const act = fillIn(to.length > 0 ? { ...f, to } : f, v.me.id, v.now, dice, `${key}/${n}`);
    if (same([act.to, act.at, act.about], [was.to, was.at, was.about])) continue;
    const made = k.play(copy(s), copy(act));
    if (!made.happened.some((id) => { const x = made.state.facts[id]; return x?.kind === 'cannot' && x.by === v.me.id; })) return act;
  }
  return undefined;
}

/** Plays a reign once more, act by act at the same times, perhaps on other rules. `each` hears everything that happens anywhere. */
export function follow(k: Kernel, reign: Reign, each: (f: Fact, s: State) => void): State {
  const b = new Branch(k, k.begin(reign.world.seed, reign.world.setup), null, each);
  b.follow(begunIn(reign), reign.s.slices.time.now);
  return b.s;
}
/** The world so many days after an act, if its leader then only waits. The world given is left as it is. */
export function later(k: Kernel, from: State, act: Act, days: Int): State {
  const b = new Branch(k, from, act);
  b.wait(from.slices.time.now + days * DAY);
  return b.s;
}
const begunIn = ({ acts, at }: Reign): Begun[] => acts.map((act, i) => ({ act, at: at[i]! }));

/** Changes single acts of a reign. Every verb gets the same chance, so that a hundred questions do not hide the one oath. */
export function twins(k: Kernel, reign: Reign, count: Int, dice: Dice, days = 90): Twin[] {
  const { world, acts } = reign, last = reign.s.slices.time.now - days * DAY, verbs = [...new Set(acts.map((a) => a.verb))].filter((v) => v !== 'wait');
  const begun = begunIn(reign);
  const picks = new Map<Int, Change>();
  for (let n = 0; n < count * 4 && picks.size < count && verbs.length > 0; n++) {
    const verb = dice.pick(verbs, 'twin', String(n), 'verb'), all = begun.flatMap((b, i) => (b.act.verb === verb && b.at <= last ? [i] : []));
    if (all.length > 0) picks.set(dice.pick(all, 'twin', String(n), 'act'), CHANGES[n % CHANGES.length]!);
  }
  const found: Twin[] = [];
  let s = k.begin(world.seed, world.setup);
  begun.forEach(({ act, at }, nth) => {
    const change = picks.get(nth);
    if (change) {
      const now = other(k, s, act, change, dice, `twin/${nth}`);
      if (now !== undefined) found.push({ nth, day: Math.floor(at / DAY), change, was: act, now, ...apart(k, s, act, now, begun.slice(nth + 1), days) });
    }
    s = k.play(s, copy(act)).state;
  });
  return found;
}
