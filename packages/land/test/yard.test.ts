/** The voice of the seat has had enough, and the ruler is the holder: docs/plan/land-and-rivals.md, section 19. */
import { describe, expect, it } from 'vitest';
import type { Act, Band, Ctx, Due, Fact, FactId, Hold, LandApi, MindApi, NewFact, Outcome, PersonId, Place, PlaceId, PowerId, State, Vow } from '@holds/contracts';
import { ctxOf, emptyState, kitWith, personOf, store, tell } from '../lab/state.ts';
import { make } from '../src/index.ts';
import { bestDoor, yard, yardAt } from '../src/yard.ts';

const YOU: PowerId = 'w:you', GREAT: PowerId = 'w:great', DAY = 1440;
/** A seat with a voice, a judge and a steward, and a guard. `thinks`: the margins of the three. */
function world(guard: number, thinks: Partial<Record<PersonId, number>>, under: PowerId | null = null) {
  const s: State = emptyState(1), seat: PlaceId = 'l:seat';
  const person = (id: PersonId, at: PlaceId): void => { s.slices.court.people[id] = personOf({ id, as: 'household', at, people: 'n:river' }, 0); };
  for (const id of ['p:you', 'p:voice', 'p:judge', 'p:steward', 'p:daughter'] as const) person(id, seat);
  person('p:king', 'l:far');
  s.slices.court.people['p:voice']!.kin = [{ who: 'p:daughter', as: 'child' }];
  s.slices.land.places[seat] = { id: seat, name: seat, people: 'n:river', x: 0, y: 0, kind: 'town', households: 400, larder: 0, stock: { grain: 0, silver: 0, hands: 400 }, wall: 0, gift: null, holder: 'p:you', voice: 'p:voice', answersTo: YOU, works: [] } satisfies Place;
  s.slices.rivals.powers = {
    [YOU]: { id: YOU, name: YOU, head: 'p:you', seat, council: [], heir: null, under, custom: 'custom.eldest' }, [GREAT]: { id: GREAT, name: GREAT, head: 'p:king', seat: 'l:far', council: [], heir: null, under: null, custom: 'custom.eldest' },
  };
  for (const [job, who] of [['judge', 'p:judge'], ['steward', 'p:steward']] as const) s.slices.court.posts[`j:${job}@seat`] = { id: `j:${job}@seat`, job, of: YOU, at: [seat], who, since: 0 } as never;
  if (guard > 0) s.slices.war.bands['b:guard'] = { id: 'b:guard', of: YOU, captain: 'p:c', from: null, men: guard, mounted: false, at: seat, homeBy: null, food: 0, unpaid: 0 };
  const c = ctxOf(s, kitWith({ court: { under: () => ['p:you', 'p:voice'] } as never })), margins: Partial<Record<PersonId, number>> = { 'p:voice': -1, 'p:judge': 1, 'p:steward': 1, ...thinks };
  const out = yard({ at: 10 * DAY, to: 'land', what: 'yard', data: { who: 'p:voice', at: seat, of: YOU, news: null as FactId | null } }, c, kitWith({}), { ties: () => [], doors: () => [] }, (who) => ({ margin: margins[who] ?? 0, because: [{ kind: 'habit', weight: 0, fact: null, fn: null, line: 'x' }] }) as unknown as Hold, () => 'p:daughter');
  const p = s.slices.land.places[seat]!;
  return [out.facts.map((f) => f.kind).join(' '), p.answersTo, p.holder];
}

it('happens in the watch after the next six in the morning', () => {
  expect([yardAt(10 * DAY), yardAt(10 * DAY + 360), yardAt(10 * DAY + 361), yardAt(10 * DAY + 1000)]).toEqual([10 * DAY + 600, 11 * DAY + 600, 11 * DAY + 600, 11 * DAY + 600]);
});
it('comes to nothing if the voice has thought better of it by then', () => { expect(world(0, { 'p:voice': 0 })).toEqual(['', YOU, 'p:you']); });
it('splits the town if as many stand behind the ruler', () => {
  expect(world(0, {})).toEqual(['place.split', YOU, 'p:you']);
  expect(world(30, { 'p:judge': -1 })).toEqual(['place.split', YOU, 'p:you']);
});
it('gives the town to the voice’s house if fewer do, and then it stands alone or under whoever stood above', () => {
  expect(world(29, { 'p:judge': -1, 'p:steward': -1 })).toEqual(['place.left', null, 'p:daughter']);
  expect(world(0, { 'p:judge': -1 }, GREAT)).toEqual(['place.left place.joined', GREAT, 'p:daughter']);
});

/**
 * The same move day by day, with a calendar that does with dues, facts and acts what the kernel does. The seat of a ruler, the ruler above two days on foot away,
 * and two others who could take the seat in, one a day and one three days away.
 */
const SEAT: PlaceId = 'l:seat', NEAR: PowerId = 'w:near', OTHER: PowerId = 'w:other';
function country({ leader = 'p:you' as PersonId, under = GREAT as PowerId | null } = {}) {
  const s: State = emptyState(1), margins: Partial<Record<PersonId, number>> = { 'p:voice': -1 }, toward: Partial<Record<PowerId, number>> = {}, doors: PowerId[] = [NEAR, OTHER];
  const person = (id: PersonId, at: PlaceId, n = 0): void => { s.slices.court.people[id] = personOf({ id, as: 'household', at, people: 'n:river' }, n); };
  const place = (id: PlaceId, holder: PersonId, voice: PersonId, answersTo: PowerId | null): void => {
    for (const who of new Set([holder, voice])) person(who, id);
    s.slices.land.places[id] = { id, name: id, people: 'n:river', x: 0, y: 0, kind: 'town', households: 400, larder: 0, stock: { grain: 0, silver: 0, hands: 400 }, wall: 0, gift: null, holder, voice, answersTo, works: [] };
  };
  place(SEAT, 'p:you', 'p:voice', YOU); place('l:near', 'p:near', 'p:near', NEAR); place('l:far', 'p:king', 'p:king', GREAT); place('l:other', 'p:other', 'p:other', OTHER);
  for (const id of ['p:elder', 'p:judge'] as const) person(id, SEAT);
  const link = (to: PlaceId, days: number) => ({ id: `r:${to.slice(2)}`, a: SEAT, b: to, kind: 'road', days: { summer: days, winter: days } }) as const;
  s.slices.land.roads = [link('l:near', 1), link('l:far', 2), link('l:other', 3)];
  const power = (id: PowerId, head: PersonId, seat: PlaceId, above: PowerId | null = null): void => { s.slices.rivals.powers[id] = { id, name: id, head, seat, council: [], heir: null, under: above, custom: 'custom.eldest' }; };
  power(YOU, 'p:you', SEAT, under); power(NEAR, 'p:near', 'l:near'); power(GREAT, 'p:king', 'l:far'); power(OTHER, 'p:other', 'l:other');
  s.slices.court.leader = leader;
  const because = [{ kind: 'habit', weight: 0, fact: null, fn: null, line: 'x' }];
  const hold = ((who: PersonId, to: PowerId): unknown => ({ who, to, margin: to === YOU ? margins[who] ?? 1 : toward[to] ?? 0, after: 0, because })) as MindApi['hold'];
  const land = {} as LandApi, kit = kitWith({ mind: { hold } as MindApi, land, voice: { text: ({ key }) => key, phrase: () => '' } }), { system, api } = make(kit);
  // Who is a door is counted elsewhere. Here it is whoever the test says.
  Object.assign(land, api);
  Object.assign(api, { doors: () => doors });
  const c: Ctx<'land'> = ctxOf(s, kit), told: Fact[] = [], acts: Act[] = [], { queue } = s.slices.time;
  const take = (o: Outcome<'land'>): void => {
    for (const due of o.dues) queue.push({ at: due.at, lane: 3, began: s.slices.time.now, tie: 0, seq: s.slices.time.seq++, what: { due } });
    acts.push(...o.acts);
    const ids = o.facts.map((_, i) => `f:${s.slices.time.seq + i}` as FactId);
    for (const f of o.facts) { const fact = s.facts[store(s, { ...f, cause: f.cause.map((x) => (typeof x === 'number' ? ids[x]! : x)) } as NewFact)]!; told.push(fact); take(system.hear(fact, c)); }
  };
  const run = (until: number): void => {
    for (;;) {
      queue.sort((a, b) => a.at - b.at || a.seq - b.seq);
      if (!queue[0] || queue[0].at > until) break;
      const { at, what } = queue.shift()!;
      s.slices.time.now = at;
      if ('due' in what) take(system.due(what.due, c));
    }
    s.slices.time.now = until;
  };
  /** The voice has waited long enough. Mind's `after` is over. */
  const turns = (who: PersonId = 'p:voice'): void => take(system.due({ at: s.slices.time.now, to: 'land', what: 'again', data: { who, at: SEAT, of: YOU, news: null } }, c));
  const band = (id: string, of: PowerId, men: number, at: Band['at'] = SEAT): Band => (s.slices.war.bands[`b:${id}`] = { id: `b:${id}`, of, captain: 'p:c', from: null, men, mounted: true, at, homeBy: null, food: 0, unpaid: 0 });
  const word = (by: PersonId, kind: Vow['kind'] = 'promise', state: Vow['state'] = 'open'): void => {
    const act: Act = { by, verb: kind === 'oath' ? 'swear' : kind === 'threat' ? 'threaten' : 'promise', to: ['p:voice'], venue: 'letter', at: SEAT, before: [], about: null, say: null, give: [], want: [], until: null }, id = `v:${by.slice(2)}` as const;
    s.slices.court.vows[id] = { id, kind, by, to: ['p:voice'], words: act, heard: [], due: null, state };
    store(s, { kind: 'vow.made', at: s.slices.time.now, where: SEAT, by, who: ['p:voice'], act, data: { vow: id }, charges: [], cause: [], seenBy: ['p:voice'] });
  };
  /** An offer, by the ruler or by somebody the ruler has sent. */
  const offer = (by: PersonId, at: number, cause: FactId[] = []): void => void store(s, {
    kind: 'asked', at, where: SEAT, by, who: ['p:voice'], act: { by, verb: 'offer', to: ['p:voice'], venue: 'table', at: SEAT, before: [], about: null, say: null, give: [], want: [], until: null }, data: null, charges: [], cause, seenBy: ['p:voice'],
  });
  const seat = (): Place => s.slices.land.places[SEAT]!;
  return { s, c, system, margins, toward, doors, told, acts, run, turns, band, word, offer, seat, kinds: () => told.map((f) => [f.kind, f.at]), pending: () => queue.flatMap((q) => ('due' in q.what && ['morning', 'yard'].includes(q.what.due.what) ? [q.what.due] : [])) as Due[] };
}
/** Six and ten in the morning of a day. */
const six = (day: number): number => day * DAY + 360, ten = (day: number): number => day * DAY + 600;

describe('a voice that can count', () => {
  it('moves on the morning after the guard has ridden away, and nobody hears of it before', () => {
    const w = country(), guard = w.band('guard', YOU, 40);
    w.turns();
    w.run(12 * DAY + 720);
    expect([w.told, w.pending().map((d) => [d.what, d.at])]).toEqual([[], [['morning', six(13)]]]);
    guard.at = { road: [SEAT, 'l:far'], left: 12 * DAY + 720, due: 14 * DAY };
    w.run(ten(13) - 1);
    expect(w.told.map((f) => [f.kind, f.at, f.by, f.who, f.seenBy])).toEqual([['office', six(13), 'p:voice', ['p:you'], ['p:you', 'p:voice']]]);
    w.run(20 * DAY);
    expect(w.kinds()).toEqual([['office', six(13)], ['place.left', ten(13)], ['place.joined', ten(13)]]);
    expect([w.seat().answersTo, w.seat().holder, w.pending()]).toEqual([GREAT, 'p:voice', []]);
  });
  it('does not count a guard that stands in a corner of the town as away', () => {
    const w = country();
    w.band('guard', YOU, 40, 'l:seat/camp');
    w.turns();
    w.run(5 * DAY);
    expect(w.told).toEqual([]);
  });
  it('counts the riders of whoever gave it their word, if they are less than a day away', () => {
    // Thirty of their own against a guard of forty. Halfway along a way of three days a rider needs half a day.
    const moves = (days: Band['at'], word: boolean): string => {
      const w = country();
      w.band('guard', YOU, 40); w.band('riders', OTHER, 11, days);
      if (word) w.word('p:other');
      w.turns();
      w.run(2 * DAY);
      return [...w.told.map((f) => f.kind), w.seat().answersTo].join(' ');
    };
    const halfway: Band['at'] = { road: ['l:other', SEAT], left: -3 * DAY, due: 3 * DAY + 720 };
    expect(moves(halfway, true)).toBe('office place.left place.joined w:other');
    expect(moves(SEAT, true)).toBe('office place.left place.joined w:other');
    // A whole day is too far, and nobody rides for somebody to whom they have promised nothing.
    expect([moves('l:other', true), moves(halfway, false)]).toEqual([YOU, YOU]);
  });
  it('gives up after ninety mornings, and nothing has been told', () => {
    const w = country();
    w.band('guard', YOU, 40);
    w.turns();
    w.run(six(89) - 1);
    expect(w.pending()).toHaveLength(1);
    w.run(six(89));
    expect(w.pending()).toEqual([]);
    delete w.s.slices.war.bands['b:guard'];
    w.run(200 * DAY);
    expect([w.told, w.acts, w.seat().answersTo]).toEqual([[], [], YOU]);
  });
  it('counts the ninety days from the first yes, if there is one in time', () => {
    const until = (yes: number): number => {
      const w = country();
      w.band('guard', YOU, 40);
      w.turns();
      w.run(yes * DAY);
      w.word('p:other');
      let day = yes;
      while (w.pending().length > 0 && day < 400) w.run(++day * DAY);
      return day - yes;
    };
    expect([until(0), until(50), until(80)]).toEqual([90, 90, 90]);
    // A second yes does not begin them again, and a yes that comes after they have given up finds nobody waiting.
    const w = country();
    w.band('guard', YOU, 40);
    w.turns();
    w.run(20 * DAY); w.word('p:other'); w.run(60 * DAY); w.word('p:near'); w.run(six(109) - 1);
    expect(w.pending()).toHaveLength(1);
    w.run(six(109));
    expect([w.pending(), w.told, until(120)]).toEqual([[], [], 0]);
  });
  it('waits once, however often it hears bad news', () => {
    const w = country();
    w.band('guard', YOU, 40);
    for (let day = 0; day < 10; day++) { w.turns(); w.turns(); w.run(day * DAY + 900); }
    expect(w.pending().map((d) => [d.at, (d.data as { since: number }).since])).toEqual([[six(10), 0]]);
  });
  it.each<[string, (w: ReturnType<typeof country>) => void]>([
    ['it has thought better of it', (w) => { w.margins['p:voice'] = 0; }], ['the place answers to somebody else', (w) => { w.seat().answersTo = GREAT; }],
    ['somebody else speaks for the place', (w) => { w.seat().voice = 'p:elder'; }], ['the ruler has died', (w) => { w.seat().holder = null; }],
  ])('lets it be without a word once %s', (_why, change) => {
    const w = country();
    w.band('guard', YOU, 40);
    w.turns();
    w.run(3 * DAY);
    change(w);
    w.run(4 * DAY);
    expect([w.told, w.pending()]).toEqual([[], []]);
  });
  it('is counted again at ten, so whoever comes or goes during the watch still matters', () => {
    const comes = country(), goes = country();
    comes.turns();
    comes.run(six(0));
    comes.band('guard', YOU, 40);
    comes.run(DAY);
    expect(comes.kinds()).toEqual([['office', six(0)], ['place.split', ten(0)]]);
    goes.band('guard', YOU, 40); goes.word('p:near');
    const riders = goes.band('riders', NEAR, 20);
    goes.turns();
    goes.run(six(0));
    riders.at = 'l:other';
    goes.run(DAY);
    expect(goes.kinds()).toEqual([['office', six(0)], ['place.split', ten(0)]]);
  });
  it('comes to nothing if the ruler sets it right during the watch, and then nobody stands there again for a season', () => {
    const w = country();
    w.turns();
    w.run(six(0));
    w.margins['p:voice'] = 1;
    w.run(30 * DAY);
    w.margins['p:voice'] = -1;
    w.turns();
    w.run(40 * DAY);
    expect([w.kinds(), w.seat().answersTo]).toEqual([[['office', six(0)]], YOU]);
    w.run(95 * DAY);
    w.turns();
    w.run(97 * DAY);
    expect(w.seat().answersTo).toBe(GREAT);
  });
});

describe('where the place goes', () => {
  const goes = (set: (w: ReturnType<typeof country>) => void, how: Parameters<typeof country>[0] = {}): PowerId | null => {
    const w = country(how);
    set(w);
    w.turns();
    w.run(DAY);
    expect(w.told[1]).toMatchObject({ kind: 'place.left', data: { from: YOU, to: w.seat().answersTo } });
    return w.seat().answersTo;
  };
  it('is the ruler who gave the voice their word, and the one above only if nobody did', () => {
    expect([goes(() => {}), goes(() => {}, { under: null })]).toEqual([GREAT, null]);
    expect([goes((w) => w.word('p:other')), goes((w) => w.word('p:other', 'oath')), goes((w) => w.word('p:other', 'promise', 'kept'))]).toEqual([OTHER, OTHER, OTHER]);
    // Broken or taken back it is no word any more, and a threat never was one.
    expect([goes((w) => w.word('p:other', 'promise', 'broken')), goes((w) => w.word('p:other', 'oath', 'released')), goes((w) => w.word('p:other', 'threat'))]).toEqual([GREAT, GREAT, GREAT]);
  });
  it('takes an offer for a word for a year, also one that somebody carried for the ruler', () => {
    const sent = (w: ReturnType<typeof country>): FactId => store(w.s, { kind: 'order.given', at: -DAY, where: 'l:other', by: 'p:other', who: ['p:envoy'], act: null, data: null, charges: [], cause: [], seenBy: [] });
    expect([goes((w) => w.offer('p:other', -300 * DAY)), goes((w) => w.offer('p:other', -400 * DAY)), goes((w) => w.offer('p:envoy', -DAY, [sent(w)])), goes((w) => w.offer('p:envoy', -DAY))]).toEqual([OTHER, GREAT, OTHER, GREAT]);
  });
  it('is the one toward whom the voice’s margin is best, if several did', () => {
    const both = (w: ReturnType<typeof country>): void => { w.word('p:near'); w.word('p:other'); };
    expect([goes(both), goes((w) => { both(w); w.toward[OTHER] = 2; })]).toEqual([NEAR, OTHER]);
  });
  it('is nobody who would not take it in, whatever they have promised', () => {
    expect(goes((w) => { w.word('p:other'); w.doors.splice(0, 2, NEAR); })).toBe(GREAT);
  });
  it('is chosen among doors by the same rule as for a place that leaves', () => {
    const toward: Partial<Record<PowerId, number>> = { [NEAR]: -1, [OTHER]: -2 }, kit = kitWith({ mind: { hold: (_who: PersonId, to: PowerId) => ({ margin: toward[to] }) } as unknown as MindApi });
    const best = (who: PersonId | null, ...doors: PowerId[]): PowerId | null => bestDoor(kit, { ties: () => [] }, who, doors, emptyState(1));
    expect([best('p:voice', NEAR, OTHER), best('p:voice', NEAR, OTHER, 'w:own:l:seat'), best(null, OTHER, NEAR), best('p:voice')]).toEqual([NEAR, 'w:own:l:seat', OTHER, null]);
  });
});

describe('a lost morning', () => {
  /** The guard comes back during the watch. */
  const lost = (how: Parameters<typeof country>[0], set: (w: ReturnType<typeof country>) => void = () => {}): ReturnType<typeof country> => {
    const w = country(how);
    set(w);
    w.turns();
    w.run(six(0));
    w.band('guard', YOU, 400);
    w.run(DAY);
    expect(w.kinds()).toEqual([['office', six(0)], ['place.split', ten(0)]]);
    return w;
  };
  it('drives the voice out, to whoever gave it their word', () => {
    const w = lost({}, (x) => { x.word('p:other'); });
    expect(w.acts).toMatchObject([{ by: 'p:voice', verb: 'go', venue: 'road', at: 'l:other', to: [] }]);
    expect([w.seat().voice, w.seat().holder, w.seat().answersTo]).toEqual(['p:elder', 'p:you', YOU]);
    // One who is no door can still hide somebody.
    expect(lost({}, (x) => { x.word('p:other'); x.doors.length = 0; }).acts).toMatchObject([{ at: 'l:other' }]);
  });
  it('sends nobody anywhere if nobody gave their word, but another one speaks for the place', () => {
    const w = lost({});
    expect([w.acts, w.seat().voice]).toEqual([[], 'p:elder']);
  });
  it('finds somebody else to speak for the place also under a ruler who is not the player, first of the voice’s house', () => {
    expect(lost({ leader: 'p:other' }).seat().voice).toBe('p:elder');
    expect(lost({ leader: 'p:other' }, (w) => { w.s.slices.court.people['p:voice']!.kin = [{ who: 'p:judge', as: 'sibling' }]; }).seat().voice).toBe('p:judge');
    // Where nobody else lives the ruler speaks for the place too.
    expect(lost({}, (w) => { for (const id of ['p:elder', 'p:judge'] as const) w.s.slices.court.people[id]!.home = 'l:far'; }).seat().voice).toBe('p:you');
  });
  it('is kept with the place, so that whoever has not heard of it still takes the old voice for the voice', () => {
    const w = lost({}), [office, split] = w.told, voice = (): PersonId | undefined => w.system.see!('p:near', w.c).places?.find((p) => p.id === SEAT)?.voice?.value ?? undefined;
    expect(w.s.slices.land.kept[SEAT]).toEqual([split!.id]);
    tell(w.s, 'p:near', office!.id);
    expect(voice()).toBe('p:voice');
    tell(w.s, 'p:near', split!.id);
    expect(voice()).toBe(undefined);
  });
});
