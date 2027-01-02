/**
 * Five days later (opening.md, section 2): six jobs, and two or three people who would like each of them. One page for each job, with what every one of them
 * says, and somebody who speaks for them and somebody who speaks against them. It can be left and taken up again for six days. What was promised in the first
 * night is remembered here by whoever it was promised to.
 */
import type { Act, Affair, Fact, FactId, Form, Line, LineKey, Matter, PersonId, PostId, View } from '@holds/contracts';
import { boss } from '../demand.ts';
import { atHome, keeper, wake } from '../door.ts';
import { act, alive, type C, DAY, headed, whereIs } from '../look.ts';
import { due, fact, type Out, seatOfLeader } from '../out.ts';
import { add, get, goal, is, listed, put } from './keep.ts';
import { same } from './shot.ts';
import { whole } from './show.ts';

export const JOBS = 'night.jobs';
type Who = 'lamp' | 'widow' | 'stores' | 'friend' | 'groom' | 'captain' | 'brother' | 'trader' | 'chief' | 'smith' | 'old' | 'cousin' | 'mother';
const IDS: Record<Who, PersonId> = {
  lamp: 'p:maral', widow: 'p:sokatai', stores: 'p:hugen', friend: 'p:yadir', groom: 'p:jarchi', captain: 'p:arslan', brother: 'p:kadan', trader: 'p:yusuf', chief: 'p:chagan', smith: 'p:dorbei',
  old: 'p:ilugai', cousin: 'p:bolad', mother: 'p:mother',
};
interface Job { id: string; post: string; who: { key: string; is: Who; for: Who; against: Who }[] }
/** Who would like it, and who speaks for and against them, as Voice has written it. */
const LIST: readonly Job[] = [
  { id: 'stores', post: 'steward', who: [{ key: 'lamp', is: 'lamp', for: 'mother', against: 'chief' }, { key: 'widow', is: 'widow', for: 'smith', against: 'captain' }, { key: 'keeper', is: 'stores', for: 'captain', against: 'lamp' }] },
  { id: 'horses', post: 'horse_master', who: [{ key: 'friend', is: 'friend', for: 'brother', against: 'chief' }, { key: 'groom', is: 'groom', for: 'friend', against: 'brother' }] },
  { id: 'guard', post: 'watch_captain', who: [{ key: 'captain', is: 'captain', for: 'mother', against: 'brother' }, { key: 'brother', is: 'brother', for: 'friend', against: 'lamp' }] },
  { id: 'strangers', post: 'tollmaster', who: [{ key: 'trader', is: 'trader', for: 'smith', against: 'captain' }, { key: 'chief', is: 'chief', for: 'mother', against: 'friend' }] },
  { id: 'works', post: 'works', who: [{ key: 'smith', is: 'smith', for: 'trader', against: 'widow' }, { key: 'widow', is: 'widow', for: 'lamp', against: 'smith' }] },
  { id: 'judge', post: 'judge', who: [{ key: 'chief', is: 'chief', for: 'captain', against: 'widow' }, { key: 'old', is: 'old', for: 'mother', against: 'chief' }] },
];
interface Morning { c: C; a: Affair; me: PersonId; news: FactId | null }
const morningOf = (c: C): Morning | null => { const a = Object.values(c.mine.open).find((x) => x.kind === JOBS); return a ? { c, a, me: boss(c), news: get({ a }, 'news') as FactId | null } : null; };

/** At the end of the first night: what was promised in it goes along. */
export function jobsLater(paid: readonly string[], archers: boolean, c: C, o: Out): void {
  const { now } = c.s.slices.time, id = `a:${now}.jobs` as const, me = boss(c);
  c.mine.open[id] = { id, kind: JOBS, of: me, inCharge: null, wish: goal('is-asked', me, null), next: null, notBefore: now + 4 * DAY + 12 * 60, needs: [], since: null, moved: now, tried: [], signs: [`paid=${paid.join(',')}`, ...(archers ? ['archers=1'] : [])], roles: {} };
  due(o, now + 4 * DAY + 12 * 60, 'night.jobs.opens', null);
}
const post = (j: Job, c: C): PostId | null => { const own = headed(boss(c), c.s), all = Object.values(c.s.slices.court.posts).filter((p) => p.job === j.post && p.of === own); return all[0]?.id ?? null; };
const here = (x: PersonId, c: C): boolean => alive(x, c.s) && whereIs(x, c.s) === seatOfLeader(c);
const wanting = (j: Job, c: C): Job['who'] => j.who.filter((w) => here(IDS[w.is], c));
/** The jobs that can be given here and have not been talked about yet. */
const left = (n: Morning): Job[] => LIST.filter((j) => !listed(n, 'done').includes(j.id) && post(j, n.c) !== null && wanting(j, n.c).length > 0);
const everybody = (n: Morning): PersonId[] => [...new Set([...(keeper(n.c) ? [keeper(n.c)!] : []), ...left(n).flatMap((j) => wanting(j, n.c).map((w) => IDS[w.is]))])];

const sits = (n: Morning): boolean => is(n, 'sits', '1') && n.c.mine.meeting !== null;
function sit(n: Morning, o: Out): void {
  const { c, me } = n, who = everybody(n), at = seatOfLeader(c);
  put(n, 'sits', '1');
  c.mine.meeting = { venue: 'hall', at, who, breath: 0, patience: Object.fromEntries(who.map((x) => [x, 30])), said: [], opened: false };
  fact(o, c, 'met', { where: at, by: me, who, data: { evening: false }, cause: [], seenBy: [me, ...who] });
}
/** Ten in the morning. Whoever keeps the door brings all of them, or waits until the leader is home. */
export function jobsOpen(c: C, o: Out): void {
  const n = morningOf(c), { now } = c.s.slices.time, by = keeper(c);
  if (!n) return;
  if (now >= n.a.notBefore + 6 * DAY || left(n).length === 0) { delete c.mine.open[n.a.id]; return; }
  if (!atHome(c) || c.mine.meeting || c.s.slices.war.field) { due(o, now + DAY, 'night.jobs.opens', null); return; }
  sit(n, o);
  const k = fact(o, c, 'sign', { where: seatOfLeader(c), by, data: { line: 'office.lamp.here' }, cause: [], seenBy: [n.me, ...(by ? [by] : [])] });
  wake([], by, undefined, c, o, [k]);
  due(o, n.a.notBefore + 6 * DAY, 'night.jobs.ends', null);
}
export function jobsEnd(c: C): void { const n = morningOf(c); if (n) delete c.mine.open[n.a.id]; }

// ------------------------------------------------------------------ what one can do there

interface Row { id: string; act: Act; says: LineKey; follows: LineKey | null; who?: PersonId; second?: PersonId }
function rows(n: Morning): Row[] {
  const { c, me } = n, [job] = left(n), at = seatOfLeader(c);
  if (!sits(n)) return [];
  if (!job) return [{ id: 'leave', act: act({ by: me, verb: 'wait', at, venue: 'hall' }), says: 'night.do.leave.done', follows: null }];
  const id = post(job, c)!, all = wanting(job, c);
  return [
    ...all.map((w): Row => {
      const other = all.find((x) => x !== w), loses = job.id === 'guard' && w.is !== 'captain' ? '.captain' : other?.is === 'chief' ? '.chief' : '';
      return { id: `give.${w.key}`, act: act({ by: me, verb: 'appoint', to: [IDS[w.is]], at, venue: 'hall', about: id }), says: 'office.do.give', follows: other ? `office.do.give.then${loses}` : null, who: IDS[w.is], ...(other ? { second: IDS[other.is] } : {}) };
    }),
    { id: 'empty', act: act({ by: me, verb: 'refuse', to: all.map((w) => IDS[w.is]), at, venue: 'hall', about: id }), says: 'office.do.empty', follows: `office.${job.id}.empty` },
    { id: 'leave', act: act({ by: me, verb: 'wait', at, venue: 'hall' }), says: 'night.do.leave', follows: null },
  ];
}
const again = (n: Morning): Row => ({ id: 'again', act: act({ by: n.me, verb: 'see', to: everybody(n).slice(0, 12), at: seatOfLeader(n.c), venue: 'hall', about: n.news }), says: 'office.means', follows: null });
/** True: it was said on this morning, and nobody else answers it. */
export function jobsTake(f: Fact, c: C, o: Out): boolean {
  const n = morningOf(c);
  if (!n) return false;
  if (f.kind === 'sign' && f.data.line.startsWith('office.')) { if (f.data.line === 'office.lamp.here') put(n, 'news', f.id); else c.mine.meeting?.said.push(f.id); return true; }
  if (!sits(n) || !f.act || f.act.by !== n.me || f.act.verb === 'see' || f.act.verb === 'wait') return false;
  const [job] = left(n), row = rows(n).find((r) => same(r.act, f.act!));
  if (!row || !job) return f.kind === 'answered' && f.by !== n.me;
  // Court says that somebody has it from now on. The word alone is not the job yet.
  add(n, 'done', job.id);
  put(n, 'came', row.id === 'empty' ? null : `${row.act.to[0]},${job.id}`);
  if (row.id !== 'empty') add(n, 'has', row.act.to[0]!);
  if (left(n).length === 0) passed(n, o);
  return false;
}
/** All jobs are given. Somebody who got nothing says so, and the first is whoever had a promise. */
function passed(n: Morning, o: Out): void {
  const { c, me } = n, has = (w: Who): boolean => listed(n, 'has').includes(IDS[w]), says = (w: Who, line: string): void => { fact(o, c, 'sign', { where: seatOfLeader(c), by: IDS[w], data: { line }, cause: [], seenBy: [me, IDS[w]] }); };
  if (!has('chief') && here(IDS.chief, c)) says('chief', listed(n, 'paid').includes('chief.judge') ? 'office.passed.chief.promised' : 'office.passed.chief');
  else if (!has('captain') && here(IDS.captain, c)) says('captain', 'office.passed.captain');
  else { const w = (['friend', 'brother', 'widow', 'smith', 'groom'] as const).find((x) => !has(x) && here(IDS[x], c)); if (w) says(w, 'office.passed.any'); }
}
export function jobsSee(a: Act, c: C, o: Out): boolean {
  const n = morningOf(c);
  if (!n || !n.news || c.mine.meeting || left(n).length === 0 || !same(again(n).act, a)) return false;
  sit(n, o);
  return true;
}
export function jobsClose(c: C): void { const n = morningOf(c); if (!n) return; put(n, 'sits', null); put(n, 'came', null); if (n.news && left(n).length === 0) delete c.mine.open[n.a.id]; }

// ------------------------------------------------------------------ the page

const PROMISED: Partial<Record<string, [string, string]>> = { 'guard.captain': ['captain.tent', '.promised'], 'judge.chief': ['chief.judge', '.promised'] };
function told(n: Morning, key: LineKey, { by = null, who, second, office }: { by?: PersonId | null; who?: PersonId | undefined; second?: PersonId | undefined; office?: string | undefined } = {}): Line {
  const { people } = n.c.s.slices.court, name = (x: PersonId): string => people[x]?.name ?? '';
  return { who: by, key, fact: null, at: n.c.s.slices.time.now, text: whole(n.c, key, { ...Object.fromEntries((Object.keys(IDS) as Who[]).map((w) => [w, name(IDS[w])])), ...(who ? { who: name(who) } : {}), ...(second ? { second: name(second) } : {}), ...(office ? { office: whole(n.c, `office.${office}.head`, {}).replace(/^The/, 'the') } : {}) }) };
}
export function jobsView(c: C): Partial<View> | null {
  const n = morningOf(c), m = c.mine.meeting;
  if (!n || !m || !sits(n)) return null;
  const [job] = left(n), came = get(n, 'came')?.split(',') as [PersonId, string] | undefined, paid = listed(n, 'paid');
  const last = m.said.flatMap((id) => { const f = c.s.facts[id]; return f?.kind === 'sign' && f.data.line.startsWith('office.passed') ? [told(n, f.data.line, { by: f.by, second: listed(n, 'has').find((x) => x === IDS.brother) as PersonId | undefined })] : []; });
  const said = !job ? last : wanting(job, c).flatMap((w) => {
    const k = `office.${job.id}.${w.key}`, [what, tail] = PROMISED[`${job.id}.${w.key}`] ?? [], own = what && paid.includes(what) ? tail! : job.id === 'guard' && w.key === 'brother' && is(n, 'archers', '1') ? '.archers' : '';
    // Who speaks for somebody and who against stands in the sentence itself.
    return [told(n, `${k}.who`), told(n, `${k}.says${own}`, { by: IDS[w.is] }), told(n, `${k}.for`), told(n, `${k}.against`)];
  });
  const head = job && told(n, `office.${job.id}.head`);
  return {
    plainly: { who: head ? { ...head, text: `${head.text}. ${told(n, `office.${job.id}.what`).text}` } : null, means: job && listed(n, 'done').length === 0 ? told(n, 'office.means') : null, came: came ? told(n, 'office.came', { who: came[0], office: came[1] }) : null },
    answers: rows(n).map((r) => ({ act: r.act, says: told(n, r.says, { who: r.who }), follows: r.follows ? told(n, r.follows, { who: r.who, second: r.second }) : null })),
    scene: { kind: 'meeting', venue: m.venue, who: m.who, leaving: false, said },
  };
}
/** Left for later: it stands on the map until the sixth day. */
export function jobsMatter(c: C): Matter[] {
  const n = morningOf(c);
  if (!n || !n.news || left(n).length === 0) return [];
  const by = keeper(c);
  return [{ about: n.news, at: seatOfLeader(c), line: { ...told(n, 'office.lamp.here', { by }), fact: n.news }, due: { value: n.a.notBefore + 6 * DAY, saidBy: by, asOf: c.s.facts[n.news]?.at ?? n.a.notBefore, how: 'told' }, nearest: null, who: by }];
}
export function jobsForms(c: C, form: (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>) => Form): Form[] {
  const n = morningOf(c);
  if (!n || !n.news) return [];
  const all = c.mine.meeting ? rows(n) : left(n).length > 0 && atHome(c) ? [again(n)] : [];
  return all.filter((r) => r.act.verb !== 'wait').map((r) => form({ verb: r.act.verb, at: r.act.at, venue: r.act.venue, to: r.act.to, upTo: r.act.to.length, about: r.act.about ? [r.act.about] : [], seenBy: (c.mine.meeting?.who ?? []).filter((x) => r.act.verb !== 'see' && !r.act.to.includes(x)) }));
}
