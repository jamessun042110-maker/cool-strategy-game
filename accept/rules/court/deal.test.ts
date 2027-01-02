/** The deal: who is there on the first evening, where their characters come from, and what was already so before you came. */
import { describe, expect } from 'vitest';
import type { Act, Casting, Charge, Code, FactId, MindApi, NewFact, Outcome, Person, PersonId, Post, PostId, Setting, VowId } from '@holds/contracts';
import { ACRE, content, copy, DAY, FORD, holder, HOME, layers, MARSH, proof, sentence, Stage, STAIRS, VARIED, YEAR, YOU, type World } from './stage.ts';

const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
interface Drawn { who: PersonId; setting: Setting; code: Code }
/** A world on its first evening, and what Court asked of Mind while it was dealt. */
const dealt = (w: World = {}): { g: Stage; drawn: Drawn[]; circle: Code[] } => {
  const drawn: Drawn[] = [], circle: Code[] = [];
  const mind: Partial<MindApi> = {
    drawCode: (who, setting, dice) => { const code = VARIED.drawCode!(who, setting, dice); drawn.push({ who, setting, code }); return code; },
    drawCircle: (dice, n, settings) => { const all = VARIED.drawCircle!(dice, n, settings); circle.push(...all); return all; },
    ...w.mind,
  };
  return { g: new Stage({ from: 0, ...w, mind }), drawn, circle };
};
const type = (code: Code): string => code.slice(0, 3), first = (code: Code): string => layers(code).letters[0]!;

describe('those whom somebody has asked for', () => {
  // contracts, `Casting`: Court makes them, with the id the asker chose. For a council, `job` is the kind of post they hold there, and Court makes the post.
  proof('are there, where they were asked for, with the kin and the posts they were asked for with', () => {
    const more: Casting[] = [
      { id: 'p:clerk', as: 'council', at: STAIRS, people: 'n:river', of: 'w:grey-stairs', job: 'steward' },
      { id: 'p:clerks-son', as: 'household', at: STAIRS, people: 'n:river', of: 'w:grey-stairs', kinOf: { who: 'p:clerk', as: 'child' } },
    ];
    let cast: readonly Casting[] = [];
    const { g } = dealt({ deal: (o) => { o.cast!.push(...more); cast = o.cast!; } });
    expect(cast.length).toBeGreaterThan(more.length);
    for (const x of cast) {
      expect(g.court.people[x.id], x.id).toMatchObject({ id: x.id, people: x.people, dead: null, home: x.at });
      expect(g.s.slices.time.bodies[x.id]?.at, x.id).toBe(x.at);
    }
    expect(Object.values(g.court.posts).filter((p) => p.who === 'p:clerk')).toMatchObject([{ job: 'steward', of: 'w:grey-stairs', at: [STAIRS] }]);
    expect(g.court.people['p:clerks-son']!.kin.map((k) => k.who)).toContain('p:clerk');
    expect(g.court.people['p:clerk']!.kin.map((k) => k.who)).toContain('p:clerks-son');
  });

  // contracts, `Outcome.past`: Court makes the record from the act and the data. Every tie rests on such
  // a fact, and land-and-rivals.md 5 reads ties from what somebody has heard.
  proof('remember what was before you came: an oath, a post and a wedding', () => {
    const base = { charges: [] as Charge[], cause: [] as FactId[], where: FORD }, VOW: VowId = 'v:old', POST: PostId = `j:judge@${FORD}`, head = holder(STAIRS), lord = holder(FORD);
    const act = (verb: Act['verb'], by: PersonId, to: PersonId, more: Partial<Act> = {}): Act =>
      ({ by, verb, to: [to], venue: 'table', at: FORD, before: [], about: null, say: null, give: [], want: [], until: null, ...more });
    const oath = act('swear', lord, head, { give: [{ that: 'stays', who: lord, what: 'w:grey-stairs' }], say: sentence('hold', { at: FORD, by: YEAR }) });
    const post = act('appoint', head, lord, { about: POST });
    const past: NewFact[] = [
      { ...base, kind: 'vow.made', at: -YEAR, by: lord, who: [head], act: oath, seenBy: [lord, head], data: { vow: VOW } },
      { ...base, kind: 'post.given', at: -2 * YEAR, by: head, who: [lord], act: post, seenBy: [lord, head], data: { post: POST, faceToFace: true } },
      { ...base, kind: 'person.married', at: -3 * YEAR, by: null, who: [lord, holder(MARSH)], act: null, seenBy: [lord, holder(MARSH)], data: null },
    ];
    const { g } = dealt({ deal: (o: Outcome<'land'>) => { o.past = [...(o.past ?? []), ...past]; } });
    expect(g.court.vows[VOW]).toMatchObject({ id: VOW, kind: 'oath', by: lord, to: [head], state: 'open', due: YEAR, words: { verb: 'swear', give: oath.give } });
    expect(g.court.posts[POST]).toMatchObject({ job: 'judge', who: lord, of: 'w:grey-stairs', at: [FORD], since: -2 * YEAR, handedOver: -2 * YEAR, givenBy: head } satisfies Partial<Post>);
    for (const [a, b] of [[lord, holder(MARSH)], [holder(MARSH), lord]] as const) expect(g.court.people[a]!.kin).toContainEqual({ who: b, as: 'spouse' });
    for (const f of past) {
      const id = Object.values(g.s.facts).find((x) => x.kind === f.kind && x.at === f.at)!.id;
      for (const who of f.seenBy) expect(g.ask.court.knows(who, id, g.s), `${who}, ${f.kind}`).not.toBeNull();
    }
  });
});

describe('a character', () => {
  // people.md 13 and 20: by where somebody works. A place of the moving peoples counts as `town`, never as `camp`, and whoever heads a power is dealt by `court`.
  proof('comes from where somebody grew into their work, and never from the people they belong to, and you have none', () => {
    const river = content.peoples.find((p) => p.id === 'n:river'), other = content.peoples.find((p) => p.id !== 'n:river' && (!river || p.moves === river.moves))!.id, plain = dealt();
    const changed = dealt({ deal: (o) => { for (const x of o.cast!) x.people = other; for (const p of Object.values(o.mine.places)) p.people = other; } });
    const settings = (d: readonly Drawn[]): Record<string, Setting> => Object.fromEntries(d.map((x) => [x.who, x.setting]));
    const [was, now] = [settings(plain.drawn), settings(changed.drawn)];
    for (const x of [was, now]) expect(Object.keys(x)).toEqual(expect.arrayContaining([ACRE, MARSH, FORD, STAIRS].map(holder)));
    expect(Object.entries(was).filter(([who, setting]) => who in now && now[who] !== setting)).toEqual([]);
    expect(was[holder(STAIRS)]).toBe('court');
    const camp = dealt({ deal: (o) => { o.mine.places[ACRE]!.kind = 'camp'; } });
    expect(settings(camp.drawn)[holder(ACRE)]).toBe('town');
    // contracts, `Person.code`: null only for the player's leader, who has a picture and not a code.
    for (const seed of SEEDS.slice(0, 4)) {
      const { g, drawn, circle } = dealt({ seed }), codes = new Set([...circle, ...drawn.map((x) => x.code)]);
      expect(g.court.people[YOU]!.code).toBeNull();
      expect(Object.values(g.court.people).filter((p) => p.id !== YOU && !codes.has(p.code ?? '')).map((p) => p.id)).toEqual([]);
    }
  });
});

describe('the household you find', () => {
  // time-and-trouble.md 6: four keep their posts and one the door, so five stools are taken and two are free. One of three posts has nobody.
  proof('keeps its posts and the door, with two stools and one post free, and no two of the five are alike', () => {
    for (const seed of SEEDS) {
      const { g } = dealt({ seed }), held = Object.values(g.court.posts).filter((p) => p.of === 'w:you' && p.at.includes(HOME)), seated = g.court.seats.filter((p) => p !== null);
      expect(g.court.seats).toHaveLength(7);
      expect(new Set(seated).size, `seed ${seed}`).toBe(5);
      for (const job of ['steward', 'watch_captain', 'priest', 'factor']) expect(seated, `seed ${seed}, ${job}`).toContain(held.find((p) => p.job === job)?.who);
      expect(seated, `seed ${seed}, the door`).toContain(g.court.doorkeeper);
      expect(held.filter((p) => p.who === null && ['tollmaster', 'works', 'horse_master'].includes(p.job)), `seed ${seed}`).toHaveLength(1);
    }
    // people.md 13, "The first circle": it is drawn together, and nobody in it shares both the type and the first letter with another.
    for (const seed of SEEDS) {
      const { g, circle } = dealt({ seed }), codes = g.court.seats.flatMap((p) => (p ? [g.court.people[p]!.code!] : []));
      expect(codes.filter((x) => !circle.includes(x)), `seed ${seed}`).toEqual([]);
      expect(new Set(codes.map((x) => type(x) + first(x))).size, `seed ${seed}`).toBe(codes.length);
    }
  });
});

describe('what somebody can do', () => {
  const everybody = (seeds: readonly number[]): Person[] => seeds.flatMap((seed) => Object.values(dealt({ seed }).g.court.people).filter((p) => p.id !== YOU && p.born < -18 * YEAR));
  // people.md 13: dealt 0 to 5 with the weights 5, 15, 30, 30, 15, 5, each from a key of its own, blind to the code. Section 22, "Against stereotype".
  // Skill has a little room, because the rule of the next proof lifts that of a holder here and there.
  proof('is dealt by the same dice to everybody, whatever they are like', () => {
    const all = everybody(Array.from({ length: 90 }, (_, i) => i + 1)), mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
    expect(all.length).toBeGreaterThan(900);
    const dealtAs: Record<string, number[]> = { honesty: all.map((p) => p.honesty), courage: all.map((p) => p.courage), skill: all.flatMap((p) => Object.values(p.skill)) };
    for (const [what, list] of Object.entries(dealtAs)) for (const [n, weight] of [5, 15, 30, 30, 15, 5].entries()) {
      const share = (100 * list.filter((x) => x === n).length) / list.length;
      expect(Math.abs(share - weight), `${what} ${n}: ${share.toFixed(1)} in 100`).toBeLessThan(6);
    }
    const looks: [string, (p: Person) => number[]][] = [
      ['honesty', (p) => [p.honesty]], ['courage', (p) => [p.courage]], ['skill', (p) => Object.values(p.skill)], ['sex', (p) => [p.sex === 'f' ? 2 : 0]],
    ];
    for (const [what, of] of looks) for (const letter of ['D', 'C', 'N', 'H']) {
      const theirs = all.filter((p) => first(p.code!) === letter).flatMap(of), others = all.filter((p) => first(p.code!) !== letter).flatMap(of);
      expect(theirs.length, `${what} of ${letter}`).toBeGreaterThan(100);
      expect(Math.abs(mean(theirs) - mean(others)), `${what} of ${letter}`).toBeLessThan(0.4);
    }
  }, 60_000);

  // people.md 13, "Against the grain": of the holders with skill 4 or 5 a third or more pay for their post. Otherwise the next holder's skill is raised, so nobody who pays is left out.
  proof('does not always lie where somebody is at ease', () => {
    const pays = (code: Code | null): number => ([...(code ?? '')].reduce((sum, x) => sum + x.charCodeAt(0), 0) % 2 === 0 ? 2 : 0);
    const fit: MindApi['fit'] = (who) => ({ loadPerSeason: pays(who.code), neglects: 'S', frets: 'T', gap: null, says: 0 });
    let able = 0;
    for (const seed of Array.from({ length: 30 }, (_, i) => i + 1)) {
      const { g } = dealt({ seed, mind: { fit } });
      const held = Object.values(g.court.posts).flatMap((p) => (p.who && p.who !== YOU ? [{ who: g.court.people[p.who]!, skill: content.posts.find((k) => k.id === p.job)!.skill }] : []));
      const good = held.filter((x) => (x.who.skill[x.skill] ?? 0) >= 4), paying = held.filter((x) => pays(x.who.code) >= 1), both = good.filter((x) => paying.includes(x));
      able += good.length;
      expect(3 * both.length >= good.length || both.length === paying.length, `seed ${seed}: ${both.length} of ${good.length} able holders pay`).toBe(true);
    }
    expect(able).toBeGreaterThan(10);
  }, 60_000);
});

describe('what Court knows', () => {
  // PLAN.md 7.2: everything stands in the State. time-and-trouble.md 2: waiting thirty days is waiting ten and then twenty.
  proof('stands in the State: another Court goes on from a copy as if it had been there all along', () => {
    const start = new Stage({ busy: true, seed: 5 }).until(12 * DAY), on = new Stage({ busy: true, seed: 5 });
    on.s = copy(start.s);
    start.until(42 * DAY);
    on.until(22 * DAY).until(42 * DAY);
    expect(on.s.slices.court).toEqual(start.s.slices.court);
    expect(on.s.slices.time.queue).toEqual(start.s.slices.time.queue);
  }, 60_000);
});
