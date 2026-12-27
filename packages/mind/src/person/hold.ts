/** What holds somebody to a ruler, whether a doorkeeper would wake you, and the date somebody gives. */
import type { FactId, Hold, Int, Kit, MindApi, Minute, PersonId, PowerId, Reason, Standing, Tie } from '@holds/contracts';
import { movesFirst, placeOf, tie as weightOf } from '../shs/rules.ts';
import {
  bandsOf, cardOf, codeOf, DAY, holds, innerOf, isPerson, isPlace, leaderOf, letterOf, MONTH, placeAt, placeIn, postsOf, type S, serves, stanceOf, thinksWell, within, YEAR,
} from '../who.ts';
import { nearer, outcome } from './goals.ts';
import { because, reason } from './reasons.ts';

/** A firm tie counts 2 and a thin one 1. The kind this person feels most counts double, the kind they do not feel counts one less. */
export function weigh(who: PersonId, t: Tie, s: S): Int {
  const c = codeOf(who, s), felt = c ? weightOf(c, t.kind) : 1;
  return felt === 3 ? t.firm * 2 : felt === 0 ? t.firm - 1 : t.firm;
}
export function hold(k: Kit, who: PersonId, to: PowerId, ties: Tie[], burdens: FactId[], doors: PowerId[], leans: Reason[], s: S): Hold {
  const c = codeOf(who, s), head = s.slices.rivals.powers[to]?.head, wounds = head ? stanceOf(who, head, s).injuries : [], all: Reason[] = [];
  let force = 0, rest = 0;
  for (const t of ties) {
    const w = weigh(who, t, s);
    if (t.kind === 'force') force += w; else rest += w;
    if (w > 0) all.push(reason(who, 'tie', w, t.rests[0] ?? null, s));
  }
  for (const id of burdens) all.push(reason(who, wounds.some((i) => i.fact === id && !i.repairedBy) ? 'injury' : 'burden', wounds.some((i) => i.fact === id && !i.repairedBy) ? -2 : -1, id, s));
  const ending = ties.find((t) => t.ending);
  if (c && movesFirst(c) >= 2 && doors.length > 0 && ending) all.push(reason(who, 'door', -1, ending.ending, s));
  // Where nothing holds somebody, no lack of burdens keeps them. Only the men who are in sight can.
  const adds = (list: readonly Reason[]): Int => list.reduce((n, r) => n + r.weight, 0), gone = leans.filter((r) => r.kind === 'others-gone'), own = adds(all) + adds(gone);
  const sum = (force + rest > 0 ? own : Math.min(own, -1)) + adds(leans) - adds(gone), stuck = !!c && placeOf(c.type, 'F') === 7 && force > rest;
  all.push(...leans);
  const liked = [...doors].map((d, i) => ({ d, i, v: thinksWell(stanceOf(who, s.slices.rivals.powers[d]?.head ?? 'p:nobody', s)) })).sort((a, b) => b.v - a.v || a.i - b.i)[0];
  return {
    who, to, margin: stuck ? Math.max(0, sum) : sum, after: patience(k, who, s), ties, burdens, door: liked?.d ?? null, because: because(all.filter((r) => r.weight !== 0), reason(who, 'habit', 0, null, s)),
  };
}
/** How long somebody sits on it before they act: by first letter, and not at all once the letters are gone. */
function patience(k: Kit, who: PersonId, s: S): Minute {
  const l = letterOf(who, s);
  return !l || innerOf(who, s).load >= 7 ? 0 : k.tune(`mind.after.${l}`) * DAY;
}

// ------------------------------------------------------------------ the door

const weighty = (who: PersonId | null, s: S): boolean => !!who && (holds(who, s).length > 0 || bandsOf(who, s).length > 0 || postsOf(who, s).length > 0 || Object.values(s.slices.rivals.powers).some((p) => p.head === who));
export const covers = (w: Standing, fact: { id: FactId; kind: string; by: PersonId | null; who: PersonId[]; where: string | null }): boolean =>
  (w.kind === null || w.kind === fact.kind)
  && (w.about === null || w.about === fact.id || w.about === fact.by || fact.who.some((x) => x === w.about) || (!!fact.where && isPlace(w.about) && within(fact.where as `l:${string}`, w.about)));
/** Between 22:00 and 06:00, with nothing in hand but waiting for the day. */
function asleep(s: S): boolean {
  const hour = Math.floor((((s.slices.time.now % DAY) + DAY) % DAY) / 60), doing = s.slices.time.bodies[leaderOf(s)]?.doing?.act;
  return (hour >= 22 || hour < 6) && (!doing || doing.verb === 'wait') && !s.slices.affairs.meeting;
}

export const wake = (k: Kit): MindApi['wake'] => (door, news, standing, s) => {
  const f = s.facts[news.fact], c = codeOf(door, s), now = s.slices.time.now, you = leaderOf(s), card = cardOf(door, s), all: Reason[] = [], l = c?.order[0];
  const add = (kind: Reason['kind'], weight: Int, fact: FactId | null = news.fact): void => { if (weight !== 0) all.push(reason(door, kind, weight, fact, s)); };
  const later = l === 'N' ? (Math.floor(now / MONTH) + 1) * MONTH : now + (l === 'D' ? 7 : l === 'C' ? 21 : 10) * DAY;
  const tellBy = Math.max(now + 2 * DAY, Math.min(now + 30 * DAY, later)), plain = reason(door, 'habit', 0, news.fact, s);
  if (!f || standing.some((w) => w.does === 'wake' && covers(w, f))) return { wake: true, tellBy, because: [reason(door, 'order', 5, news.fact, s)] };

  const named = [f.by, ...f.who].filter(isPerson), makes = outcome(f, s), place = placeAt(f.where, s), own = place && (place.holder === you || place.answersTo !== null && s.slices.rivals.powers[place.answersTo]?.head === you);
  const soon = s.slices.affairs.pegs.some((p) => p.at >= now && p.at - now <= 30 * DAY && (p.what === f.id || named.some((x) => x === p.what) || (isPlace(p.what) && !!f.where && within(f.where, placeIn(p.what)))));
  if (named.some((x) => card.caresFor.includes(x) || x === card.protects) || (isPlace(card.protects) && !!f.where && within(f.where, card.protects))) add('hurts-loved', 4);
  else if (nearer(card.fear, makes)) add('fear', 3);
  else if (nearer(card.want, makes)) add('want', 3);
  else if (own || soon || named.some((x) => serves(x, you, s))) add('order', 2);
  else if (named.some((x) => weighty(x, s))) add('presence', 1);

  const heard = (s.slices.court.heard[door] ?? []).filter((h) => h !== news && h.fact !== news.fact), hour = Math.floor((((now % DAY) + DAY) % DAY) / 60);
  if (l === 'D') add('manner', f.by && serves(f.by, you, s) ? -2 : -1);
  if (l === 'C') add('manner', heard.some((h) => s.facts[h.fact]?.kind === f.kind && now - h.at < 60 * DAY) ? -1 : 1);
  if (l === 'N') add('manner', standing.some((w) => covers(w, f)) ? 1 : -1);
  if (l === 'H') { const upset = news.from !== null && (innerOf(news.from, s).load >= 4 || f.charges.some((x) => x.harm && x.on.includes(news.from!))); add('manner', upset ? 1 : f.charges.some((x) => x.mode === 'pressed') && hour < 12 ? -1 : 0); }
  const last = answersToWaking(door, s);
  for (const x of last) if (x.good < 0) add('kept-word', -1, x.fact);
  if (last.length === 2 && last.every((x) => x.good > 0)) add('kept-word', 1, last[0]!.fact);
  if (heldBack(door, s)) add('others-punished', 2, heldBack(door, s));
  if (standing.some((w) => w.does === 'hold' && covers(w, f))) add('order', -3);
  const sum = all.reduce((n, r) => n + r.weight, 0), need = k.tune(asleep(s) ? 'mind.wake.asleep' : 'mind.wake.awake');
  return { wake: sum >= need, tellBy, because: because(all, plain) };
};
/** What the last two wakings got them: a thank-you or a deed that day, or a scolding. */
function answersToWaking(door: PersonId, s: S): { good: 1 | -1; fact: FactId }[] {
  const list = s.about[door] ?? [], out: { good: 1 | -1; fact: FactId }[] = [];
  let after: FactId[] = [];
  for (let i = list.length - 1; i >= 0 && out.length < 2; i--) {
    const f = s.facts[list[i]!];
    if (!f || s.slices.time.now - f.at > YEAR) break;
    if (f.kind !== 'wake' || f.by !== door) { after.push(f.id); continue; }
    const you = leaderOf(s), mine = s.about[you] ?? [], then = after.map((id) => s.facts[id]!).filter((g) => g.at - f.at < DAY && g.by === you && g.who.includes(door));
    // To act on the news that same day is an answer too, whoever the order went to.
    const heeded = (): boolean => {
      for (let j = mine.length - 1; j >= 0; j--) {
        const g = s.facts[mine[j]!], act = g?.act;
        if (!g || g.at < f.at) return false;
        if (g.by === you && act && g.at - f.at < DAY && f.cause.some((id) => g.cause.includes(id) || act.cause?.includes(id) || act.about === id || act.say?.why === id)) return true;
      }
      return false;
    };
    if (then.some((g) => g.charges.some((x) => x.on.includes(door) && (x.harm || x.act === 'rebuke_private')))) out.push({ good: -1, fact: f.id });
    else if (then.some((g) => g.act?.verb === 'name' || g.act?.verb === 'share' || g.act?.verb === 'tell') || heeded()) out.push({ good: 1, fact: f.id });
    after = [];
  }
  return out;
}
/** The one before them lost the door for holding something back, not a quarter of a year ago. */
function heldBack(door: PersonId, s: S): FactId | null {
  const list = s.about[leaderOf(s)] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = s.facts[list[i]!];
    if (!f || s.slices.time.now - f.at > 90 * DAY) return null;
    if (f.kind === 'post.taken' && f.data.post.startsWith('j:doorkeeper') && !f.who.includes(door) && f.cause.some((id) => { const g = s.facts[id]; return g?.kind === 'held' || g?.kind === 'told-late' || g?.kind === 'judged'; })) return f.id;
  }
  return null;
}

// ------------------------------------------------------------------ dates

/** Some are right about time, some name round days, some are always early. The better they count, the smaller the error. */
export function when(who: PersonId, due: Minute, s: S, asked: Int = 0): { says: Minute; because: Hold['because'] } {
  const c = codeOf(who, s), now = s.slices.time.now, p = s.slices.court.people[who], why: Hold['because'] = [reason(who, 'habit', 0, null, s)];
  if (!c || due <= now) return { says: due, because: why };
  const left = due - now, skill = Math.max(p?.skill.count ?? 0, p?.skill.scout ?? 0), off = (part: Int): Minute => Math.floor((left * (5 - skill)) / (5 * part)), day = (at: Minute): Minute => Math.floor(at / DAY) * DAY + (((due % DAY) + DAY) % DAY);
  const place = placeOf(c.type, 'T'), says = ((): Minute => {
    switch (place) {
      case 1: case 2: return due;
      case 3: return skill >= 5 ? due : Math.max(now + DAY, Math.floor((due + 5 * DAY) / (10 * DAY)) * 10 * DAY);
      case 4: return left > 30 * DAY ? day(due - off(4)) : due;
      case 5: return cardOf(who, s).ownDate?.at === due || s.slices.time.bodies[who]?.doing?.act.say?.by === due ? due : day(due - off(10));
      case 6: {
        const heard = s.slices.court.heard[who] ?? [], from = asked > 1 ? undefined : [...heard].reverse().find((h) => h.from && h.from !== who && codeOf(h.from, s))?.from;
        return from ? when(from, due, s, asked + 1).says : due;
      }
      case 7: return day(due - off(3));
      default: { let odd = Math.floor(due / DAY); for (let i = 0; i < who.length; i++) odd += who.charCodeAt(i); return day(odd % 2 === 0 ? due - off(4) : due + off(4)); }
    }
  })();
  return { says: Math.max(now, says), because: [reason(who, 'manner', 1, null, s, 'T')] };
}
