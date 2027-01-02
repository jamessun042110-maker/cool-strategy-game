/** Whoever brings bad news is fed first. Then they say all of it, and the next one dares to come. Nobody says the worst standing up. */
import type { Act, Dice, FactId, PersonId, Silence } from '@holds/contracts';
import { says as carries, told, unwelcome } from '../between/silence.ts';
import { DAY, leaderOf, placeIn, type S, whereIs } from '../who.ts';
import { alive, breach, came, type Custom, type Does, dueAt, HOUR, knows, nothing, SEASON, tells, together } from './common.ts';

const ID = 'bearers-bowl', STANDS = 6 * HOUR, WATCH = 4 * HOUR;
const weight = (id: FactId, s: S): number => { const f = s.facts[id]; return f ? Math.max(f.kind === 'starved' ? 3 : 1, ...f.charges.filter((c) => c.harm).map((c) => c.size)) : 0; };
const telling = (who: PersonId, x: Silence, s: S): Act | null => (x.about === leaderOf(s) && s.facts[x.fact] ? carries(who, told(x), s) : null);
/** What they would say to the leader today and have not said yet, the lightest first. */
const ready = (who: PersonId, s: S): Silence[] => (s.slices.mind.silences[who] ?? []).filter((x) => x.rung <= 2 && telling(who, x, s)).sort((a, b) => weight(a.fact, s) - weight(b.fact, s));
const says = (who: PersonId, all: readonly Silence[], s: S): Does =>
  ({ ...nothing(), acts: all.flatMap((x) => telling(who, x, s) ?? []), silences: [[who, (s.slices.mind.silences[who] ?? []).map((x) => (all.some((y) => y.fact === x.fact) ? told(x) : x))]] });

/** Bad news told at the leader's table, in the watch in which somebody was asked to sit down: who brought it, and when. */
function bowl(who: PersonId, s: S): { by: PersonId; at: number } | null {
  const you = leaderOf(s), list = s.about[you] ?? [], here = whereIs(who, s);
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f || s.slices.time.now - f.at > SEASON) return null;
    if (f.kind !== 'met' || f.by !== you || f.act?.venue !== 'table' || !here || !f.where || placeIn(f.where) !== placeIn(here)) continue;
    const by = f.who.find((x) => x !== who && brought(x, f.at, f.at + WATCH, s));
    if (by) return { by, at: f.at };
  }
  return null;
}
const brought = (who: PersonId, from: number, to: number, s: S): boolean => (s.about[who] ?? []).slice(-60).some((id) => { const f = s.facts[id], what = f?.act?.about; return !!f && f.at >= from && f.at <= to && f.by === who && f.act?.verb === 'tell' && f.act.to.includes(leaderOf(s)) && !!what?.startsWith('f:') && !!s.facts[what as FactId] && unwelcome(s.facts[what as FactId]!); });

export const bearersBowl: Custom = {
  /** The first one who has something bad to tell after that dares more than they would have. */
  begins(who, x, s) {
    const f = x.rung > 1 ? bowl(who, s) : null;
    if (!f || (Object.keys(s.slices.court.people) as PersonId[]).some((y) => y !== who && y !== f.by && ((s.slices.mind.silences[y] ?? []).some((z) => (s.facts[z.fact]?.at ?? 0) >= f.at) || brought(y, f.at + WATCH + 1, s.slices.time.now, s)))) return x;
    return { ...x, rung: (x.rung - 1) as Silence['rung'] };
  },
  /** They have come, and stand there. Somebody who knows says what is missing. */
  brings(act, s): Does | null {
    const f = s.facts[act.about as FactId], now = s.slices.time.now;
    if (act.verb !== 'tell' || act.venue !== 'table' || !f || !unwelcome(f) || !together(act.by, leaderOf(s), s)) return null;
    return { ...nothing(), facts: tells(ID, null, [f.id], s, came(ID, 'told', s, now - 14 * DAY) === null), dues: [dueAt(now + STANDS, { id: ID, what: 'stands', who: act.by, fact: f.id })] };
  },
  news: (_k, who, f, s) => (f.kind === 'met' && f.by === leaderOf(s) && f.act?.venue === 'table' && f.who.includes(who) && ready(who, s).some((x) => x.rung === 1) ? says(who, ready(who, s), s) : null),
  due(_k, d, s, dice): Does | null {
    const { who, fact } = d, you = leaderOf(s);
    if (!alive(who, s) || !fact) return null;
    if (d.what === 'later') {
      const late = (s.slices.mind.silences[who] ?? []).filter((x) => x.fact === fact && telling(who, x, s));
      return late.length > 0 ? { ...says(who, late, s), facts: [breach(ID, who, you, 1, fact, s)] } : null;
    }
    const all = ready(who, s), now = all.filter((x) => x.rung === 1), worst = all.at(-1);
    // Whoever came with several things says them together.
    if (!worst || now[0]?.fact !== fact) return null;
    const rest = now.filter((x) => x !== worst);
    if (rest.length === 0 && all.length === 1) return says(who, [worst], s);
    return keepsBack(who, rest.length > 0 ? rest : now, rest.length > 0 ? worst : all.at(-2)!, s, dice);
  },
};
/** The worst part stays with them for a few days. */
function keepsBack(who: PersonId, now: readonly Silence[], back: Silence, s: S, dice: Dice): Does {
  const out = says(who, now, s), days = dice.int(3, 6, 'bowl', who, String(Math.floor(s.slices.time.now / DAY)));
  return { ...out, silences: out.silences.map(([x, all]) => [x, all.map((y) => (y.fact === back.fact ? { ...y, rung: 2 } : y))]), dues: [dueAt(s.slices.time.now + days * DAY, { id: ID, what: 'later', who, fact: back.fact })] };
}
