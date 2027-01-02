/**
 * How a land can come to another ruler without a fight. A headman whom nothing holds any more writes to a ruler near by, whom he likes, and asks for
 * help on the morning when his people choose. And a ruler who has said yes to answering to another one does it, on the day of the wedding if it
 * was tied to one. What the people of the land decide on that morning is Land's.
 */
import type { Act, Fact, FactId, Goal, Int, Minute, PersonId, Place, PlaceId, Power, PowerId } from '@holds/contracts';
import { base, DAY, due, goal, headed, MONTH, nothing, turnNow, YEAR, type C, type Out } from '../half.ts';
import { bowIn, bows } from './bows.ts';
import { isGrown, waits } from './house.ts';
import { alive, knows, lately, may, NUMBERS, YES } from './words.ts';

type Yield = { of: PowerId; to: PowerId; cause: FactId; until: Minute };
export const months = (c: C): Out => ({ ...nothing(c), dues: [due('league.letters', MONTH + DAY * c.dice.int(1, 20, 'league.letters', 'w:all'))] });
/** Once a month, in every land. */
export function month(c: C): Out {
  const out = nothing(c), { now } = c.s.slices.time;
  for (const at of (Object.keys(c.s.slices.land.places) as PlaceId[]).sort()) { const o = writes(at, c); out.acts.push(...o.acts); out.dues.push(...o.dues); }
  out.dues.push(due('league.letters', now + MONTH));
  return out;
}

/** The letter in which a headman offers his land: to whom, and how it was answered as far as he knows. */
const isLetter = (f: Fact, at: PlaceId): boolean => f.kind === 'asked' && f.act?.about === at && f.act.verb === 'offer' && f.act.give.some((g) => g.that === 'gets' && g.what === at && g.who.startsWith('w:'));
function yesTo(c: C, letter: Fact): boolean {
  for (const f of lately(c, letter.by!, letter.at)) {
    if (f.kind === 'answered' && f.cause.includes(letter.id) && YES.includes(f.data.does)) return true;
    if (f.kind === 'vow.made' && (f.cause.includes(letter.id) || c.s.slices.court.vows[f.data.vow]?.words.about === letter.id)) return true;
  }
  return false;
}
/**
 * Whoever speaks for a land writes if nothing holds them to their ruler any more. Nobody writes more than twice in a year, and nobody has two letters
 * on the road. Once somebody has said yes, they wait for their morning.
 */
export function writes(at: PlaceId, c: C): Out {
  const p = c.s.slices.land.places[at]!, { powers } = c.s.slices.rivals, { now, bodies } = c.s.slices.time, w = p.answersTo ? powers[p.answersTo] : undefined, who = p.voice, here = who ? bodies[who]?.at : null, out = nothing(c);
  if (!w?.head || !who || who === p.holder || who === w.head || who === c.s.slices.court.leader || !alive(c, who) || !isGrown(c, who) || typeof here !== 'string' || c.ask.land.margins(at, c.s).voice >= 0) return out;
  if (waits<{ at: PlaceId }>(c, 'league.silence').some((x) => x.at === at)) return out;
  const sent = [...lately(c, who, now - YEAR)].filter((f) => f.by === who && isLetter(f, at));
  if (sent.length >= NUMBERS.letters || sent.some((f) => f.at > now - NUMBERS.morningDays * DAY && yesTo(c, f))) return out;
  const to = whomToAsk(c, who, p, w, sent.map((f) => f.act!.to[0]!));
  if (!to) return out;
  const way = c.ask.land.travel(base(here), to.seat, 'rider', now, c.s)?.minutes ?? 0, why = c.ask.land.burdens(who, w.id, c.s).slice(0, 2);
  out.acts.push({ by: who, verb: 'offer', to: [to.head!], venue: 'letter', at: base(here), before: [], about: at, say: null, give: [goal('gets', to.id, at)], want: asks(c, who, p, w), until: null, cause: why });
  out.dues.push(due('league.silence', now + way + NUMBERS.silenceDays * DAY, { at }));
  return out;
}
/** Of the rulers a rider reaches in a few days, whom they like best and have not asked this year. Nobody who wronged them, and nobody under the same ruler. */
function whomToAsk(c: C, who: PersonId, p: Place, w: Power, asked: PersonId[]): Power | null {
  const seen = (x: PersonId): Int => {
    const s = (c.s.slices.mind.stances[who] ?? []).find((y) => y.about === x);
    return s?.injuries.some((y) => y.repairedBy === null) ? -99 : c.ask.mind.contact(who, x, c.s) + 3 * (s?.owes.reduce((n, d) => Math.max(n, d.size), 0) ?? 0);
  };
  const near = Object.values(c.s.slices.rivals.powers).flatMap((x) => {
    if (!x.head || x.id === w.id || x.id === w.under || (w.under !== null && x.under === w.under) || x.under === w.id || asked.includes(x.head) || !alive(c, x.head) || x.head === who) return [];
    const way = c.ask.land.travel(p.id, x.seat, 'rider', c.s.slices.time.now, c.s), like = seen(x.head);
    return way && way.minutes <= NUMBERS.lettersDays * DAY && like > -4 ? [{ x, like, way: way.minutes }] : [];
  });
  return near.sort((a, b) => b.like - a.like || a.way - b.way || (a.x.id < b.x.id ? -1 : 1))[0]?.x ?? null;
}
/** One thing they need for that morning, and one they care about. */
function asks(c: C, who: PersonId, p: Place, w: Power): Goal[] {
  const { bands } = c.s.slices.war, guards = Object.values(bands).reduce((n, b) => n + (b.of === w.id && typeof b.at === 'string' && base(b.at) === p.id ? b.men : 0), 0), card = c.s.slices.mind.cards[who], year = c.s.slices.time.now - YEAR;
  const hungry = [...lately(c, p.id, year)].some((f) => f.kind === 'store.short' || f.kind === 'starved');
  const need: Goal = hungry && guards < 30 ? { ...goal('gets', p.id, 's:grain'), n: p.households } : { ...goal('gets', p.id, 's:hands'), n: Math.max(20, 10 * Math.floor((guards + 9) / 10)) };
  const wish = [card?.want, card?.settlesFor].find((g) => g && !g.not && g.who !== w.head && (g.that === 'marries' || g.that === 'returns' || (g.that === 'holds' && g.what?.startsWith('j:'))));
  // Whoever has lived beside somebody for years wants them gone and not dead.
  return [need, wish ?? { ...goal('dies', w.head!, null), not: true }];
}
/** Nobody has answered for twenty days, or somebody has said no. Then the next one is asked. */
export const silence = (x: { at: PlaceId }, c: C): Out => (c.s.slices.land.places[x.at] ? writes(x.at, c) : nothing(c));

/**
 * Somebody has said yes to an act in which one of two rulers answers to the other. Whoever it is does so now, or on the wedding day. A word about
 * somebody's own seat alone is for Land, and the leader does it with their own hand.
 */
export function agreed(f: Fact, c: C): Out {
  const out = nothing(c), { facts } = c.s;
  let act: Act | null = null, other: PersonId | undefined;
  if (f.kind === 'answered' && f.by && YES.includes(f.data.does)) [act, other] = [f.act, f.by];
  if (f.kind === 'vow.made') {
    const v = c.s.slices.court.vows[f.data.vow], asked = v?.words.about?.startsWith('f:') ? facts[v.words.about as FactId] : undefined;
    if (v && v.kind !== 'threat' && v.kind !== 'forecast') [act, other] = asked?.act ? [asked.act, v.by] : [v.words, v.to[0]];
  }
  const x = act && other ? bowIn(c, act, other) : null;
  return !x || x.seat || (x.wed && !wed(c, x.wed)) ? out : promises(c, x, act!, f.id);
}
const wed = (c: C, [a, b]: [PersonId, PersonId]): boolean => (c.s.slices.court.people[a]?.kin ?? []).some((k) => k.as === 'spouse' && k.who === b);
function promises(c: C, x: { who: PersonId; of: PowerId; to: PowerId }, act: Act, cause: FactId): Out {
  const { now } = c.s.slices.time, w = c.s.slices.rivals.powers[x.of]!;
  if (x.who === c.s.slices.court.leader || w.under === x.to || waits<Yield>(c, 'league.yields').some((y) => y.of === x.of && y.to === x.to)) return nothing(c);
  // Until Mind counts these reasons itself, a yes that was given for silver is a yes to a peace and to nothing more.
  if (act.by !== x.who && bows({ ask: c.ask, s: c.s }, x.who, act).reduce((n, r) => n + r.weight, 0) < 0) return nothing(c);
  return { ...nothing(c), dues: [due('league.yields', now + 1, { of: x.of, to: x.to, cause, until: now + NUMBERS.yieldsDays * DAY })] };
}
/** Two are married. If a ruler has promised to answer to another one for it, this is the day. */
export function wedded(f: Fact, c: C): Out {
  const pair = f.who;
  for (const w of Object.values(c.s.slices.rivals.powers)) {
    for (const g of w.head ? lately(c, w.head, f.at - YEAR) : []) {
      if (g.id === f.id || (g.kind !== 'answered' && g.kind !== 'vow.made')) continue;
      const words = g.kind === 'vow.made' ? c.s.slices.court.vows[g.data.vow]?.words : g.act, asked = words?.about?.startsWith('f:') ? c.s.facts[words.about as FactId]?.act : words;
      if (!asked || ![...asked.give, ...asked.want].some((x) => x.that === 'marries' && pair.includes(x.who as PersonId) && pair.includes(x.what as PersonId))) continue;
      const out = agreed(g, c);
      if (out.dues.length > 0) return out;
    }
  }
  return nothing(c);
}
/** They give themselves up with everything that answers to them. Whoever is on the road or has no rider left does it as soon as they can. */
export function yields(y: Yield, c: C): Out {
  const { powers } = c.s.slices.rivals, w = powers[y.of], over = powers[y.to], who = w?.head, { now } = c.s.slices.time, out = nothing(c);
  if (!w || !who || !over?.head || w.under === y.to || !alive(c, who) || !alive(c, over.head) || now > y.until) return out;
  const v = c.view(who), form = may(v, 'yield', 'table', over.head, w.id) ?? may(v, 'yield', 'hall', over.head, w.id) ?? may(v, 'yield', 'letter', over.head, w.id);
  if (form) out.acts.push({ by: who, verb: 'yield', to: [over.head], venue: form.venue, at: form.at, before: [], about: w.id, say: null, give: [], want: [], until: null, cause: [y.cause] });
  else out.dues.push(due('league.yields', now + DAY, { ...y }));
  return out;
}
/** A ruler hears that another one answers to somebody else now. Whoever has lost them, and whoever lives near, thinks again. */
export function hears(who: PersonId, f: Fact, c: C): Out {
  const w = headed(c.mine.powers, who);
  return w && who !== c.s.slices.court.leader && f.by !== who && f.kind === 'yielded' && f.data.place === null && knows(c, who, f) ? { ...nothing(c), dues: [turnNow(c.s.slices.time.now + DAY, w.id)] } : nothing(c);
}
