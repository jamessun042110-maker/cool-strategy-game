/**
 * The cloth of a rival, of the same years. Somebody in their house sews what they heard of the leader, a picture or two at each midwinter, small and by the
 * name their people have for them. It is shown when the reign is over, beside the leader's own.
 */
import type { Fact, Heard, Int, PersonId, PowerId } from '@holds/contracts';
import { behind } from './behind.ts';
import type { ByNames } from './bynames.ts';
import type { Captions } from './caption.ts';
import { deedOf, isHeavy, sameEvent, scrapsOf, type Deed } from './deeds.ts';
import { alive, byId, headOf, homeOf, leaderOf, powerOf, stanceOf, toneOf, YEAR, type C, type S, type Sewn } from './look.ts';

/** Asked for, and not yet in the contract. `ears`: what heads of other powers have heard of the leader since the last midwinter. */
export interface Theirs { of: PersonId; power: PowerId; pictures: Sewn[] }
export type Mine = C['mine'] & { theirs?: Theirs; ears?: Record<PersonId, Heard[]> };
export const theirsOf = (s: S): Theirs | undefined => (s.slices.chronicle as Mine).theirs;

/** Pictures in a year, and how much the second one must weigh. The same thing over and over is sewn less and less, until some years have gone by. */
const MOST = 2, WEIGHTY = 4, AGAIN = 5 * YEAR;
/** So much of what somebody has heard is kept until midwinter, once there is twice as much. */
const KEPT = 40;

/** The cloth belongs to the house: it goes on with whoever has their place. Somebody who lost it to nobody still has a house. */
function keeper(t: Theirs, s: S): PersonId | null {
  const head = headOf(t.power, s);
  return head && head !== leaderOf(s) && alive(head, s) ? head : alive(t.of, s) ? t.of : null;
}
/** The leader did it, or it was done to them or in the name of their power. When the reign is over, only what concerns them in person. */
function concerns(f: Fact, c: C): boolean {
  const leader = leaderOf(c.s), own = powerOf(leader, c.s);
  return f.by === leader || f.who.includes(leader) || !!f.act?.to.includes(leader) || (!c.mine.end && !!own && names(f, own));
}
const names = (f: Fact, w: PowerId): boolean => Object.values(f.data ?? {}).includes(w);

interface Told { h: Heard; f: Fact; d: Deed; weight: Int }
/** The weightiest first. What was done to themselves or somebody of their house comes before everything else. */
function weigh(who: PersonId, w: PowerId, all: readonly Heard[], had: readonly Sewn[], s: S): Told[] {
  const x = stanceOf(who, leaderOf(s), s), minds = new Set([...(x?.injuries ?? []), ...(x?.owes ?? [])].map((o) => o.fact));
  return all.flatMap((h): Told[] => {
    const f = s.facts[h.fact], d = f && deedOf(f, s, h.as);
    if (!d || had.some((p) => { const x = s.facts[p.behind[0]!]; return p.behind[0] === f.id || (!!x && sameEvent(x, f)); })) return [];
    const theirs = [...d.cast, ...(d.named ?? []), ...f.who].some((p) => p === who || (p && p !== leaderOf(s) && homeOf(p, s) === homeOf(who, s))) || names(f, w);
    return [{ h, f, d, weight: (theirs ? 4 : 0) + (minds.has(f.id) ? 4 : 0) + (isHeavy(d.shows) ? 3 : 0) - 2 * had.filter((p) => p.shows === d.shows && f.at - p.at < AGAIN).length }];
  }).sort((a, b) => b.weight - a.weight || a.f.at - b.f.at || byId(a.f.id, b.f.id));
}
/** One event, one picture, and it is the weightiest side of it. */
const events = (all: readonly Told[]): Told[] => all.filter((t, i) => !all.slice(0, i).some((u) => sameEvent(u.f, t.f)));

export interface TheirCloth { hears(who: PersonId, h: Heard, c: C): void; midwinter(c: C): void }
export function theirCloth(words: Captions, byNames: ByNames): TheirCloth {
  return {
    /** Written down when it arrives, because a list of what somebody has heard is cut short again. */
    hears(who, h, c) {
      const { s } = c, mine = c.mine as Mine, w = mine.theirs ? mine.theirs.power : powerOf(who, s), f = s.facts[h.fact];
      if (!w || who === leaderOf(s) || (mine.theirs && who !== keeper(mine.theirs, s)) || !f || !concerns(f, c) || !deedOf(f, s, h.as)) return;
      const ears = (mine.ears ??= {}), all = [...(ears[who] ?? []).filter((x) => x.fact !== h.fact), h];
      ears[who] = all.length < 2 * KEPT ? all : weigh(who, w, all, mine.theirs?.pictures ?? [], s).slice(0, KEPT).map((t) => t.h);
    },
    midwinter(c) {
      const { s } = c, mine = c.mine as Mine, leader = leaderOf(s), ears = mine.ears ?? {};
      // As long as nobody has their place, the year waits for whoever will.
      if (mine.theirs && !keeper(mine.theirs, s)) return;
      mine.ears = {};
      if (!mine.theirs) {
        // The one who has heard most of the leader begins one.
        const best = (Object.keys(ears) as PersonId[]).flatMap((who) => { const power = powerOf(who, s); return power && alive(who, s) ? [{ of: who, power, many: events(weigh(who, power, ears[who]!, [], s)).length }] : []; })
          .filter((x) => x.many > 0).sort((a, b) => b.many - a.many || byId(a.of, b.of))[0];
        if (!best) return;
        mine.theirs = { of: best.of, power: best.power, pictures: [] };
      }
      const t = mine.theirs, who = keeper(t, s)!;
      // Whoever has just taken the place has the old one's year as well.
      const year = [...(ears[t.of] ?? []), ...(who === t.of ? [] : ears[who] ?? [])], all = events(weigh(who, t.power, year.filter((h, i) => year.findIndex((x) => x.fact === h.fact) === i), t.pictures, s));
      t.of = who;
      const { people } = s.slices.court, house = (Object.keys(people) as PersonId[]).filter((p) => p !== who && alive(p, s) && homeOf(p, s) === homeOf(who, s)).sort((a, b) => people[a]!.born - people[b]!.born || byId(a, b));
      const sewer = house[0] ?? who, on = { pictures: t.pictures, sewer, leader: byNames.among(people[who]!.people, leader, s) }, tone = toneOf(who, leader, s);
      for (const { f, d } of all.filter((x, i) => x.weight >= (i === 0 ? 0 : WEIGHTY) && i < MOST).sort((a, b) => a.f.at - b.f.at)) {
        // In this house it is they who are "you".
        const marks = [...d.marks.filter((m) => m !== 'you' && m !== 'yours'), ...((d.cast[0] ?? d.named?.[0]) === who ? ['you'] : (d.cast[1] ?? d.named?.[1]) === who ? ['yours'] : [])];
        const said = words.choose({ ...d, marks }, d.cast[0] === leader ? tone : 'flat', f, c, on);
        t.pictures.push({
          at: f.at, shows: d.shows, scrap: c.dice.pick(scrapsOf(d.shows), 'their scrap', f.id), cast: d.cast, sizes: d.cast.map((p) => (p === leader ? { fond: 9, flat: 8, sour: 6 }[tone] : 10)),
          places: f.where ? [f.where] : [], loose: false, sewnBy: sewer, margin: null, behind: behind(f, s), finished: true, said,
        });
      }
    },
  };
}
