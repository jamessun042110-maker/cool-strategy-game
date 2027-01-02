/**
 * What people talk about. Every deed that could have a picture is counted as the news of it goes round, because a list of what somebody has heard is cut
 * short again. Twelve points and she sews it: one for each outsider who heard within sixty days (twelve at most), four for a word kept or broken, three for
 * the first of its kind, two if somebody from the table is in it.
 */
import type { Fact, FactId, Heard, Int, PersonId, Talk } from '@holds/contracts';
import { alive, DAY, homeOf, isOfTheHouse, leaderOf, sure, type C } from './look.ts';
import { deedOf, isLoss, isTheirSide, sameEvent, type Deed } from './deeds.ts';

export type Tune = (id: string) => Int;
/** Asked for, and not yet in the contract: how the leader was told of it last. */
type Open = Talk & { told?: Heard };
/** The hem hangs before the leader's eyes and finds nobody out: it shows a deed as the leader was told it, even if the kitchen knows better. When the reign is over it need not. */
const asSewn = (t: Open, c: C): Heard => (t.told && !c.mine.end && JSON.stringify(t.told.as) !== JSON.stringify(t.known!.as) ? t.told : t.known!);
const talks = (c: C): Talk[] => (c.mine.talk ??= []);
export const talkOf = (id: FactId, c: C): Talk | undefined => talks(c).find((t) => t.fact === id);

/** Something has happened. If there is a picture for it, she keeps an ear open. */
export function listen(f: Fact, c: C): void {
  if (!isTheirSide(f, c.s) && deedOf(f, c.s)) talks(c).push({ fact: f.id, heard: 0, among: {} });
}

/** Somebody has heard of it. */
export function heard(who: PersonId, h: Heard, c: C, tune: Tune): void {
  const t = talkOf(h.fact, c);
  if (!t) return;
  const { known } = t, sews = who === c.mine.sewer;
  if (who === leaderOf(c.s)) { t.open = true; (t as Open).told = h; return; }
  // Talk goes to people of weight, and she is none. But what somebody under the same roof has heard is told in the kitchen that evening, as they have it.
  if ((sews || (alive(who, c.s) && homeOf(who, c.s) === homeOf(c.mine.sewer, c.s))) && (!known || (!sure(known) && (sews || sure(h))))) t.known = sews ? h : { ...h, from: who };
  if (sews) return;
  const person = c.s.slices.court.people[who], f = c.s.facts[h.fact];
  if (!person || !f || isOfTheHouse(who, c.s) || !alive(who, c.s)) return;
  // First it was a guess, then somebody confirmed it: that is one person who has heard of it.
  if ((c.s.slices.court.heard[who] ?? []).filter((x) => x.fact === h.fact).length > 1) return;
  const [all, retold] = t.among[person.people] ?? [0, 0];
  t.among[person.people] = [all + 1, retold + (h.how === 'saw' ? 0 : 1)];
  if (h.at - f.at <= tune('chronicle.sew.window') * DAY) t.heard++;
}

/** How much a deed is talked about. */
export function points(t: Talk, f: Fact, d: Deed, c: C, tune: Tune): Int {
  const leader = leaderOf(c.s), seats = c.s.slices.court.seats;
  return Math.min(t.heard, 12) + (f.kind === 'vow.kept' || f.kind === 'vow.broken' ? tune('chronicle.sew.word') : 0)
    + (c.mine.pictures.some((p) => p.shows === d.shows) ? 0 : tune('chronicle.sew.first'))
    + ([...d.cast, ...(d.named ?? [])].some((p) => p === leader || seats.includes(p)) ? tune('chronicle.sew.table') : 0);
}

/** One of those that wait, and which of them she would rather sew. She does not like to sew the same thing twice within five years, least of all of the same person or within one year, and a loss is told more often. */
export interface Waiting { t: Talk; f: Fact; d: Deed; known: Heard; points: Int; rather: Int }
export function waiting(c: C, tune: Tune): Waiting[] {
  const { now } = c.s.slices.time, year = 360 * DAY, all: Waiting[] = [];
  // One event, one picture, whatever else came of it in the same minute. People go on talking of it, and may call somebody after it.
  const sewn = c.mine.pictures.filter((p) => (p.said?.at ?? p.at) >= now - 2 * year).flatMap((p) => c.s.facts[p.behind[0] ?? 'f:none'] ?? []);
  for (const t of talks(c)) {
    const f = c.s.facts[t.fact];
    // She sews what she has heard herself. As long as the leader has not heard it, the hem would betray whoever keeps it back.
    if (!f || !t.known || !(t.open || c.mine.end) || sewn.some((x) => x.id === f.id || sameEvent(x, f))) continue;
    const known = asSewn(t, c), d = deedOf(f, c.s, known.as);
    if (!d) continue;
    const got = points(t, f, d, c, tune), had = c.mine.pictures.filter((p) => p.shows === d.shows && now - p.at < 5 * year), tired = had.reduce((sum, p) => sum + (p.cast[0] === d.cast[0] ? 3 : 2) + (now - p.at < year ? 2 : 0), 0);
    all.push({ t, f, d, known, points: got, rather: got + (isLoss(d.shows) ? 2 : 0) + (d.cast.length > 0 ? 1 : 0) - tired });
  }
  return all.sort((a, b) => b.rather - a.rather || a.f.at - b.f.at || (a.f.id < b.f.id ? -1 : 1));
}

/** After sixty days a deed either is one to be sewn or will never be. Of the rest only the best is kept, for a year in which nothing else happened. */
export function forget(c: C, tune: Tune): void {
  const { now } = c.s.slices.time, old = now - tune('chronicle.sew.window') * DAY, stale = now - 360 * DAY, enough = tune('chronicle.sew.points');
  const all = waiting(c, tune), best = all.find((w) => w.points < enough)?.t;
  const keep = new Set(all.filter((w) => w.points >= enough).map((w) => w.t));
  c.mine.talk = talks(c).filter((t) => { const f = c.s.facts[t.fact]; return f && f.at >= stale && (f.at >= old || keep.has(t) || t === best); });
}
