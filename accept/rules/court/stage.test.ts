/** The stage itself. The stand-in plays Court here, whatever the package holds, so these tests say nothing about Court. */
import { describe, expect, it } from 'vitest';
import type { FactId, Int, Make, PersonId, PlaceId, Venue } from '@holds/contracts';
import { ACRE, day, DAY, FORD, GUESTS, goal, holder, HOME, KITCHEN, layers, MORL, postAt, RADDA, sentence, Stage, STAIRS, standIn, ULPET, VARIED, YOU, type World } from './stage.ts';
import { changed, known, onScreen, pointsTo, sources, tooSoon, unheardOf } from './walk.ts';

const court = standIn('court');
const on = (w: World = {}): Stage => new Stage({ court, ...w });

describe('the stage', () => {
  it('begins on the morning of day 8 with three guests, and nobody else has come', () => {
    const g = on();
    expect(g.now).toBe(day(8));
    for (const id of GUESTS) expect(g.court.people[id]).toMatchObject({ home: HOME, dead: null, kin: [], born: -30 * 360 * DAY });
    expect(g.made('came')).toEqual([]);
    expect(Object.values(g.s.slices.land.places).map((p) => p.holder).sort()).toEqual([ACRE, KITCHEN, 'l:long-marsh', FORD, STAIRS, HOME].map((x) => holder(x as typeof HOME)).sort());
    expect([ACRE, FORD, STAIRS].map((x) => g.minutes(HOME, x))).toEqual([480, 960, 1440]);
  });

  it('lets anybody begin an act, and anything happen, in the minute a test names', () => {
    const g = on(), at = g.now;
    g.does(RADDA, 'tell', { to: [MORL], claims: goal('dies', holder(STAIRS)) }).run(1);
    expect(g.made('said')).toMatchObject([{ by: RADDA, at, who: [MORL], data: { claims: { that: 'dies' } } }]);
    g.does(ULPET, 'go', { at: ACRE }, at + 60).run(60 + 480);
    expect(g.made('came').map((f) => [f.by, f.where, f.at])).toEqual([[ULPET, ACRE, at + 540]]);
    const f = g.happens('fire', { where: ACRE, seenBy: [ULPET], data: null });
    expect([f.kind, f.where, g.news(ULPET, f.id)[0]?.now]).toEqual(['fire', ACRE, f.at]);
    expect(g.knows(MORL, f.id)).toBe(false);
  });

  it('keeps an order in the calendar, however it is written in', () => {
    const g = on();
    for (const n of [30, 10, 20, 10]) g.does(RADDA, 'tell', { to: [MORL], claims: goal('dies', RADDA, null, { n }) }, g.now + n);
    const { queue } = g.s.slices.time;
    expect(queue.map((q) => q.at)).toEqual(queue.map((q) => q.at).sort((a, b) => a - b));
    g.run(40);
    expect(g.made('said').map((f) => f.data.claims?.n)).toEqual([10, 10, 20, 30]);
  });

  it('answers as a test wants, and remembers who was asked', () => {
    const g = on({ says: (who) => (who === RADDA ? 'refuses' : 'usual') });
    g.does(ULPET, 'ask', { to: [RADDA], about: ACRE }).does(ULPET, 'ask', { to: [MORL], about: ACRE }).run(30);
    expect(g.made('answered').map((f) => [f.by, f.data.does]).sort()).toEqual([[MORL, 'usual'], [RADDA, 'refuses']]);
    expect(g.decided.map((x) => x.who).sort()).toEqual([MORL, RADDA]);
    // Each of them had read the question before they were asked for an answer.
    for (const x of g.decided) expect(x.read).toBeGreaterThan(g.told.findIndex((t) => t.who === x.who && g.s.facts[t.news.fact]?.act?.verb === 'ask'));
  });

  it('has somebody keep back what Mind says is kept back, by how they are asked', () => {
    const g = on(), f = g.happens('fire', { where: ACRE, seenBy: [RADDA], data: null });
    g.change((s) => { s.slices.mind.silences[RADDA] = [{ fact: f.id, about: MORL, rung: 2, because: 'self' }]; });
    const kept = (by: PersonId, about: PlaceId, venue: Venue, ...before: PersonId[]): FactId | null =>
      g.ask.mind.decide(RADDA, { by, verb: 'ask', to: [RADDA], venue, at: HOME, before, about, say: null, give: [], want: [], until: null }, g.s).hides?.fact ?? null;
    expect([kept(MORL, ACRE, 'table'), kept(MORL, KITCHEN, 'table'), kept(ULPET, ACRE, 'table')]).toEqual([null, null, null]);
    expect([kept(MORL, ACRE, 'table', ULPET), kept(MORL, ACRE, 'letter')]).toEqual([f.id, f.id]);
  });

  it('writes a letter through the forms and brings back the minute', () => {
    const g = on(), at = g.write(holder(ACRE));
    expect(g.now).toBe(at);
    expect(g.view.riders).toEqual({ free: 3, back: [at + 960] });
    expect(() => g.write('p:nobody')).toThrow('lets you write to p:nobody');
    expect(() => g.do('swear', 'p:nobody', 'hall')).toThrow('lets you "swear"');
  });

  it('makes a new State of every change, and leaves the old one alone', () => {
    const g = on(), old = g.s;
    g.change((s) => { s.slices.court.posts['j:judge@l:thin-acre'] = postAt('judge', ACRE, holder(ACRE)); });
    expect(g.post('judge').who).toBe(holder(ACRE));
    expect(Object.keys(old.slices.court.posts)).not.toContain('j:judge@l:thin-acre');
    expect(() => g.post('beekeeper')).toThrow('no post "beekeeper"');
  });

  it('can keep the door shut', () => {
    const [shut, open] = [true, false].map((silent) => {
      const g = on({ silent });
      g.does(holder(ACRE), 'tell', { at: ACRE, venue: 'letter', to: [YOU], claims: goal('dies', holder(STAIRS)) }).run(DAY);
      const { id } = g.made('said')[0]!;
      return [g.knows(g.court.doorkeeper!, id), g.knows(YOU, id)];
    });
    expect([shut, open]).toEqual([[true, false], [true, true]]);
  });

  it('has people who differ where a test needs them', () => {
    const g = on({ mind: VARIED }), codes = Object.values(g.court.people).flatMap((p) => p.code ?? []);
    expect(new Set(codes).size).toBeGreaterThan(8);
    const first = VARIED.drawCircle!(diceOf(g), 10, []).map((x) => layers(x));
    expect(new Set(first.slice(0, 4).map((x) => x.letters[0])).size).toBe(4);
    expect(new Set(first.map((x) => x.type + x.letters[0])).size).toBe(10);
  });
});
const diceOf = (g: Stage) => ({
  pick: <T>(from: readonly T[], ...key: string[]): T => from[(key.join('').length * 7 + Number(key.at(-1)) * 31 + g.seed) % from.length]!, chance: () => false, int: (low: Int) => low,
});

/** A walk that finds nothing where something is wrong would find nothing in ours either. */
describe('the walks', () => {
  /** The stand-in, but whoever hears it has also heard something nobody could have told them. */
  const gossip = (spoil: (f: { id: `f:${string}`; at: number }) => object): Make<'court'> => (kit) => {
    const made = court(kit), { hear } = made.system;
    made.system.hear = (f, c) => {
      const o = hear.call(made.system, f, c);
      if (f.kind === 'fire') o.told = [...(o.told ?? []), { who: ULPET, news: { fact: f.id, as: f.data, from: MORL, at: f.at, how: 'told', ...spoil(f) } }];
      return o;
    };
    return made;
  };
  const burn = (make: Make<'court'>, more: { where?: typeof HOME; by?: typeof MORL } = {}): Stage => {
    const g = new Stage({ court: make });
    g.happens('fire', { where: HOME, seenBy: [RADDA], data: null, ...more });
    return g;
  };

  it('find nothing where nothing is wrong', () => {
    const g = burn(court);
    g.does(RADDA, 'tell', { to: [MORL], about: g.made('fire')[0]!.id }).run(5);
    expect([sources(g), unheardOf(g), tooSoon(g), changed(g).saw, changed(g).fromNobody].flat()).toEqual([]);
    expect(onScreen(g.view, g.now, known(g))).toEqual([]);
  });
  it('find a source that knew nothing, and take whoever did it for one who knows', () => {
    expect(sources(burn(gossip(() => ({}))))).toHaveLength(1);
    expect(sources(burn(gossip(() => ({ from: RADDA }))))).toEqual([]);
    expect(sources(burn(gossip(() => ({ from: null }))))).toEqual([]);
    expect(sources(burn(gossip(() => ({ from: MORL })), { by: MORL }))).toEqual([]);
  });
  it('find somebody who brings up what they never heard', () => {
    const g = burn(court), id = g.made('fire')[0]!.id;
    g.does(MORL, 'tell', { to: [ULPET], about: id }).run(5);
    expect(unheardOf(g)).toHaveLength(1);
    g.does(MORL, 'order', { to: [ULPET], say: sentence('hold', { why: id }) }).run(600);
    expect(unheardOf(g)).toHaveLength(2 + g.made('answered').length);
  });
  it('find news that was faster than a horse', () => {
    expect(tooSoon(burn(gossip(() => ({ from: RADDA })), { where: ACRE }))).toEqual([]);
    const far: Make<'court'> = gossip(() => ({ from: RADDA })), g = new Stage({ court: far });
    g.does(RADDA, 'go', { at: STAIRS }).run(3 * DAY);
    g.happens('fire', { where: STAIRS, seenBy: [RADDA], data: null });
    expect(tooSoon(g)).toHaveLength(1);
  });
  it('find what somebody has otherwise than it was', () => {
    const wrong = burn(gossip(() => ({ as: { line: 'fire.none' }, from: null })));
    expect(changed(wrong)).toMatchObject({ saw: [], differs: [{ who: ULPET }], fromNobody: [expect.stringContaining(ULPET)] });
    expect(changed(burn(gossip(() => ({ as: { line: 'fire.none' }, how: 'saw' })))).saw).toHaveLength(1);
  });
  it('find on the screen what you have not heard', () => {
    const g = burn(court), id = g.made('fire')[0]!.id, v = g.view, form = v.can.find((f) => f.verb === 'tell')!;
    expect(pointsTo([{ about: [id, HOME] }])).toEqual([id]);
    expect(onScreen({ ...v, can: [{ ...form, about: [id] }] }, g.now, known(g))).toHaveLength(1);
    const heard = { ...v, people: [{ ...v.people[0]!, heard: [{ who: MORL, text: '', key: '', fact: id }] }] };
    expect(onScreen(heard, g.now, known(g))).toHaveLength(2);
  });
  it('look on while a robot plays', async () => {
    const g = on({ busy: true }), start = g.now, seen: number[] = [];
    await g.wander(8, (v, before) => seen.push(v.now - before));
    expect(g.now).toBeGreaterThanOrEqual(start + 7 * DAY);
    expect(new Set(seen)).toEqual(new Set([0]));
    expect(g.told.length).toBeGreaterThan(20);
  });
});
