/**
 * The same world twice, with one act changed. Nobody chooses again afterwards: the acts that were played are played once more, each at its own
 * time, and one that has become impossible falls away. So a difference comes from the change, and never from a robot that thinks anew.
 */
import type { Act, Dice, Int, Kernel, Ref, State, View } from '@holds/contracts';
import { copy, same } from '@holds/whole';
import { fillIn } from '@holds/whole/robot';
import { Branch, type Begun, type Hears, type Notes } from './branch.ts';
import { DAY, isOver, leaderOf, type Reign } from './campaign.ts';

export const CHANGES = ['left out', 'somebody else', 'something else'] as const;
export type Change = (typeof CHANGES)[number];
export interface Twin {
  /** The act that was changed, counted from 0, and the day it was done. */
  nth: Int;
  day: Int;
  change: Change | 'nothing';
  was: Act;
  now: Act | null;
  /** What the leader could see in one of the two and not in the other, apart from the act itself and what happened in the same minutes. */
  seen: string[];
  /** Those of them that name neither a person nor a place that either act has named. */
  further: string[];
  /** Whether the stores or the number of men on the screen are others on the last day. */
  counts: boolean;
}

const named = (a: Act | null): Ref[] => (a ? [...a.to, a.at, a.about, a.say?.about, ...(a.say ? [...a.say.means.people, ...a.say.means.bands] : []), ...[...a.give, ...a.want, ...(a.claims ? [a.claims] : [])].flatMap((g) => [g.who, g.what])].filter((x): x is Ref => !!x && x !== a.by) : []);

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

/** The numbers on the screen: stores, and one's own men. */
const amounts = (v: View): string => JSON.stringify([Object.entries(v.stocks).map(([what, n]) => [what, n?.value]), v.bands.map((b) => [b.id, b.men.value])]);
/** What the leader could see in only one of the two within so many days. `now` is null if nothing is done instead. */
export function apart(k: Kernel, from: State, was: Act | null, now: Act | null, rest: readonly Begun[], days: Int): Pick<Twin, 'seen' | 'further' | 'counts'> {
  const until = from.slices.time.now + days * DAY, a = new Branch(k, from, was), b = new Branch(k, from, now), about = new Set([...named(was), ...named(now)]);
  a.follow(rest, until);
  b.follow(rest, until, a);
  // A long ride may have carried one of them past the last day.
  const news = [a.news, b.news], end = Math.max(a.now, b.now), views: View[] = [];
  for (const x of [a, b]) { x.wait(end); if (!isOver(x.s)) views.push(x.view()); }
  const differ = ([p, q]: Notes[]): [string, readonly Ref[]][] => [...[...p!].filter(([w]) => !q!.has(w)).map(([w, r]) => [`- ${w}`, r] as const), ...[...q!].filter(([w]) => !p!.has(w)).map(([w, r]) => [`+ ${w}`, r] as const)].map(([w, r]) => [w, r]);
  const all = [...differ(news), ...(views.length === 2 ? differ(views.map(stands)) : [])];
  return {
    seen: all.map(([w]) => w), further: all.filter(([, refs]) => refs.length > 0 && !refs.some((r) => about.has(r))).map(([w]) => w),
    counts: views.length === 2 && amounts(views[0]!) !== amounts(views[1]!),
  };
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

/** Plays a reign once more, act by act at the same times, on other rules. `was`: the rules on which it was played. `each` hears everything that happens anywhere. */
export function follow(k: Kernel, reign: Reign, was: Kernel, each: Hears): State {
  const { world: { seed, setup }, s } = reign, [a, b] = [new Branch(was, was.begin(seed, setup), null), new Branch(k, k.begin(seed, setup), null, each)];
  a.follow(begunIn(reign), s.slices.time.now);
  b.follow(begunIn(reign), s.slices.time.now, a);
  return b.s;
}
/** The world so many days after an act, if its leader finishes it and then only waits. The world given is left as it is. */
export function later(k: Kernel, from: State, act: Act, days: Int): State {
  const b = new Branch(k, from, act);
  b.finish();
  b.wait(from.slices.time.now + days * DAY);
  return b.s;
}
const begunIn = ({ acts, at }: Reign): Begun[] => acts.map((act, i) => ({ act, at: at[i]! }));

/** An ask to nobody. It is refused at once and takes no time, so whatever differs after it comes from the numbers of facts, or from a tool that finds too much. In a talk it would cost patience. */
const trifle = (a: Act): Act => ({ ...a, verb: 'ask', to: ['p:nobody'], before: [], about: null, say: null, give: [], want: [], until: null });
/** Changes single acts of a reign, and puts a trifle before every third of them, to see how much a changed world owes to nothing at all. Every verb gets the same chance, so that a hundred questions do not hide the one oath. */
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
      if (change === 'left out' && !s.slices.affairs.meeting) found.push({ nth, day: Math.floor(at / DAY), change: 'nothing', was: act, now: trifle(act), ...apart(k, s, null, trifle(act), begun.slice(nth), days) });
    }
    s = k.play(s, copy(act)).state;
  });
  return found;
}
