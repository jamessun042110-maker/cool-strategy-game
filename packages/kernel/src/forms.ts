/** What somebody could do now, with its price. An act is legal if a form covers it. */
import type { Act, Body, Form, Goal, Line, LineKey, Minute, PersonId, Ref, State, Stock } from '@holds/contracts';
import { askedBy, askedIn, hasCarts, needsWalk, onArrival, price, spentUntil, type Price } from './prices.ts';
import { bodyOf, FIELD_VERBS, inBattle, isBriefing, isOver, leaderOf, mayWhenTaken, meetingOf, presses, pressing, type Pressing } from './look.ts';
import { same } from './plain.ts';
import { warner } from './warn.ts';
import type { Rules } from './rules.ts';

export function lineOf(r: Rules, s: Readonly<State>, key: LineKey, more: Partial<Line> = {}, slots: Record<string, string> = {}): Line {
  const at = more.at ?? s.slices.time.now;
  const text = r.ask.voice.text({ at, who: more.who ?? null, key, slots, fact: more.fact ?? null, because: null }, s);
  return { who: null, key, fact: null, at, ...more, text };
}

/** Everything somebody could do, each with its price. `only`: nothing but what could be this act. */
export function forms(r: Rules, s: State, who: PersonId, only: Act | null = null): Form[] {
  const now = s.slices.time.now, leader = who === leaderOf(s), over = isOver(s), found: Form[] = [], press = pressing(s);
  const add = (form: Form, line: Price, brief: Price | null, names?: Names): void => { known.set(form, { line, brief, ...(names ? { names } : {}) }); found.push(form); };
  // While somebody sits with you, what they interrupted is not on offer. A visit goes on by itself once they have gone.
  const paused = leader && !over && !only && !meetingOf(who, s) && !inBattle(who, s) ? bodyOf(who, s)?.paused : null;
  if (paused) found.push(again(paused.act, stillTo(r, s, who, paused)));
  const warnings = leader && !over && !only ? warner(r, s, who) : null, taken = s.slices.war.taken[who] !== undefined, battle = leader && !over && inBattle(who, s);
  for (const system of r.each) for (const f of system.can(who, r.ctxOf(s))) {
    if (only && (f.verb !== only.verb || f.at !== only.at || f.venue !== only.venue)) continue;
    // Between two breaths of a battle there is the battle, and nothing else.
    if (battle && f.verb !== 'wait' && f.verb !== 'yield' && !FIELD_VERBS.includes(f.verb)) continue;
    if (over ? !(f.verb === 'wait' || f.verb === 'name') : taken && !mayWhenTaken(f.verb)) continue;
    if (over) { add({ ...f, costs: 0, full: null }, { minutes: 0, takesWatch: false }, null); continue; }
    // One form has one price and is an evening for everybody in it or for nobody.
    const splits = leader && (s.slices.time.gear === 'run' || (f.verb === 'see' && s.slices.time.evening <= now));
    for (const { part, names } of splits ? apart(f, press()) : [{ part: f }]) {
      const q = askedIn(who, part, false), line = price(q, now, r.ask, s, press);
      if (!line) continue;
      const more = part.parts.some(explains) || (part.verb === 'offer' && part.venue === 'letter') || hasCarts(part) ? askedIn(who, part, true) : null;
      const brief = more && price(more, now, r.ask, s, press), form: Form = { ...part, costs: line.minutes, full: brief?.minutes ?? null };
      if (line.evening) form.evening = true;
      const spent = part.blocked ? null : line.takesWatch ? spentUntil(q, now, s, press) : more && brief?.takesWatch ? spentUntil(more, now, s, press) : null;
      // What is said in passing stays free. Only what has to be explained waits for the next evening.
      if (spent !== null && !line.takesWatch) add({ ...form, full: null, parts: form.parts.filter((p) => !explains(p)) }, line, null, names);
      if (spent !== null) form.blocked = lineOf(r, s, 'blocked.evening', { at: spent });
      const warns = warnings?.(form);
      if (warns && warns.length > 0) form.warns = warns;
      add(form, line, brief, names);
    }
  }
  return found;
}
const explains = (p: Form['parts'][number]): boolean => p === 'why' || p === 'doNot' || p === 'ifThen';
/** Such a form is cheaper than the one beside it because of what it is about, or because it was promised. An act that leaves this out is the other one. */
type Names = 'about' | 'give';
/** What the clock needs to know about a form. It never leaves the kernel. */
const known = new WeakMap<Form, { line: Price; brief: Price | null; names?: Names }>();
/** Whoever or whatever waits is let off the price of a week, and is no evening. So is what was promised by a day. Such a form becomes two or three. */
function apart(f: Form, now: Pressing): { part: Form; names?: Names }[] {
  if (presses([], [], f.at, f.verb, now)) return [{ part: f }];
  const waits = f.to.filter((x) => presses([x], [], f.at, f.verb, now)), others = f.to.filter((x) => !waits.includes(x));
  const about = f.about.filter((x) => presses([], [x], f.at, f.verb, now)), rest = f.about.filter((x) => !about.includes(x));
  const owed = (f.goals?.give ?? []).filter((g) => presses([], [], f.at, f.verb, now, [g])), to = others.filter((x) => owed.some((g) => g.who === x));
  const list: { part: Form; names?: Names }[] = [];
  if (waits.length > 0) list.push({ part: { ...f, to: waits } });
  if (others.length === 0 && f.to.length > 0) return list;
  if (owed.length > 0 && (to.length > 0 || f.to.length === 0)) list.push({ part: { ...f, to, goals: { ...f.goals, give: owed } }, names: 'give' });
  if (about.length > 0) list.push({ part: { ...f, to: others, about }, names: 'about' });
  list.push({ part: { ...f, to: others, about: rest } });
  return list;
}
/** How long an interrupted act still takes. Somebody on the road has before them what they are going there for. */
function stillTo(r: Rules, s: State, who: PersonId, paused: NonNullable<Body['paused']>): Minute {
  const { act, left } = paused, now = s.slices.time.now, q = askedBy(act);
  if (act.verb === 'wait' && typeof act.until === 'number') return Math.max(0, act.until - now);
  return left + (needsWalk(q, bodyOf(who, s)!.at) ? onArrival(q, now + left, r.ask, s, paused)?.minutes ?? 0 : 0);
}
/** The form of an act that was interrupted. It is the act itself, and committing it again finishes it. */
function again(a: Act, left: Minute): Form {
  const f: Form = {
    verb: a.verb, at: a.at, venue: a.venue, to: a.to, upTo: Math.max(1, a.to.length), about: a.about ? [a.about] : [], aims: a.say ? [a.say.aim] : [],
    parts: [], costs: left, full: null, seenBy: a.before, again: a,
  };
  if (a.until !== null) f.untils = [a.until];
  return f;
}

const has = <T>(from: readonly T[] | undefined, x: T): boolean => (from ?? []).some((y) => same(x, y));
const noTwice = (list: readonly unknown[]): boolean => new Set(list).size === list.length;
/** A smaller amount of the same thing is covered too. */
const within = (from: readonly Goal[] | undefined, g: Goal): boolean =>
  (from ?? []).some((y) => same(g, y) || (g.n !== undefined && y.n !== undefined && Number.isInteger(g.n) && g.n > 0 && g.n <= y.n && same({ ...g, n: y.n }, y)));
/** Nothing twice. */
const allWithin = (from: readonly Goal[] | undefined, list: readonly Goal[]): boolean =>
  list.every((g, i) => within(from, g) && !list.some((x, j) => j < i && x.that === g.that && x.who === g.who && x.what === g.what));
/** Whether this act is one of those the form stands for. */
export function covers(f: Form, a: Act, now: Minute): boolean {
  if (f.verb !== a.verb || f.at !== a.at || f.venue !== a.venue) return false;
  if (!noTwice(a.to) || a.to.length > (f.upTo ?? 1) || !a.to.every((x) => f.to.includes(x))) return false;
  if (f.to.length > 0 && a.to.length === 0) return false;
  const isAbout = (x: Ref | null): boolean => x === null || f.about.includes(x);
  if (!isAbout(a.about)) return false;
  if (a.claims ? !has(f.goals?.claim, a.claims) : a.verb === 'tell' && a.about === null && !a.say) return false;
  if (!allWithin(f.goals?.give, a.give) || !allWithin(f.goals?.want, a.want)) return false;
  if (a.until !== null && !(a.verb === 'wait' && typeof a.until === 'number' ? Number.isInteger(a.until) && a.until > now : has(f.untils, a.until))) return false;

  const say = a.say;
  if (!say) return f.aims.length === 0;
  if (!f.aims.includes(say.aim) || (!isAbout(say.about) && say.about !== a.about)) return false;
  const may = (part: Form['parts'][number]): boolean => f.parts.includes(part);
  if (say.at !== null && !may('at')) return false;
  if (say.by !== null && !(may('by') && Number.isInteger(say.by) && say.by > now)) return false;
  if (say.tellMe !== null && !may('tellMe')) return false;
  if (say.doNot !== null && !(may('doNot') && has(f.nots, say.doNot))) return false;
  if (say.ifThen !== null && !(may('ifThen') && has(f.goals?.sign, say.ifThen.sign))) return false;
  if (say.why !== null && !(may('why') && has(f.goals?.why, say.why))) return false;
  const most = f.means;
  // Whoever could lead a band goes at its pace. Without one it is another act.
  if (a.verb === 'go' && most && most.bands.length > 0 && say.means.bands.length === 0) return false;
  if (!noTwice(say.means.bands) || !noTwice(say.means.people)) return false;
  if (!say.means.bands.every((b) => most?.bands.includes(b)) || !say.means.people.every((p) => most?.people.includes(p))) return false;
  for (const part of ['stay', 'rights'] as const) { const list: Ref[] = say.means[part] ?? [], from: Ref[] = most?.[part] ?? []; if (!noTwice(list) || !list.every((x) => from.includes(x))) return false; }
  return (Object.keys(say.means.stock) as Stock[]).every((k) => { const n = say.means.stock[k] ?? 0; return Number.isInteger(n) && n >= 0 && n <= (most?.stock[k] ?? 0); });
}

/** Who hears it follows from where it is said, and the gaps follow from what was filled. Nobody can leave either out. What you do yourself has no gaps. */
export function asSaid(f: Form, a: Act): Act {
  const say = a.say;
  if (!say) return { ...a, before: f.seenBy };
  const open = (p: Form['parts'][number]): boolean => {
    if (p === 'aim') return false;
    if (p === 'about') return say.about === null && a.about === null;
    if (p === 'means') return say.means.bands.length + say.means.people.length + (say.means.stay ?? []).length + (say.means.rights ?? []).length === 0 && !Object.values(say.means.stock).some((n) => (n ?? 0) > 0);
    return say[p] === null;
  };
  return { ...a, before: f.seenBy, say: { ...say, about: say.about ?? a.about, left: (a.verb === 'go' ? [] : f.parts.filter(open)) as NonNullable<Act['say']>['left'] } };
}

/** The form for an act and what it costs with everything that was filled in, or the line that says why there is none. */
export function find(r: Rules, s: State, a: Act): { form: Form; paid: Price } | { why: LineKey } {
  const now = s.slices.time.now, bundle = a.verb === 'offer' && a.venue === 'letter' && (a.give.length > 1 || a.want.length > 1), carts = a.verb === 'go' && (a.say?.means.stock.grain ?? 0) > 0, full = bundle || carts || isBriefing(a);
  const fits = forms(r, s, a.by, a).filter((f) => {
    const { brief, names } = known.get(f)!;
    if (!covers(f, a, now) || (bundle && !f.blocked && !brief)) return false;
    return names === undefined || (names === 'give' ? a.give.length > 0 : [a.about, a.say?.about].some((x) => x && f.about.includes(x)));
  });
  const open = fits.find((f) => !f.blocked);
  if (open) { const { line, brief } = known.get(open)!; return { form: open, paid: (full && brief) || line }; }
  const shut = fits.find((f) => f.blocked);
  if (shut?.blocked) return { why: shut.blocked.key };
  return { why: meetingOf(a.by, s) && (a.verb === 'go' || a.verb === 'see') ? 'cannot.in-meeting' : 'cannot.not-now' };
}
