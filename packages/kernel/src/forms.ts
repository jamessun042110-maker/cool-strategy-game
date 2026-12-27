/** What somebody could do now, with its price. An act is legal if a form covers it. */
import type { Act, Form, Goal, Line, LineKey, Minute, PersonId, Ref } from '@holds/contracts';
import { askedIn, price, spentUntil, type Price } from './prices.ts';
import { bodyOf, isOver, leaderOf, mayWhenTaken, meetingOf, presses, pressing, type Pressing } from './look.ts';
import { same } from './plain.ts';
import type { Rules } from './rules.ts';
import type { State } from '@holds/contracts';

export function lineOf(r: Rules, s: Readonly<State>, key: LineKey, more: Partial<Line> = {}): Line {
  const at = more.at ?? s.slices.time.now;
  const text = r.ask.voice.text({ at, who: more.who ?? null, key, slots: {}, fact: more.fact ?? null, because: null }, s);
  return { who: null, key, fact: null, at, ...more, text };
}

export function forms(r: Rules, s: State, who: PersonId): Form[] {
  const now = s.slices.time.now, leader = who === leaderOf(s), over = isOver(s), found: Form[] = [], press = pressing(s);
  const paused = leader && !over ? bodyOf(who, s)?.paused : null;
  if (paused) found.push(again(paused.act, paused.left));
  const taken = s.slices.war.taken[who] !== undefined;
  for (const system of r.each) for (const f of system.can(who, r.ctxOf(s))) {
    if (over ? !(f.verb === 'wait' || f.verb === 'name') : taken && !mayWhenTaken(f.verb)) continue;
    if (over) { found.push({ ...f, costs: 0, full: null }); continue; }
    // One form has one price and is an evening for everybody in it or for nobody.
    const splits = leader && (s.slices.time.gear === 'run' || (f.verb === 'see' && s.slices.time.evening <= now));
    for (const part of splits ? apart(f, press()) : [f]) {
      const line = price(askedIn(who, part, false), now, r.ask, s, press);
      if (!line) continue;
      const explains = part.parts.some((p) => p === 'why' || p === 'doNot' || p === 'ifThen');
      const brief = explains ? price(askedIn(who, part, true), now, r.ask, s, press) : null;
      const form: Form = { ...part, costs: line.minutes, full: brief?.minutes ?? null };
      const spent = line.takesWatch && !part.blocked ? spentUntil(askedIn(who, part, false), now, s, press) : null;
      if (line.evening) form.evening = true;
      if (spent !== null) form.blocked = lineOf(r, s, 'blocked.evening', { at: spent });
      prices.set(form, { line, brief });
      found.push(form);
    }
  }
  return found;
}
/** The price of each form as the clock needs it. It never leaves the kernel. */
const prices = new WeakMap<Form, { line: Price; brief: Price | null }>();
/** Whoever or whatever waits is let off the price of a week, and is no evening. So such a form becomes two. */
function apart(f: Form, now: Pressing): Form[] {
  if (presses([], [], f.at, f.verb, now)) return [f];
  const waits = f.to.filter((x) => presses([x], [], f.at, f.verb, now)), others = f.to.filter((x) => !waits.includes(x));
  const about = f.about.filter((x) => presses([], [x], f.at, f.verb, now)), rest = f.about.filter((x) => !about.includes(x));
  const list: Form[] = [];
  if (waits.length > 0) list.push({ ...f, to: waits });
  if (others.length === 0 && f.to.length > 0) return list;
  if (about.length > 0) list.push({ ...f, to: others, about });
  list.push({ ...f, to: others, about: rest });
  return list;
}
/** The form of an act that was interrupted. It is the act itself, and committing it again finishes it. */
function again(a: Act, left: Minute): Form {
  const f: Form = {
    verb: a.verb, at: a.at, venue: a.venue, to: a.to, upTo: Math.max(1, a.to.length), about: a.about ? [a.about] : [], aims: a.say ? [a.say.aim] : [],
    parts: [], costs: left, full: null, seenBy: a.before,
  };
  if (a.until !== null) f.untils = [a.until];
  return f;
}

const has = <T>(from: readonly T[] | undefined, x: T): boolean => (from ?? []).some((y) => same(x, y));
/** A smaller amount of the same thing is covered too. */
const within = (from: readonly Goal[] | undefined, g: Goal): boolean =>
  (from ?? []).some((y) => same(g, y) || (g.n !== undefined && y.n !== undefined && g.n > 0 && g.n <= y.n && same({ ...g, n: y.n }, y)));
const noTwice = (list: readonly unknown[]): boolean => new Set(list).size === list.length;

/** Whether this act is one of those the form stands for. */
export function covers(f: Form, a: Act, now: Minute): boolean {
  if (f.verb !== a.verb || f.at !== a.at || f.venue !== a.venue) return false;
  if (!noTwice(a.to) || a.to.length > (f.upTo ?? 1) || !a.to.every((x) => f.to.includes(x))) return false;
  if (f.to.length > 0 && a.to.length === 0) return false;
  const isAbout = (x: Ref | null): boolean => x === null || f.about.includes(x);
  if (!isAbout(a.about)) return false;
  if (a.claims ? !has(f.goals?.claim, a.claims) : a.verb === 'tell' && a.about === null && !a.say) return false;
  if (!a.give.every((g) => within(f.goals?.give, g)) || !a.want.every((g) => within(f.goals?.want, g))) return false;
  if (a.until !== null && !(a.verb === 'wait' && typeof a.until === 'number' ? a.until > now : has(f.untils, a.until))) return false;

  const say = a.say;
  if (!say) return f.aims.length === 0 || a.verb === 'go';
  if (!f.aims.includes(say.aim) || (!isAbout(say.about) && say.about !== a.about)) return false;
  const may = (part: Form['parts'][number]): boolean => f.parts.includes(part);
  if (say.at !== null && !may('at')) return false;
  if (say.by !== null && !may('by')) return false;
  if (say.tellMe !== null && !may('tellMe')) return false;
  if (say.doNot !== null && !(may('doNot') && has(f.nots, say.doNot))) return false;
  if (say.ifThen !== null && !(may('ifThen') && has(f.goals?.sign, say.ifThen.sign))) return false;
  if (say.why !== null && !(may('why') && has(f.goals?.why, say.why))) return false;
  const most = f.means;
  if (!say.means.bands.every((b) => most?.bands.includes(b)) || !say.means.people.every((p) => most?.people.includes(p))) return false;
  return (['grain', 'silver', 'hands'] as const).every((k) => (say.means.stock[k] ?? 0) >= 0 && (say.means.stock[k] ?? 0) <= (most?.stock[k] ?? 0));
}

/** Who hears it follows from where it is said, and the gaps follow from what was filled. Nobody can leave either out. */
export function asSaid(f: Form, a: Act): Act {
  const say = a.say;
  if (!say) return { ...a, before: f.seenBy };
  const open = (p: Form['parts'][number]): boolean => {
    if (p === 'aim') return false;
    if (p === 'about') return say.about === null && a.about === null;
    if (p === 'means') return say.means.bands.length + say.means.people.length === 0 && !Object.values(say.means.stock).some((n) => (n ?? 0) > 0);
    return say[p] === null;
  };
  return { ...a, before: f.seenBy, say: { ...say, about: say.about ?? a.about, left: f.parts.filter(open) as NonNullable<Act['say']>['left'] } };
}

/** The form for an act, or the line that says why there is none. */
export function find(r: Rules, s: State, a: Act): { form: Form; paid: (briefing: boolean) => Price | null } | { why: LineKey } {
  const now = s.slices.time.now, fits = forms(r, s, a.by).filter((f) => covers(f, a, now));
  const open = fits.find((f) => !f.blocked);
  if (open) return { form: open, paid: (briefing) => { const p = prices.get(open); return (briefing ? p?.brief : null) ?? p?.line ?? null; } };
  const shut = fits.find((f) => f.blocked);
  if (shut?.blocked) return { why: shut.blocked.key };
  return { why: meetingOf(a.by, s) && (a.verb === 'go' || a.verb === 'see') ? 'cannot.in-meeting' : 'cannot.not-now' };
}
