/**
 * What must be true in every campaign, whoever plays and however badly. Each rule names the system that breaks it, and so the team that can repair it.
 * A rule answers with what it found, or with null. It sees the whole state, and it changes nothing.
 */
import type { AnswersVerb, Fact, FactId, Int, PartName, PersonId, Ref, SliceName, State, Verb, View } from '@holds/contracts';
import { part } from '@holds/whole';
import { DAY, isOver, leaderOf, YEAR, type Moment } from './campaign.ts';

/** What was found, and the system it was found in if that is not the usual one. */
type Found = string | { what: string; in: SliceName } | null;
export interface Rule { id: string; in: SliceName; finds(m: Moment): Found }
/** The first time in a campaign that a rule was broken. */
export interface Broken { rule: string; in: SliceName; what: string; day: Int; act: Int }

export const TEAM: Record<SliceName, string> = {
  time: 'keel', court: 'court', mind: 'mind', land: 'land', rivals: 'rivals', war: 'war', affairs: 'tempo', chronicle: 'chronicle', voice: 'voice',
};
export const isStub = (name: PartName, stub: readonly PartName[] = []): boolean => part(name, stub) === part(name, [name]);
/** Who can repair a system: its team, or Keel while a stand-in plays for it. */
export const teamOf = (slice: SliceName, stub: readonly PartName[] = []): string => (slice !== 'time' && isStub(slice, stub) ? 'keel' : TEAM[slice]);
/** Who can repair a crash: the team whose code stands highest in the stack. */
export function teamIn(e: unknown): string {
  const name = (e instanceof Error ? (e.stack ?? '') : '').match(/packages\/(\w+)\//)?.[1] ?? 'kernel';
  return ({ kernel: 'keel', stubs: 'keel', whole: 'keel', contracts: 'keel', affairs: 'tempo' } as Record<string, string>)[name] ?? name;
}
const VERBS: { [K in SliceName]: readonly AnswersVerb[K][] } = {
  time: ['go', 'wait'], mind: [], land: ['share'], rivals: [], affairs: ['see'], chronicle: [], voice: [],
  court: ['ask', 'tell', 'show', 'order', 'offer', 'promise', 'swear', 'threaten', 'refuse', 'appoint', 'dismiss', 'seat', 'judge', 'name'],
  war: ['call', 'yield', 'stand', 'ride', 'send-rider', 'loose', 'shout', 'break-off'],
};
const systemOf = (verb: Verb): SliceName => (Object.keys(VERBS) as SliceName[]).find((x) => (VERBS[x] as readonly Verb[]).includes(verb)) ?? 'time';

/** Looking through a View costs as much as making one, so most of them pass. */
const now = (m: Moment, every: Int): boolean => m.nth <= 10 || m.nth % every === 0;

/** A letter arrives after its writer has died, and a promise is kept or broken without them. Anything else is done by the living. */
function dead(f: Fact, s: State): PersonId | null {
  if (!f.by || f.kind.startsWith('vow.') || f.kind === 'person.died' || (f.act?.venue === 'letter' && f.act.by === f.by)) return null;
  const died = s.slices.court.people[f.by]?.dead;
  return typeof died === 'number' && died < f.at ? f.by : null;
}
/** Decisions, and what was done otherwise than it was said, stand with a reason that somebody could say aloud. */
const REASONED: readonly Fact['kind'][] = ['answered', 'order.bent', 'held', 'nerve.lost', 'cannot'];

function walk(x: unknown, at: string, found: (at: string, x: unknown) => string | null): string | null {
  const here = found(at, x);
  if (here || typeof x !== 'object' || x === null) return here;
  for (const key in x) { const deeper = walk((x as Record<string, unknown>)[key], `${at}.${key}`, found); if (deeper) return deeper; }
  return null;
}
const isBadNumber = (x: unknown): boolean => typeof x === 'number' && !Number.isSafeInteger(x);

/** Everything a player could point at has a name on the screen. A house of one's own and the four things somebody can want for themselves have none. */
function nameless(v: View): Found {
  const names = v.names as Partial<Record<string, string>>;
  for (const f of v.can) {
    const goals = Object.values(f.goals ?? {}).flat().flatMap((g): (Ref | null)[] => (typeof g === 'string' ? [g] : [g.who, g.what]));
    for (const ref of [f.at, ...f.to, ...f.about, ...goals, ...(f.means?.bands ?? []), ...(f.means?.people ?? [])])
      if (ref && !ref.startsWith('t:') && !names[ref] && ref !== v.me.id) return { what: `${ref} in a form for "${f.verb}"`, in: systemOf(f.verb) };
  }
  return null;
}

export const RULES: readonly Rule[] = [
  {
    id: 'there is always something to do', in: 'time',
    finds: ({ v }) => (v && !v.can.some((f) => !f.blocked) ? 'every form is blocked, or there is none' : null),
  },
  {
    id: 'what a form offers can be begun', in: 'time',
    finds: ({ s, before, played, v }) => {
      if (!played || !v || s.slices.time.now !== before) return null;
      const no = played.happened.map((id) => s.facts[id]).find((f) => f?.kind === 'cannot' && f.act?.by === leaderOf(s) && f.act.verb === played.act.verb && f.at === before);
      return no ? `"${played.act.verb}" was offered and then refused with ${no.because?.[0].line}. The act: ${JSON.stringify(played.act)}` : null;
    },
  },
  {
    id: 'time never goes back', in: 'time',
    finds: ({ s, before }) => (s.slices.time.now < before ? `from minute ${before} to ${s.slices.time.now}` : null),
  },
  {
    id: 'the dead do nothing', in: 'time',
    finds: ({ s, made }) => { const f = made.find((x) => dead(x, s)); return f ? `${f.by} made "${f.kind}" (${f.id}) on day ${Math.floor(f.at / DAY)} and had died on day ${Math.floor(s.slices.court.people[f.by!]!.dead! / DAY)}` : null; },
  },
  {
    id: 'nobody sits, stands at the door or can be spoken to after death', in: 'court',
    finds: (m) => {
      const { v, s } = m;
      if (!v || !now(m, 20) || isOver(s)) return null;
      // Somebody far away may have died without your knowing. Whoever is in the room may not.
      const near = [...v.table.map((x) => x?.id), ...v.door.map((x) => x.who.id), ...v.can.filter((f) => f.venue !== 'letter' && f.at === v.at).flatMap((f) => f.to)];
      // The View is from before the act, so somebody may have died since.
      const gone = near.find((p) => p && (s.slices.court.people[p]?.dead ?? Infinity) < m.before);
      return gone ? `${gone} is dead` : null;
    },
  },
  {
    id: 'a decision has a reason', in: 'mind',
    finds: ({ made }) => { const f = made.find((x) => REASONED.includes(x.kind) && !x.because?.[0]); return f ? `"${f.kind}" (${f.id}) by ${f.by} has none` : null; },
  },
  {
    id: 'a cause can be looked up', in: 'time',
    finds: ({ s, made }) => {
      for (const f of made) for (const id of f.cause) if (!s.facts[id] && !made.some((x) => x.id === id) && s.slices.time.now - f.at < YEAR) {
        // Only what is older than three years may be forgotten, and those have lower numbers than anything younger.
        const n = Number(id.slice(2)), young = Object.keys(s.facts).find((x) => s.facts[x as FactId]!.at > s.slices.time.now - 2 * YEAR);
        if (Number.isNaN(n) || (young && n > Number(young.slice(2)))) return `"${f.kind}" (${f.id}) names ${id}, and there is no such fact`;
      }
      return null;
    },
  },
  {
    id: 'nothing falls below zero', in: 'land',
    finds: ({ s }) => {
      for (const p of Object.values(s.slices.land.places)) for (const [what, n] of [['households', p.households], ['larder', p.larder], ...Object.entries(p.stock)] as [string, Int][])
        if (!(n >= 0)) return `${what} of ${p.id} is ${n}`;
      return null;
    },
  },
  {
    id: 'no band has fewer than no men', in: 'war',
    finds: ({ s }) => { const b = Object.values(s.slices.war.bands).find((x) => !(x.men >= 0)); return b ? `${b.id} has ${b.men}` : null; },
  },
  {
    id: 'a screen never shows a code', in: 'court',
    finds: (m) => {
      if (!m.v || !now(m, 40) || m.v.scene.kind === 'end') return null;
      return walk(m.v, 'view', (at, x) => (typeof x === 'string' && /\b[A-Z]{3}-[DCNH]{4}\b/.test(x) ? `${x} at ${at}` : null));
    },
  },
  {
    id: 'a View holds whole numbers', in: 'time',
    finds: (m) => (m.v && now(m, 40) ? walk(m.v, 'view', (at, x) => (isBadNumber(x) ? `${String(x)} at ${at}` : null)) : null),
  },
  { id: 'everything that can be chosen has a name', in: 'court', finds: (m) => (m.v && now(m, 40) ? nameless(m.v) : null) },
];
/** Looks on through one campaign, and remembers the first time each rule was broken. */
export class Watch {
  readonly broken: Broken[] = [];
  /** To be called after the deal and after every act. */
  look(m: Moment): void {
    for (const r of RULES) if (!this.has(r.id)) this.note(r.id, r.in, r.finds(m), m);
    if (m.nth === 0) this.whole(m);
  }
  /** Everything in the state is plain data, and every number is whole. That takes long, so it happens after the deal and at the end. */
  whole(m: Pick<Moment, 's' | 'nth'>): void {
    const id = 'a state holds whole numbers', bad = (x: unknown): boolean => isBadNumber(x) || typeof x === 'function' || typeof x === 'bigint';
    const find = (x: unknown, name: string): string | null => walk(x, name, (at, y) => (bad(y) ? `${String(y)} at ${at}` : null));
    for (const name of Object.keys(m.s.slices) as SliceName[]) this.note(id, name, find(m.s.slices[name], name), m);
    this.note(id, 'time', find(m.s.facts, 'facts'), m);
  }
  has(rule: string): boolean { return this.broken.some((b) => b.rule === rule); }
  note(rule: string, slice: SliceName, found: Found, m: Pick<Moment, 's' | 'nth'>): void {
    if (!found || this.has(rule)) return;
    const { what, in: where } = typeof found === 'string' ? { what: found, in: slice } : found;
    this.broken.push({ rule, in: where, what, day: Math.floor(m.s.slices.time.now / DAY), act: m.nth });
  }
}
