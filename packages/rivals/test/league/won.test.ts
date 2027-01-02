/** The last five who came to a ruler, how they came and how they fared, as somebody has heard it. */
import { expect, it } from 'vitest';
import type { Fact, FactId, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { came, early, type Won } from '../../src/league/won.ts';
import { DAY } from '../play.ts';
import { headOf } from './country.ts';
import { Country } from './play.ts';

const GREY: PowerId = 'w:grey-stairs', grey = headOf('grey-stairs'), far = headOf('far-gate'), REALMS = ['white-well', 'sarn-ford', 'cold-kitchen', 'low-ferry', 'hollow-way', 'oxwait'] as const;
/** Something that has happened so many days ago, and who knows of it. */
class Past extends Country {
  private n = 0;
  was(days: number, f: Partial<Fact> & Pick<Fact, 'kind'>, seenBy: PersonId[] = [far]): this {
    const id: FactId = `f:past-${this.n++}`, full = { id, at: this.now - days * DAY, where: null, by: null, who: [], act: null, charges: [], cause: [], seenBy, data: null, ...f } as unknown as Fact;
    this.s.facts[id] = full;
    const names = new Set([full.by, full.where, ...full.who, ...Object.values((full.data ?? {}) as Record<string, unknown>), full.act?.by, full.act?.about, ...(full.act?.to ?? [])].filter((x): x is PersonId => typeof x === 'string' && /^[pwl]:/.test(x)));
    for (const x of names) { const list = this.s.about[x] ??= []; list.push(id); list.sort((a, b) => this.s.facts[a]!.at - this.s.facts[b]!.at); }
    return this;
  }
  bows(days: number, name: string, seenBy?: PersonId[]): this {
    const of: PowerId = `w:${name}`, by = headOf(name), at: PlaceId = `l:${name}`;
    return this.was(days, { kind: 'yielded', by, who: [grey], where: at, act: { by, verb: 'yield', to: [grey], venue: 'hall', at, before: [], about: of, say: null, give: [], want: [], until: null }, data: { to: GREY, place: null } } as never, seenBy);
  }
  storms(days: number, name: string): this {
    const at: PlaceId = `l:${name}`, of: PowerId = `w:${name}`;
    return this.was(days + 1, { kind: 'field.won', where: at, by: grey, data: { of: GREY, over: of, men: [300, 100], lost: 5 } } as never).was(days, { kind: 'place.left', where: at, by: headOf(name), data: { from: of, to: GREY } } as never);
  }
  list(who: PersonId = far): Won[] { return this.inside((c) => came({ ask: c.ask, s: c.s }, GREY, who)); }
}
const start = (): Past => new Past().days(30);
const how = (w: Past): string[] => w.list().map((x) => `${x.of.slice(2)} ${x.how} ${x.fared ?? 'not yet'}`);

it('keeps the newest five, and says how each came', () => {
  const w = start();
  REALMS.forEach((name, i) => (i === 1 ? w.storms(600 - i, name) : w.bows(600 - 10 * i, name)));
  const all = w.list();
  expect(all).toHaveLength(5);
  expect(all[0]!.of).toBe('w:oxwait');
  expect(all.find((x) => x.of === 'w:sarn-ford')!.how).toBe('storm');
  expect(all.find((x) => x.of === 'w:cold-kitchen')!.how).toBe('first');
});
it('whoever was asked before, saw an army, or held out is said to have come so', () => {
  const ask = (w: Past, days: number, name: string): Past => w.was(days, { kind: 'asked', by: grey, who: [headOf(name)], act: { by: grey, verb: 'offer', to: [headOf(name)], venue: 'letter', at: 'l:grey-stairs', before: [], about: null, say: null, give: [], want: [{ that: 'stays', who: headOf(name), what: GREY }], until: null } } as never);
  const w = ask(start(), 130, 'white-well').bows(120, 'white-well');
  w.was(112, { kind: 'enemy-in-sight', where: 'l:sarn-ford', data: { of: GREY, men: 300 } } as never).bows(110, 'sarn-ford');
  ask(w, 109, 'cold-kitchen').was(108, { kind: 'siege.set', where: 'l:cold-kitchen', data: { of: GREY } } as never).bows(95, 'cold-kitchen');
  expect(how(w)).toEqual(['cold-kitchen held well', 'sarn-ford army well', 'white-well asked well']);
});
it('a season later it can be said how they fared, and harm is known at once', () => {
  const w = start().bows(200, 'white-well').bows(100, 'sarn-ford').bows(20, 'cold-kitchen').bows(10, 'low-ferry');
  w.was(150, { kind: 'raid.done', where: 'l:white-well', data: { of: GREY, took: {} } } as never).was(5, { kind: 'person.taken', who: [headOf('low-ferry')], data: { by: GREY } } as never);
  expect(how(w)).toEqual(['low-ferry first badly', 'cold-kitchen first not yet', 'sarn-ford first well', 'white-well first badly']);
});
it('nobody compares what they have not heard of', () => {
  const w = start().bows(100, 'white-well', [grey]).bows(95, 'sarn-ford');
  expect(w.list().map((x) => x.of)).toEqual(['w:sarn-ford']);
});
it('coming early pays if it went well for the early ones and badly for the late ones, and if all fared alike it does not matter', () => {
  const won = (x: string): Won => { const [h, f] = x.split(' '); return { who: far, of: GREY, at: 0, how: h as Won['how'], fared: f as Won['fared'], facts: ['f:x'] }; };
  expect(early(['first well', 'asked well', 'storm badly'].map(won)).n).toBe(1);
  expect(early(['first well', 'storm well'].map(won)).n).toBe(0);
  expect(early(['first well'].map(won)).n).toBe(0);
  expect(early(['first badly', 'storm badly'].map(won)).n).toBe(-1);
  expect(early(['storm badly'].map(won)).n).toBe(0);
  expect(early([]).n).toBe(0);
});
it('how somebody came is read at their own home, and from who was beaten there', () => {
  const w = start(), won = (of: PowerId, over: PowerId, where: PlaceId): object => ({ kind: 'field.won', by: grey, where, data: { of, over, men: [300, 100], lost: 5 } });
  // Rescued from Sarn Ford at his own gate, he comes unasked.
  w.was(125, won(GREY, 'w:sarn-ford', 'l:white-well') as never).bows(120, 'white-well');
  // He gives in as a guest at Grey Stairs, where bands come home every week, and his own land is raided later.
  const at: PlaceId = 'l:grey-stairs', by = headOf('cold-kitchen');
  w.was(117, { kind: 'band.arrived', where: at, data: { of: GREY, men: 50 } } as never).was(115, { kind: 'yielded', by, who: [grey], where: at, act: { by, verb: 'yield', to: [grey], venue: 'hall', at, before: [], about: 'w:cold-kitchen', say: null, give: [], want: [], until: null }, data: { to: GREY, place: null } } as never);
  w.was(60, { kind: 'raid.done', where: 'l:cold-kitchen', data: { of: GREY, took: {} } } as never);
  expect(how(w)).toEqual(['cold-kitchen first badly', 'white-well first well']);
});
it('a village that follows its chief does not replace his story, and an oath counts like any other way over', () => {
  const w = start().was(140, { kind: 'siege.set', where: 'l:white-well', data: { of: GREY } } as never).was(120, { kind: 'place.left', where: 'l:white-well', by: headOf('white-well'), data: { from: 'w:white-well', to: GREY } } as never);
  w.was(110, { kind: 'place.left', where: 'l:five-elms', by: 'p:warden', data: { from: 'w:white-well', to: GREY } } as never);
  w.was(100, { kind: 'place.joined', where: 'l:low-ferry', by: headOf('low-ferry'), data: { from: 'w:low-ferry', to: GREY } } as never);
  expect(how(w)).toEqual(['low-ferry first well', 'white-well held well']);
});
it('whoever dies of illness years later has not fared badly', () => {
  const w = start().bows(300, 'white-well'), chief = headOf('white-well');
  w.s.slices.court.people[chief]!.dead = w.now - 20 * DAY;
  w.s.slices.rivals.powers['w:white-well']!.head = null;
  for (const p of Object.values(w.s.slices.land.places)) { if (p.holder === chief) p.holder = null; if (p.voice === chief) p.voice = null; }
  w.was(20, { kind: 'person.died', who: [chief], data: { of: 'illness' } } as never);
  expect(how(w)).toEqual(['white-well first well']);
});
it('whoever came over and was left alone when somebody raided them has fared badly, and whoever was helped has not', () => {
  const raid = (at: PlaceId): object => ({ kind: 'raid.done', where: at, data: { of: 'w:sarn-ford', took: {} } }), fight = { kind: 'field.lost', where: 'l:sarn-ford', by: grey, data: { of: GREY, to: 'w:sarn-ford', men: [100, 300], lost: 20 } };
  const w = start().bows(200, 'white-well').bows(195, 'cold-kitchen');
  w.was(150, raid('l:white-well') as never).was(140, raid('l:cold-kitchen') as never);
  expect(how(w)).toEqual(['cold-kitchen first badly', 'white-well first badly']);
  // He rode, and that he lost does not count against him. Whoever has not heard of it still thinks that he stayed at home.
  expect(how(start().bows(200, 'white-well').was(150, raid('l:white-well') as never).was(130, fight as never))).toEqual(['white-well first well']);
  expect(how(start().bows(200, 'white-well').was(150, raid('l:white-well') as never).was(130, { kind: 'band.arrived', where: 'l:white-well', data: { of: GREY, men: 90 } } as never, [grey]))).toEqual(['white-well first badly']);
  expect(how(start().bows(200, 'white-well').was(20, raid('l:white-well') as never))).toEqual(['white-well first well']);
});
