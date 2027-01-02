/**
 * Why a place turns. People reckon when they hear that something has ended or that a door has opened, and once a year at the accounts.
 * A margin below 0 does nothing yet: they wait as long as they would, reckon again, and then the place leaves, is split, or stays and hides its grain.
 */
import type { Act, Ctx, Due, Emits, Fact, FactId, FactKind, Heard, Hold, Int, Kit, LandApi, Minute, NewFact, Outcome, PersonId, Place, PlaceId, PowerId, Reason, State } from '@holds/contracts';
import { DAY, YEAR } from './calendar.ts';
import { ground, numbers } from './numbers.ts';
import { recent, tieNumbers, type TieNumbers } from './ties/asking.ts';
import { claims, givenTo } from './ties/doors.ts';
import { watches } from './ties/index.ts';
import { MOURNING, withIron } from '../usages/burden.ts';
import { keeps } from '../usages/common.ts';
import { homeOf, townOf } from './travel.ts';
import { daysBetween, ways } from './ways.ts';
import { bestDoor, morning, rides, WATCH, yardAt } from './yard.ts';

type C = Ctx<'land'>;
export const nothing = (c: C): Outcome<'land'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });

/** News of these can end a tie or open a door. Everything else is read by Mind and changes no margin before the accounts. */
const TURNS: ReadonlySet<FactKind> = new Set<FactKind>([
  'field.lost', 'place.left', 'place.joined', 'band.left', 'person.died', 'person.taken', 'vow.broken', 'vow.made', 'asked', 'post.taken', 'ruler.named', 'claim.made', 'war.called', 'set-out',
]);
const CHAIN: ReadonlySet<FactKind> = new Set<FactKind>(['field.lost', 'place.left', 'person.died', 'person.taken', 'band.left', 'vow.broken', 'raid.done', 'place.burned']);

export interface Wave {
  reckon(c: C, who: PersonId, p: Place, news: FactId | null): Hold | null;
  /** Would both of them come in to this power for what it has sworn to them? `held` says what holds them now, if somebody knows better. */
  comes(c: C, p: Place, to: PowerId, held?: (who: PersonId) => Int | null): Hold | null;
  /** News has reached somebody who holds a place or speaks for one. */
  news(who: PersonId, h: Heard, c: C): Outcome<'land'>;
  due(d: Due, c: C): Outcome<'land'>;
  hear(f: Fact, c: C): Outcome<'land'>;
  /** Everybody reckons, at midwinter. */
  accounts(c: C, at: Minute): Outcome<'land'>;
}

export function wave(kit: Kit, api: Pick<LandApi, 'ties' | 'burdens' | 'doors'>): Wave {
  const t: TieNumbers = tieNumbers(kit);
  const n = numbers(['goneDays', 'goneOne', 'goneMore', 'goneHeld', 'presenceRuler', 'presenceOther', 'presenceDays', 'holderGoesDays', 'seatEmptyDays', 'joinedDays', 'freedom', 'newsReachDays', 'patientMinutes'], ground(kit));
  const { ask } = kit;

  const headOf = (s: Readonly<State>, w: PowerId): PersonId | null => s.slices.rivals.powers[w]?.head ?? null;
  const knows = (s: Readonly<State>, who: PersonId, f: Fact): boolean => {
    if (f.by === who || f.who.includes(who) || f.seenBy.includes(who)) return true;
    const heard = ask.court.knows(who, f.id, s);
    return heard !== null && heard.how !== 'guessed';
  };
  const serves = (s: Readonly<State>, who: PersonId, w: PowerId): boolean =>
    ask.court.post(who, s).some((j) => j.of === w && j.job === 'governor') || Object.values(s.slices.war.bands).some((b) => b.of === w && b.captain === who);

  /** Which of the places they watch have left this ruler within a year, as they have heard. */
  function gone(s: Readonly<State>, who: PersonId, p: Place, to: PowerId): { left: FactId[]; only: boolean } {
    const left: FactId[] = [];
    let of = 0;
    for (const id of watches(s, p.id, t.doorDays)) {
      // What a place did without their having heard of it, it has not done yet.
      let held = s.slices.land.places[id]!.answersTo;
      const turns = held === to ? [] : recent(s, id, s.slices.time.now - n.goneDays * DAY, 'place.left', 'place.joined').filter((f) => f.where === id);
      while (turns[0] && !knows(s, who, turns[0])) held = turns.shift()!.data.from;
      const went = held === to ? undefined : turns.find((f) => f.data.from === to && f.data.to !== to && knows(s, who, f));
      if (went) left.push(went.id);
      if (went || held === to) of++;
    }
    // One who has only one neighbour to look at takes it for all of them, but only in a realm that was more than a handful.
    const only = left.length === 1 && of === 1 && Object.values(s.slices.land.places).filter((q) => q.answersTo === to).length + 1 >= n.goneHeld;
    return { left, only };
  }
  /** When the news set out that this piece of news goes back to. */
  function root(s: Readonly<State>, id: FactId): Minute {
    let f = s.facts[id], at = f?.at ?? 0;
    for (let steps = 0; f && steps < 40; steps++) {
      const before: Fact | undefined = f.cause.map((c) => s.facts[c]).find((c): c is Fact => c !== undefined && CHAIN.has(c.kind));
      if (!before) break;
      f = before;
      at = f.at;
    }
    return at;
  }
  /** The ruler came to the market after that news set out, and kept a watch open there. */
  function presence(s: Readonly<State>, who: PersonId, p: Place, to: PowerId, since: Minute): Reason | null {
    const head = headOf(s, to), { now } = s.slices.time;
    let best: { weight: Int; fact: FactId } | null = null;
    for (const at of [p.id, ...watches(s, p.id, t.doorDays)]) for (const f of recent(s, at, since + 1, 'waited')) {
      if (!f.by || (f.by !== head && !serves(s, f.by, to))) continue;
      const left = recent(s, f.by, f.at, 'set-out').filter((o) => o.where === at).at(-1);
      // Where iron stays outside, a guest without any is remembered for a month, and one with it is no guest.
      const outside = keeps(s, s.slices.land.places[at]?.people, 'iron-outside');
      if (outside && withIron(s, at, to, f.at)) continue;
      if (left && now > left.at + (outside ? 3 : 1) * n.presenceDays * DAY) continue;
      if (at !== p.id && !knows(s, who, f)) continue;
      const weight = at === p.id && f.by === head ? n.presenceRuler : n.presenceOther;
      if (weight > (best?.weight ?? 0)) best = { weight, fact: f.id };
    }
    return best && { kind: 'presence', weight: best.weight, fact: best.fact, fn: null, line: 'because.presence' };
  }

  function reckon(c: C, who: PersonId, p: Place, news: FactId | null, to: PowerId | null = p.answersTo): Hold | null {
    const { s } = c;
    if (!to || headOf(s, to) === who || s.slices.court.people[who]?.dead) return null;
    const leans: Reason[] = [], { left, only } = gone(s, who, p, to);
    if (left.length > 0) leans.push({ kind: 'others-gone', weight: -(left.length > 1 || only ? n.goneMore : n.goneOne), fact: left[0]!, fn: null, line: 'because.others-gone' });
    const here = news && presence(s, who, p, to, root(s, news));
    if (here) leans.push(here);
    return ask.mind.hold(who, to, api.ties(who, to, s), api.burdens(who, to, s), api.doors(who, s), leans, s);
  }
  const other = (p: Place, who: PersonId): PersonId | null => (p.holder === who ? p.voice : p.holder);
  const again = (at: Minute, who: PersonId, p: Place, news: FactId | null): Due => ({ at, to: 'land', what: 'again', data: { who, at: p.id, of: p.answersTo, news } });
  const placesOf = (c: C, who: PersonId): Place[] => Object.values(c.mine.places).filter((p) => p.holder === who || p.voice === who);
  const fact = <K extends Emits['land']>(c: C, kind: K, p: Place, by: PersonId, data: NewFact<K>['data'], hold: Hold, news: FactId | null): NewFact<K> => ({
    kind, at: c.s.slices.time.now, where: p.id, by, who: [p.holder, p.voice].filter((x): x is PersonId => x !== null), act: null, data, charges: [],
    because: hold.because, cause: news ? [news] : hold.because[0].fact ? [hold.because[0].fact] : [], seenBy: [p.holder, p.voice].filter((x): x is PersonId => x !== null),
  } as unknown as NewFact<K>);
  const and = (c: C, facts: Outcome<'land'>['facts'], dues: Due[] = [], acts: Act[] = []): Outcome<'land'> => ({ mine: c.mine, facts, dues, acts });

  /** This person has waited long enough. What the place does now hangs on both. */
  function act(c: C, who: PersonId, p: Place, hold: Hold, news: FactId | null): Outcome<'land'> {
    const { s } = c, from = p.answersTo!, head = headOf(s, from), second = other(p, who);
    // From the news of a ruler's death until the funeral nobody turns, and there are some days in which to ride.
    if (head === null || s.slices.court.people[head]?.dead) return nothing(c);
    // Whoever has just turned waits to see what the new ruler does for them.
    if (recent(s, p.id, s.slices.time.now - n.joinedDays * DAY, 'place.left', 'place.joined').length > 0) return nothing(c);
    // At the seat the ruler is the holder, and then this is a move against the ruler and not a place that leaves. The voice waits for a morning on which it would
    // win, and if it waits already it goes on waiting.
    if (second === head) {
      const { now, queue } = s.slices.time, waits = (d: Due): boolean => { const x = d.data as { who: PersonId; at: PlaceId; of: PowerId }; return x.who === who && x.at === p.id && x.of === from; };
      if (queue.some((q) => 'due' in q.what && q.what.due.to === 'land' && q.what.due.what === 'morning' && waits(q.what.due))) return nothing(c);
      return and(c, [], [{ at: yardAt(now) - WATCH, to: 'land', what: 'morning', data: { who, at: p.id, of: from, news, since: now } }]);
    }
    const theirs = second && second !== who ? reckon(c, second, p, news) : hold;
    if (theirs && theirs.margin >= 1) {
      if (recent(s, p.id, s.slices.time.now - 180 * DAY, 'place.split').some((f) => f.by === who)) return nothing(c);
      const goes: Due[] = who === p.holder ? [{ at: s.slices.time.now + n.holderGoesDays * DAY, to: 'land', what: 'goes', data: { who, at: p.id, of: from } }] : [];
      return and(c, [fact(c, 'place.split', p, who, null, hold, news)], goes);
    }
    // Men enough inside keep it, whatever it wants.
    const inside = Object.values(s.slices.war.bands).reduce((sum, b) => sum + (b.of === from && typeof b.at === 'string' && townOf(b.at) === p.id ? b.men : 0), 0);
    if (inside * t.housesPerMan >= p.households) return nothing(c);
    const door = bestDoor(kit, api, p.holder, api.doors(p.holder ?? who, s), s);
    if (!door) return nothing(c);
    const to = door.startsWith('w:own:') ? null : door;
    const left = fact(c, 'place.left', p, who, { from, to }, hold, news);
    p.answersTo = to;
    return and(c, to ? [left, { ...fact(c, 'place.joined', p, who, { from, to }, hold, news), cause: [0, ...left.cause] }] : [left]);
  }

  /**
   * More than one wants to follow a ruler. The holder goes to the claimant they would hold to most, if that is a good hold and better than the one the heir has
   * on them. What custom gives to a claimant costs nobody their freedom.
   */
  function choose(c: C, who: PersonId, p: Place, news: FactId): Outcome<'land'> | null {
    const { s } = c, from = p.answersTo, heir = from && headOf(s, from), { powers } = s.slices.rivals;
    if (who !== (p.holder ?? p.voice) || !from || !heir || s.slices.court.people[heir]?.dead) return null;
    const now = reckon(c, who, p, news);
    if (!now) return null;
    let best: { id: PowerId; hold: Hold } | null = null;
    for (const id of (Object.keys(powers) as PowerId[]).sort((a, b) => (a < b ? -1 : 1))) {
      const w = powers[id]!;
      if (!w.head || s.slices.court.people[w.head]?.dead || !claims(s, w, from, p.id)) continue;
      const freedom: Reason[] = givenTo(s, w) ? [] : [{ kind: 'habit', weight: -n.freedom, fact: null, fn: null, line: 'because.freedom' }];
      // Whoever claims it holds to themselves.
      const hold: Hold = w.head === who ? { ...now, to: id, margin: 99, because: [{ kind: 'want', weight: 1, fact: news, fn: null, line: 'because.want' }] } : ask.mind.hold(who, id, api.ties(who, id, s), api.burdens(who, id, s), [], freedom, s);
      if (hold.margin >= 1 && hold.margin > now.margin && hold.margin > (best?.hold.margin ?? 0)) best = { id, hold };
    }
    if (!best) return null;
    const data = { from, to: best.id }, left = fact(c, 'place.left', p, who, data, now, news);
    p.answersTo = best.id;
    return and(c, [left, { ...fact(c, 'place.joined', p, who, data, best.hold, news), cause: [0, ...left.cause] }]);
  }

  /** They reckon as if the place answered to it already, less the freedom they give up, or less what holds them now if that is more. */
  function comes(c: C, p: Place, to: PowerId, held = (who: PersonId): Int | null => reckon(c, who, p, null)?.margin ?? null): Hold | null {
    const { s } = c, both = [...new Set([p.holder, p.voice])].filter((x): x is PersonId => x !== null), own = p.answersTo;
    if (own === to || both.length === 0) return null;
    // Whoever rules over more than this place does not give it up for an oath.
    if (own && both.includes(headOf(s, own) ?? 'p:nobody') && Object.values(s.slices.land.places).filter((q) => q.answersTo === own).length > 1) return null;
    const now = both.map((who) => (own ? held(who) : null));
    if (now.every((m) => m !== null && m >= 1)) return null;
    const would = both.map((who, i) => {
      const freedom: Reason = { kind: 'habit', weight: -Math.max(n.freedom, now[i] ?? 0), fact: null, fn: null, line: 'because.freedom' };
      return ask.mind.hold(who, to, api.ties(who, to, s), api.burdens(who, to, s), [], [freedom], s);
    });
    return would.every((h) => h.margin >= 1) ? would[0]! : null;
  }

  /** Has this piece of news to do with what holds this place? */
  function touches(s: Readonly<State>, f: Fact, who: PersonId, p: Place): boolean {
    const to = p.answersTo, head = to && headOf(s, to), near = (at: PlaceId | null): boolean => at !== null && daysBetween(ways(s.slices.land), at, p.id) <= n.newsReachDays;
    switch (f.kind) {
      case 'field.lost': return f.data.of === to;
      case 'place.left': return f.where !== p.id && f.data.from === to && near(f.where);
      case 'place.joined': return f.where !== p.id && f.data.to !== to && near(f.where);
      case 'band.left': return f.data.of === to && near(f.where);
      case 'ruler.named': case 'claim.made': return f.data.of === to;
      case 'vow.made': case 'asked': return f.by !== head && f.by !== who && (f.act?.verb === 'offer' || f.act?.verb === 'swear' || f.act?.verb === 'promise');
      case 'war.called': return f.by !== head && near(f.where);
      case 'set-out': return false;
      default: return f.by === head || f.who.some((x) => x === head || x === who || x === other(p, who) || serves(s, x, to!) || homeOf(s, x) === p.id);
    }
  }

  return {
    reckon,
    comes,
    news(who, h, c) {
      const f = c.s.facts[h.fact], out = nothing(c);
      if (!f || !TURNS.has(f.kind) || h.how === 'guessed') return out;
      for (const p of placesOf(c, who)) {
        if (!p.answersTo || !touches(c.s, f, who, p)) continue;
        const goes = f.kind === 'ruler.named' || f.kind === 'claim.made' ? choose(c, who, p, f.id) : null;
        if (goes) {
          const before = out.facts.length;
          out.facts.push(...goes.facts.map((x) => ({ ...x, cause: x.cause.map((y) => (typeof y === 'number' ? y + before : y)) })));
          continue;
        }
        const hold = reckon(c, who, p, f.id);
        if (!hold || hold.margin >= 0) continue;
        // Whoever would wait four days does not, once two of the places they watch have gone.
        const soon = hold.after === 0 || (hold.after === n.patientMinutes && gone(c.s, who, p, p.answersTo).left.length > 1);
        if (!soon) { out.dues.push(again(h.at + hold.after, who, p, f.id)); continue; }
        const now = act(c, who, p, hold, f.id);
        out.facts.push(...now.facts);
        out.dues.push(...now.dues);
      }
      return out;
    },
    due(d, c) {
      const { who, at, of, news } = d.data as { who: PersonId; at: PlaceId; of: PowerId | null; news?: FactId | null };
      const p = c.mine.places[at];
      if (!p || p.answersTo !== of) return nothing(c);
      if (d.what === 'seat') {
        // Nobody has been named, so whoever they would follow anyway takes the seat, or else the oldest post.
        if (p.holder) return nothing(c);
        const power = p.answersTo && c.s.slices.rivals.powers[p.answersTo];
        if (power && power.seat === p.id && power.head) { p.holder = power.head; return nothing(c); }
        const old = Object.values(c.s.slices.court.posts).filter((j) => j.at.includes(p.id) && j.who).sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1))[0];
        p.holder = p.voice ?? old?.who ?? null;
        return nothing(c);
      }
      if (d.what === 'morning') return morning(d, c, kit, (x, q, heard) => reckon(c, x, q, heard));
      if (p.holder !== who && p.voice !== who) return nothing(c);
      const hold = reckon(c, who, p, news && c.s.facts[news] ? news : null);
      if (!hold || hold.margin >= 0) return nothing(c);
      if (d.what !== 'goes') return act(c, who, p, hold, news && c.s.facts[news] ? news : null);
      const second = p.voice && p.voice !== who ? reckon(c, p.voice, p, null) : null;
      if (!second || second.margin < 1) return act(c, who, p, hold, null);
      const door = api.doors(who, c.s)[0], to = door && c.s.slices.rivals.powers[door]?.seat;
      p.holder = null;
      return and(c, [], [{ at: c.s.slices.time.now + n.seatEmptyDays * DAY, to: 'land', what: 'seat', data: { who: null, at: p.id, of: p.answersTo } }], to ? [rides(who, to, hold)] : []);
    },
    hear(f, c) {
      if ((f.kind === 'place.left' || f.kind === 'place.joined') && f.where) {
        const kept = (c.mine.kept[f.where] ??= []), old = c.s.slices.time.now - t.doorYears * YEAR;
        kept.push(f.id);
        c.mine.kept[f.where] = kept.filter((id) => (c.s.facts[id]?.at ?? old) >= old);
      }
      // Whoever has stood in the yard and lost speaks for the place no longer, and the map goes back over that as over every change of voice.
      if (f.kind === 'place.split' && f.where && f.by) {
        const p = c.mine.places[f.where];
        if (p && p.holder !== f.by && p.voice !== f.by) (c.mine.kept[f.where] ??= []).push(f.id);
      }
      // An oath for this place has been taken by somebody who runs it or speaks for it.
      if (f.kind === 'answered' && f.act?.verb === 'swear' && (f.data.does === 'as-you-would' || f.data.does === 'own-way')) {
        const giver = f.act.by, to = Object.values(c.s.slices.rivals.powers).find((w) => w.head === giver)?.id;
        for (const g of f.act.want) {
          const p = g.that === 'gets' && !g.not && c.mine.places[g.what as PlaceId];
          const hold = p && to && (p.holder === f.by || p.voice === f.by) ? comes(c, p, to) : null;
          if (!p || !hold) continue;
          const from = p.answersTo, data = { from, to: to! }, joined = fact(c, 'place.joined', p, f.by!, data, hold, f.id);
          p.answersTo = to!;
          // Whoever had it until now has lost it, and everybody who watches them hears of that too.
          return and(c, from ? [fact(c, 'place.left', p, f.by!, data, hold, f.id), { ...joined, cause: [0, ...joined.cause] }] : [joined]);
        }
      }
      if (f.kind === 'person.died') for (const who of f.who) for (const p of placesOf(c, who)) {
        if (p.holder === who) p.holder = null;
        if (p.voice === who) p.voice = null;
        if (p.holder === null) return and(c, [], [{ at: f.at + (n.seatEmptyDays + (keeps(c.s, p.people, 'forty-days') ? MOURNING : 0)) * DAY, to: 'land', what: 'seat', data: { who: null, at: p.id, of: p.answersTo } }]);
      }
      // The ruler has left the market. Ten days later both reckon without them.
      if (f.kind === 'set-out' && f.by && f.where) {
        const p = c.mine.places[f.where];
        const came = p?.answersTo && (headOf(c.s, p.answersTo) === f.by || serves(c.s, f.by, p.answersTo)) && recent(c.s, p.id, f.at - 60 * DAY, 'waited').some((w) => w.by === f.by);
        if (p && came) return and(c, [], [...new Set([p.holder, p.voice])].flatMap((who) => (who ? [again(f.at + n.presenceDays * DAY + 1, who, p, null)] : [])));
      }
      return nothing(c);
    },
    accounts(c, at) {
      const dues: Due[] = [];
      for (const p of Object.values(c.mine.places)) for (const who of new Set([p.holder, p.voice])) {
        const hold = who && p.answersTo ? reckon(c, who, p, null) : null;
        if (who && hold && hold.margin < 0) dues.push(again(at + hold.after, who, p, null));
      }
      return and(c, [], dues);
    },
  };
}
