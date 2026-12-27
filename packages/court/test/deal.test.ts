/** The people of the first evening, over many games. */
import { expect, it } from 'vitest';
import type { Kin, Person, PersonId, Services, State } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { make } from '../src/index.ts';
import { Reign, SEAT, YEAR, YOU } from './play.ts';

let ask: Services | null = null;
// Mind is the real one, because it says what is hard for whom.
const kernel = whole(content, PARTS.filter((x) => x !== 'mind'), { watched: true, instead: { court: (kit) => { ({ ask } = kit); return make!(kit); } } }), deals: State[] = Array.from({ length: 40 }, (_, i) => new Reign(kernel, i + 1).s);
const all = (s: State): Person[] => Object.values(s.slices.court.people), person = (s: State, id: PersonId): Person => s.slices.court.people[id]!;
/** What is wrong with each of these worlds, in words. */
const faults = (look: (s: State, wrong: (what: string) => void) => void): string[] => deals.flatMap((s, i) => { const list: string[] = []; look(s, (what) => list.push(`${i + 1}: ${what}`)); return list; });

it('writes kin down with both of them, and nobody is too young or too old for their children', () => {
  const back: Record<Kin, Kin> = { parent: 'child', child: 'parent', sibling: 'sibling', spouse: 'spouse', foster: 'foster' };
  expect(faults((s, wrong) => {
    for (const p of all(s)) for (const k of p.kin) {
      const other = person(s, k.who);
      if (!other) { wrong(`${p.id} has ${k.who}, who does not exist`); continue; }
      if (!other.kin.some((x) => x.who === p.id && x.as === back[k.as])) wrong(`${k.who} knows nothing of ${p.id}`);
      const years = (other.born - p.born) / YEAR;
      if (k.as === 'child' && (years < 16 || (p.sex === 'f' && years > 46))) wrong(`${p.id} was ${Math.floor(years)} when ${k.who} was born`);
    }
  })).toEqual([]);
});
it('gives nobody the name of somebody else, and the first dozen people no two names that begin alike', () => {
  const first: PersonId[] = [YOU, 'p:steward', 'p:priest', 'p:boatmaster', 'p:doorkeeper', 'p:head-lower', 'p:heir-upper', 'p:heir-lower', 'p:stranger', 'p:healer', 'p:sewer'];
  expect(faults((s, wrong) => {
    const names = all(s).filter((p) => p.dead === null).map((p) => p.name), circle = first.map((id) => person(s, id).name);
    if (new Set(names).size < names.length) wrong('two people have one name');
    if (new Set(circle.map((x) => x[0])).size < circle.length) wrong(`these begin alike: ${circle.join(' ')}`);
  })).toEqual([]);
});
it('leaves two stools and one post in the town empty, and the one in the middle never', () => {
  const empty = new Set<number>(), vacant = new Set<string>();
  expect(faults((s, wrong) => {
    const { seats, posts, doorkeeper } = s.slices.court;
    if (seats.length !== 7 || seats.filter((x) => x === null).length !== 2 || seats[3] !== 'p:steward') wrong(`the stools: ${seats.join(' ')}`);
    seats.forEach((x, i) => { if (x === null) empty.add(i); });
    const free = Object.values(posts).filter((p) => p.of === 'w:you' && p.who === null);
    if (free.length !== 1) wrong(`${free.length} posts are empty`); else vacant.add(free[0]!.job);
    if (!doorkeeper) wrong('nobody keeps the door');
  })).toEqual([]);
  expect(empty.size).toBe(6);
  expect(vacant.size).toBe(3);
});
it('has people who are good at something that is hard for them', () => {
  const share: number[] = [];
  for (const s of deals) {
    const good = Object.values(s.slices.court.posts).filter((p) => { const kind = content.posts.find((x) => x.id === p.job); return kind && p.who && (person(s, p.who).skill[kind.skill] ?? 0) >= 4; });
    const hard = good.filter((p) => ask!.mind.fit(person(s, p.who!), content.posts.find((x) => x.id === p.job)!).loadPerSeason >= 1);
    share.push(good.length === 0 ? 1 : hard.length / good.length);
  }
  expect(Math.min(...share)).toBeGreaterThanOrEqual(1 / 3);
});
it('has a woman of sixty in the house and a child of nine, both without a post, a child from next door, and everybody somebody has asked for', () => {
  expect(faults((s, wrong) => {
    const sewer = person(s, 'p:sewer'), child = person(s, 'p:child'), years = (p: Person): number => Math.floor(-p.born / YEAR), working = new Set(Object.values(s.slices.court.posts).map((p) => p.who));
    if (sewer.sex !== 'f' || years(sewer) < 60 || years(sewer) > 70 || years(child) !== 9 || [sewer, child].some((p) => p.home !== SEAT || working.has(p.id))) wrong('the woman or the child');
    const holders = new Set(Object.values(s.slices.land.places).filter((p) => p.answersTo !== 'w:you').map((p) => p.holder));
    if (!all(s).some((p) => p.home === SEAT && p.kin.some((k) => k.as === 'parent' && holders.has(k.who)))) wrong('no child of a neighbour lives here');
    for (const p of Object.values(s.slices.land.places)) for (const who of [p.holder, p.voice]) if (who && !person(s, who)) wrong(`${who} does not exist`);
    for (const w of Object.values(s.slices.rivals.powers)) for (const who of [w.head, w.heir, ...w.council]) if (who && !person(s, who)) wrong(`${who} does not exist`);
    for (const b of Object.values(s.slices.war.bands)) if (!person(s, b.captain)) wrong(`${b.captain} does not exist`);
  })).toEqual([]);
});
