/** From the last breath to the year after the funeral: who follows is settled on the tenth day, by the custom of the people at the seat. */
import type { Casting, Due, Fact, FactId, Json, Kin, Minute, NewFact, PersonId, PlaceId, Power, PowerId, Setup } from '@holds/contracts';
import { atTheBier, bearers } from '../../usages/at-the-bier.ts';
import { DAYS as BOUNDS } from '../../usages/walks-bounds.ts';
import { besideTheHeir } from '../../usages/year-of-two.ts';
import { base, byId, DAY, due, join, MONTH, nothing, turnNow, YEAR, type C, type Out } from '../half.ts';
import { asRealm, divided, flight, ride } from './claims.ts';
import { anybody, could, CUSTOMS, customOf, eldest, follows, keyOf, type Custom, type Follows } from './customs.ts';
import { age, byAge, children, chosen, GROWN, has, house, isFree, isGrown, lastNamed, partner, realm, unseen, unwalked, waits, wanders, wardOf, type Ward } from './house.ts';
import { frees } from './lesser.ts';
import { alive, because, days, lately, made, may, present, row, turned } from './words.ts';

export const FUNERAL = 10;
const as = <T>(d: Json): T => d as unknown as T;
const json = (x: object): Json => x as unknown as Json;
const bornOf = (c: C, who: PersonId): Minute => c.s.slices.court.people[who]!.born;

// ------------------------------------------------------------------ the deal

/** Who belongs to a ruler's house when the game begins: a name for the id, what they are to the ruler, and how many rulers in a thousand have one. */
const HOUSE: Record<Custom, [string, Kin, number][]> = {
  eldest: [['first', 'child', 900], ['second', 'child', 500], ['partner', 'spouse', 500], ['near', 'sibling', 500]],
  sister: [['near', 'sibling', 1000], ['first', 'child', 700]],
  division: [['first', 'child', 1000], ['second', 'child', 800], ['third', 'child', 300]],
  muster: [['first', 'child', 700], ['near', 'sibling', 500]],
  shrine: [['first', 'child', 800], ['near', 'sibling', 600]],
  word: [['first', 'child', 800], ['second', 'child', 700], ['partner', 'spouse', 300]],
};
/** Every people has its custom, no two the same as long as there are enough. Without a shrine in the country no shrine can name anybody. */
export function begin(_: Setup, c: C, cast: Casting[]): Out {
  const heads = cast.filter((x) => x.as === 'head' && x.of && c.mine.powers[x.of]), asked: Casting[] = [], dues: Due[] = [];
  const free = CUSTOMS.filter((x) => x !== 'shrine' || Object.values(c.s.slices.land.places).some((p) => p.kind === 'shrine')), of = new Map<string, Custom>();
  for (const people of [...new Set(heads.map((x) => x.people))].sort()) {
    const left = free.filter((x) => ![...of.values()].includes(x));
    of.set(people, c.dice.pick(left.length > 0 ? left : free, 'heir.custom', people));
  }
  heads.forEach((x, i) => {
    const w = c.mine.powers[x.of!]!, custom = of.get(x.people)!, id = x.of!.slice(2);
    w.custom = keyOf(custom);
    dues.push(due('heir.year', DAY * (1 + (i % 30)), realm(c, w).length > 0 ? { of: w.id } : { of: w.id, wanders: true }));
    if (x.id === 'p:you' || w.id === 'w:you') return;
    for (const [name, kin, odds] of HOUSE[custom]) {
      if (!c.dice.chance(odds, 'heir.house', x.of!, name)) continue;
      const who: PersonId = `p:${name}-${id}`;
      asked.push({ id: who, as: kin === 'child' ? 'heir' : 'household', at: x.at, people: x.people, of: w.id, kinOf: { who: x.id, as: kin } });
      if (custom === 'sister' && name === 'near') asked.push({ id: `p:nearest-${id}`, as: 'heir', at: x.at, people: x.people, of: w.id, kinOf: { who, as: 'child' } });
    }
  });
  return { ...nothing(c), cast: asked, dues };
}

// ------------------------------------------------------------------ while they live

/** Once a year a ruler looks round the table. What everybody expects stands in `Power.heir`, and whoever has the right to choose may say a name before others. */
export function year(x: { of: PowerId; wanders?: boolean }, c: C): Out {
  const w = c.mine.powers[x.of], { now } = c.s.slices.time;
  if (!w) return nothing(c);
  // Whoever has had a place once is no longer on the move.
  const again = { ...nothing(c), dues: [due('heir.year', now + YEAR, x.wanders && realm(c, w).length === 0 ? { of: x.of, wanders: true } : { of: x.of })] };
  if (!w.head || !alive(c, w.head)) return again;
  const { head } = w;
  w.heir = expected(c, w);
  if (head === c.s.slices.court.leader || customOf(w) !== 'word' || age(c, head) < 35) return again;
  const known = follows(c, w, head);
  if (known.rests) return again;
  // Whom they get on with best. A child of their own counts for a little more.
  const own = children(c, head), line = house(c, head).filter((x) => isGrown(c, x) && isFree(c, x)).map((x) => ({ x, n: c.ask.mind.contact(head, x, c.s) + (own.includes(x) ? 2 : 0) })).sort((a, b) => b.n - a.n || (a.x < b.x ? -1 : 1));
  for (const { x } of line) {
    const f = may(c.view(head), 'name', 'hall', x, w.id);
    if (!f) continue;
    const said = c.ask.mind.own(head, c.s, [{ by: head, verb: 'name', to: [x], venue: 'hall', at: f.at, before: f.seenBy.filter((p) => p !== x).slice(0, 12), about: w.id, say: null, give: [], want: [], until: null, cause: [] }]);
    return said ? { ...again, acts: [said.does] } : again;
  }
  return again;
}
/** Whoever would follow if it happened today. A child stands here also while a guardian would keep the seat, and whoever keeps it for a child has no other heir. */
export function expected(c: C, w: Power): PersonId | null {
  const ward = wardOf(c, w), f = w.head && !ward ? follows(c, w, w.head) : null;
  return ward?.child ?? f?.child ?? f?.heir ?? null;
}
/** A ruler has said before others who shall follow. That is remembered as long as they rule, and not only for the three years for which people remember most things. */
export function spoken(f: Fact, c: C): Out {
  const w = f.kind === 'named' && f.by && f.act?.about?.startsWith('w:') ? c.mine.powers[f.act.about as PowerId] : null;
  if (!w || w.head !== f.by) return nothing(c);
  w.heir = expected(c, w);
  return { ...nothing(c), dues: [due('heir.word', f.at + YEAR, { of: w.id, by: f.by!, fact: f.id })] };
}
export function remembered(x: { of: PowerId; by: PersonId; fact: FactId }, c: C): Out {
  const w = c.mine.powers[x.of];
  return w?.head === x.by && chosen(c, w, x.by)?.fact === x.fact ? { ...nothing(c), dues: [due('heir.word', c.s.slices.time.now + YEAR, { ...x })] } : nothing(c);
}

// ------------------------------------------------------------------ the ten days

interface Grave { of: PowerId; after: PersonId; news: FactId }
/** Nobody rules until the tenth day. */
export function died(f: Fact, c: C): Out {
  const out = nothing(c), dead = f.who;
  for (const w of Object.values(c.mine.powers)) {
    if (w.head !== null && dead.includes(w.head)) {
      out.dues.push(due('heir.funeral', f.at + FUNERAL * DAY, json({ of: w.id, after: w.head, news: f.id } satisfies Grave)));
      w.head = null;
      continue;
    }
    if (w.heir === null || !dead.includes(w.heir)) continue;
    // The seat was kept for a child who has died. It is kept for the next one now, or belongs to whoever is grown. That holds also while whoever kept it is being buried.
    const guard = w.head ?? waits<Grave>(c, 'heir.funeral').find((g) => g.of === w.id)?.after, x = waits<Ward>(c, 'heir.grown').find((y) => y.of === w.id && y.guard === guard && y.child === w.heir), next = x && children(c, x.after).find((k) => k !== w.head);
    if (x && next) out.dues.push(due('heir.grown', Math.max(f.at + DAY, bornOf(c, next) + GROWN * YEAR), json({ ...x, child: next })));
    w.heir = next ?? expected(c, w);
  }
  return out;
}
/** Whoever could be named rides to the bier as soon as they hear of it. */
export function heard(who: PersonId, f: Fact, c: C): Out {
  const dead = f.who[0], ends = f.at + FUNERAL * DAY, { now, bodies } = c.s.slices.time, body = bodies[who];
  if (!dead || now >= ends || !body || body.doing || typeof body.at !== 'string' || who === c.s.slices.court.leader || !isFree(c, who)) return nothing(c);
  const x = Object.values(c.mine.powers).some((p) => p.head === null) ? waits<Grave>(c, 'heir.funeral').find((g) => g.after === dead) : undefined, w = x && c.mine.powers[x.of];
  if (!w || base(body.at) === w.seat || ![...could(c, w, dead), ...house(c, dead)].includes(who)) return nothing(c);
  const way = c.ask.land.travel(body.at, w.seat, 'rider', now, c.s);
  if (!way || now + way.minutes >= ends) return nothing(c);
  return { ...nothing(c), acts: [ride(who, w.seat, f.id)] };
}
/** Whoever kept the seat for a child has died. It goes to the child, or somebody else keeps it for them. */
function handedOn(c: C, w: Power, x: Ward, can: (who: PersonId) => boolean): Follows {
  const free = (p: PersonId): boolean => p !== x.guard && isFree(c, p) && can(p);
  // A child who is grown and rules somewhere else by now is passed over like anybody else.
  const over = isGrown(c, x.child) && alive(c, x.child) && !free(x.child), line = over ? children(c, x.after).filter((p) => p !== x.child && (free(p) || !isGrown(c, p))) : [x.child];
  const f = eldest(c, w, x.after, line, free), heir = f.heir ?? anybody(c, w, x.after).find((p) => p !== x.child && p !== f.child && free(p) && isGrown(c, p)) ?? null;
  return { heir, child: f.child ?? null, also: house(c, x.after).filter((p) => p !== heir && p !== x.child && isGrown(c, p)), parts: [], rests: null };
}
/** Somebody said that a realm was theirs, and nobody came. That leaves nothing behind which a child could take up. Every power that ever had land has its year on the calendar. */
const lapsed = (c: C, w: Power): boolean => !w.claims && !waits<{ of: PowerId }>(c, 'heir.year').some((x) => x.of === w.id);
export function funeral(x: Grave, c: C): Out {
  const w = c.mine.powers[x.of];
  if (!w || w.head !== null) return nothing(c);
  // Whoever had lost everything leaves a claim and no seat. Only a grown child takes it up.
  if (realm(c, w).length === 0 && !wanders(c, w)) {
    const ward = wardOf(c, w, x.after), next = lapsed(c, w) ? undefined : (ward ? [ward.child, ...children(c, ward.after)] : children(c, x.after)).find((k) => isGrown(c, k) && isFree(c, k));
    if (next) return join(c, [named(c, w, x.after, next, null, [], x.news), w.claims ? undefined : flight(c, w, x.news)]);
    delete w.claims;
    return { ...nothing(c), facts: frees(c, w.id, c.s.facts[x.news]) };
  }
  const here = present(c, w.seat), bier = has(c, w, 'at-the-bier'), kept = wardOf(c, w, x.after);
  const find = (can: (who: PersonId) => boolean): Follows => (kept ? handedOn(c, w, kept, can) : follows(c, w, x.after, can));
  let found = find(bier ? atTheBier(here) : () => true);
  // Somebody has to close the gate at night: if nobody stands at the bier, whoever is nearest is named all the same.
  if (!found.heir && bier) found = find(() => true);
  // Nobody at all is left there. In a month somebody may be.
  if (!found.heir) return { ...nothing(c), dues: [due('heir.funeral', c.s.slices.time.now + MONTH, json(x))] };
  const carry = bier ? bearers(here, found.heir, house(c, x.after), Object.values(c.mine.powers).flatMap((p) => (p.head && p.id !== w.id ? [{ who: p.head, days: days(c, p.seat, w.seat) }] : []))) : [];
  const beside = has(c, w, 'year-of-two') ? besideTheHeir(partner(c, x.after), byAge(c, c.ask.court.under(w.seat, c.s)).filter((p) => isGrown(c, p)), found.heir) : null;
  const out = named(c, w, x.after, found.heir, found.child, [...(beside ? [beside] : []), ...carry], found.rests ?? x.news);
  const bounds = has(c, w, 'walks-bounds') ? [due('heir.bounds', c.s.slices.time.now + BOUNDS * DAY, { of: w.id }), due('heir.walk', c.s.slices.time.now + 15 * DAY, { of: w.id, head: found.heir })] : [];
  const think = due('claim.think', c.s.slices.time.now + 2 * DAY, json({ of: w.id, after: x.after, also: [] }));
  return join(c, [{ ...out, dues: [...out.dues, ...bounds, think] }, found.parts.length > 0 ? divided(c, w, found.parts, x.news) : undefined]);
}
/** Says the name. From this minute on they rule, and everybody reckons again when they hear it. */
export function named(c: C, w: Power, after: PersonId | null, heir: PersonId, child: PersonId | null, with_: PersonId[], cause: FactId): Out {
  const { now } = c.s.slices.time, custom = customOf(w), at: PlaceId = w.seat;
  w.head = heir;
  w.heir = child ?? expected(c, w);
  w.council = w.council.filter((x) => x !== heir);
  // Nobody rules two powers. Whatever they stood for before, or had lost, is over with this.
  const free: NewFact<'ruler.under'>[] = [];
  for (const p of Object.values(c.mine.powers).sort(byId)) if (p !== w && p.head === heir) { p.head = null; delete p.claims; free.push(...frees(c, p.id, c.s.facts[cause])); }
  const fact: NewFact<'ruler.named'> = made('ruler.named', { of: w.id, after, custom: keyOf(custom) }, {
    at: now, where: at, by: null, who: [...new Set([heir, ...(child ? [child] : []), ...with_])], cause: [cause],
    because: [{ ...because('habit', 2, cause), line: `custom.follows-${custom}.told` }], seenBy: present(c, at),
  });
  // Whoever is somewhere else rules from the day on which they hear of it.
  return { ...nothing(c), facts: [fact, ...free], dues: [...(heir === c.s.slices.court.leader || !fact.seenBy.includes(heir) ? [] : [turnNow(now + DAY, w.id)]), ...asRealm(c, w)] };
}
/** A place has come to somebody who rules elsewhere by now, or to nobody. It is a realm with an empty seat, and on the tenth day somebody follows whoever stood for it. */
export function orphaned(f: Fact, c: C): Out {
  const at = turned(f)?.to, w = at ? c.mine.powers[at] : null;
  if (!w || w.head || waits<Grave>(c, 'heir.funeral').some((g) => g.of === w.id)) return nothing(c);
  const stood = [...lately(c, w.id, 0)].find((x) => row(x, 'claim.made')?.as === w.id), after = lastNamed(c, w)?.who[0] ?? stood?.by ?? stood?.who[0], holder = f.where ? c.s.slices.land.places[f.where]?.holder : null;
  if (after) return { ...nothing(c), dues: [due('heir.funeral', f.at + FUNERAL * DAY, json({ of: w.id, after, news: f.id } satisfies Grave))] };
  return holder && isFree(c, holder) ? named(c, w, null, holder, null, [], f.id) : nothing(c);
}

// ------------------------------------------------------------------ the year after

/** Somebody was named to keep the seat for a child. The day on which the child is grown stands on the calendar, and with it whose child it is. */
export function keeps(f: Extract<Fact, { kind: 'ruler.named' }>, c: C): Out {
  const w = c.mine.powers[f.data.of], child = w?.heir, guard = w?.head;
  if (!w || !child || !guard || !f.data.after || !f.who.includes(child) || (isGrown(c, child) && alive(c, child))) return nothing(c);
  const after = waits<Ward>(c, 'heir.grown').find((x) => x.of === w.id && x.child === child)?.after ?? f.data.after;
  return { ...nothing(c), dues: [due('heir.grown', Math.max(f.at + DAY, bornOf(c, child) + GROWN * YEAR), json({ of: w.id, child, after, guard, fact: f.id } satisfies Ward))] };
}
/** The child is grown and asks for the seat. A guardian who has got used to it may keep it, and then there are two. They are asked again every year. */
export function grown(x: Ward, c: C): Out {
  const w = c.mine.powers[x.of], { now } = c.s.slices.time;
  // A prisoner asks when they are let go.
  if (w && c.s.slices.war.taken[x.child]) return { ...nothing(c), dues: [due('heir.grown', now + 10 * DAY, json(x))] };
  if (!w || !isFree(c, x.child)) return nothing(c);
  // Whoever kept it is being buried, and it is said over the grave who follows.
  if (w.head === null && waits<Grave>(c, 'heir.funeral').some((g) => g.of === w.id)) return { ...nothing(c), dues: [due('heir.grown', now + FUNERAL * DAY, json(x))] };
  // Everything was lost while they were a child, and nobody stands for it any more. It is theirs to take up.
  if (w.head === null && realm(c, w).length === 0 && !lapsed(c, w)) return join(c, [named(c, w, x.guard, x.child, null, [], x.fact), flight(c, w, x.fact)]);
  if (w.head !== x.guard) return nothing(c);
  const { does } = c.ask.mind.decide(x.guard, { by: x.child, verb: 'ask', to: [x.guard], venue: 'hall', at: w.seat, before: [], about: w.id, say: null, give: [], want: [{ that: 'holds', who: x.child, what: w.id }], until: null, cause: [x.fact] }, c.s);
  if (does !== 'refuses' && does !== 'leaves') { w.council.push(x.guard); return named(c, w, x.guard, x.child, null, [x.guard], x.fact); }
  return { ...nothing(c), dues: [due('claim.think', now + DAY, json({ of: w.id, after: null, also: [x.child] })), due('heir.grown', now + YEAR, json(x))] };
}
/** Where it is the custom, a new ruler goes round and shows their face, the nearest place first. The player goes by themselves, or does not. */
export function walks(x: { of: PowerId; head: PersonId }, c: C): Out {
  const w = c.mine.powers[x.of], last = w && lastNamed(c, w), { now, bodies } = c.s.slices.time, body = bodies[x.head];
  if (!w || w.head !== x.head || x.head === c.s.slices.court.leader || !last || now >= last.at + BOUNDS * DAY) return nothing(c);
  const again = { ...nothing(c), dues: [due('heir.walk', now + 5 * DAY, { ...x })] };
  if (!body || !alive(c, x.head) || body.doing || typeof body.at !== 'string') return again;
  const here = base(body.at), left = unseen(c, w, last).map((at) => ({ at, n: days(c, here, at) })).sort((a, b) => a.n - b.n || (a.at < b.at ? -1 : 1))[0]?.at;
  if (left) return { ...again, acts: [ride(x.head, left, last.id)] };
  return here === w.seat ? nothing(c) : { ...nothing(c), acts: [ride(x.head, w.seat, last.id)] };
}
/** A year after the naming. */
export function bounds(of: PowerId, c: C): Out {
  const w = c.mine.powers[of], places = w ? unwalked(c, w) : [];
  return w && places.length > 0 ? { ...nothing(c), dues: [due('claim.think', c.s.slices.time.now + 1, json({ of, after: lastNamed(c, w)?.data.after ?? null, also: [], places }))] } : nothing(c);
}
