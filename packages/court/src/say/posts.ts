/** Who holds which post, who sits where, who keeps the door, and what they are paid. */
import type { Act, Because, Fact, FactId, Minute, PersonId, PlaceId, Post, PostId, PowerId } from '@holds/contracts';
import {
  add, alive, base, type C, DAY, due, headOf, leaderOf, type Made, MONTH, nothing, now, once, type Out, ownPower, personOf, placeOf, plain, postsOf, powerOf, type S, seatOf,
} from '../look.ts';

type Common = Omit<Extract<Made, { kind: 'post.given' }>, 'kind' | 'data'>;
const isPost = (x: unknown): x is PostId => typeof x === 'string' && x.startsWith('j:');
export const jobOf = (id: PostId): string => id.slice(2, id.includes('@') ? id.indexOf('@') : undefined);
/** "j:tollmaster@l:two-ovens" */
export const placeIn = (id: PostId): PlaceId | null => (id.includes('@') ? (id.slice(id.indexOf('@') + 1) as PlaceId) : null);
export const postAt = (job: string, at: PlaceId): PostId => `j:${job}@${base(at)}`;
/** Whoever takes this has the leader's own place. */
export const isWarden = (id: PostId): boolean => jobOf(id) === 'warden';
export const blankPost = (id: PostId, of: PowerId, at: PlaceId, more: Partial<Post> = {}): Post => ({ id, of, at: [base(at)], job: jobOf(id), who: null, since: 0, givenBy: null, handedOver: null, unpaid: 0, ...more });

/** Somebody has said yes to a post. In one room it is theirs at once, by letter when the answer is back. */
export function gives(id: PostId, a: Act, who: PersonId, because: Because, faceToFace: boolean, c: C, common: Common): Out {
  const out = nothing(c), t = now(c.s), of = powerOf(a.by, c.s), before = c.mine.posts[id]?.who ?? null;
  if (!alive(who, c.s) || !alive(a.by, c.s)) return out;
  if (!isWarden(id)) {
    if (before && before !== who) add(out, loses(id, before, null, a.cause ?? [], c, common.seenBy));
    const post = (c.mine.posts[id] ??= blankPost(id, of ?? 'w:nobody', placeIn(id) ?? a.at));
    Object.assign(post, { who, since: t, givenBy: a.by, handedOver: faceToFace ? t : null, unpaid: 0 } satisfies Partial<Post>);
  }
  out.facts.push({ ...common, kind: 'post.given', by: a.by, who: [who], act: a, because, charges: c.ask.mind.charge(a, c.s), data: { post: id, faceToFace } });
  // They go where their work is. Where they come from stays their home.
  const work = c.mine.posts[id]?.at[0];
  if (work && !isWarden(id) && placeOf(who, c.s) !== null && placeOf(who, c.s) !== base(work)) out.acts.push(goes(who, base(work), a.cause ?? []));
  doorIs(c);
  return out;
}
const goes = (who: PersonId, at: PlaceId, cause: FactId[]): Act => ({ by: who, verb: 'go', to: [], venue: 'road', at, before: [], about: null, say: null, give: [], want: [], until: null, cause });
/** Whoever has lost a post they held elsewhere goes home. */
function home(who: PersonId, cause: FactId[], c: C): Act[] {
  const p = personOf(who, c.s), at = placeOf(who, c.s);
  return p && at !== null && at !== base(p.home) && alive(who, c.s) && postsOf(who, c.s).length === 0 && !headOf(who, c.s) ? [goes(who, base(p.home), cause)] : [];
}
/** Handing over face to face what was given by letter. */
export const handsOver = (id: PostId, c: C): void => { const p = c.mine.posts[id]; if (p && p.handedOver === null) p.handedOver = now(c.s); };

function loses(id: PostId, who: PersonId, judged: FactId | null, cause: FactId[], c: C, seen: readonly PersonId[]): Out {
  const out = nothing(c), post = c.mine.posts[id];
  if (post?.who === who) Object.assign(post, { who: null, since: now(c.s), givenBy: null, handedOver: null, unpaid: 0 } satisfies Partial<Post>);
  out.facts.push({ ...plain(c, placeOf(who, c.s), cause), kind: 'post.taken', who: [who], seenBy: once([who, ...seen]).filter((x) => alive(x, c.s)), data: { post: id, judged } });
  out.acts.push(...home(who, cause, c));
  return out;
}
/** `judged` is what it rests on: a judgement named as the reason, or as what moved them to it. */
export function dismissed(a: Act, who: PersonId, common: Common, c: C): Out {
  const id = a.about, posts = isPost(id) ? [id] : postsOf(who, c.s).map((p) => p.id), out = nothing(c);
  const judged = [a.say?.why, ...(a.cause ?? [])].find((x): x is FactId => typeof x === 'string' && c.s.facts[x as FactId]?.kind === 'judged') ?? null;
  for (const x of posts) {
    const post = c.mine.posts[x];
    if (post?.who !== who) continue;
    Object.assign(post, { who: null, since: now(c.s), givenBy: null, handedOver: null, unpaid: 0 } satisfies Partial<Post>);
    out.facts.push({ ...common, kind: 'post.taken', data: { post: x, judged } });
  }
  if (out.facts.length > 0) out.acts.push(...home(who, a.cause ?? [], c));
  doorIs(c);
  return out;
}
/** Somebody is given another stool, or none. Whoever sat there gets theirs, or stands up. */
export function moves(a: Act, who: PersonId, common: Common, c: C): Out {
  const n = /^j:seat-([1-7])$/.exec(a.about ?? ''), to = n ? Number(n[1]) - 1 : -1, seats = [...c.mine.seats], from = seats.indexOf(who), other = to >= 0 ? seats[to] ?? null : null;
  if (from >= 0) seats[from] = other && other !== who ? other : null;
  if (to >= 0) seats[to] = who;
  c.mine.seats = seats;
  const middle = (i: number): number => (i < 0 ? 9 : Math.abs(i - 3)), moved = other !== null && other !== who, back = moved ? middle(from) - middle(to) : 0;
  return {
    ...nothing(c), facts: [{
      ...common, kind: 'seat.moved', who: moved ? [who, other] : [who], data: null,
      charges: back > 0 ? [...common.charges, { fn: 'L', size: 1, sign: -1, mode: 'pressed', on: [other!], harm: true }] : common.charges,
    }],
  };
}

// ------------------------------------------------------------------ the door

/** The door is never empty: while the doorkeeper is out, whoever has lived there longest keeps it. */
export function doorIs(c: C): void {
  const own = ownPower(c.s), me = leaderOf(c.s), seat = own?.seat ?? seatOf(me, c.s), named = c.mine.posts[postAt('doorkeeper', seat)]?.who ?? null;
  const there = (who: PersonId): boolean => who !== me && alive(who, c.s) && placeOf(who, c.s) === base(seat) && !c.s.slices.war.taken[who] && now(c.s) - personOf(who, c.s)!.born >= 14 * 360 * DAY;
  c.mine.doorkeeper = named && there(named) ? named : under(seat, c.s).find(there) ?? null;
}
/** Whoever has lived there longest stands first: by their post, or by how they came into the house. */
export function under(roof: PlaceId, s: S): PersonId[] {
  const { people } = s.slices.court, found: { who: PersonId; since: Minute }[] = [];
  for (const id in people) {
    const p = people[id as PersonId]!;
    // Whoever comes from elsewhere and works there lives there too.
    if (p.dead === null && (p.home === roof || (base(p.home) !== base(roof) && postsOf(p.id, s).some((x) => x.at[0] === roof)))) found.push({ who: p.id, since: Math.max(p.born, ...postsOf(p.id, s).map((x) => x.since).sort((a, b) => a - b).slice(0, 1)) });
  }
  return found.sort((a, b) => a.since - b.since || (a.who < b.who ? -1 : 1)).map((x) => x.who);
}

// ------------------------------------------------------------------ pay

const WAGE = 2;
/** On the last day of a month, after Land has reckoned: two silver for each post held elsewhere than at the seat, the oldest first. */
export const payday = (t: Minute): Minute => (Math.floor(t / MONTH) + 1) * MONTH - 30;
export function pays(c: C): Out {
  const out = nothing(c), { powers } = c.s.slices.rivals;
  for (const id of (Object.keys(powers) as PowerId[]).sort()) {
    const w = powers[id]!, elsewhere = Object.values(c.mine.posts).filter((p) => p.of === id && p.who && !p.at.some((x) => base(x) === w.seat)).sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : 1));
    let chest = c.s.slices.land.places[w.seat]?.stock.silver ?? 0;
    for (const p of elsewhere) {
      const pay = Math.min(WAGE, chest);
      chest -= pay;
      p.unpaid = pay * 10 < WAGE * 9 ? p.unpaid + 1 : 0;
      if (pay > 0) out.facts.push({ ...plain(c, w.seat), kind: 'stock.drawn', who: [p.who!], data: { from: w.seat, stock: 'silver', n: pay, to: null } });
    }
  }
  out.dues.push(due('month.pay', payday(now(c.s) + DAY)));
  return out;
}

// ------------------------------------------------------------------ a post without anybody

export function emptied(dead: readonly PersonId[], f: Fact, c: C): Out {
  const out = nothing(c);
  for (const id in c.mine.posts) {
    const p = c.mine.posts[id as PostId]!;
    if (!p.who || !dead.includes(p.who)) continue;
    Object.assign(p, { who: null, since: now(c.s), givenBy: null, handedOver: null, unpaid: 0 } satisfies Partial<Post>);
    const at = p.at[0] ?? null;
    out.facts.push({ ...plain(c, at, [f.id]), kind: 'post.empty', data: { post: p.id }, seenBy: f.seenBy.filter((x) => alive(x, c.s) && placeOf(x, c.s) === at) });
  }
  if (c.mine.seats.some((x) => x !== null && dead.includes(x))) c.mine.seats = c.mine.seats.map((x) => (x && dead.includes(x) ? null : x));
  doorIs(c);
  return out;
}
/** The place where somebody's work is: what they hold, their post, or their home. */
export function stationOf(who: PersonId, s: S): PlaceId {
  const post = postsOf(who, s).filter((p) => p.job !== 'warden')[0]?.at[0];
  for (const id in s.slices.land.places) if (s.slices.land.places[id as PlaceId]!.holder === who) return id as PlaceId;
  return base(post ?? headOf(who, s)?.seat ?? personOf(who, s)?.home ?? 'l:nowhere');
}
export const freePosts = (of: PowerId, s: S): PostId[] => Object.values(s.slices.court.posts).filter((p) => p.of === of && p.who === null).map((p) => p.id).sort();
