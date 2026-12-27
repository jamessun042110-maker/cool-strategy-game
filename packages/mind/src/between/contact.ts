/** Two people: how one takes to the other, how fast they work together, and what a room full of them is like. */
import type { Dice, Int, Kit, Letter, MindApi, PersonId, PostKind, Setting } from '@holds/contracts';
import { claims, contact as contactOf, drawCircle as circle, drawCode as draw, fit as fitOf, group, nearestCode as nearest, relatePicture, type Eye, wear as wearOf } from '../shs/rules.ts';
import { T, type Job, type Relation } from '../shs/table.ts';
import { clamp, codeOf, leaderOf, monthsOf, pairOf, read, type S, stanceOf, write } from '../who.ts';

/** Two posts have another name in the study. */
const JOB: Record<string, Job> = { side_captain: 'wing_commander', listener: 'spymaster' };
export const jobOf = (id: string): Job => JOB[id] ?? (id as Job);

export function contact(k: Kit, from: PersonId, to: PersonId, s: S): Int {
  const leader = leaderOf(s), a = codeOf(from, s), months = monthsOf(from, to, s);
  if (!a || from === leader || from === to || k.tune('mind.relations') === 0) return 0;
  // For three months the public picture counts, and after that the close one alone.
  if (to === leader) { const { far, near } = stanceOf(from, leader, s).picture; return relatePicture(a, months < 3 ? { far, near: far } : { far: near, near }, months < 3 ? 'hall' : 'table').comfort; }
  const b = codeOf(to, s), pair = pairOf(from, to, s);
  return b ? contactOf(a, b, { months, venue: 'table', hardship: !!pair?.hardship, flipsAt: pair?.flipsAt ?? 54, parts: (pair?.parts ?? 9) < 9 }).comfort : 0;
}
/** What b is to a: my customer, my reviser, and so on. */
export const relation = (a: PersonId, b: PersonId, s: S): Relation | null => { const x = codeOf(a, s), y = codeOf(b, s); return x && y ? T.relation[x.type][y.type] : null; };
/** Load a season that the daily company of `beside` puts on somebody: a third of the contact, the other way round. */
export const wear = (k: Kit, who: PersonId, beside: PersonId, s: S): Int => clamp(-Math.trunc(contact(k, who, beside, s) / 3), -3, 3) + 0;
export { wearOf };

const pairOfLetters = (a: Letter, b: Letter): string => [a, b].sort().join('');
/** In the first three months the first letters meet, and after that the second. A dual pair that has taken is faster by a fifth. */
export function pace(k: Kit, who: PersonId, beside: PersonId, s: S): Int {
  const a = codeOf(who, s), b = codeOf(beside, s), months = monthsOf(who, beside, s), r = relation(who, beside, s), i = months < 3 ? 0 : 1;
  if (!a || !b || k.tune('mind.relations') === 0) return 100;
  const l = pairOfLetters(a.order[i], b.order[i]), dual = r === 'dual' && !!pairOf(who, beside, s)?.hardship ? -20 : r === 'reviser' || r === 'revised' ? 20 : 0;
  const letters = l === 'DH' || l === 'CN' ? 20 : l === 'CD' || l === 'HN' ? -20 : (l === 'DN' || l === 'CH') && months < 3 ? 20 : 0;
  return clamp(100 + dual + letters, 60, 140);
}
export function room(who: readonly PersonId[], s: S): { heat: Int; closure: Int; hearing: Int } {
  const { heat, closure, hearing } = group(who.flatMap((id) => { const code = codeOf(id, s); return code ? [{ id, code }] : []; }));
  return { heat, closure, hearing };
}

export const fit: MindApi['fit'] = (who, post: PostKind) => {
  if (!who.code) return { loadPerSeason: 0, neglects: 'F', frets: 'F', gap: null, says: 0 };
  const c = read(who.code), f = fitOf(c, jobOf(post.id));
  return { loadPerSeason: f.loadPerSeason, neglects: f.neglects, frets: f.frets, gap: f.gap, says: clamp(Math.trunc((claims(c, jobOf(post.id)) - f.score) / 2), -2, 2) + 0 };
};

export const drawCode = (who: PersonId, setting: Setting, dice: Dice): string => write(draw((n, key) => dice.int(0, n - 1, 'code', who, key), setting));
/** A beginning court in which one of the four ways to speak is missing gets dealt anew, with another key. */
export function drawCircle(dice: Dice, n: Int, settings: Setting[]): string[] {
  let codes: string[] = [];
  for (let deal = 0; deal < 200; deal++) {
    codes = circle((m, key) => dice.int(0, m - 1, 'circle', String(deal), key), n, settings).map((x) => write(x.code));
    if (n < 7 || new Set(codes.slice(0, 7).map((c) => c.split('-')[1]![0])).size === 4) break;
  }
  return codes;
}
/** Everybody's pictures are added up and never divided: an average in whole numbers would round most of it to nothing. */
export function nearestCode(pictures: readonly Eye[]): string | null {
  const zero = (): Eye['far'] => ({ F: 0, S: 0, E: 0, R: 0, I: 0, T: 0, P: 0, L: 0 }), sum: Eye = { far: zero(), near: zero() };
  for (const p of pictures) for (const side of ['far', 'near'] as const) for (const fn of T.functions) sum[side][fn] += p[side][fn];
  const c = nearest(sum);
  return c && write(c);
}
