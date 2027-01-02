/**
 * How a land can come to another ruler without a fight. A headman whom nothing holds any more writes to a ruler near by, whom he likes, and asks for
 * help on the morning when his people choose. And a ruler who has said yes to answering to another one does it, on the day of the wedding if it
 * was tied to one. What the people of the land decide on that morning is Land's.
 */
import type { Act, Fact, FactId, Goal, Int, Minute, PersonId, Place, PlaceId, PostId, Power, PowerId } from '@holds/contracts';
import { base, DAY, due, goal, headed, MONTH, nothing, turnNow, YEAR, type C, type Out } from '../half.ts';
import { bowIn, bows } from './bows.ts';
import { isGrown, waits } from './house.ts';
import { alive, knows, lately, may, NUMBERS, powerOf, rules, YES } from './words.ts';

type Yield = { of: PowerId; to: PowerId; cause: FactId; until: Minute; wed: [PersonId, PersonId] | null };
export const months = (c: C): Out => ({ ...nothing(c), dues: [due('league.letters', MONTH + DAY * c.dice.int(1, 20, 'league.letters', 'w:all'))] });
/** Once a month everybody who speaks for a land thinks about it, each on a day of their own, so that not all letters of the country leave on one. */
export function month(c: C): Out {
  const { now } = c.s.slices.time, out = nothing(c);
  for (const at of (Object.keys(c.s.slices.land.places) as PlaceId[]).sort()) if (loose(at, c)) out.dues.push(due('league.writes', now + DAY * c.dice.int(0, 29, 'league.writes', at, `${now}`), { at }));
  out.dues.push(due('league.letters', now + MONTH));
  return out;
}
/** Whoever speaks for a land, if nothing holds them to their ruler any more. */
function loose(at: PlaceId, c: C): { who: PersonId; w: Power; here: PlaceId } | null {
  const p = c.s.slices.land.places[at], w = p?.answersTo ? c.s.slices.rivals.powers[p.answersTo] : undefined, who = p?.voice, here = who ? c.s.slices.time.bodies[who]?.at : null;
  if (!w?.head || !who || who === w.head || who === c.s.slices.court.leader || !alive(c, who) || !isGrown(c, who) || typeof here !== 'string' || c.ask.land.margins(at, c.s).voice >= 0) return null;
  return { who, w, here: base(here) };
}

/** The letter in which a headman offers his land: to whom, and how it was answered as far as he knows. */
const isLetter = (f: Fact, at: PlaceId): boolean => f.kind === 'asked' && f.act?.about === at && f.act.verb === 'offer' && f.act.give.some((g) => g.that === 'gets' && g.what === at && g.who.startsWith('w:'));
/** The newest word about it counts. A threat is no yes, and neither is a word that has been broken or taken back. */
function yesTo(c: C, letter: Fact): boolean {
  const to = letter.act!.to[0]!;
  for (const f of lately(c, letter.by!, letter.at)) {
    if (f.kind === 'answered' && f.by === to && f.cause.includes(letter.id)) return YES.includes(f.data.does);
    if (f.kind === 'said' && f.by === to && f.act?.verb === 'refuse' && f.act.about === letter.id) return false;
    const v = f.kind === 'vow.made' ? c.s.slices.court.vows[f.data.vow] : undefined;
    if (v && v.by === to && (v.asked === letter.id || v.words.about === letter.id || f.cause.includes(letter.id)) && v.kind !== 'threat' && v.kind !== 'forecast') return v.state === 'open' || v.state === 'kept';
  }
  return false;
}
/**
 * Whoever speaks for a land writes if nothing holds them to their ruler any more. Nobody writes more than twice in a year, and nobody has two letters
 * on the road. Once somebody has said yes, they wait for their morning.
 */
export function writes(at: PlaceId, c: C): Out {
  const x = loose(at, c), { now } = c.s.slices.time, out = nothing(c);
  if (!x || waits<Waits>(c, 'league.silence').some((y) => y.at === at)) return out;
  const { who, w, here } = x, p = c.s.slices.land.places[at]!, sent = [...lately(c, who, now - YEAR)].filter((f) => f.by === who && isLetter(f, at));
  if (sent.length >= NUMBERS.letters || sent.some((f) => f.at > now - NUMBERS.morningDays * DAY && yesTo(c, f))) return out;
  const to = whomToAsk(c, who, p, w, sent.map((f) => f.act!.to[0]!));
  if (!to) return out;
  const way = c.ask.land.travel(here, to.seat, 'rider', now, c.s)?.minutes ?? 0, why = c.ask.land.burdens(who, w.id, c.s).slice(0, 2);
  out.acts.push({ by: who, verb: 'offer', to: [to.head!], venue: 'letter', at: here, before: [], about: at, say: null, give: [goal('gets', to.id, at)], want: asks(c, who, p, w, to), until: null, cause: why });
  out.dues.push(due('league.silence', now + way + NUMBERS.silenceDays * DAY, { at, wrote: now } satisfies Waits));
  return out;
}
interface Waits { at: PlaceId; wrote: Minute }
/** The twenty days begin when the letter is there, and whoever answers on the last of them has still answered in time. Then the next one is asked. */
export function silence(x: Waits, c: C): Out {
  const { now } = c.s.slices.time, who = c.s.slices.land.places[x.at]?.voice, again = (at: Minute): Out => ({ ...nothing(c), dues: [due('league.silence', at, { ...x })] });
  const letter = who ? [...lately(c, who, x.wrote)].find((f) => f.by === who && isLetter(f, x.at)) : undefined;
  if (!letter) return who && now < x.wrote + 2 * MONTH ? again(now + 5 * DAY) : writes(x.at, c);
  const from = powerOf(c, letter.act!.to[0]!)?.seat, back = from ? c.ask.land.travel(from, x.at, 'rider', now, c.s)?.minutes ?? 0 : 0, until = letter.at + NUMBERS.silenceDays * DAY + back + DAY;
  return now < until ? again(until) : writes(x.at, c);
}
/** Of the rulers a rider reaches in a few days, whom they like best and have not asked this year. Nobody who wronged them, and nobody under the same ruler. */
function whomToAsk(c: C, who: PersonId, p: Place, w: Power, asked: PersonId[]): Power | null {
  const seen = (x: PersonId): Int => {
    const s = (c.s.slices.mind.stances[who] ?? []).find((y) => y.about === x);
    return s?.injuries.some((y) => y.repairedBy === null) ? -99 : c.ask.mind.contact(who, x, c.s) + 3 * (s?.owes.reduce((n, d) => Math.max(n, d.size), 0) ?? 0);
  };
  const near = Object.values(c.s.slices.rivals.powers).flatMap((x) => {
    if (!x.head || !rules(c, x.head) || x.id === w.id || x.id === w.under || (w.under !== null && x.under === w.under) || x.under === w.id || asked.includes(x.head) || !alive(c, x.head) || x.head === who) return [];
    const way = c.ask.land.travel(p.id, x.seat, 'rider', c.s.slices.time.now, c.s), like = seen(x.head);
    return way && way.minutes <= NUMBERS.lettersDays * DAY && like > -4 ? [{ x, like, way: way.minutes }] : [];
  });
  return near.sort((a, b) => b.like - a.like || a.way - b.way || (a.x.id < b.x.id ? -1 : 1))[0]?.x ?? null;
}
/** One thing they need for that morning, and one they care about. */
function asks(c: C, who: PersonId, p: Place, w: Power, to: Power): Goal[] {
  const { bands } = c.s.slices.war, guards = Object.values(bands).reduce((n, b) => n + (b.of === w.id && typeof b.at === 'string' && base(b.at) === p.id ? b.men : 0), 0), card = c.s.slices.mind.cards[who], year = c.s.slices.time.now - YEAR;
  const hungry = [...lately(c, p.id, year)].some((f) => f.kind === 'store.short' || f.kind === 'starved');
  const need: Goal = hungry && guards < 30 ? { ...goal('gets', p.id, 's:grain'), n: p.households } : { ...goal('gets', p.id, 's:hands'), n: Math.max(20, 10 * Math.floor((guards + 9) / 10)) };
  // A wish is only worth writing down if it is theirs to grant: somebody who lives with them, or a post of theirs.
  const { people, posts } = c.s.slices.court, { places } = c.s.slices.land, theirs = (r: Goal['what']): boolean => { const x = r?.startsWith('p:') ? people[r as PersonId] : undefined; return !!x && x.dead === null && places[base(x.home)]?.answersTo === to.id; };
  const wish = [card?.want, card?.settlesFor].find((g) => g && !g.not && ((g.that === 'marries' && (theirs(g.who) || theirs(g.what))) || (g.that === 'returns' && theirs(g.who)) || (g.that === 'holds' && g.what?.startsWith('j:') && posts[g.what as PostId]?.of === to.id)));
  // Whoever has lived beside somebody for years wants them gone and not dead.
  return [need, wish ?? { ...goal('dies', w.head!, null), not: true }];
}
/**
 * Somebody has said yes to an act in which one of two rulers answers to the other. Whoever it is does so now, or on the wedding day. The reasons are
 * weighed on the day of the yes and never again. A word about somebody's own seat alone is for Land, and the leader does it with their own hand.
 */
export function agreed(f: Fact, c: C): Out {
  const d = dealOf(f, c), x = d && bowIn(c, d.act, d.other), out = nothing(c), { now } = c.s.slices.time;
  if (!x || x.seat || x.who === c.s.slices.court.leader || c.s.slices.rivals.powers[x.of]!.under === x.to) return out;
  // One yes makes two or three facts. A new yes, after the first deal was called off or for another couple, counts for itself.
  if ([...waits<Yield>(c, 'league.yields'), ...waits<Yield>(c, 'league.wedding')].some((y) => y.of === x.of && y.to === x.to && `${y.wed}` === `${x.wed}` && !calledOff(y, c))) return out;
  // Until Mind counts these reasons itself, a yes with more against it than for it is a yes to a peace and to nothing more. Silver tips nothing.
  const sum = bows(c, x.who, d!.act).reduce((n, r) => n + r.weight, 0), paid = d!.act.give.some((g) => g.what?.startsWith('s:'));
  if (d!.act.by !== x.who && sum < (paid ? 1 : 0)) return out;
  const y: Yield = { of: x.of, to: x.to, cause: f.id, until: now + (x.wed ? YEAR : NUMBERS.yieldsDays * DAY), wed: x.wed };
  out.dues.push(x.wed && !wed(c, x.wed) ? due('league.wedding', y.until, { ...y }) : due('league.yields', now + 1, { ...y }));
  return out;
}
/** What was offered or asked, and who has said yes to it. A yes can make two facts, and the second may hold the words turned round: then the offer counts. */
function dealOf(f: Fact, c: C): { act: Act; other: PersonId } | null {
  if (f.kind === 'answered') return f.act && f.by && YES.includes(f.data.does) ? { act: f.act, other: f.by } : null;
  const v = f.kind === 'vow.made' ? c.s.slices.court.vows[f.data.vow] : undefined;
  if (!v || v.kind === 'threat' || v.kind === 'forecast') return null;
  for (const id of [v.asked, v.words.about, ...f.cause]) {
    const first = id?.startsWith('f:') ? c.s.facts[id as FactId] : undefined;
    if (first?.act && (first.kind === 'asked' || first.kind === 'answered')) { const a = first.act, other = [v.by, ...v.to].find((y) => y !== a.by && a.to.includes(y)); if (other) return { act: a, other }; }
  }
  // A promise that answers nothing binds whoever made it, and nobody else.
  return v.to[0] && bowIn(c, v.words, v.to[0])?.who === v.by ? { act: v.words, other: v.to[0] } : null;
}
const wed = (c: C, [a, b]: [PersonId, PersonId]): boolean => (c.s.slices.court.people[a]?.kin ?? []).some((k) => k.as === 'spouse' && k.who === b);
/** Two are married. If a ruler has promised to answer to another one for it, this is the day. */
export function wedded(f: Fact, c: C): Out {
  const { now } = c.s.slices.time;
  return { ...nothing(c), dues: waits<Yield>(c, 'league.wedding').filter((y) => y.wed?.every((x) => f.who.includes(x))).map((y) => due('league.yields', now + 1, { ...y, until: now + NUMBERS.yieldsDays * DAY })) };
}
/** One of the two has said since then that it is off, or the word was broken or given back. It is also over when one of the two is somebody else by now, or answers to a third one. */
function calledOff(y: Yield, c: C): boolean {
  const deal = c.s.facts[y.cause], low = c.s.slices.rivals.powers[y.of]?.head, high = c.s.slices.rivals.powers[y.to]?.head, { vows } = c.s.slices.court;
  const two = deal ? [deal.by, ...deal.who, deal.act?.by, ...(deal.act?.to ?? [])] : [];
  if (!deal || !low || !high || !two.includes(low) || !two.includes(high)) return true;
  // A no to another letter says nothing about this.
  const ofThis = (about: Act['about']): boolean => {
    if (about === y.of || about === y.to || about === y.cause) return true;
    const a = about?.startsWith('f:') ? c.s.facts[about as FactId]?.act : null, x = a?.to[0] ? bowIn(c, a, a.to[0]) : null;
    return deal.cause.includes(about as FactId) || (x?.of === y.of && x.to === y.to);
  };
  for (const f of lately(c, y.of, deal.at)) if (f.kind === 'ruler.under' && f.data.of === y.of && f.data.to !== null && f.data.to !== y.to) return true;
  for (const f of lately(c, low, deal.at)) {
    if (f.kind === 'said' && f.act?.verb === 'refuse' && ((f.by === low && f.act.to.includes(high)) || (f.by === high && f.act.to.includes(low))) && ofThis(f.act.about)) return true;
    const v = f.kind === 'vow.broken' || f.kind === 'vow.released' ? vows[f.data.vow] : undefined, other = v && (v.by === low ? v.to[0] : v.by), x = v && other ? bowIn(c, v.words, v.to[0]!) : null;
    if (x?.of === y.of && x.to === y.to) return true;
  }
  return false;
}
/** They give themselves up with everything that answers to them. Whoever is on the road, a prisoner, or without a rider does it as soon as they can. */
export function yields(y: Yield, c: C): Out {
  const { powers } = c.s.slices.rivals, { people } = c.s.slices.court, w = powers[y.of], over = powers[y.to], who = w?.head, { now } = c.s.slices.time, out = nothing(c);
  if (!w || !who || !over?.head || w.under === y.to || people[who]?.dead !== null || people[over.head]?.dead !== null || now > y.until || calledOff(y, c)) return out;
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
