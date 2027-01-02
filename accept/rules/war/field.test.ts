/** How a battle comes about, how it is refused, what is seen of it, and what is left when it is over. */
import { describe, expect } from 'vitest';
import type { Fact, FactKind, FactOf } from '@holds/contracts';
import {
  battle, BIG, by, DAY, type Does, does, drawn, fieldOf, fight, FORD, HEAD, HOME, type Host, isDay, type Lines, made, marches, morning, origin, OUR_CAPTAINS, OURS, partOf, PARTS_OF_A_LINE,
  proof, Reign, sentence, THEIRS, townOf, type Troop, YOU,
} from './stage.ts';

const sofar = <K extends FactKind>(r: Reign, ...kinds: K[]): FactOf<K>[] =>
  made(Object.values(r.s.facts) as Fact[], ...kinds).sort((a, b) => a.at - b.at || Number(a.id.slice(2)) - Number(b.id.slice(2)));
const equal = (men: number, nerve: number): Lines['ours'] => Object.fromEntries(PARTS_OF_A_LINE.map((x) => [x, { men, nerve }]));

describe('two hosts', () => {
  // War.md 5: both at one place at nightfall, and the field is next morning. An open place shelters nobody.
  proof('that lie at one open place at nightfall fight there on the next morning', () => {
    const r = battle(BIG);
    expect(Math.floor(r.now / DAY)).toBe(5);
    expect([r.war.field?.at, [...r.war.field!.sides].sort()]).toEqual([FORD, [THEIRS, OURS].sort()]);
    does(r, 'stand');
    expect(sofar(r, 'field.breath').filter((f) => f.data.breath === 1).map((f) => f.where)).toEqual([FORD]);
  });

  // War.md 5: the news is made once, for a host and the place it comes near. The clock stops for it, so it has to come before the battle.
  proof('are seen by each other before they fight, and nobody cries wolf twice', () => {
    const r = battle(BIG), seen = sofar(r, 'enemy-in-sight');
    does(r, 'stand');
    expect(seen.filter((f) => f.data.of === OURS && townOf(f.where) === FORD), 'yours, by those who hold the ford').not.toEqual([]);
    for (const f of seen) expect([OURS, THEIRS]).toContain(f.data.of);
    // Whoever is seen between two places is nowhere in particular, and then nobody can say that it was the same place.
    const named = seen.filter((f) => f.where).map((f) => `${f.data.of} at ${f.where}`);
    expect(new Set(named).size, named.join(', ')).toBe(named.length);
    const first = sofar(r, 'field.breath')[0];
    expect(first).toBeDefined();
    expect(seen.every((f) => f.at < first!.at)).toBe(true);
  });

  // War.md 5, refusing: a marching day backwards, `field.refused`, and no battle. Three roads out are free, and there is food for two weeks.
  proof('do not fight if one of them turns back in time, and everybody gets to know that it did', () => {
    const r = marches(BIG);
    r.until(morning(4, 14));
    expect(sofar(r, 'field.breath')).toEqual([]);
    const bands = Object.values(r.war.bands).filter((b) => b.of === OURS && b.at === FORD).map((b) => b.id);
    expect(bands).toHaveLength(4);
    r.do('go', { at: HOME, about: HOME, say: sentence('hold', { about: HOME, means: { bands } }) });
    r.until(morning(6));
    expect(sofar(r, 'field.breath', 'field.won', 'field.lost')).toEqual([]);
    const refused = sofar(r, 'field.refused');
    expect(refused).toHaveLength(1);
    expect(refused[0]!.seenBy).toEqual(expect.arrayContaining([YOU, HEAD]));
  });
});

describe('a battle without you', () => {
  // War.md 9: it runs through the same code. PLAN.md 2.10: whatever decides has a name. War.md 1: the war stands in the causes of all that follows.
  // As many men on either side, and a captain with D first for yours, because such a one goes forward at even numbers and nobody has a reason to turn back.
  proof('goes by the same rules, and somebody can say why it went as it did', () => {
    const even = (host: object, more: Partial<Troop> = {}): Host => Object.fromEntries(Object.keys(host).map((p) => [p, { men: 250, ...more }]));
    const r = marches({ ours: even(BIG.ours, { code: 'SLE-DNHC' }), theirs: even(BIG.theirs) }, {}, false), scenes = new Set<string>();
    for (let day = 3; day <= 6; day++) { r.until(morning(day)); scenes.add(r.view.scene.kind); }
    const lost = sofar(r, 'nerve.lost'), won = sofar(r, 'field.won'), beaten = sofar(r, 'field.lost');
    expect(lost.length).toBeGreaterThan(0);
    for (const f of lost) expect(f.because?.length, `${f.data.part} lost ${f.data.by}`).toBeGreaterThan(0);
    expect(won.length).toBeLessThanOrEqual(1);
    if (won[0]) expect(beaten.map((f) => [f.data.of, f.data.to])).toEqual([[won[0].data.over, won[0].data.of]]);
    else expect(beaten.every((f) => f.data.to === null), 'nobody has beaten anybody').toBe(true);
    for (const f of [...lost, ...won, ...beaten]) expect(origin(r.s, f, 'war.called'), f.kind).not.toBeNull();
    expect([r.war.field, scenes.has('field')]).toEqual([null, false]);
  });
});

describe('what a host brings to the field', () => {
  // War.md 7: every part begins between 2 and 5, and food for three days makes a difference of two. War.md 4: a man eats one man-day a day.
  proof('is worse without bread: whoever has eaten up their sacks begins less sure of themselves', () => {
    const start = (days: number): number[] => {
      const ours = Object.fromEntries(Object.entries(BIG.ours).map(([p, x]) => [p, { ...x, days }])), r = battle({ ours, theirs: BIG.theirs });
      return PARTS_OF_A_LINE.map((x) => partOf(r, OURS, x).nerve);
    };
    const fed = start(20), hungry = start(4);
    for (const n of [...fed, ...hungry]) { expect(n).toBeGreaterThanOrEqual(2); expect(n).toBeLessThanOrEqual(5); }
    fed.forEach((n, i) => expect(hungry[i], PARTS_OF_A_LINE[i]).toBeLessThan(n));
  });
});

describe('what a leader sees', () => {
  // PLAN.md 2.7: you see a third of the field. War.md 10: from the reserve it is the backs of your own. Word that a rider brings is `told`, and old.
  proof('is the part they stand in and the one before it, and from the reserve only their own', () => {
    const r = drawn(battle(BIG), { ours: equal(250, 4), theirs: equal(250, 4) });
    const now = (who = YOU) => (fieldOf(r.k.view(r.s, who))?.see ?? []).filter((x) => x.how === 'saw' && x.asOf === r.now).map((x) => `${x.side} ${x.part}`).sort();
    does(r, 'stand');
    expect(now()).toEqual(['ours middle', 'theirs middle']);
    // War.md 9: his View is no better than yours. Whether anybody draws a View for him at all is left to War.
    for (const x of now(HEAD)) expect(['ours middle', 'theirs middle']).toContain(x);
    does(r, 'ride reserve');
    does(r, 'stand');
    expect(now().filter((x) => x !== 'ours reserve')).toEqual(['ours left', 'ours middle', 'ours right']);
  });
});

describe('the hour after', () => {
  /** As many as came here on either side, but yours are at the end of their nerve, and all of theirs come on. */
  const beaten = (): Reign => drawn(battle(BIG), {
    ours: {
      left: { men: 250, nerve: 1, code: 'LII-NHDC' }, middle: { men: 260, nerve: 1, code: 'LII-NHDC' }, right: { men: 250, nerve: 1, code: 'LII-NHDC' }, reserve: { men: 240, nerve: 3 },
    },
    theirs: { left: { men: 350, nerve: 5, told: 'take' }, middle: { men: 360, nerve: 5, told: 'take' }, right: { men: 350, nerve: 5, told: 'take' }, reserve: { men: 340, nerve: 5 } },
    you: 'reserve',
  });
  const hour = (r: Reign): { breaths: number[]; facts: Fact[] } => {
    const breaths: number[] = [], facts: Fact[] = [];
    for (let f = fieldOf(r.view); f?.phase === 'after' && breaths.length < 9; f = fieldOf(r.view)) { breaths.push(f.breath); facts.push(...r.wait(r.now + 30)); }
    return { breaths, facts };
  };

  // PLAN.md 2.7: three breaths and more to do than fits into them. War.md 12: six places, each an open fact, also for whoever has lost.
  proof('is three breaths long and has six things in it that somebody sees to', () => {
    const r = beaten(), day = fight(r, by());
    expect(day.won).toBe(THEIRS);
    const { breaths, facts } = hour(r), things = new Set([...day.facts, ...facts].map((f) => f.kind).filter((k) => k.startsWith('after.')));
    expect(breaths).toEqual([11, 12, 13]);
    expect(things.size).toBeGreaterThanOrEqual(6);
    expect([isDay(r), fieldOf(r.view), r.war.field]).toEqual([false, null, null]);
  });

  // War.md 12, the count, and the contract at field.won: both numbers are those with which it began, and whoever has not met anybody has lost nobody.
  proof('begins with a true count of who was there', () => {
    const { ends } = fight(beaten(), by()), [won] = made(ends, 'field.won'), [lost] = made(ends, 'field.lost');
    expect([won?.data.men, lost?.data.men]).toEqual([[1400, 1000], [1000, 1400]]);
    expect([won?.data.over, lost?.data.to]).toEqual([OURS, THEIRS]);
    expect(lost!.data.lost).toBeGreaterThan(0);
    expect(lost!.data.lost, 'a tenth and a few in a hundred').toBeLessThan(1000 / 2);
    expect(won!.data.lost).toBeLessThan(1400 / 10);
  });

  // War.md 12, burning a place: the aim `burn` for a captain inside the gate, and Mind settles whether they do it. One fact, an empty place, and no gain for anybody.
  // By the contract at `MindApi.decide` they are asked when they hear the order, and by time-and-trouble.md 3 whoever sets to work has said yes. So you stand in the
  // town and give the order, and nothing is begun in the captain's name. War may ask once more when the torch is lit, and gets the same answer.
  proof('may end in a fire that gives nobody anything, unless the captain will not light it', () => {
    const { middle: CAPTAIN } = OUR_CAPTAINS, told = (says: Does) => {
      const r = new Reign({ says: { [CAPTAIN]: says } });
      r.until(morning(2));
      r.place(FORD, { answersTo: OURS, wall: 0, households: 60 });
      const cause = [r.atWar(YOU, 'take', FORD, [CAPTAIN])], band = r.band(CAPTAIN, { at: FORD, men: 150 });
      const others = () => Object.values(r.s.slices.land.places).filter((p) => p.answersTo === OURS && p.id !== FORD);
      const rich = () => others().map((p) => [p.id, p.households, p.stock.grain + p.larder, p.stock.silver]);
      r.do('go', { at: FORD });
      r.until(morning(5));
      const before = rich(), say = sentence('burn', { about: FORD, means: { stock: {}, bands: [band], people: [] } });
      const facts = [...r.do('order', { to: [CAPTAIN], about: FORD, say, cause }), ...r.days(3)];
      expect(r.asked.filter((x) => x.who === CAPTAIN && x.act.say?.aim === 'burn').map((x) => x.does), 'whoever is to light it was asked').toContain(says);
      expect(made(facts, 'stock.drawn').filter((f) => f.data.to !== null)).toEqual([]);
      expect(rich(), 'every other town of yours').toEqual(before);
      return made(facts, 'place.burned').map((f) => [townOf(f.where), f.data.households]);
    };
    expect(told('as-you-would')).toEqual([[FORD, 60]]);
    expect(told('refuses')).toEqual([]);
  });
});

describe('a prisoner', () => {
  // War.md 11: after 360 days they must let you go. PLAN.md 2.7: whoever is taken plays on from a tent with guards.
  proof('of high standing comes home within a year, and the reign goes on', () => {
    const ours = { ...equal(250, 5), middle: { men: 100, nerve: 1, code: 'LII-NHDC' } } as const, theirs = { ...equal(250, 5), middle: { men: 500, nerve: 5, told: 'take' } } as const;
    const r = drawn(battle(BIG), { ours, theirs });
    for (let i = 0; i < 8 && isDay(r) && !r.war.taken[YOU]; i++) does(r, 'stand');
    r.until(r.now + 180);
    const since = r.war.taken[YOU]?.since;
    expect(since).toBeDefined();
    r.until(since! + 361 * DAY);
    expect(r.war.taken[YOU]).toBeUndefined();
    expect([r.s.slices.court.leader, r.s.slices.court.people[YOU]?.dead, r.view.scene.kind]).toEqual([YOU, null, 'map']);
  });
});
