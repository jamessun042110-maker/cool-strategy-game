/** Whoever brings bad news is fed first. Then they say all of it, and the next one dares to come. Nobody says the worst standing up. */
import type { Act, Dice, Fact, FactId, PersonId, PlaceId, Silence } from '@holds/contracts';
import { says as carries, told, unwelcome } from '../between/silence.ts';
import { between, DAY, leaderOf, placeIn, type S, serves, whereIs } from '../who.ts';
import { alive, breach, type Custom, type Day, type Does, dueAt, HOUR, inPlace, keeps, knows, nothing, SEASON, tells, together } from './common.ts';

const ID = 'bearers-bowl', STANDS = 6 * HOUR, WATCH = 4 * HOUR, BREATH = 5, WAITS = 6 * DAY;
const weight = (id: FactId, s: S): number => { const f = s.facts[id]; return f ? Math.max(f.kind === 'starved' ? 3 : 1, ...f.charges.filter((c) => c.harm).map((c) => c.size)) : 0; };
const telling = (who: PersonId, x: Silence, s: S): Act | null => (x.about === leaderOf(s) && s.facts[x.fact] ? carries(who, told(x), s) : null);
/** What they would say to the leader today and have not said yet, the lightest first. */
const ready = (who: PersonId, s: S): Silence[] => (s.slices.mind.silences[who] ?? []).filter((x) => x.rung <= 2 && telling(who, x, s)).sort((a, b) => weight(a.fact, s) - weight(b.fact, s));
const says = (who: PersonId, all: readonly Silence[], s: S): Does =>
  ({ ...nothing(), acts: all.flatMap((x) => telling(who, x, s) ?? []), silences: [[who, (s.slices.mind.silences[who] ?? []).map((x) => (all.some((y) => y.fact === x.fact) ? told(x) : x))]] });

/** Asked to sit down at the leader's table. */
const isBowl = (f: Fact, s: S): boolean => f.kind === 'met' && f.by === leaderOf(s) && f.act?.venue === 'table';
/** The last time somebody sat there with the leader, since then. */
function sat(who: PersonId, since: number, s: S): Fact | null {
  for (const f of between(who, leaderOf(s), s)) { if (f.at < since) return null; if (isBowl(f, s) && f.who.includes(who)) return f; }
  return null;
}
/** Bad news they have told the leader between two minutes. */
function brought(who: PersonId, from: number, to: number, s: S): boolean {
  for (const f of between(who, leaderOf(s), s)) {
    if (f.at < from) return false;
    const what = f.at <= to && f.by === who && f.act?.verb === 'tell' && f.act.to.includes(leaderOf(s)) && f.act.about?.startsWith('f:') ? s.facts[f.act.about as FactId] : undefined;
    if (what && unwelcome(what)) return true;
  }
  return false;
}
/** Somebody who came with bad news was fed in this place: who it was, and when. */
function bowl(who: PersonId, s: S): { by: PersonId; at: number; in: PlaceId } | null {
  const you = leaderOf(s), list = s.about[you] ?? [], here = whereIs(who, s);
  for (let i = list.length - 1; here && i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f || s.slices.time.now - f.at > SEASON) return null;
    if (!isBowl(f, s) || !f.where || placeIn(f.where) !== placeIn(here)) continue;
    const by = f.who.find((x) => x !== who && brought(x, f.at, f.at + WATCH + BREATH, s));
    if (by) return { by, at: f.at, in: placeIn(f.where) };
  }
  return null;
}
/** Somebody else of theirs in that place has had something bad to tell since then, whether they have told it or not. */
const another = (who: PersonId, f: { by: PersonId; at: number; in: PlaceId }, x: Silence, s: S): boolean =>
  inPlace(f.in, s).some((y) => y !== who && y !== f.by && y !== leaderOf(s) && serves(y, leaderOf(s), s) && keeps(y, ID, s) && (brought(y, f.at + WATCH + BREATH + 1, s.slices.time.now, s) || learned(y, f.at, x.fact, s)));
function learned(who: PersonId, since: number, but: FactId, s: S): boolean {
  const all = s.slices.court.heard[who] ?? [], you = leaderOf(s);
  for (let i = all.length - 1; i >= 0 && all[i]!.at > since; i--) {
    const f = s.facts[all[i]!.fact];
    if (f && f.id !== but && f.at > since && f.by !== you && !f.seenBy.includes(you) && unwelcome(f) && !(f.kind === 'sign' && f.data.line.startsWith('custom.'))) return true;
  }
  return false;
}
/** They stand there already, and everything they have goes with that. */
const standing = (who: PersonId, s: S): boolean => s.slices.time.queue.some((q) => { const d = 'due' in q.what && q.what.due.to === 'mind' && q.what.due.what === 'usage' ? q.what.due.data as unknown as Day : null; return d?.id === ID && d.what === 'stands' && d.who === who; });

export const bearersBowl: Custom = {
  /** The first one who has something bad to tell after that dares more than they would have. */
  begins(who, x, s) {
    const f = x.rung > 1 ? bowl(who, s) : null;
    return !f || another(who, f, x, s) ? x : { ...x, rung: (x.rung - 1) as Silence['rung'] };
  },
  /** They have come, and stand there. Somebody who knows says what is missing. At the table nobody has to be asked to sit down any more. */
  brings(act, s): Does | null {
    const f = s.facts[act.about as FactId], now = s.slices.time.now, who = act.by;
    if (act.verb !== 'tell' || act.venue !== 'table' || !f || !unwelcome(f) || !together(who, leaderOf(s), s)) return null;
    if (sat(who, now - WATCH, s)) return { ...nothing(), acts: [act, ...says(who, ready(who, s).filter((x) => x.fact !== f.id), s).acts] };
    if (standing(who, s)) return nothing();
    return { ...nothing(), facts: tells(ID, null, [f.id], s, true).map((x) => ({ ...x, who: [...new Set([...x.who, who])] })), dues: [dueAt(now + STANDS, { id: ID, what: 'stands', who, fact: f.id })] };
  },
  /** They eat first. It takes a watch, and then they say all of it. */
  news(_k, who, f, s) {
    if (!isBowl(f, s) || !f.who.includes(who)) return null;
    const all = ready(who, s);
    return all.some((x) => x.rung === 1) || (all.length > 0 && brought(who, f.at - WAITS, f.at, s)) ? { ...nothing(), dues: [dueAt(f.at + WATCH, { id: ID, what: 'eaten', who, fact: f.id })] } : null;
  },
  due(_k, d, s, dice): Does | null {
    const { who, fact } = d, you = leaderOf(s), now = s.slices.time.now;
    if (!alive(who, s) || !fact) return null;
    const all = ready(who, s);
    if (d.what === 'eaten') {
      // Of two at one table only the first says what both of them know.
      const others = (s.facts[fact]?.who ?? []).slice(0, s.facts[fact]?.who.indexOf(who)).flatMap((y) => ready(y, s).map((x) => x.fact)), mine = all.filter((x) => !others.includes(x.fact));
      return mine.length > 0 ? says(who, mine, s) : null;
    }
    if (d.what === 'later') {
      const late = all.filter((x) => x.fact === fact);
      return late.length > 0 && !sat(who, now - WATCH, s) ? { ...says(who, late, s), facts: [breach(ID, who, you, 1, fact, s)] } : null;
    }
    const first = all.filter((x) => x.rung === 1), worst = all.at(-1), rest = first.filter((x) => x !== worst);
    if (!worst || first.length === 0 || sat(who, now - WATCH, s)) return null;
    // Nobody has let them stand if the leader has gone, or has not once looked up since they came.
    const busy = s.slices.time.bodies[you]?.doing;
    if (!together(who, you, s) || (busy && busy.began < now - STANDS)) return says(who, first, s);
    return rest.length === 0 ? says(who, first, s) : keepsBack(who, rest, worst, s, dice);
  },
};
/** The worst part stays with them for a few days. */
function keepsBack(who: PersonId, now: readonly Silence[], back: Silence, s: S, dice: Dice): Does {
  const out = says(who, now, s), days = dice.int(3, 6, 'bowl', who, String(Math.floor(s.slices.time.now / DAY)));
  return { ...out, silences: out.silences.map(([x, all]) => [x, all.map((y) => (y.fact === back.fact ? { ...y, rung: 2 } : y))]), dues: [dueAt(s.slices.time.now + days * DAY, { id: ID, what: 'later', who, fact: back.fact })] };
}
