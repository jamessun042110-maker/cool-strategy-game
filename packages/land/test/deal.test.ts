/** What a country begins with: a reason for every place to answer to whom it does. */
import type { Kit, PersonId, Place, State, Tie } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { stubs } from '@holds/stubs';
import { expect, it } from 'vitest';
import { ctxOf, emptyState, kitWith, tuneWith } from '../lab/state.ts';
import { deal } from '../src/deal/index.ts';
import { WAYS } from '../src/deal/rulers.ts';
import { answers } from '../src/ties/index.ts';
import { daysBetween, ways } from '../src/ways.ts';
import { begun, world } from './deal-world.ts';

const DAY = 1440, SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);
const kit = { ask: {}, content, tune: tuneWith() } as unknown as Kit;
Object.assign(kit.ask, { court: stubs.court(kit).api, mind: stubs.mind(kit).api });
const api = answers(kit), k = world(), worlds = SEEDS.map((seed) => begun(k, seed));
const realms = SEEDS.map((seed) => deal(ctxOf(emptyState(seed), kitWith())));

/** Holders and voices with a ruler above them. */
const bound = (s: State): { p: Place; who: PersonId }[] => Object.values(s.slices.land.places).flatMap((p) =>
  p.answersTo ? [...new Set([p.holder, p.voice])].flatMap((who) => (who && who !== s.slices.rivals.powers[p.answersTo!]!.head ? [{ p, who }] : [])) : []);
const old = (s: State): NonNullable<State['facts'][`f:${string}`]>[] => Object.values(s.facts).filter((f) => f !== undefined && f.at < 0).map((f) => f!);
const text = (ties: Tie[]): string => ties.map((t) => `${t.kind}${t.firm}`).join(' ');

it('holds every holder and every voice by something firm', () => {
  const loose = worlds.flatMap((s, i) => bound(s).filter(({ p, who }) => !api.ties(who, p.answersTo!, s).some((t) => t.firm === 2)).map(({ who }) => `${SEEDS[i]} ${who}`));
  expect(loose).toEqual([]);
});
it('gives nobody more reasons than a few, and one in four a grudge', () => {
  const all = worlds.flatMap((s) => bound(s).map(({ p, who }) => ({ ties: api.ties(who, p.answersTo!, s).length, burdens: api.burdens(who, p.answersTo!, s).length })));
  const mean = all.reduce((n, x) => n + x.ties, 0) / all.length, grudge = all.filter((x) => x.burdens > 0).length / all.length;
  expect([mean > 1.2 && mean < 2, grudge > 0.15 && grudge < 0.4], `${mean} ties, ${grudge} with a burden`).toEqual([true, true]);
});
it('opens about two doors to a place on a border, and the player is none of them', () => {
  const doors = worlds.flatMap((s) => {
    const w = ways(s.slices.land), places = Object.values(s.slices.land.places);
    return places.filter((p) => p.answersTo && p.answersTo !== 'w:you' && places.some((q) => q.answersTo && q.answersTo !== p.answersTo && daysBetween(w, p.id, q.id) <= 4)).map((p) => api.doors(p.holder!, s));
  });
  const mean = doors.reduce((n, d) => n + d.length, 0) / doors.length;
  expect(mean > 1.5 && mean < 3, `${mean}`).toBe(true);
  expect(doors.some((d) => d.includes('w:you'))).toBe(false);
});

it('tells a past in which everything follows from something earlier, among people and places that exist', () => {
  for (const s of worlds) {
    const { people, posts, vows } = s.slices.court, { places } = s.slices.land, facts = old(s);
    expect(facts.length).toBeGreaterThan(60);
    for (const f of facts) {
      expect([...(f.by ? [f.by] : []), ...f.who, ...f.seenBy].filter((x) => !people[x]), f.kind).toEqual([]);
      expect(f.where === null || places[f.where] !== undefined).toBe(true);
      expect(f.cause.every((id) => s.facts[id]!.at <= f.at), f.kind).toBe(true);
    }
    expect(facts.every((f, i) => i === 0 || facts[i - 1]!.at <= f.at)).toBe(true);
    // Court has made of it what was meant.
    for (const f of facts) if (f.kind === 'post.given') expect([posts[f.data.post]!.who, posts[f.data.post]!.of !== null]).toEqual([f.who[0], true]);
    for (const f of facts) if (f.kind === 'vow.made') expect(vows[f.data.vow]!.words).toEqual(f.act);
    // Nobody came to a ruler after the deeds that hold them there.
    for (const p of Object.values(places)) {
      const came = facts.filter((f) => (f.kind === 'place.left' || f.kind === 'place.joined') && f.where === p.id && f.data.to === p.answersTo).at(-1);
      const deed = facts.find((f) => (f.kind === 'post.given' || f.kind === 'vow.made' || f.kind === 'shared') && f.where === p.id);
      if (came && deed) expect(came.at, `${p.id} ${deed.kind}`).toBeLessThanOrEqual(deed.at);
    }
  }
});
it('calls every place by its name', () => {
  const { places } = k.view(worlds[0]!, 'p:you');
  expect(places.length).toBeGreaterThan(30);
  expect(places.filter((p) => !content.placeNames.some((n) => n.name === p.name))).toEqual([]);
});
it('sends the rulers of a country on most of the nine ways, and all nine turn up', () => {
  const each = realms.map((r) => new Set(Object.values(r.ways).flat()));
  expect(Math.min(...each.map((x) => x.size))).toBeGreaterThanOrEqual(7);
  expect(WAYS.filter((way) => !each.some((x) => x.has(way)))).toEqual([]);
});
it('fills the chests of all rulers but the player for half a year', () => {
  for (const { country } of realms) for (const r of country.realms) {
    const seat = country.places[r.seat]!;
    if (r.size === 'you') expect([seat.larder / seat.households, seat.stock.silver, seat.gift === 'crossing' || seat.kind === 'town']).toEqual([27, 180, true]);
    else expect(seat.stock.silver, r.id).toBeGreaterThanOrEqual(6 * Math.floor(seat.households / 48));
  }
});

it('hangs the second place of the ill master on his word, with a grudge and another door', () => {
  const found = worlds.map((s) => {
    const turn = s.slices.time.queue.flatMap((q) => ('due' in q.what && q.what.due.what === 'body.turn' ? [q.what.due] : []))[0]!;
    const master = turn.data as PersonId, power = Object.values(s.slices.rivals.powers).find((w) => w.head === master)!, place = Object.values(s.slices.land.places).find((q) => q.answersTo === power.id && s.about[q.id]!.some((id) => {
      const f = s.facts[id]!;
      return f.kind === 'vow.made' && f.by === master && typeof f.act!.until === 'number' && f.data.vow.startsWith('v:owed');
    }) && s.about[q.id]!.some((id) => s.facts[id]!.kind === 'place.left'))!;
    const who = place.holder!;
    return { day: Math.floor(turn.at / DAY), ties: text(api.ties(who, power.id, s)), burdens: api.burdens(who, power.id, s).length, doors: api.doors(who, s).filter((d) => d !== 'w:you').length };
  });
  expect(found.every((x) => x.day >= 30 && x.day <= 60 && x.burdens >= 1 && x.doors >= 1), JSON.stringify(found)).toBe(true);
  expect(found.filter((x) => x.ties === 'word2').length, JSON.stringify(found.map((x) => x.ties))).toBeGreaterThanOrEqual(12);
});
it('loses that place within the season once he has died, unless somebody does something', () => {
  const left = worlds.slice(0, 6).map((_, i) => {
    let s = begun(k, SEEDS[i]!);
    while (s.slices.time.now < 100 * DAY) s = k.play(s, { by: 'p:you', verb: 'wait', to: [], venue: 'hall', at: s.slices.rivals.powers['w:you']!.seat, before: [], about: null, say: null, give: [], want: [], until: 100 * DAY }).state;
    return Object.values(s.facts).filter((f) => f?.kind === 'place.left' && f.at > 0).length;
  });
  expect(left.filter((n) => n > 0).length, left.join(' ')).toBeGreaterThanOrEqual(5);
}, 60000);
