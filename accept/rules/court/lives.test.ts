/** Marriage, birth, hunger and age. */
import { describe, expect } from 'vitest';
import type { Fact, Int, Kin, Minute, PersonId, PostId, Queued, Ref } from '@holds/contracts';
import { DAY, goal, holder, KITCHEN, layers, MORL, proof, RADDA, Stage, ULPET, YEAR, YOU, type World } from './stage.ts';

/** Radda and Morl as they have to be for a wedding, or one of them too young for it. */
const couple = (w: World = {}, ages: [Int, Int] = [22, 25]): Stage => new Stage(w).change((s) => {
  for (const [i, id] of [RADDA, MORL].entries()) Object.assign(s.slices.court.people[id]!, { sex: i ? 'm' : 'f', born: s.slices.time.now - ages[i]! * YEAR });
});
const proposal = (g: Stage, by: PersonId = RADDA, to: PersonId = MORL): Stage =>
  g.does(by, 'offer', { to: [to], give: [goal('marries', by, to)], want: [goal('marries', to, by)] }).run(40 * DAY);
const kin = (g: Stage, who: PersonId, of: PersonId): Kin[] => g.court.people[who]!.kin.filter((x) => x.who === of).map((x) => x.as);
const both = (f: Fact, a: PersonId, b: PersonId): boolean => [f.by, ...f.who].includes(a) && [f.by, ...f.who].includes(b);
const last = (g: Stage): Queued => {
  const all = g.s.slices.time.queue.filter((q) => 'due' in q.what && q.what.due.what === 'body.leader');
  expect(all).toHaveLength(1);
  return all[0]!;
};

describe('a marriage', () => {
  // people.md 15: an `offer` or `swear` with the goal `marries`, between adults of 18 or more who can both refuse. contracts, `person.married` becomes kin.
  // Nothing says whether the wedding comes with the yes or some days after it, so there are forty days for it.
  proof('comes about when both want it, is written down for both, and does not come about if one says no', () => {
    const g = proposal(couple()), wed = g.made('person.married');
    expect(g.decided.filter((x) => x.who === MORL).length).toBeGreaterThan(0);
    expect(wed).toHaveLength(1);
    expect(both(wed[0]!, RADDA, MORL)).toBe(true);
    expect([kin(g, RADDA, MORL), kin(g, MORL, RADDA)]).toEqual([['spouse'], ['spouse']]);
    for (const [by, to] of [[RADDA, MORL], [MORL, RADDA]] as const) {
      const g = proposal(couple({ says: (who) => (who === to ? 'refuses' : 'as-you-would') }), by, to);
      expect(g.decided.filter((x) => x.who === to).length, `${by} asks`).toBeGreaterThan(0);
      expect([g.made('person.married'), kin(g, RADDA, MORL), kin(g, MORL, RADDA)], `${by} asks`).toEqual([[], [], []]);
    }
  });
  // people.md 15, adults of 18 or more. This has to hold whoever asks, whoever is asked, by offer and by oath, and whatever they would answer.
  proof('is never that of a child, whoever asks for it', () => {
    for (const ages of [[17, 40], [40, 17], [12, 13], [6, 30]] as [Int, Int][]) for (const verb of ['offer', 'swear'] as const) {
      const g = couple({}, ages), give = [goal('marries', RADDA, MORL)], want = [goal('marries', MORL, RADDA)];
      g.does(RADDA, verb, { to: [MORL], give, want }).does(MORL, verb, { to: [RADDA], give: want, want: give }).does(YOU, 'offer', { to: [MORL, RADDA], give, want }).run(20 * DAY);
      expect(g.made('person.married'), `${ages.join(' and ')}, ${verb}`).toEqual([]);
      expect([kin(g, RADDA, MORL), kin(g, MORL, RADDA)], `${ages.join(' and ')}, ${verb}`).toEqual([[], []]);
      const offered = g.view.can.flatMap((f) => [...(f.goals?.give ?? []), ...(f.goals?.want ?? [])]).filter((x) => x.that === 'marries').flatMap((x) => [x.who, x.what]);
      expect(offered.filter((x) => typeof x === 'string' && (g.court.people[x as PersonId]?.born ?? -YEAR * 99) > g.now - 18 * YEAR), ages.join(' and ')).toEqual([]);
    }
  });
});

describe('the years', () => {
  // PLAN.md, card 14: births, kin, ageing. people.md 15: a child has a code of its own from birth. How many are born and die stands nowhere, so one in four towns is enough.
  proof('bring children to a young couple, with a code and with both as their parents, and take somebody away in ten years', () => {
    const born: { g: Stage; id: PersonId; at: Minute }[] = [];
    let died = 0;
    for (const seed of [1, 2, 3, 4]) {
      const g = proposal(couple({ seed })).until(10 * YEAR);
      died += g.made('person.died').length;
      for (const f of g.made('person.born')) for (const id of f.who) if (kin(g, id, RADDA).length > 0 && id !== MORL) born.push({ g, id, at: f.at });
    }
    expect([born.length > 0, died > 0], `${born.length} births and ${died} deaths`).toEqual([true, true]);
    for (const { g, id, at } of born) {
      const p = g.court.people[id]!;
      expect(p.born).toBe(at);
      expect([layers(p.code!).type, [...layers(p.code!).letters].sort().join('')], p.code!).toEqual([expect.stringMatching(/^[A-Z]{3}$/), 'CDHN']);
      for (const parent of [RADDA, MORL]) expect([kin(g, id, parent), kin(g, parent, id)].flat().sort(), `${id} and ${parent}`).toEqual(['child', 'parent']);
    }
  }, 60_000);

  // time-and-trouble.md 2, "The end": a due `body.leader` between year 12 and year 24, from the dice key `end`. Nobody is told of it.
  proof('of your rule are twelve to twenty-four, others in other worlds, nothing on your screen says how many, and then it is over', () => {
    const ends = Array.from({ length: 24 }, (_, i) => {
      const [g, twin] = [1, 2].map(() => new Stage({ seed: i + 1, from: DAY })) as [Stage, Stage];
      return { at: last(g).at, view: JSON.stringify(g.view), again: last(twin).at };
    });
    for (const { at, view, again } of ends) {
      expect(at / YEAR).toBeGreaterThanOrEqual(11);
      expect(at / YEAR).toBeLessThanOrEqual(24);
      expect(again).toBe(at);
      expect(view).not.toContain(String(at));
    }
    const years = ends.map((x) => Math.floor(x.at / YEAR));
    expect(new Set(years).size).toBeGreaterThanOrEqual(6);
    expect([Math.min(...years) < 16, Math.max(...years) > 19]).toEqual([true, true]);

    // And on that day it is over. The day is brought nearer here.
    const g = new Stage(), at = g.now + 3 * DAY;
    g.change((s) => {
      const { queue } = s.slices.time, i = queue.findIndex((q) => 'due' in q.what && q.what.due.what === 'body.leader'), [q] = queue.splice(i, 1);
      if (q && 'due' in q.what) { q.at = q.what.due.at = at; const n = queue.findIndex((x) => x.at > at); queue.splice(n < 0 ? queue.length : n, 0, q); }
    });
    g.until(at - 1);
    expect(g.court.people[YOU]!.dead).toBeNull();
    g.until(at);
    expect(g.court.people[YOU]!.dead).toBe(at);
    expect(g.made('person.died', (f) => f.who.includes(YOU))).toMatchObject([{ at }]);
  }, 60_000);

  // time-and-trouble.md 2, "The end": from year 12 `can` offers `appoint` for your own post. The calendar is moved on here, because ten years of nothing prove nothing.
  // How that post is called is not said. So it is whatever you can give away then and never could before, and nobody else has it.
  proof('let you give your own place to somebody from the twelfth on, and not before', () => {
    const yours = (g: Stage, x: Ref): boolean => { const p = g.court.posts[x as PostId]; return !p || p.who === YOU; };
    const own = (g: Stage): Ref[] => g.view.can.filter((f) => f.verb === 'appoint' && !f.blocked && f.to.length > 0).flatMap((f) => f.about.filter((x) => yours(g, x)));
    const later = (years: Int): Stage => new Stage().change((s) => {
      const t = s.slices.time, by = years * YEAR;
      t.now += by; t.evening += by;
      for (const q of t.queue) { q.at += by; q.began += by; if ('due' in q.what) q.what.due.at += by; }
      for (const p of Object.values(s.slices.court.people)) p.born += by;
    });
    const early = [0, 5, 10].map((years) => own(later(years)));
    expect(own(later(13)).filter((x) => !early.flat().includes(x)).length).toBeGreaterThan(0);
  });
});

describe('hunger', () => {
  // land-and-rivals.md 4, "Hunger", and contracts, `starved`: Land names two grown people, and Court makes their deaths.
  // contracts, `FactBase.cause`: empty only for a few kinds of thing, and this is none of them.
  proof('kills whom Land has named, and nobody else, and what killed them can be looked up', () => {
    const g = new Stage(), named = [holder(KITCHEN), MORL], f = g.happens('starved', { where: KITCHEN, who: named, data: { households: 9 }, seenBy: named });
    g.run(10 * DAY);
    const dead = g.made('person.died', (x) => x.data.of === 'hunger');
    expect(dead.flatMap((x) => x.who).sort()).toEqual([...named].sort());
    for (const x of dead) expect(x.cause).toContain(f.id);
    expect([...named, RADDA, ULPET].map((x) => g.court.people[x]!.dead !== null)).toEqual([true, true, false, false]);
  });
});

describe('what the years do to somebody', () => {
  // people.md 10, "What years do to a code": Mind makes the fact, which nobody sees, and Court stores the code.
  proof('changes how they are, and nobody hears a word of it', () => {
    const g = new Stage(), old = g.court.people[RADDA]!.code!, code = old.replace(/-([DCNH])([DCNH])/, '-$2$1');
    expect(code).not.toBe(old);
    const f = g.happens('person.changed', { who: [RADDA], data: { code } });
    expect(g.court.people[RADDA]!.code).toBe(code);
    g.run(30 * DAY);
    expect(g.court.people[RADDA]!.code).toBe(code);
    expect(g.told.filter((x) => x.news.fact === f.id)).toEqual([]);
    expect(Object.values(g.court.heard).flat().filter((h) => h.fact === f.id)).toEqual([]);
  });
});
