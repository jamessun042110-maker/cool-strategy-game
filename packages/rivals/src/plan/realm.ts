/** Who heads what when the game begins: a `Power` for each head Land has asked for, a council that Court will make, a thread and a mark on the map. In a country that exists they are who they were. */
import type { Casting, Int, KnownPower, PersonId, PlaceId, Power, PowerId, Setup } from '@holds/contracts';
import { byId, headed, nothing, type C, type Out } from '../half.ts';

/** The jobs in a council, in the order in which a ruler fills them. What somebody can carry follows from their job. */
const JOBS = ['envoy', 'steward', 'listener', 'judge', 'horse_master', 'factor'] as const;
const MARKS = ['bar', 'ring', 'fork', 'two dots', 'ladder', 'hook', 'stair', 'comb', 'arrowhead', 'split ring'] as const;
/** Thread 0 is the player's. The two largest and the player's neighbours get one of their own, as far as there are any. */
const THREADS = 5;

export function begin(setup: Setup, c: C, cast: Casting[]): Out {
  const mine = c.mine, asked: Casting[] = [], { places } = c.s.slices.land;
  mine.level = setup.rivals;
  const you = cast.find((x) => x.as === 'head' && x.of === 'w:you')?.id ?? null;
  for (const x of cast) {
    if (x.as !== 'head' || !x.of) continue;
    const real = c.content.realms?.find((w) => w.id === x.of), power: Power = {
      id: x.of, name: real?.name ?? places[x.at]?.name ?? `power.${x.of.slice(2)}`, head: x.id, seat: x.at, council: [], heir: cast.some((y) => y.id === real?.heir) ? real!.heir : null, under: real?.under ?? x.under ?? null, custom: 'custom.none',
      ...(real ? { peoples: [...real.peoples], title: { is: real.title, rests: null } } : {}),
    };
    mine.powers[x.of] = power;
    mine.beliefs[x.of] = [];
    mine.plans[x.of] = [];
    // Whoever ruled last is remembered here until everybody has heard that they are dead.
    (mine.moods ??= {})[x.of] = { head: x.id, turns: [], overruled: null, begun: null, scouted: null };
    if (x.id === you) continue;
    const size = Object.values(places).filter((p) => p.answersTo === x.of).length;
    // Whoever sat at this table in truth sits there, each on the post they can fill best. Nobody is invented as long as one of them is free.
    const table = cast.filter((y) => y.figure && y.of === x.of && y.at === x.at && (y.as === 'council' || y.as === 'heir'));
    // Better advised neighbours have one more head at the table for each step, and nothing else.
    for (const job of JOBS.slice(0, (size > 4 ? 4 : size > 2 ? 3 : 2) + setup.rivals)) {
      const sits = best(table.filter((y) => !power.council.includes(y.id)), job, c), id: PersonId = sits?.id ?? `p:${job.replace('_', '-')}-${x.of.slice(2)}`;
      power.council.push(id);
      asked.push(sits ? { ...sits, as: 'council', job } : { id, as: 'council', at: x.at, people: x.people, of: x.of, job });
    }
  }
  dress(c);
  return { ...nothing(c), cast: asked };
}

/** Who of these is best at what the post asks for. Nobody, if none of them has ever learnt it. */
function best(of: readonly Casting[], job: string, c: C): Casting | undefined {
  const skill = c.content.posts.find((p) => p.id === job)?.skill, can = (x: Casting): Int => (skill && c.content.figures?.find((f) => f.id === x.id)?.skill[skill]) ?? 0;
  return [...of].filter((x) => can(x) > 0).sort((a, b) => can(b) - can(a) || byId(a, b))[0];
}

/** Gives every power that has none a thread and a mark. Neighbours never share a thread as long as there is another. */
export function dress(c: C): void {
  const { places, roads } = c.s.slices.land, all = Object.values(c.mine.powers).sort(byId), bare = all.filter((w) => !w.sewn);
  if (bare.length === 0) return;
  const you = headed(c.mine.powers, c.s.slices.court.leader)?.id ?? 'w:you', whose = (at: PlaceId): PowerId | null => places[at]?.answersTo ?? null;
  const beside = new Map<PowerId, Set<PowerId>>();
  for (const r of roads) for (const [a, b] of [[whose(r.a), whose(r.b)], [whose(r.b), whose(r.a)]] as const)
    if (a && b && a !== b) { const list = beside.get(a) ?? new Set(); list.add(b); beside.set(a, list); }
  const size = (w: Power): Int => Object.values(places).filter((p) => p.answersTo === w.id).length;
  const order = bare.map((w) => ({ w, id: w.id, near: beside.get(you)?.has(w.id) ? 1 : 0, size: size(w) }))
    .sort((a, b) => Number(b.size > 4) - Number(a.size > 4) || b.near - a.near || b.size - a.size || byId(a, b));
  for (const { w } of order) {
    const marks = all.map((x) => x.sewn?.mark), mark = MARKS.findIndex((_, i) => !marks.includes(i));
    if (w.id === you) { w.sewn = { thread: 0, mark: Math.max(0, mark) }; continue; }
    const used = (n: Int): Int => all.filter((x) => x.sewn?.thread === n).length;
    const touching = (n: Int): Int => all.filter((x) => x.sewn?.thread === n && beside.get(w.id)?.has(x.id)).length;
    const threads = Array.from({ length: THREADS }, (_, i) => i + 1).sort((a, b) => touching(a) - touching(b) || used(a) - used(b) || a - b);
    w.sewn = { thread: threads[0]!, mark: mark < 0 ? all.indexOf(w) % MARKS.length : mark };
  }
}

/** The powers as somebody knows them. Until the news of a death has reached them, the dead still rule. */
export function see(who: PersonId, c: C): { powers: KnownPower[] } {
  const you = c.s.slices.court.leader, now = c.s.slices.time.now, all = Object.values(c.mine.powers);
  const mine = headed(c.mine.powers, who)?.id;
  const text = (key: string): string => c.ask.voice.text({ at: now, who: null, key, slots: {}, fact: null, because: null }, c.s);
  return {
    powers: all.map((w) => ({ w, id: w.id, head: headAsHeard(w, who, c) })).filter(({ w, head }) => isKnown(w, who, c) && (head !== null || Object.values(c.s.slices.land.places).some((p) => p.answersTo === w.id)))
      .sort((a, b) => Number(b.w.head === you) - Number(a.w.head === you) || byId(a, b)).map(({ w, head }) => ({
      id: w.id, name: text(w.name), head, thread: w.sewn?.thread ?? 1, mark: MARKS[w.sewn?.mark ?? 0]!,
      ...(w.title ? { title: w.title.is, peoples: w.peoples ?? [], under: answers(w, who, c) } : {}),
      ...(w.title && mine && w.id !== mine && c.ask.war.atWar?.(mine, w.id, c.s) ? { war: true } : {}),
    })),
  };
}
/** Whom a power answers to, as somebody has heard. From before the game everybody knows it. */
function answers(w: Power, who: PersonId, c: C): NonNullable<KnownPower['under']> | null {
  let of = w.under, since = 0;
  const list = c.s.about[w.id] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = c.s.facts[list[i]!];
    if (f?.kind !== 'ruler.under' || f.data.of !== w.id) continue;
    if (f.by === who || f.seenBy.includes(who) || f.who.includes(who) || c.ask.court.knows(who, f.id, c.s) !== null) { since = f.at; break; }
    of = f.data.from;
  }
  return of ? { value: of, saidBy: null, asOf: since, how: 'told' } : null;
}
/** A claim makes a power of somebody who ruled nowhere. Nobody knows of it before they have heard of the claim. */
function isKnown(w: Power, who: PersonId, c: C): boolean {
  if (!w.claims || !w.id.startsWith('w:claim-') || w.head === who) return true;
  const said = (c.s.about[w.id] ?? []).filter((id) => { const f = c.s.facts[id]; return f?.kind === 'claim.made' && f.data.as === w.id; });
  return said.length === 0 || said.some((id) => { const f = c.s.facts[id]!; return f.by === who || f.seenBy.includes(who) || c.ask.court.knows(who, id, c.s) !== null; });
}
export function headAsHeard(w: Power, who: PersonId, c: C): PersonId | null {
  if (w.head === who) return who;
  const knows = (id: `f:${string}`): boolean => { const f = c.s.facts[id]; return !!f && (f.by === who || f.who.includes(who) || f.seenBy.includes(who) || c.ask.court.knows(who, id, c.s) !== null); };
  /** Whether they have heard that somebody has died. A death so old that nobody remembers the fact is known to all. */
  const gone = (p: PersonId): boolean => {
    if (c.s.slices.court.people[p]?.dead == null) return false;
    const told = (c.s.about[p] ?? []).filter((id) => { const f = c.s.facts[id]; return f?.kind === 'person.died' && f.who.includes(p); });
    return told.length === 0 || told.some(knows);
  };
  let head = w.head ?? (c.mine.moods?.[w.id]?.head ?? null);
  const list = c.s.about[w.id] ?? [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = c.s.facts[list[i]!];
    if (f?.kind !== 'ruler.named' || f.data.of !== w.id) continue;
    if (knows(f.id)) break;
    head = f.data.after ?? head;
  }
  return head && gone(head) ? null : head;
}
