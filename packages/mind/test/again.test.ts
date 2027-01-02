/** What four more outsiders found when they read a change before it went in, one test for each fault that could come back. */
import { describe, expect, it } from 'vitest';
import type { Code, Fact, PersonId, PlaceId, Sentence } from '@holds/contracts';
import { begins } from '../src/between/silence.ts';
import { makeCard } from '../src/person/card.ts';
import { AIM, charge } from '../src/person/charge.ts';
import { blind, decide } from '../src/person/decide.ts';
import { inHand, jobOf } from '../src/person/fill.ts';
import { couldGive } from '../src/person/goals.ts';
import { own, picks, unasked } from '../src/person/own.ts';
import { bearing } from '../src/person/show.ts';
import { skillOf } from '../src/person/skill.ts';
import { carriesOn } from '../src/past.ts';
import { fnAt } from '../src/shs/rules.ts';
import { T } from '../src/shs/table.ts';
import { DAY, dice, goal, say, World, YOU } from './world.ts';

const ANN: PersonId = 'p:ann', BEN: PersonId = 'p:ben', TYPES = Object.keys(T.goals) as (keyof typeof T.goals)[];
function land(code: Code = 'LSI-NHDC', life: Parameters<World['person']>[3] = {}): World {
  const w = new World();
  w.now = 400 * DAY;
  w.place('l:ferry', { holder: YOU, answersTo: 'w:you' });
  w.place('l:mill', { households: 80, answersTo: 'w:you' });
  w.place('l:far', { answersTo: 'w:hills' });
  w.person(ANN, code, { home: 'l:mill' }, life);
  w.person(BEN, 'EII-NHDC', { home: 'l:mill' });
  w.s.slices.rivals.powers['w:you'] = { id: 'w:you', head: YOU, seat: 'l:ferry', council: [], heir: null, under: null } as never;
  Object.assign(w.kit.ask.mind, { charge: (a: Parameters<typeof charge>[0]) => charge(a, w.s), contact: () => 0, hold: () => ({ margin: 0 }) });
  return w;
}
const standsAt = (w: World, who: PersonId, at: PlaceId): void => { w.s.slices.time.bodies[who] = { at, doing: null, paused: null, then: [] }; };
const eyeOf = (aim: Sentence['aim']): typeof TYPES => TYPES.filter((t) => fnAt(t, 8) === AIM[aim][0][0]);

describe('a glad yes', () => {
  it('is never given to oneself', () => {
    const w = land(`${eyeOf('guard')[0]!}-NHDC` as Code), told = { say: say('guard', 'l:far') };
    expect(blind(w.kit, ANN, w.act('order', [ANN], told), w.s)).not.toBeNull();
    expect(blind(w.kit, ANN, w.act('order', [ANN], { ...told, by: ANN }), w.s)).toBeNull();
  });
  it('is not what somebody gives who does the work in full', () => {
    let fully = 0;
    for (const mine of TYPES) for (const theirs of TYPES) for (const aim of ['guard', 'feed', 'open', 'collect', 'count', 'find-out', 'build', 'win-over'] as const) {
      const w = land(`${mine}-NHDC` as Code), order = w.act('order', [ANN], { by: BEN, at: 'l:mill', say: say(aim, 'l:far') });
      w.person(BEN, `${theirs}-NHDC` as Code, { home: 'l:mill' });
      if (!carriesOn(ANN, BEN, order, w.s) || !blind(w.kit, ANN, order, w.s)) continue;
      fully++;
      expect([mine, theirs, aim, decide(w.kit, ANN, order, w.s).does]).toEqual([mine, theirs, aim, 'own-way']);
    }
    expect(fully).toBeGreaterThan(5);
  });
  it('is not seen in somebody who refuses', () => {
    const w = land(`${eyeOf('guard')[0]!}-NHDC` as Code), hurt = w.fact('said', { claims: null });
    w.s.slices.court.people[ANN]!.courage = 4;
    const poses = [false, true].map((wound) => {
      const f = w.does('order', [ANN], { say: say('guard', 'l:far') }, 'order.given');
      w.reads(ANN, f);
      w.s.slices.mind.landed[ANN] = { fact: f.id, step: 0, load: 0 };
      if (wound) w.s.slices.mind.stances[ANN]!.forEach((x) => { x.injuries = [{ fact: hurt.id, repairedBy: null }]; });
      return [decide(w.kit, ANN, f.act!, w.s).does, bearing(w.kit, ANN, 'hall', w.s).pose];
    });
    expect(poses[0]).toEqual(['says-yes-does-little', 'eyes-shut']);
    expect(poses[1]![0]).toBe('refuses');
    expect(poses[1]![1]).not.toBe('eyes-shut');
  });
});

describe('called home', () => {
  it('nobody says that it is their work, and nobody asks for silver', () => {
    for (const type of TYPES) for (const wound of [false, true]) {
      const w = land(`${type}-NHDC` as Code);
      w.post('steward', ANN);
      standsAt(w, ANN, 'l:far');
      if (wound) { const f = w.does('see', [ANN]); w.reads(ANN, f); w.s.slices.mind.stances[ANN]!.forEach((x) => { x.injuries = [{ fact: f.id, repairedBy: null }]; }); }
      const d = decide(w.kit, ANN, w.act('order', [ANN], { venue: 'letter', say: say('come-back', 'l:mill') }), w.s);
      expect([type, d.asksFor]).toEqual([type, null]);
      if (d.does === 'usual') expect([type, d.because.some((r) => r.kind === 'habit' && r.weight === 0)]).toEqual([type, false]);
    }
  });
});

describe('a post they were told to hold', () => {
  const held = (): { w: World; order: Fact } => {
    const w = land('LSI-NHDC'), told = say('hold', 'l:far', { at: 'l:far' }), order = w.does('order', [ANN], { say: told }, 'order.given');
    w.fact('order.done', { aim: 'hold' }, { by: ANN, where: 'l:far', act: w.act('go', [], { by: ANN, at: 'l:far', say: told }), cause: [order.id] });
    standsAt(w, ANN, 'l:far');
    w.now += 9 * DAY;
    return { w, order };
  };
  it('is theirs until they leave it, whatever else they do there', () => {
    const { w } = held();
    w.fact('order.done', { aim: 'find-out' }, { by: ANN, where: 'l:far', act: w.act('go', [], { by: ANN, at: 'l:far', say: say('find-out', 'l:far') }) });
    expect([inHand(ANN, w.s), jobOf(ANN, w.s)?.say.aim]).toEqual([true, 'hold']);
    standsAt(w, ANN, 'l:ferry');
    expect([inHand(ANN, w.s), jobOf(ANN, w.s)]).toEqual([false, null]);
  });
  it('is not theirs again when they come by later', () => {
    const { w } = held();
    w.fact('came', { from: 'l:far' }, { by: ANN, where: 'l:mill' });
    w.now += 30 * DAY;
    expect(inHand(ANN, w.s)).toBe(false);
  });
});

describe('work that began with them', () => {
  const feeds = (w: World, by: PersonId, cause: Fact[]): Fact => w.fact('order.done', { aim: 'feed' }, {
    by, where: 'l:mill', cause: cause.map((f) => f.id), seenBy: [ANN, BEN], act: w.act('go', [], { by, at: 'l:mill', say: say('feed', 'l:mill', { means: { stock: { grain: 4 }, bands: [], people: [] } }) }),
  });
  it('is theirs as well when a friend did it for them', () => {
    const w = land('SEI-HNDC');
    w.post('steward', ANN);
    const asked = w.does('ask', [BEN], { by: ANN, say: say('feed', 'l:mill') }, 'asked'), done = feeds(w, BEN, [asked]);
    done.seenBy = [ANN, BEN];
    expect(begins(ANN, done, YOU, w.s)).toMatchObject({ because: 'self' });
  });
  it('is nobody’s secret when it was ordered, wherever the order is written down', () => {
    const w = land('SEI-HNDC');
    w.post('steward', ANN);
    const order = w.does('order', [ANN], { say: say('feed', 'l:mill') }, 'order.given'), done = feeds(w, ANN, [order]);
    expect([unasked(done, ANN, w.s), begins(ANN, done, YOU, w.s)]).toEqual([false, null]);
  });
});

describe('what weighs on them', () => {
  it('is the heaviest of one sitting and not the last', () => {
    let named = 0;
    for (const type of TYPES) {
      const w = land(`${type}-CDNH` as Code);
      w.s.slices.land.roads.push({ id: 'r:one', a: 'l:mill', b: 'l:far', days: { summer: 1 } } as never);
      standsAt(w, ANN, 'l:mill');
      const hard = w.does('judge', [ANN], { at: 'l:mill', want: [goal('loses', ANN, 's:silver')] }, 'judged');
      const { load } = w.reads(ANN, hard).inner;
      w.now += 30;
      const kind = w.does('see', [ANN], { at: 'l:mill', venue: 'table' });
      w.s.slices.mind.landed[ANN] = { fact: kind.id, step: 1, load };
      w.s.slices.mind.inner[ANN]!.load = 5;
      w.now += 3 * DAY;
      const cause = own(w.kit, ANN, w.s)?.does.cause ?? [];
      expect([type, cause.includes(kind.id)]).toEqual([type, false]);
      if (cause.includes(hard.id)) named++;
    }
    expect(named).toBeGreaterThan(0);
  });
});

describe('somebody they pick a quarrel with', () => {
  it('is not the one they have just fallen out with', () => {
    const w = land('SLE-DCNH', { watches: [BEN] });
    w.s.slices.mind.inner[ANN] = { load: 5, started: 0, fuel: 1, sore: 0, mood: null, eased: 0 };
    w.s.slices.mind.pairs['p:ann|p:ben'] = { since: 0, hardship: null, flipsAt: 99, parts: 0 };
    w.kit.ask.mind.contact = () => -6;
    w.post('steward', ANN, 'l:mill');
    w.s.slices.court.posts[w.post('scribe', BEN, 'l:mill')]!.job = 'steward';
    for (const who of [ANN, BEN]) standsAt(w, who, 'l:mill');
    expect(picks(w.kit, ANN, w.s)).toBe(BEN);
    expect(picks(w.kit, ANN, w.s, (x) => x === BEN)).toBeNull();
  });
});

describe('a ruler', () => {
  const ruler = (seed: number, happened?: (w: World) => void): { w: World; card: ReturnType<typeof makeCard> } => {
    const w = land();
    w.place('l:hill', { households: 520, stock: { grain: 1560, silver: 260, hands: 520 }, answersTo: 'w:hills', holder: 'p:head' });
    w.person('p:head', `${TYPES[seed % TYPES.length]!}-DCNH` as Code, { home: 'l:hill' });
    w.s.slices.rivals.powers['w:hills'] = { id: 'w:hills', head: 'p:head', seat: 'l:hill', council: [], heir: null, under: null } as never;
    w.s.slices.land.places['l:ferry']!.stock.silver = 260;
    happened?.(w);
    w.now += 20 * DAY;
    return { w, card: makeCard(w.s.slices.court.people['p:head']!, w.s, dice(seed), 'again') };
  };
  const SEEDS = Array.from({ length: 120 }, (_, i) => i);
  it('asks for no more silver than another ruler has in one store', () => {
    for (const i of SEEDS) {
      const { w, card } = ruler(i);
      for (const g of [card.want, card.settlesFor]) if (g.what === 's:silver') expect([g.n, couldGive(YOU, g, w.s)]).toEqual([65, true]);
    }
  });
  it('wishes for peace after a raid, and not after hard words in the hall', () => {
    const wishes = (happened?: (w: World) => void): number => SEEDS.filter((i) => { const { card } = ruler(i, happened); return [card.want, card.settlesFor].some((g) => g.that === 'holds' && g.who === 'l:hill' && g.what === null); }).length;
    expect(wishes()).toBe(0);
    expect(wishes((w) => { w.does('judge', [BEN], { at: 'l:hill', before: ['p:head'], want: [goal('loses', BEN, 's:silver')] }, 'judged'); })).toBe(0);
    expect(wishes((w) => { w.fact('raid.done', { of: 'w:you', took: { grain: 40 } }, { where: 'l:hill', by: BEN }); })).toBeGreaterThan(0);
  });
});

describe('what nobody has dealt', () => {
  it('they can do as well as anybody', () => {
    const w = land();
    expect(skillOf(ANN, 'build', w.s)).toBe(2);
    w.s.slices.court.people[ANN]!.skill.build = 0;
    expect(skillOf(ANN, 'build', w.s)).toBe(0);
  });
});

describe('how a store stands', () => {
  it('they do not go and count in the land of somebody else', () => {
    let counts = 0;
    for (const type of TYPES) for (const at of ['l:far', 'l:mill'] as const) {
      const w = land(`${type}-NHDC` as Code, { fear: goal('dies', BEN) });
      for (const who of [ANN, YOU]) standsAt(w, who, 'l:mill');
      w.fact('person.died', { of: 'illness' }, { by: null, who: ['p:other'], where: at, seenBy: [ANN] });
      w.s.slices.mind.cards[ANN]!.fear = goal('dies', 'p:other');
      const did = own(w.kit, ANN, w.s)?.does;
      if (did?.say?.aim !== 'count') continue;
      counts++;
      expect([type, did.about]).toEqual([type, 'l:mill/store']);
    }
    expect(counts).toBeGreaterThan(0);
  });
});
