/** What only shows after some years. A reader who had not written the rules found each of these by playing whole reigns. */
import { expect, it } from 'vitest';
import type { Act, Aim, Due, Fact, Goal, Make, PersonId, PlaceId, PowerId, Queued } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import type { Half } from '../../src/half.ts';
import { league } from '../../src/league/index.ts';
import { rulers } from '../../src/index.ts';
import { plan } from '../../src/plan/index.ts';
import { look } from '../../src/plan/know.ts';
import { ABROAD, KINDS, plans } from '../../src/plan/make.ts';
import { GAINS, search } from '../../src/plan/search.ts';
import { so } from '../../src/plan/want.ts';
import { country as big, posts } from '../country.ts';
import { country, headOf, turns } from '../league/country.ts';
import { court } from '../league/court.ts';
import { mindful, type Answers } from '../league/play.ts';
import { DAY, HEAD, NEIGHBOUR, withRulers, World } from '../play.ts';

const WELL: PowerId = 'w:white-well', GREY: PowerId = 'w:grey-stairs', me = headOf('white-well'), grey = headOf('grey-stairs'), SEAT: PlaceId = 'l:white-well', YEAR = 360 * DAY;
const nothing = (who: PersonId): Goal => ({ that: 'dies', who, what: null });
/** The same helpers as in more.test.ts: one ruler acts, the others sit still. */
const only = (who: PowerId): Half => ({ ...plan, due: (d, c) => (d.what.startsWith('turn') && ![d.data, (d.data as { who?: string } | null)?.who].includes(who) ? { mine: c.mine, facts: [], dues: [], acts: [] } : plan.due!(d, c)) });
const night: Make<'court'> = (kit) => {
  const { api, system } = court(kit);
  return { api, system: { ...system, can: (who, c) => {
    const list = system.can!(who, c).map((f) => (f.verb === 'order' && f.venue !== 'letter' ? { ...f, aims: [...f.aims, 'marry' as const] } : f)), inside = Object.values(c.s.slices.land.places).flatMap((p) => (p.voice && p.voice !== who ? [p.voice] : []));
    return who === me ? [...list, { verb: 'offer', venue: 'letter', at: SEAT, to: inside, about: Object.keys(c.s.slices.land.places) as PlaceId[], aims: ['open'], parts: ['about'], costs: 0, full: null, seenBy: [], goals: { give: inside.map((x) => ({ that: 'gets', who: x, what: 's:silver', n: 30 })), want: [] } }] : list;
  } } };
};
const world = (want: Goal, answers: Answers = () => null): World => new World(withRulers({ instead: { land: country, court: night, mind: mindful(answers) } }, { plan: only(WELL), league })).wants(me, want, nothing(me));
const not = (...aims: Aim[]): Answers => (_, a) => (a.say && (a.verb === 'order' || a.say.aim === 'open') && aims.includes(a.say.aim) ? 'refuses' : null);
const stone = (w: World): World => { for (const p of Object.values(w.s.slices.land.places)) p.wall = 2; return w; };
const gets = (what: Goal['what'], n?: number): Goal => ({ that: 'gets', who: me, what, ...(n ? { n } : {}) });
const given = (w: World, aim?: Aim): (Fact & { act: Act })[] => w.made('order.given').filter((f) => f.by === me && f.act && (!aim || f.act.say?.aim === aim)) as (Fact & { act: Act })[];
const soon = (w: World, d: Due): void => { const t = w.s.slices.time, item: Queued = { at: Math.max(d.at, t.now + 1), lane: 3, began: t.now, tie: 0, seq: t.seq++, what: { due: d } }, i = t.queue.findIndex((q) => q.at > item.at); t.queue.splice(i < 0 ? t.queue.length : i, 0, item); };

/** Somebody inside says yes at night, and nobody would march before that. */
const opens = (at: PlaceId): World => {
  const w = stone(world(gets(at), (who, a, s) => (a.say?.aim === 'open' && a.verb === 'offer' ? 'as-you-would' : a.verb === 'order' && ['win-over', 'feed'].includes(a.say?.aim ?? '') ? 'refuses'
    : a.say?.aim === 'take' && !Object.values(s.facts).some((f) => f.kind === 'answered' && f.act?.say?.aim === 'open' && f.act.verb === 'offer') ? 'refuses' : null)));
  w.s.slices.land.places[at]!.answersTo = GREY;
  w.told(me, { that: 'loses', who: at, what: 's:grain' });
  return w;
};
it('one yes from inside a gate brings one order to march, not one a minute until the morning', () => {
  const w = opens('l:old-toll').until(80 * DAY), marches = given(w, 'take').filter((f) => f.act.say?.about === 'l:old-toll');
  expect(marches.length).toBe(1);
});
it('a ruler whose seat has fallen goes on ruling from the place they have left', () => {
  const w = world(gets('l:old-toll')).until(30 * DAY);
  soon(w, turns(w.now + 10, SEAT, GREY));
  w.until(40 * DAY);
  const { seat } = w.s.slices.rivals.powers[WELL]!;
  expect(seat).not.toBe(SEAT);
  expect(w.until(3 * YEAR).s.slices.time.bodies[me]!.at).toBe(seat);
});
it('what cannot be said on its day is not prepared again and again', () => {
  // One of their own places has come over to them, and they have not heard of it. Nobody can call a host against a place that is theirs, so the day never comes.
  const at: PlaceId = 'l:five-elms', w = stone(world(gets(at), not('win-over', 'raid', 'collect', 'hold'))), id = 'f:old-joined' as const;
  w.s.slices.land.places[at]!.households = 400;
  w.s.facts[id] = { id, kind: 'place.joined', at: -DAY, where: at, by: null, who: [], act: null, charges: [], cause: [], seenBy: [], data: { from: null, to: WELL } };
  w.s.slices.land.kept[at] = [id];
  w.until(3 * YEAR);
  const hay = w.made('sign').filter((f) => f.data.line === 'sign.rival.take.hay').length, did = Object.values(w.s.facts).filter((f) => f.by === me && ['order.given', 'asked', 'war.called'].includes(f.kind)).length;
  expect(did).toBeGreaterThan(0);
  expect(hay).toBeLessThanOrEqual(5);
});
it('a death among their own makes a ruler think, whatever they have done this year', () => {
  const w = world(gets('s:silver', 20)), mood = () => w.s.slices.rivals.moods![WELL]!;
  while ((w.s.slices.rivals.moods?.[WELL]?.turns.length ?? 0) < 8 && w.now < 2 * YEAR) w.until(w.now + 5 * DAY);
  const died = Math.max(w.now + 1, mood().turns.at(-1)! + 25 * DAY);
  soon(w, { at: died, to: 'court', what: 'test.dies', data: 'p:holder-five-elms' });
  w.until(died + 60 * DAY);
  expect(w.made('person.died')).toHaveLength(1);
  expect((mood().turns.at(-1)! - died) / DAY).toBeGreaterThan(0);
});
it('whoever only watches does not watch the same place for years', () => {
  const w = stone(world(gets('l:grey-stairs'), (_, a) => (a.say && a.say.aim !== 'find-out' ? 'refuses' : null))).until(6 * YEAR), seen = given(w, 'find-out').map((f) => f.act.say!.about);
  expect(seen.length).toBeGreaterThan(8);
  expect(new Set(seen).size).toBeGreaterThan(1);
});
it('what a ruler goes after can still be had, as long as anything they want can be', () => {
  const idle: string[] = [], wrong: string[] = [], seen = new Set<string>();
  for (const seed of [1, 2, 3]) {
    // The real Mind deals the cards. Each ruler is looked at once, when they first sit down to think.
    const spy: Make<'rivals'> = (kit) => { const { system } = rulers()(kit); return { system: { ...system, due: (d, c) => {
      const x = d.data as { who?: string } | string | null, id = (typeof x === 'string' ? x : x?.who) as PowerId, w = d.what.startsWith('turn') && !seen.has(`${seed} ${id}`) ? c.mine.powers[id] : undefined, k = w ? look(c, w) : null;
      if (k) {
        seen.add(`${seed} ${id}`);
        const peace = [...k.wrongs.keys()].every((y) => k.friends.has(y)), whose = (at: PlaceId): PowerId | null => k.of(at)?.whose ?? null, seats = [...k.seats.values()].flatMap((at) => k.of(at) ?? []);
        const all = KINDS.flatMap((kind) => (ABROAD.has(kind) ? seats : k.near).flatMap((i) => plans(kind, i, k, c)));
        // A child who is to follow them is named, and that is not planned at a table.
        const open = (g: Goal): boolean => !so(g, { whose, made: [], peace }, k, c) && (g.what === id || all.some((p) => so(g, { peace, whose: (at) => (GAINS.has(p.kind) && at === p.at ? id : whose(at)), made: p.brings }, k, c)));
        const [most, next] = search(k, c, 6, () => false).wants, text = `${seed} ${id}: ${[most, next].map((y) => `${y!.goal.who} ${y!.goal.that} ${y!.goal.what}`).join(', or else ')}`;
        if (!open(most!.goal)) (open(next!.goal) ? wrong : idle).push(text);
      }
      return system.due(d, c);
    } } }; };
    const k = whole(content, [], { instead: { land: big, court: posts, rivals: spy } });
    let s = k.begin(seed, { first: false, lastNight: [], rivals: 0 });
    while (s.slices.time.now < 90 * DAY) s = k.play(s, { by: 'p:you', verb: 'wait', to: [], venue: 'hall', at: s.slices.court.people['p:you']!.home, before: [], about: null, say: null, give: [], want: [], until: s.slices.time.now + 30 * DAY }).state;
  }
  expect(seen.size).toBe(27);
  expect(wrong).toEqual([]);
  // Whoever has nothing left to want was dealt such a card: a town they have, or twenty silver. Mind has been asked for better ones.
  expect(idle.length).toBeLessThanOrEqual(8);
});
