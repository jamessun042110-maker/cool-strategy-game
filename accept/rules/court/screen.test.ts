/** What Court puts before the leader: people as this leader knows them, and nothing of what the leader has not heard. */
import { describe, expect } from 'vitest';
import type { Bearing, MindApi, Venue, View } from '@holds/contracts';
import { ACRE, content, day, FORD, goal, holder, KITCHEN, MARSH, MORL, proof, RADDA, sentence, Stage, STAIRS, YEAR, YOU } from './stage.ts';
import { ITS_VERBS } from './walk.ts';

/**
 * The part of the View that Court fills, without the ids of facts, which differ as soon as more happens in one of two games. `names` is a list nobody sees, so only people count.
 * A vow is shown whole, with how it stands in truth, and next to it stands what you have been told. Only that counts here.
 */
const seen = (v: View): unknown => ({
  me: v.me, table: v.table, people: v.people.map((p) => ({ ...p, heard: p.heard.length })), vows: v.vows.map((x) => ({ ...x, vow: { ...x.vow, state: null } })), riders: v.riders,
  names: Object.entries(v.names).filter(([ref]) => ref.startsWith('p:')),
  can: v.can.filter((f) => (ITS_VERBS as readonly string[]).includes(f.verb)).map(({ verb, venue, at, to, about, blocked }) => ({ verb, venue, at, to, about: about.filter((x) => !x.startsWith('f:')), blocked: !!blocked })),
});

describe('your screen', () => {
  // PLAN.md 2.1, rule 4, and 3.4, choice 3: a screen shows what you have been told, by whom and how long ago, and nothing else.
  proof('looks the same whether or not something has happened that you have not heard of', () => {
    const lord = holder(ACRE), way = 480, letter = { at: ACRE, venue: 'letter', to: [holder(MARSH)] } as const;
    const lands = holder(FORD), given = { at: FORD, venue: 'letter', to: [YOU], give: [goal('comes', lands, STAIRS)], say: sentence('leave', { at: STAIRS, by: day(20) }) } as const;
    /** What happens, how long it takes, and what has happened before in both games. */
    const elsewhere: [string, number, (g: Stage) => unknown, ((g: Stage) => unknown)?][] = [
      ['a death', 1, (g) => g.dies(holder(FORD))],
      ['a wedding', 1, (g) => g.happens('person.married', { where: KITCHEN, who: [lord, holder(KITCHEN)] })],
      ['a journey', 120, (g) => g.does(lord, 'go', { at: MARSH, venue: 'road', say: sentence('leave', { at: MARSH }) })],
      ['a promise', 3 * way, (g) => g.does(lord, 'promise', { ...letter, to: [...letter.to], give: [goal('comes', lord, MARSH)], say: sentence('leave', { at: MARSH, by: day(30) }) })],
      ['somebody else\'s post', 1, (g) => g.happens('post.given', { where: STAIRS, by: holder(STAIRS), who: [holder(FORD)], data: { post: `j:judge@${FORD}`, faceToFace: true } })],
      ['a word to you that is kept', 1440 + 500, (g) => g.does(lands, 'go', { at: STAIRS, venue: 'road', say: sentence('leave', { at: STAIRS }) }),
        (g) => g.does(lands, 'promise', { ...given, to: [...given.to], give: [...given.give] }).until(day(10))],
    ];
    for (const [what, minutes, happens, before] of elsewhere) {
      const [with_, without] = [true, false].map((yes) => { const g = new Stage(); before?.(g); const end = g.now + minutes; if (yes) happens(g); return g.until(end); }) as [Stage, Stage];
      if (before) expect(with_.view.vows.filter((x) => x.vow.by === lands).map((x) => x.state.value), what).toEqual(['open']);
      expect(with_.facts.length, what).toBeGreaterThan(without.facts.length);
      expect(seen(with_.view), what).toEqual(seen(without.view));
    }
  });

  // contracts, `PeopleKind.full`: Court puts the full name into `Face.name` and the short one into `View.names`. `Face.they` and `Face.age` come from the person.
  proof('gives everybody their short name in talk and the full one of their people under their face', () => {
    const wild = (x: string): string => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&'), longer = content.peoples.filter((x) => x.full);
    expect(longer.length).toBeGreaterThan(0);
    for (const kind of [content.peoples.find((x) => !x.full), ...longer]) {
      if (!kind) continue;
      const g = new Stage({ deal: (o) => { for (const x of [...o.cast!, ...Object.values(o.mine.places)]) x.people = kind.id; } }), { people, names } = g.view;
      const mine = people.filter((x) => x.who.people === kind.id), one = (kind.seconds ?? []).map(wild).join('|');
      expect(mine.length, kind.id).toBeGreaterThan(0);
      for (const { who } of people) {
        const p = g.court.people[who.id]!;
        expect(names[who.id], who.id).toBe(p.name);
        expect([who.they, who.age, who.people], who.id).toEqual([p.sex === 'f' ? 'she' : 'he', Math.floor((g.now - p.born) / YEAR), p.people]);
      }
      /** "{second} {name}" with the name in its place, one of the houses or boats of that people, and any parent. */
      const like = (name: string): RegExp =>
        new RegExp(`^${wild(kind.full ?? '{name}').replaceAll('{name}', wild(name)).replaceAll('{second}', `(?:${one})`).replaceAll('{parent}', '\\S.*')}$`);
      // Whose parent nobody knows can only be called by the name alone.
      for (const { who } of mine) if (!(kind.full?.includes('{parent}') && who.name === names[who.id])) expect(who.name, who.id).toMatch(like(names[who.id]!));
    }
  });

  // contracts, `Person.code`: never on a screen during a reign. people.md 22: nothing on a screen names a type.
  proof('never gives away what is written about anybody', async () => {
    const wrong: string[] = [];
    let views = 0;
    for (const seed of [1, 2, 3]) {
      const g = await new Stage({ busy: true, seed }).wander(30, (v, before) => {
        views++;
        const found = JSON.stringify(v).match(/\b[A-Z]{3}-[DCNH]{2,4}\b/)?.[0];
        if (found) wrong.push(`${found} on day ${Math.floor(before / 1440)}, seed ${seed}`);
      });
      expect(Object.values(g.court.people).filter((p) => p.code).length).toBeGreaterThan(5);
    }
    expect(views).toBeGreaterThan(9);
    expect(wrong.slice(0, 5)).toEqual([]);
  }, 60_000);
});

describe('a face', () => {
  // people.md 2 and 14: each distance shows another layer, and Mind says which. contracts, `CourtApi.face`: somebody as `by` sees them there and now.
  proof('is another one in the hall, at the table, on the road and before somebody else', () => {
    const venues: readonly Venue[] = ['hall', 'table', 'road'], poses = ['still', 'slumped', 'laughing'] as const;
    const bearing: MindApi['bearing'] = (who, venue, _s, to): Bearing => ({ pose: poses[venues.indexOf(venue)]!, at: to ?? YOU, tired: who === RADDA ? 2 : 0, hands: null });
    const g = new Stage({ mind: { bearing } });
    for (const [i, venue] of venues.entries()) for (const by of [YOU, MORL])
      expect(g.ask.court.face(RADDA, by, venue, g.s).bearing, `${venue}, before ${by}`).toMatchObject({ pose: poses[i], at: by, tired: 2 });
  });
});
