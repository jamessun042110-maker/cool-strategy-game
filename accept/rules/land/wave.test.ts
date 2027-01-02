/**
 * The loss of Grey Stairs, followed through by the day (docs/plan/land-and-rivals.md, section 8), for a ruler who goes home and for two who ride.
 * Mind weighs the ties with its own numbers, so a red line here can be Mind's or Land's. The line that names the margin says whose.
 */
import { beforeAll, describe, expect } from 'vitest';
import type { PersonId, PlaceId, State } from '@holds/contracts';
import { act, DAY, day, fact, goal, happen, hear, stage, YEAR, YOU } from '@holds/lab/stage';
import { AWAKE, Days, land, proof } from './helper.ts';

const PELL = 'p:pell', SIVRA = 'p:sivra', DORRIM = 'p:dorrim', ANWE = 'p:anwe', TEML = 'p:teml', RUVANE = 'p:ruvane', TOVREL = 'p:tovrel';
const STAIRS: PlaceId = 'l:grey-stairs', KILNS: PlaceId = 'l:nine-kilns', WEIR: PlaceId = 'l:sallow-weir', OXWAIT: PlaceId = 'l:oxwait';
const MILL: PlaceId = 'l:red-mill', MEAD: PlaceId = 'l:high-mead', TARN: PlaceId = 'l:tarn', QUAY: PlaceId = 'l:salt-quay', SHRINE: PlaceId = 'l:sallow-weir/shrine';
const HERS = 'w:ruvane', YOURS = 'w:you';

/** The evening of the lost field, in the sixth month of the third year, a minute before it is lost. */
const NOW = 2 * YEAR + day(165, 18);
function lost(): State {
  const head = { code: 'ESI-CHDN', at: STAIRS, home: MILL } as const;
  const s = stage({
    [PELL]: { code: 'LSI-NHCD', home: KILNS, at: KILNS }, [SIVRA]: { code: 'IEE-CDNH', home: KILNS, at: KILNS },
    [DORRIM]: { code: 'SEE-DCNH', home: WEIR, at: WEIR },
    [ANWE]: { code: 'EII-HNCD', home: WEIR, at: WEIR, card: { protects: SHRINE } },
    [TEML]: { code: 'ILI-NCDH', home: OXWAIT, at: OXWAIT, post: { job: 'judge', at: [OXWAIT], since: NOW - 4 * YEAR - 30 * DAY, handedOver: NOW - 4 * YEAR - 30 * DAY } },
    [RUVANE]: head, [TOVREL]: { code: 'LSE-CDHN', at: STAIRS }, 'p:quay': { home: QUAY, at: QUAY },
    [YOU]: { at: STAIRS },
  }, {
    now: NOW,
    // Nine Kilns is the largest of them, so that Oxwait looks at Nine Kilns and Sallow Weir and at nobody else. The quay is everybody's market.
    places: {
      'l:town': { households: 420, x: 100 }, [STAIRS]: { households: 300, holder: null }, [KILNS]: { households: 620, holder: PELL, voice: SIVRA },
      [WEIR]: { households: 480, holder: DORRIM, voice: ANWE }, [OXWAIT]: { households: 400, holder: TEML, voice: TEML },
      [MILL]: { households: 350, holder: RUVANE, answersTo: HERS }, [MEAD]: { households: 200, answersTo: HERS }, [TARN]: { households: 200, answersTo: HERS },
      [QUAY]: { households: 450, kind: 'harbour', holder: 'p:quay', answersTo: 'w:quay' },
    },
    powers: { [HERS]: { head: RUVANE, seat: MILL }, 'w:quay': { head: 'p:quay', seat: QUAY }, 'w:before': { seat: TARN }, 'w:raiders': { seat: TARN } },
    bands: { 'b:tovrel': { captain: TOVREL, from: null, at: STAIRS, men: 240 }, 'b:hers': { of: HERS, captain: RUVANE, from: MILL, at: STAIRS, men: 120, homeBy: null } },
  });
  const road = (a: PlaceId, b: PlaceId, days: number) => ({ id: `r:${a.slice(2)}-${b.slice(2)}` as const, a, b, kind: 'road' as const, days: { summer: days, winter: days + 1 } });
  s.slices.land.roads = [
    road(STAIRS, KILNS, 3), road(STAIRS, WEIR, 5), road(STAIRS, OXWAIT, 6), road(KILNS, WEIR, 2), road(KILNS, OXWAIT, 4), road(WEIR, OXWAIT, 2),
    road(STAIRS, MILL, 1), road(MILL, MEAD, 3), road(MILL, TARN, 3), road(KILNS, QUAY, 5), road(WEIR, QUAY, 5), road(OXWAIT, QUAY, 5), road('l:town', OXWAIT, 6), road('l:town', WEIR, 6),
  ];
  // She has taken two places in within ten years, and everybody knows it.
  const everybody = [PELL, SIVRA, DORRIM, ANWE, TEML] as PersonId[];
  for (const [at, years] of [[MEAD, 4], [TARN, 2]] as const) {
    const gone = fact(s, 'place.left', { at: NOW - years * YEAR, where: at, seenBy: [RUVANE], data: { from: 'w:before', to: HERS } });
    const came = fact(s, 'place.joined', { at: NOW - years * YEAR, where: at, seenBy: [RUVANE], cause: [gone.id], data: { from: 'w:before', to: HERS } });
    s.slices.land.kept[at] = [gone.id, came.id];
    for (const p of everybody) { hear(s, p, gone, { at: gone.at + 20 * DAY }); hear(s, p, came, { at: came.at + 20 * DAY }); }
  }
  // Your towns followed you for two won fields, far from here, so that nobody owes you their safety for them.
  for (const years of [2, 1]) fact(s, 'field.won', { at: NOW - years * YEAR, where: TARN, by: YOU, who: [YOU, ...everybody], seenBy: [YOU, ...everybody], data: { of: YOURS, over: 'w:raiders', men: [100, 120], lost: 5 } });
  // One burden for each of them: more than custom went out of the place within the year. Dorrim was called out twice besides, and nobody told Anwe.
  for (const [at, heard] of [[KILNS, [PELL, SIVRA]], [WEIR, [DORRIM, ANWE]], [OXWAIT, [TEML]]] as const) {
    fact(s, 'tenth.paid', { at: NOW - 200 * DAY, where: at, seenBy: [...heard], data: { to: YOURS, sacks: 30, due: 20 } });
  }
  for (const days of [300, 90]) fact(s, 'war.called', { at: NOW - days * DAY, where: WEIR, by: YOU, who: [DORRIM], seenBy: [YOU, DORRIM], act: act('call', { to: [DORRIM], venue: 'letter', at: WEIR }) });
  // What holds Sallow Weir: silver for Dorrim's house a year and a half ago, and an oath to Anwe's shrine that is four years old.
  const spoils = act('share', { to: [DORRIM], at: 'l:town', give: [goal('gets', DORRIM, 's:silver', { n: 90 })] });
  fact(s, 'shared', { at: NOW - 540 * DAY, where: WEIR, by: YOU, who: [DORRIM], seenBy: [YOU, DORRIM], act: spoils });
  happen(s, act('swear', { to: [ANWE], at: SHRINE, give: [goal('gets', SHRINE, 's:grain', { n: 40 })] }), { at: NOW - 4 * YEAR, seenBy: [YOU, ANWE], charges: [] });
  return s;
}
/** You lose in person, and Tovrel's band is broken. */
function loses(): Days {
  const d = new Days(lost());
  delete d.s.slices.war.bands['b:tovrel'];
  d.tell('field.lost', { where: STAIRS, by: YOU, who: [YOU, TOVREL], seenBy: [YOU, TOVREL, RUVANE], data: { of: YOURS, to: HERS, men: [140, 120], lost: 40 } });
  return d;
}
/** You ride in, and stand in the market for a watch with whoever lives there. */
function rides(d: Days, to: PlaceId, on: number): void {
  d.until(on);
  const { s } = d, there = Object.values(s.slices.court.people).filter((p) => p.home.startsWith(to)).map((p) => p.id);
  s.slices.time.bodies[YOU]!.at = to;
  d.tell('came', { where: to, by: YOU, seenBy: [YOU, ...there], data: { from: STAIRS } });
  d.tell('waited', { where: to, by: YOU, seenBy: [YOU, ...there], act: act('wait', { at: to }) });
}
function leaves(d: Days, from: PlaceId, on: number): void {
  d.until(on);
  d.tell('set-out', { where: from, by: YOU, seenBy: [YOU, ...Object.values(d.s.slices.court.people).filter((p) => p.home.startsWith(from)).map((p) => p.id)], data: { to: 'l:town', due: d.s.slices.time.now + 2 * DAY } });
  d.s.slices.time.bodies[YOU]!.at = 'l:town';
}

describe('one loss, followed through', () => {
  let home: Days;
  beforeAll(() => { if (AWAKE) home = loses(); });

  proof('before the news every town answers in full', () => {
    const s = lost();
    for (const at of [KILNS, WEIR, OXWAIT] as const) { const m = land().api.margins(at, s); expect([at, m.holder >= 1, m.voice >= 1]).toEqual([at, true, true]); }
  });
  proof('each of them has the ties, the burdens and the door of the example', () => {
    const d = loses().until(7.5), { api } = land(), ties = (p: PersonId) => api.ties(p, YOURS, d.s).map((t) => `${t.kind} ${t.firm}`);
    expect({ dorrim: ties(DORRIM), anwe: ties(ANWE), teml: ties(TEML) }).toEqual({ dorrim: ['need 1'], anwe: ['word 1'], teml: ['office 1'] });
    expect([DORRIM, ANWE, TEML].map((p) => api.burdens(p as PersonId, YOURS, d.s).length)).toEqual([2, 1, 1]);
    expect(api.doors(ANWE, d.s)).toContain(HERS);
  });
  proof('if you go home, Nine Kilns stands at -1 and -1 and is gone on day 4', () => {
    home.until(3);
    expect(home.left()).toEqual({});
    const s = loses().until(3).s;
    for (const p of [PELL, SIVRA] as const) hear(s, p, Object.values(s.facts).find((f) => f?.kind === 'field.lost')!);
    expect(land().api.margins(KILNS, s)).toEqual({ holder: -1, voice: -1 });
    expect(home.until(5).left()).toEqual({ [KILNS]: 4 });
    expect(home.s.slices.land.places[KILNS]!.answersTo).toBe(HERS);
  });
  proof('Sallow Weir wavers at 0 and 1 on day 6, hears of Nine Kilns on day 7 and leaves on day 8', () => {
    expect(land().api.margins(WEIR, loses().until(6.5).s)).toEqual({ holder: 0, voice: 1 });
    expect(home.until(7.5).left()).toEqual({ [KILNS]: 4 });
    expect(home.until(9).left()).toEqual({ [KILNS]: 4, [WEIR]: 8 });
  });
  proof('Oxwait holds, wavers on day 9, hears of the second town on day 11 and leaves on day 17', () => {
    expect(land().api.margins(OXWAIT, loses().until(7.5).s)).toEqual({ holder: 1, voice: 1 });
    expect(home.until(16).left()).toEqual({ [KILNS]: 4, [WEIR]: 8 });
    expect(home.until(40).left()).toEqual({ [KILNS]: 4, [WEIR]: 8, [OXWAIT]: 17 });
  });
  proof('if you ride to Sallow Weir and stay, one town is lost and not three', () => {
    const d = loses();
    rides(d, WEIR, 2);
    expect(d.until(40).left()).toEqual({ [KILNS]: 4 });
  });
  proof('if you leave it on day 3 with nothing done, it goes after day 13', () => {
    const d = loses();
    rides(d, WEIR, 2); leaves(d, WEIR, 3);
    expect(d.until(12.9).left()).toEqual({ [KILNS]: 4 });
    const day = d.until(40).left()[WEIR];
    expect(day, 'the day on which Sallow Weir leaves').toBeGreaterThanOrEqual(13);
    expect(day).toBeLessThanOrEqual(17);
  });
  proof('if you swear again with Anwe and take a burden from Dorrim before you leave, it stays', () => {
    const d = loses();
    rides(d, WEIR, 2);
    d.hears(happen(d.s, act('swear', { to: [ANWE], at: WEIR, give: [goal('gets', SHRINE, 's:grain', { n: 60 })], until: d.s.slices.time.now + 200 * DAY }), { charges: [] }));
    // What was drawn above custom goes back into their store.
    for (const f of Object.values(d.s.facts)) if (f?.kind === 'tenth.paid' && f.where === WEIR) f.data.sacks = f.data.due;
    leaves(d, WEIR, 3);
    expect(d.until(60).left()[WEIR]).toBeUndefined();
  });
  proof('if you ride to Nine Kilns, all three stay while you do and ten days longer', () => {
    const d = loses();
    rides(d, KILNS, 1);
    expect(d.until(20).left()).toEqual({});
    leaves(d, KILNS, 20);
    expect(d.until(29.9).left()).toEqual({});
  });
});
