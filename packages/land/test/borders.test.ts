/** Borders on the real map: where the lands of two rulers touch, what two rulers have agreed about it, and what one person knows of it. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Act, Border, Content, Ctx, Edge, EdgeId, Fact, FactId, FactOf, Goal, KnownBorder, NewFact, Outcome, PersonId, Place, PlaceId, PowerId, Ref, Sentence, Services, State, Vow, VowId } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { ctxOf, emptyState, kitWith, personOf, placeOf, store } from '../lab/state.ts';
import { borderDue, bordersHear, besideOf, knownBorders } from '../src/borders.ts';
import { nothing } from '../src/wave.ts';

const DAY = 1440, YEAR = 518400, YOU: PowerId = 'w:you', T: PowerId = 'w:tayichiud', J: PowerId = 'w:jadaran', HIM: PersonId = 'p:targutai';
/** As if Deluun were his own, and not a small ruler's who answers to him. */
const realms = steppe.realms!.filter((w) => w.id !== 'w:suldus').map((w) => (w.id === T ? { ...w, lands: [...w.lands, { at: 'l:deluun' as const, held: 'sworn' as const }] } : w));
const lands = steppe.lands!, edges = steppe.edges!, beside = besideOf(steppe), head = (w: PowerId): PersonId => s.slices.rivals.powers[w]!.head!;
/** The stretches between two sets of lands, straight from the map. */
const between = (a: readonly PlaceId[], b: readonly PlaceId[]): EdgeId[] => edges.filter(({ sides: [x, y] }) => y && ((a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x)))).map((e) => e.id).sort();
const landsOf = (...of: PowerId[]): PlaceId[] => Object.values(s.slices.land.places).filter((p) => p.answersTo && of.includes(p.answersTo)).map((p) => p.id);

let s: State, c: Ctx<'land'>, queue: Outcome<'land'>['dues'], war: FactId | null, n: number;
beforeEach(() => {
  s = emptyState(1);
  s.slices.time.now = 50 * DAY;
  queue = [];
  war = null;
  n = 0;
  const whose = new Map(realms.flatMap((w) => w.lands.map((x) => [x.at, { to: w.id, held: x.held }] as const)));
  for (const l of lands) s.slices.land.places[l.id] = {
    id: l.id, name: l.name, people: l.people ?? 'n:nobody', x: l.x, y: l.y, kind: l.kind, households: l.tents, larder: 0, stock: { grain: 0, silver: 0, hands: 0 }, wall: 0, gift: null,
    holder: null, voice: null, answersTo: whose.get(l.id)?.to ?? null, held: whose.get(l.id)?.held ?? null, works: [],
  } satisfies Place;
  for (const w of realms) {
    const id = w.head ?? (w.id === YOU ? 'p:you' : `p:head-${w.id.slice(2)}` as const);
    s.slices.court.people[id] = personOf({ id, as: 'head', at: w.seat, people: w.peoples[0]! }, 0);
    s.slices.rivals.powers[w.id] = { id: w.id, name: w.name, head: id, seat: w.seat, council: [], heir: null, under: w.under, custom: 'custom.eldest' };
  }
  const kit = kitWith({ voice: { text: (x: { key: string; slots: object }) => `${x.key} ${JSON.stringify(x.slots)}` } as unknown as Services['voice'], war: { atWar: (a: PowerId, b: PowerId) => (war && [a, b].includes(YOU) && [a, b].includes(T) ? war : null) } as unknown as Services['war'] });
  c = { ...ctxOf(s, kit), content: steppe };
});

const fact = (f: Partial<NewFact> & { kind: string }): NewFact => ({ at: s.slices.time.now, where: null, by: null, who: [], act: null, data: null, charges: [], cause: [], seenBy: [], ...f }) as unknown as NewFact;
const act = (a: Partial<Act> & Pick<Act, 'by' | 'verb'>): Act => ({ to: [], venue: 'table', at: 'l:blue-lake', before: [], about: null, say: null, give: [], want: [], until: null, ...a });
/** What Land makes of a fact about borders is heard by Land as well, and its dates stand on the calendar. */
function keep(out: Outcome<'land'> | null): void {
  for (const d of out?.dues ?? []) queue.push(d);
  for (const f of out?.facts ?? []) happens(f as NewFact);
}
function happens(f: NewFact): Fact { const now = s.facts[store(s, f)]!; keep(bordersHear(now, c, beside)); return now; }
function until(at: number): void {
  for (const d of queue.filter((x) => x.at <= at).sort((a, b) => a.at - b.at)) { queue = queue.filter((x) => x !== d); s.slices.time.now = d.at; keep(borderDue(d, c)); }
  s.slices.time.now = at;
}
const no = (who: Ref, what: Ref | null): Goal => ({ that: 'crosses', who, what, not: true });
/** Two rulers sit together, and what one offers the other takes. */
function treaty(by: PersonId, to: PersonId, give: Goal[], want: Goal[], due: number | null = null, more: Partial<Vow> = {}): VowId {
  const id: VowId = `v:${n++}`, words = act({ by, verb: 'offer', to: [to], give, want });
  s.slices.court.vows[id] = { id, kind: 'treaty', by, to: [to], words, heard: [], due, state: 'open', ...more };
  happens(fact({ kind: 'vow.made', where: 'l:blue-lake', by, who: [to], act: words, data: { vow: id }, seenBy: [by, to] }));
  return id;
}
const LINE: EdgeId = 'e:deluun+khurkh';
const peace = (due: number | null = null): VowId => treaty('p:you', HIM, [no(YOU, LINE)], [no(T, LINE)], due);
const borders = (): Border[] => s.slices.land.borders ?? [];
const all = <K extends 'border.sworn' | 'border.ended'>(kind: K): FactOf<K>[] => Object.values(s.facts).filter((f): f is FactOf<K> => f.kind === kind);
const ended = (): string[] => all('border.ended').map((f) => f.data.how);
const ride = (by: PowerId, of: PowerId, where: PlaceId): Fact => happens(fact({ kind: 'border.crossed', where, by: 'p:somebody', data: { of, by, over: null, men: 40 }, seenBy: ['p:somebody'] }));
/** A land goes over to another ruler, or to nobody. */
function turns(at: PlaceId, to: PowerId | null): Fact {
  const p = placeOf(s, at), from = p.answersTo;
  p.answersTo = to;
  return happens(fact({ kind: to ? 'place.joined' : 'place.left', where: at, data: { from, to } }));
}

describe('the lands that touch', () => {
  it('are on both sides of every stretch, and every stretch between two lands is there', () => {
    const inner = edges.filter((e) => e.sides[1] !== null);
    let pairs = 0;
    for (const l of lands) for (const x of beside(l.id, s)) for (const over of x.over) {
      pairs++;
      expect([...edges.find((e) => e.id === over)!.sides].sort()).toEqual([l.id, x.at].sort());
      expect(beside(x.at, s).find((y) => y.at === l.id)?.over).toEqual(x.over);
    }
    expect(pairs).toBe(2 * inner.length);
    for (const l of lands) expect(new Set(beside(l.id, s).map((x) => x.at)).size).toBe(beside(l.id, s).length);
  });
  it('stand there once, with every stretch between the two', () => {
    const edge = (id: EdgeId, a: PlaceId, b: PlaceId | null): Edge => ({ id, sides: [a, b], path: [], along: 'open', name: null }), at = besideOf({ edges: [edge('e:ford', 'l:a', 'l:b'), edge('e:rim', 'l:a', null), edge('e:hill', 'l:b', 'l:a'), edge('e:marsh', 'l:a', 'l:c')] });
    expect(at('l:a', s)).toEqual([{ at: 'l:b', over: ['e:ford', 'e:hill'] }, { at: 'l:c', over: ['e:marsh'] }]);
    expect(at('l:b', s)).toEqual([{ at: 'l:a', over: ['e:ford', 'e:hill'] }]);
  });
  it('are looked up once for each map, also for a spot in a land, and a country without borders has none', () => {
    expect(besideOf({ edges })('l:deluun', s)).toBe(beside('l:deluun', s));
    expect(beside('l:blue-lake/camp', s)).toBe(beside('l:blue-lake', s));
    expect(beside('l:nowhere', s)).toEqual([]);
    expect(besideOf({})('l:deluun', s)).toEqual([]);
  });
});

describe('a treaty about a border', () => {
  it('makes one border along everything between the two, with whoever answers to them', () => {
    s.slices.rivals.powers[J]!.under = YOU;
    const vow = peace(s.slices.time.now + 3 * YEAR), sworn = all('border.sworn');
    expect(sworn).toHaveLength(1);
    const along = between(landsOf(YOU, J), landsOf(T));
    expect(along.length).toBeGreaterThan(between(landsOf(YOU), landsOf(T)).length);
    expect(sworn[0]).toMatchObject({ by: 'p:you', who: [HIM], seenBy: ['p:you', HIM], data: { between: [T, YOU], along, vow, until: s.slices.time.now + 3 * YEAR } });
    expect(borders()).toEqual([{ between: [T, YOU], along, sworn: sworn[0]!.id, vow, until: s.slices.time.now + 3 * YEAR, open: [] }]);
  });
  it('can name the border by a stretch or by a land on it, for a power or its head, and by whichever of the two speaks', () => {
    const ways: [Goal[], Goal[]][] = [
      [[no(YOU, LINE)], [no(T, LINE)]], [[no('p:you', 'l:deluun')], [no(HIM, 'l:khurkh')]], [[no(YOU, 'l:deluun'), no(T, 'l:burkhan')], []], [[], [no(T, 'e:burkhan+deluun'), no(YOU, LINE)]],
    ];
    for (const [give, want] of ways) for (const turned of [false, true]) {
      s.slices.land.borders = [];
      s.slices.time.now += DAY;
      if (turned) treaty(HIM, 'p:you', want, give); else treaty('p:you', HIM, give, want);
      expect(borders().map((b) => b.between)).toEqual([[T, YOU]]);
    }
  });
  it('is no border if it says anything else', () => {
    const only = (give: Goal[], want: Goal[], more: Partial<Vow> = {}): void => { treaty('p:you', HIM, give, want, null, more); };
    only([no(YOU, LINE)], []);
    only([no(YOU, LINE), no(YOU, 'l:deluun')], []);
    only([{ that: 'crosses', who: YOU, what: LINE }], [no(T, LINE)]);
    only([no(YOU, 'l:burkhan')], [no(T, LINE)]);
    only([no(YOU, 'l:lower-onon')], [no(T, LINE)]);
    only([no(YOU, 'e:bars+dariganga')], [no(T, LINE)]);
    only([no(YOU, null)], [no(T, null)]);
    only([{ that: 'holds', who: HIM, what: 'l:lower-onon' }], [{ that: 'holds', who: 'p:you', what: 'l:blue-lake' }]);
    only([no(YOU, LINE)], [no(T, LINE)], { kind: 'oath' });
    only([no(YOU, LINE)], [no(T, LINE)], { to: ['p:somebody'] });
    expect(borders()).toEqual([]);
    // A ruler has no border with somebody who answers to them.
    s.slices.rivals.powers[T]!.under = YOU;
    peace();
    expect([borders(), all('border.sworn')]).toEqual([[], []]);
  });
  it('is one agreement if each of the two has a vow of it, and ends with either of them', () => {
    const mine = peace(), his = treaty(HIM, 'p:you', [no(T, LINE)], [no(YOU, LINE)]);
    expect([borders().map((b) => b.vow), all('border.sworn').length]).toEqual([[mine], 1]);
    // What they agree on another day is another matter.
    s.slices.time.now += DAY;
    happens(fact({ kind: 'vow.released', by: 'p:you', who: [HIM], data: { vow: treaty(HIM, 'p:you', [{ that: 'holds', who: 'p:you', what: 'l:burkhan' }], []) } }));
    expect([borders().length, ended()]).toEqual([1, []]);
    happens(fact({ kind: 'vow.released', by: 'p:you', who: [HIM], data: { vow: his } }));
    expect([borders(), ended()]).toEqual([[], ['given-up']]);
  });
  it('takes the place of an older one, whose day then means nothing', () => {
    const now = s.slices.time.now, old = peace(now + YEAR);
    until(now + 300 * DAY);
    const next = peace(now + 4 * YEAR);
    expect(borders().map((b) => [b.vow, b.sworn])).toEqual([[next, all('border.sworn')[1]!.id]]);
    happens(fact({ kind: 'vow.released', data: { vow: old } }));
    until(now + 2 * YEAR);
    expect([borders().length, ended()]).toEqual([1, []]);
  });
});

describe('an agreed border ends', () => {
  it('on its day after three years, and not a minute earlier', () => {
    const day = s.slices.time.now + 3 * YEAR;
    peace(day);
    until(day - 1);
    expect([borders().length, ended()]).toEqual([1, []]);
    until(day);
    const [sworn] = all('border.sworn'), [f] = all('border.ended');
    expect(f).toMatchObject({ at: day, by: null, who: [HIM, 'p:you'], seenBy: [HIM, 'p:you'], cause: [sworn!.id], data: { between: [T, YOU], sworn: sworn!.id, how: 'date' } });
    expect(borders()).toEqual([]);
  });
  it('on its day, also if Court closes the vow first in that minute', () => {
    const day = s.slices.time.now + YEAR, vow = peace(day);
    s.slices.time.now = day;
    happens(fact({ kind: 'vow.broken', data: { vow } }));
    until(day);
    expect(ended()).toEqual(['date']);
  });
  it('the moment riders of one of them cross it, or riders of somebody under them, and then its day brings nothing more', () => {
    for (const [by, of, where] of [[T, YOU, 'l:khurkh'], [YOU, T, 'l:deluun'], [J, T, 'l:deluun'], [T, J, 'l:ulz-heads']] as const) {
      s.slices.rivals.powers[J]!.under = YOU;
      const before = ended().length, day = s.slices.time.now + 3 * YEAR;
      peace(day);
      s.slices.time.now += 20 * DAY;
      const over = ride(by, of, where), f = all('border.ended').at(-1)!;
      expect(f).toMatchObject({ at: over.at, where, cause: [over.id], seenBy: ['p:somebody'], data: { how: 'crossed', between: [T, YOU] } });
      until(day);
      expect([borders().length, ended().length]).toEqual([0, before + 1]);
    }
  });
  it('and riders over any other border do not touch it', () => {
    peace();
    ride(T, J, 'l:ulz-heads');
    ride('w:merkit', YOU, 'l:burkhan');
    ride('w:merkit', T, 'l:ingoda');
    ride(YOU, 'w:kerait', 'l:black-forest');
    expect([borders().length, ended()]).toEqual([1, []]);
  });
  it('when one of them calls a war against the other or a land of the other', () => {
    const call = (by: PersonId, about: Ref | null, say: Ref | null = null, to: PersonId[] = []): void => { happens(fact({ kind: 'war.called', where: 'l:blue-lake', by, act: act({ by, verb: 'call', to, about, say: say ? ({ aim: 'take', about: say } as Sentence) : null }) })); };
    peace();
    for (const x of ['w:merkit', 'l:burkhan', 'l:uda', 'l:east-gobi', null] as const) call('p:you', x);
    call('p:jamuka', T);
    call('p:somebody', T);
    // He is called to come along.
    call('p:you', 'l:deluun', null, [HIM]);
    expect(ended()).toEqual([]);
    call('p:you', null, 'l:deluun');
    expect(ended()).toEqual(['war']);
    peace();
    call(HIM, YOU);
    expect([ended(), borders()]).toEqual([['war', 'war'], []]);
  });
  it('when the vow is released or broken', () => {
    for (const kind of ['vow.released', 'vow.broken'] as const) {
      const other = treaty('p:you', 'p:jamuka', [no(YOU, 'l:khorkhonag')], [no(J, 'l:khurkh')]), vow = peace();
      const f = happens(fact({ kind, by: HIM, data: { vow } }));
      expect(all('border.ended').at(-1)).toMatchObject({ by: HIM, cause: [f.id], data: { how: 'given-up', between: [T, YOU] } });
      expect(borders().map((b) => b.vow)).toEqual([other]);
      s.slices.time.now += DAY;
    }
  });
});

describe('a border follows the land', () => {
  it('when a land on it goes over, and ends once the two no longer touch', () => {
    peace();
    const was = [...borders()[0]!.along];
    expect(was).toEqual(['e:burkhan+deluun', 'e:deluun+khurkh']);
    turns('l:khurkh', T);
    expect(borders()[0]!.along).toEqual(between(landsOf(YOU), landsOf(T)));
    expect(borders()[0]!.along).not.toEqual(was);
    // What was sworn stays as it was said.
    expect(all('border.sworn')[0]!.data.along).toEqual(was);
    turns('l:khurkh', YOU);
    expect(borders()[0]!.along).toEqual(was);
    const gone = turns('l:deluun', 'w:merkit');
    expect(borders()).toEqual([]);
    expect(all('border.ended').map((f) => [f.data.how, f.cause])).toEqual([['given-up', [gone.id]]]);
  });
  it('when a ruler with lands on it comes under one of the two, or one of the two under the other', () => {
    peace();
    const under = (of: PowerId, to: PowerId | null): void => { s.slices.rivals.powers[of]!.under = to; happens(fact({ kind: 'ruler.under', data: { of, from: null, to } })); };
    under(J, YOU);
    expect(borders()[0]!.along).toEqual(between(landsOf(YOU, J), landsOf(T)));
    under(T, YOU);
    expect([borders(), ended()]).toEqual([[], ['given-up']]);
  });
  it('and a land that nobody holds makes none', () => {
    peace();
    turns('l:deluun', null);
    expect(ended()).toEqual(['given-up']);
  });
});

describe('the borders one person knows', () => {
  const truth = (at: PlaceId): PowerId | null => placeOf(s, at).answersTo, known = (who: PersonId = 'p:you', whose = truth): KnownBorder[] => knownBorders(who, c, { beside }, whose);
  const by = (list: KnownBorder[], w: PowerId): KnownBorder => list.find((x) => x.with === w)!;
  it('are one for each neighbour, along everything between the two, and custom holds', () => {
    const list = known();
    expect(list.map((x) => x.with)).toEqual([J, 'w:kerait', 'w:merkit', 'w:tatar', T]);
    for (const x of list) expect(x).toEqual({ with: x.with, along: between(landsOf(YOU), landsOf(x.with)), is: 'custom', line: { who: null, key: 'border.custom', fact: null, text: `border.custom ${JSON.stringify({ power: x.with, head: head(x.with) })}` }, until: null, open: null, keeper: null });
  });
  it('take in the border of whoever answers to you', () => {
    const before = by(known(), T).along;
    s.slices.rivals.powers[J]!.under = YOU;
    const list = known(), theirs = between(landsOf(J), landsOf(T));
    expect(theirs).toEqual(['e:deluun+khorkhonag', 'e:deluun+ulz-heads', 'e:lower-onon+ulz-heads']);
    expect(list.some((x) => x.with === J)).toBe(false);
    expect(by(list, T).along).toEqual([...before, ...theirs].sort());
    // For him it is a border with two rulers, and for somebody who lives in your land the same as for you.
    expect(known(HIM).map((x) => x.with)).toEqual(expect.arrayContaining([J, YOU]));
    s.slices.court.people['p:herder'] = personOf({ id: 'p:herder', as: 'household', at: 'l:khurkh/spring', people: 'n:mongol' }, 0);
    expect(known('p:herder')).toEqual(list);
  });
  it('are those they have heard of, and no others', () => {
    turns('l:deluun', 'w:merkit');
    const old = (at: PlaceId): PowerId | null => (at === 'l:deluun' ? T : at === 'l:bars' ? null : truth(at));
    expect(by(known('p:you', old), T).along).toEqual(['e:burkhan+deluun', 'e:deluun+khurkh']);
    expect(by(known('p:you', old), 'w:merkit').along).toEqual(between(landsOf(YOU), ['l:khilok']));
    expect(by(known('p:you', old), J).along).toEqual(between(landsOf(YOU), ['l:khorkhonag']));
    expect(known().some((x) => x.with === T)).toBe(false);
  });
  it('say what was sworn, for how long, and what you remember of what was left out', () => {
    const day = s.slices.time.now + 3 * YEAR;
    peace(day);
    borders()[0]!.open = [{ of: T, line: 'open.his' }, { of: YOU, line: 'open.yours' }];
    const { id } = all('border.sworn')[0]!, mine = by(known(), T), his = by(known(HIM), YOU);
    expect(mine).toMatchObject({ is: 'sworn', until: day, line: { key: 'border.sworn', fact: id }, open: { key: 'open.yours', fact: id } });
    expect(his).toMatchObject({ is: 'sworn', until: day, open: { key: 'open.his', fact: id } });
    expect(known().filter((x) => x.is === 'sworn')).toHaveLength(1);
  });
  it('are sworn with somebody too if the ruler above them has sworn it', () => {
    treaty('p:you', head('w:jin'), [no(YOU, 'l:dariganga')], [no('w:jin', 'l:avarga')]);
    expect(borders()[0]).toMatchObject({ between: ['w:jin', YOU], along: between(landsOf(YOU), landsOf('w:tatar')) });
    expect(by(known(), 'w:tatar')).toMatchObject({ is: 'sworn', line: { fact: all('border.sworn')[0]!.id } });
  });
  it('say that there is war, whatever was sworn', () => {
    peace(s.slices.time.now + YEAR);
    war = 'f:war';
    expect(by(known(), T)).toMatchObject({ is: 'war', until: null, open: null, line: { key: 'border.war', fact: 'f:war' } });
    expect(by(known(), J).is).toBe('custom');
  });
  it('name whoever keeps them, once there is such a post', () => {
    const post = (id: string, who: PersonId | null, at: PlaceId, of: PowerId = YOU): void => { s.slices.court.posts[`j:${id}`] = { id: `j:${id}`, of, at: [at], job: 'border', who, since: 0, givenBy: 'p:you', handedOver: 0, unpaid: 0 }; };
    post('a', null, 'l:khurkh');
    post('b', 'p:his', 'l:khurkh', T);
    post('c', 'p:keeper', 'l:khurkh');
    expect(by(known(), T).keeper).toBeNull();
    const border = { id: 'border', needs: {}, skill: 'command', venue: 'road', aims: ['guard'] } satisfies Content['posts'][number];
    c = { ...c, content: { ...steppe, posts: [...steppe.posts, border] } };
    expect([by(known(), T).keeper, by(known(), J).keeper, by(known(), 'w:kerait').keeper]).toEqual(['p:keeper', 'p:keeper', null]);
  });
  it('are none for somebody who belongs nowhere, and none in the old country', () => {
    expect(known('p:nobody')).toEqual([]);
    expect(knownBorders('p:you', c, { beside: besideOf({}) }, truth)).toEqual([]);
  });
});

it('changes nothing in a country that has no borders', () => {
  const words = act({ by: 'p:you', verb: 'offer', to: [HIM], give: [no(YOU, LINE)], want: [no(T, LINE)] });
  s.slices.court.vows['v:old'] = { id: 'v:old', kind: 'treaty', by: 'p:you', to: [HIM], words, heard: [], due: null, state: 'open' };
  const f = s.facts[store(s, fact({ kind: 'vow.made', by: 'p:you', who: [HIM], act: words, data: { vow: 'v:old' } }))]!, before = JSON.stringify(s.slices.land);
  expect(bordersHear(f, c, besideOf({}))).toBeNull();
  expect(borderDue({ at: 0, to: 'land', what: 'border', data: { vow: 'v:old' } }, c)).toEqual(nothing(c));
  expect(JSON.stringify(s.slices.land)).toBe(before);
});
