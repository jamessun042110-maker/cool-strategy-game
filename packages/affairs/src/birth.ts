/** Who begins what, and why (time-and-trouble.md, section 6, birth and limits). */
import type { Affair, AffairId, AffairKind, Fact, FactId, Goal, PersonId, Ref, Season } from '@holds/contracts';
import { isTrue } from './goals.ts';
import { alive, type C, headed, lately, type Look, monthOf, powerOf, sameGoal, sort, YEAR } from './look.ts';
import type { Out } from './out.ts';
import { bind, putGoal, type Roles } from './roles.ts';
import { plan } from './step.ts';

const SEASONS: Season[] = ['spring', 'summer', 'harvest', 'winter'];
export const seasonOf = (m: number): Season => SEASONS[Math.floor((monthOf(m) - 1) / 3)] as Season;
/** The id carries the minute of birth, because a wish can only come true after it was wished. */
export const born = (a: Pick<Affair, 'id'>): number => Number(a.id.slice(2, a.id.indexOf('.')));
export function kindOf(a: Pick<Affair, 'kind'>, c: C): AffairKind | undefined {
  if (!a.kind.startsWith('night.')) return c.content.affairs.find((k) => k.id === a.kind);
  // What somebody wanted in the first night goes on like any other affair.
  const n = c.content.firstNight.find((x) => `night.${x.id}` === a.kind);
  return n && { id: a.kind, who: n.who, wish: n.wants, ways: n.ways.map((w) => ({ ...w, needs: [], sign: `night.${n.id}.sign` })), season: null, weight: 0 };
}

const unmended = (who: PersonId, c: C): FactId[] => (c.s.slices.mind.stances[who] ?? []).flatMap((x) => x.injuries.filter((i) => i.repairedBy === null).map((i) => i.fact));
const hurtBy = (who: PersonId, c: C): PersonId[] => (c.s.slices.mind.stances[who] ?? []).filter((x) => x.injuries.some((i) => i.repairedBy === null)).map((x) => x.about);
const have = (t: Goal['that']): string => (t === 'gets' ? 'holds' : t);
const named = (g: Goal): Ref[] => [g.who, ...(g.what ? [g.what] : [])];
/** The same wish, or one of the same sort: any larger post will do for somebody who wants another one. */
const alike = (a: Goal, b: Goal): boolean => sameGoal(a, b)
  || (have(a.that) === have(b.that) && !!a.not === !!b.not && a.who === b.who && !!a.what && !!b.what && (a.what === b.what || (sort(a.what) === 'j' && sort(b.what) === 'j')));
const against = (a: Goal, b: Goal): boolean => named(a).some((x) => x !== a.who || sort(x) !== 'p' ? named(b).includes(x) : false);

/** How much of their own life is in it. 0: nothing, and then they do not begin it. */
export function scoreOf(wish: Goal, me: PersonId, roles: Roles, c: C): number {
  const life = c.s.slices.mind.cards[me];
  if (!life) return 0;
  if (alike(wish, life.want)) return c.tune('affairs.fits');
  const met = Object.values(roles);
  if (against(wish, life.fear) || hurtBy(me, c).some((x) => met.includes(x))) return c.tune('affairs.answers');
  if (alike(wish, life.settlesFor) || (life.protects !== null && named(wish).includes(life.protects))) return c.tune('affairs.settles');
  return c.tune('affairs.idle');
}

/** Why now: an injury by somebody in it, or the last thing they know of that has to do with it. */
function reason(me: PersonId, wish: Goal, roles: Roles, c: C): FactId | null {
  const met = new Set(Object.values(roles)), injury = unmended(me, c).reverse().find((id) => { const by = c.s.facts[id]?.by; return !!by && met.has(by); });
  if (injury) return injury;
  let newest: Fact | null = null;
  for (const ref of new Set([...named(wish), ...met])) {
    if (!ref || !['p', 'l', 'w'].includes(sort(ref)) || ref === me) continue;
    let looked = 0;
    for (const f of lately(ref, { s: c.s, since: c.s.slices.time.now - 10 * YEAR })) {
      if (++looked > 12 || (newest && f.at <= newest.at)) break;
      if (!f.kind.startsWith('sign') && f.kind !== 'came' && f.kind !== 'set-out' && c.ask.court.knows(me, f.id, c.s)) { newest = f; break; }
    }
  }
  return newest?.id ?? unmended(me, c)[0] ?? null;
}

const close = (me: PersonId, c: C): boolean => {
  const leader = c.s.slices.court.leader, own = headed(leader, c.s);
  return c.s.slices.court.seats.includes(me) || (own !== null && powerOf(me, { s: c.s, ask: c.ask }) === own);
};
/** One thing at a time. Two for rulers, for the people at your table, and for anybody who was hurt this year. */
function room(me: PersonId, c: C): boolean {
  const mine = Object.values(c.mine.open).filter((a) => a.of === me && a.kind !== 'undertaking' && kindOf(a, c)?.wish !== null).length;
  if (mine === 0) return true;
  const fresh = unmended(me, c).some((id) => (c.s.facts[id]?.at ?? -YEAR) > c.s.slices.time.now - YEAR);
  return mine < 2 && (headed(me, c.s) !== null || c.s.slices.court.seats.includes(me) || fresh);
}
/** Everybody has a day of their own: once a month for those close to the leader, once a season for the rest. */
export function theirDay(me: PersonId, today: number, c: C): boolean {
  const often = close(me, c) ? 30 : 90;
  return today % often === c.dice.int(0, often - 1, 'own-day', me);
}

export interface How { /** What has just happened. */ since?: FactId; soon?: boolean; /** Who, where and what was part of that. */ parties?: ReadonlySet<Ref>; /** They were not hurt themselves, so they begin only what one of the parties is part of. */ heard?: true; /** Only what serves this wish. */ only?: Goal; /** Dealt before the game began: nobody waits for anything yet. */ dealt?: number }
/** Looks through the forty kinds for this person and begins at most one affair. */
export function birth(me: PersonId, c: C, o: Out, how: How = {}): Affair | null {
  const { now } = c.s.slices.time;
  const all = Object.values(c.mine.open).filter((a) => a.kind !== 'undertaking');
  if (me === c.s.slices.court.leader || !c.s.slices.mind.cards[me] || !alive(me, c.s) || c.s.slices.war.taken[me]) return null;
  if (all.length >= c.tune('affairs.most') || !room(me, c)) return null;
  const count = new Map<string, number>();
  for (const a of all) count.set(a.kind, (count.get(a.kind) ?? 0) + 1);
  /** The same trouble in one house after the other tires. Each time it was seen within a year makes it rarer. */
  const seen = (kind: string) => (count.get(kind) ?? 0) + (c.mine.ended ?? []).filter((e) => e.kind === kind && e.at > now - YEAR).length;
  const look: Look = { s: c.s, ask: c.ask, since: now - YEAR, memo: new Map() };
  const found: { kind: AffairKind; roles: Roles; wish: Goal; odds: number; fits: boolean }[] = [];
  const season = seasonOf(now), by = how.since ? c.s.facts[how.since]?.by : null;
  const start: Roles = { ...(how.since ? { 'f:$since': how.since } : {}), ...(by && by !== me ? { 'p:$foe': by } : {}) };
  // The own wish has no wish written down, and is looked at last.
  for (const kind of [...c.content.affairs].sort((a, b) => Number(a.wish === null) - Number(b.wish === null))) {
    const want: Goal | null = kind.wish, own = want === null;
    // What they want for themselves, if nothing else is there for them to begin. It is a different thing for everybody, so it may be there more often.
    if (own && (found.length > 0 || how.heard || (count.get(kind.id) ?? 0) >= c.tune('affairs.of-own'))) continue;
    if (kind.season && !kind.season.includes(season)) continue;
    if (!own && (count.get(kind.id) ?? 0) >= c.tune('affairs.of-one-kind')) continue;
    if ((!own && c.mine.ended?.some((e) => e.kind === kind.id && e.of === me && e.at > now - YEAR)) || all.some((a) => a.kind === kind.id && a.of === me)) continue;
    const roles = bind(kind, me, start, look, c.dice, how.parties);
    const wish = roles && (want ? putGoal(want, roles) : (c.s.slices.mind.cards[me]?.want ?? null));
    if (!roles || !wish || isTrue(wish, { ...look, since: now }) || (how.only && !alike(wish, how.only))) continue;
    if (how.heard && !Object.entries(roles).some(([role, x]) => x && x !== me && role !== 'w:$mine' && role !== 'p:$leader' && role !== 'l:$seat' && how.parties?.has(x))) continue;
    const score = scoreOf(wish, me, roles, c), odds = Math.floor((score * kind.weight * 12) / (1 + (own ? 0 : seen(kind.id))));
    if (odds > 0) found.push({ kind, roles, wish, odds, fits: score === c.tune('affairs.fits') });
  }
  for (let n = 0; found.length > 0 && n < 4; n++) {
    let left = c.dice.int(0, found.reduce((sum, x) => sum + x.odds, 0) - 1, 'begins', me, String(now), String(how.dealt ?? 0), String(n));
    const at = found.findIndex((x) => (left -= x.odds) < 0), [drawn] = found.splice(at, 1);
    if (!drawn) return null;
    const since = how.since ?? reason(me, drawn.wish, drawn.roles, c);
    const a: Affair = {
      id: `a:${now}.${drawn.kind.id}.${me.slice(2)}` as AffairId, kind: drawn.kind.id, of: me, inCharge: null, wish: drawn.wish, next: null, notBefore: now, needs: [], signs: [],
      since, moved: now, tried: [], roles: drawn.roles,
    };
    c.mine.open[a.id] = a;
    plan(a, c, o, how);
    if (a.next) return a;
    // They would like it to be so, and see nothing that they could do about it.
    delete c.mine.open[a.id];
  }
  return null;
}

/** Ends it. Nobody begins the same kind again within a year. */
export function end(a: Affair, c: C): void {
  const { now } = c.s.slices.time;
  delete c.mine.open[a.id];
  c.mine.ended = [...(c.mine.ended ?? []).filter((e) => e.at > now - YEAR), { kind: a.kind, of: a.of, at: now }];
}
