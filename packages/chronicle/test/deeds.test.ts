import { describe, expect, it } from 'vitest';
import type { Fact } from '@holds/contracts';
import { behind } from '../src/behind.ts';
import { captions } from '../src/caption.ts';
import { deedOf, shown } from '../src/deeds.ts';
import { act, AWAY, bench, comes, content, grain, HOME, YOU } from './bench.ts';
import { Reign, withStubs } from './reign.ts';

const [KIT, MARSH] = AWAY as [`p:${string}`, `p:${string}`];

describe('which deed gets which picture', () => {
  it('sews a broken word as what was missing: goods, somebody who did not come, or the word itself', () => {
    const b = bench(), broken = (give: Parameters<typeof act>[3]) => deedOf(b.fact('vow.broken', { vow: b.vow(act('promise', YOU, [KIT], give)).id }, { by: YOU, who: [KIT] }), b.s)!;
    expect(broken({ give: [grain(40, KIT)] })).toMatchObject({ shows: 'short-measure', cast: [YOU, KIT], n: 40 });
    expect(broken({ give: [comes(YOU, HOME)] })).toMatchObject({ shows: 'arriving-late', cast: [YOU, KIT] });
    expect(broken({ give: [{ that: 'stays', who: YOU, what: HOME }] }).shows).toBe('broken-oath');
    expect(broken({ give: [comes(MARSH, HOME)] }).shows, 'somebody else did not come').toBe('broken-oath');
  });
  it('does not put somebody in the picture who only heard the promise and gets nothing', () => {
    const b = bench(), v = b.vow(act('promise', YOU, [KIT], { give: [grain(40, MARSH)] }));
    expect(deedOf(b.fact('vow.broken', { vow: v.id }, { by: YOU, who: [KIT] }), b.s)!.cast).toEqual([YOU]);
  });
  it('sews a refused gift, but not the first no of somebody who only says it to be polite', () => {
    const b = bench(), no = (line: string) => b.fact('answered', { does: 'refuses', asksFor: null }, { by: KIT, who: [YOU], act: act('offer', YOU, [KIT], { give: [grain(20, KIT)] }), because: [{ kind: 'custom', weight: 1, fact: null, fn: null, line }] as never });
    const meant = no('custom.third-no.broken'), polite = no('custom.third-no.told');
    expect(deedOf(meant, b.s)).toMatchObject({ shows: 'refused-gift', cast: [YOU, KIT] });
    expect(deedOf(polite, b.s)).toBeNull();
    const later = b.fact('quarrel', null, { by: YOU, who: [KIT], cause: [meant.id, polite.id] });
    expect(behind(later, b.s)).toEqual([later.id, meant.id]);
  });
  it('knows a town that opened its gate from a town that was taken', () => {
    const b = bench(), siege = b.fact('siege.set', null, { by: MARSH, where: 'l:cold-kitchen' }), where = 'l:cold-kitchen';
    expect(deedOf(siege, b.s)!.shows).toBe('gate-shut');
    expect(deedOf(b.fact('gate.opened', null, { by: KIT, who: [MARSH], where, act: act('order', KIT, [MARSH]) }), b.s)!.shows).toBe('gate-opened');
    expect(deedOf(b.fact('gate.opened', null, { by: MARSH, who: [KIT], where, cause: [siege.id] }), b.s)!.shows).toBe('entering');
  });
  it('leaves the stool of whoever could not go on empty, and not that of whoever stood beside them', () => {
    const b = bench();
    expect(deedOf(b.fact('broke-down', null, { by: KIT, who: [MARSH] }), b.s)).toMatchObject({ shows: 'empty-stool', cast: [KIT] });
    expect(deedOf(b.fact('post.empty', { post: 'j:steward@l:two-ovens' }, { who: [MARSH] }), b.s)).toMatchObject({ shows: 'empty-stool', cast: [MARSH] });
  });
  it('shows whoever holds the place when the river comes, and nobody when it is the sky over all of them', () => {
    const b = bench(), at = 'l:cold-kitchen';
    expect(deedOf(b.fact('sky.flood', null, { where: at }), b.s)).toMatchObject({ shows: 'flood', cast: [b.s.slices.land.places[at]!.holder] });
    expect(deedOf(b.fact('sky.bad-harvest', null, { where: null }), b.s)).toMatchObject({ shows: 'drought', cast: [] });
  });
  it('keeps a wrong number wrong', () => {
    const b = bench(), f = b.fact('place.burned', { households: 60 }, { by: MARSH });
    expect(deedOf(f, b.s, { households: 200 })!.n).toBe(200);
    expect(deedOf(f, b.s)!.n).toBe(60);
    const won = b.fact('field.won', { of: 'w:two-ovens', over: 'w:grey-stairs', lost: 28 } as never, { by: MARSH }), died = b.fact('person.died', { of: 'violence', old: false } as never, { who: [KIT] });
    expect(deedOf(won, b.s, { ...won.data, lost: 50 } as never)!.n).toBe(50);
    expect(deedOf(died, b.s, { of: 'accident', old: false } as never)!.marks).toContain('accident');
  });
  it('sews both of them at a wedding, and the promise to marry is not sewn as well', () => {
    const b = bench(), v = b.vow(act('promise', KIT, [MARSH], { give: [{ that: 'marries', who: KIT, what: MARSH }] }));
    expect(deedOf(b.fact('person.married', null, { who: [KIT, MARSH] }), b.s)).toMatchObject({ shows: 'marriage', cast: [KIT, MARSH] });
    expect(deedOf(b.fact('vow.kept', { vow: v.id }, { by: KIT, who: [MARSH] }), b.s)).toBeNull();
    expect(deedOf(b.fact('vow.broken', { vow: v.id }, { by: KIT, who: [MARSH] }), b.s)!.shows).toBe('broken-oath');
  });
  it('sews an envoy where an envoy swore, and names the lord only in words that hold from afar', () => {
    const b = bench(), HEAD: `p:${string}` = 'p:head-grey-stairs', words = act('swear', YOU, [HEAD], { before: ['p:steward'], at: 'l:grey-stairs' }), oath = b.vow(words, { kind: 'oath' });
    const sworn = b.fact('vow.made', { vow: oath.id }, { by: YOU, who: [HEAD], act: words, where: 'l:grey-stairs', seenBy: [HEAD, 'p:steward'] });
    expect(deedOf(sworn, b.s)).toMatchObject({ shows: 'oath', cast: ['p:steward', HEAD], named: [YOU, HEAD] });
    expect(deedOf(sworn, b.s)!.marks).not.toContain('you');
    const joined = b.fact('place.joined', { from: null, to: 'w:you' }, { by: KIT, where: 'l:cold-kitchen', seenBy: [KIT], cause: [b.fact('vow.made', { vow: oath.id }, { by: YOU, who: [KIT], act: { ...words, to: [KIT] }, where: 'l:cold-kitchen', seenBy: [KIT, 'p:steward'] }).id] });
    expect(deedOf(joined, b.s)).toMatchObject({ shows: 'kneeling', cast: [KIT, 'p:steward'], named: [KIT, YOU] });
    const said = (key: string): string[] => { const c = captions(content.lines.filter((l) => l.key.startsWith('caption.kneeling.') ? l.key.startsWith(key) && l.text.includes('{b}') : true)); return [c.text(c.choose(deedOf(joined, b.s)!, 'flat', joined, b.c))]; };
    expect(said('caption.kneeling.plain')[0]).toMatch(/ANSWERS TO THE WARDEN NOW/);
    expect(said('caption.kneeling.flat')[0]).toMatch(/^(?!THE WARDEN).* WAS GIVEN A CHEESE/);
  });
  it('leaves out whoever was not there: a gift sent by letter, an orderer at home', () => {
    const b = bench(), letter = act('share', YOU, [MARSH], { venue: 'letter', give: [grain(20, MARSH)] });
    expect(deedOf(b.fact('shared', null, { by: YOU, who: [MARSH], act: letter, seenBy: [YOU, 'p:steward'] }), b.s)).toMatchObject({ shows: 'gift', cast: [YOU], named: [YOU, MARSH], n: 20 });
    expect(deedOf(b.fact('shared', null, { by: YOU, who: [MARSH], act: letter, seenBy: [YOU, MARSH] }), b.s)!.named).toBeUndefined();
    const order = b.fact('order.given', null, { by: YOU, who: [KIT] });
    expect(deedOf(b.fact('order.done', { aim: 'count' } as never, { by: KIT, where: 'l:cold-kitchen', cause: [order.id], seenBy: [KIT] }), b.s)).toMatchObject({ shows: 'counting', cast: [KIT] });
  });
  it('puts whoever led on the field, and the rulers only into the plain words', () => {
    const b = bench(), at = b.s.slices.time.now, where = 'l:long-marsh', sides = { of: 'w:grey-stairs', over: 'w:you', men: [170, 200], lost: 6 } as never, seenBy = [MARSH, 'p:captain-you'] as (typeof MARSH)[], [head, own] = [b.s.slices.rivals.powers['w:grey-stairs']!.head, YOU];
    b.s.slices.rivals.powers['w:you']!.head = YOU;
    const won = b.fact('field.won', sides, { at, by: MARSH, where, seenBy });
    expect(deedOf(won, b.s), 'nobody knows who led the others').toMatchObject({ shows: 'line', cast: [MARSH], named: [MARSH, own] });
    b.fact('field.lost', { of: 'w:you', to: 'w:grey-stairs', men: [200, 170], lost: 43 } as never, { at, by: 'p:captain-you', where, seenBy });
    expect(deedOf(won, b.s)).toMatchObject({ shows: 'line', cast: [MARSH, 'p:captain-you'], named: [MARSH, own] });
    expect(deedOf(b.fact('field.won', sides, { at, by: null, where, seenBy }), b.s)).toMatchObject({ cast: [], named: [head, own] });
  });
  it('sews an evening at the table as a supper, with whoever lives there as the host, and a bridge only on nobody\'s ground', () => {
    const b = bench(), HEAD: `p:${string}` = 'p:head-grey-stairs', table = act('see', YOU, [HEAD], { venue: 'table' }), hall = act('see', YOU, [HEAD]);
    b.s.slices.rivals.powers['w:you']!.head = YOU;
    const met = (where: `l:${string}`, a: typeof hall) => deedOf(b.fact('met', null, { by: YOU, who: [HEAD], act: a, where }), b.s);
    expect(met('l:grey-stairs', table)).toMatchObject({ shows: 'supper', cast: [HEAD, YOU] });
    expect(met(HOME, table)).toMatchObject({ shows: 'supper', cast: [YOU, HEAD] });
    expect(met('l:grey-stairs', hall)).toMatchObject({ shows: 'petition', cast: [YOU, HEAD] });
    expect(met('l:red-ford', hall)).toMatchObject({ shows: 'meeting-on-a-bridge', cast: [YOU, HEAD] });
  });
  it('does not say of a town taken by storm that it left', () => {
    const b = bench(), where = 'l:cold-kitchen', data = { from: 'w:you', to: 'w:grey-stairs' } as never, take = act('go', MARSH, [], { say: { aim: 'take' } as never });
    const lost = b.fact('field.lost', null as never, { where: 'l:red-ford' }), gate = b.fact('gate.opened', null, { by: MARSH, where, act: take });
    expect(deedOf(b.fact('place.left', data, { by: KIT, where, cause: [gate.id] }), b.s)).toMatchObject({ shows: 'entering', cast: [MARSH, KIT] });
    expect(deedOf(b.fact('place.left', data, { by: KIT, where, cause: [lost.id] }), b.s), 'a battle elsewhere only moved them').toMatchObject({ shows: 'town-leaving' });
  });
  it('lets off whoever had promised, and nobody if one of the two has died', () => {
    const b = bench(), v = b.vow(act('promise', YOU, [KIT], { give: [grain(19, KIT)] })), released = b.fact('vow.released', { vow: v.id } as never, { by: YOU, who: [KIT] });
    expect(deedOf(released, b.s)).toMatchObject({ shows: 'pardon', cast: [KIT, YOU] });
    b.s.slices.court.people[KIT]!.dead = b.s.slices.time.now;
    expect(deedOf(released, b.s)).toBeNull();
  });
  it('knows whoever took the work away, whoever gave it up, and whose stool a death leaves empty', () => {
    const b = bench(), post = 'j:governor@l:thin-acre' as const, order = b.fact('order.given', null, { by: YOU, who: [MARSH] });
    expect(deedOf(b.fact('post.taken', { post, judged: null }, { who: [KIT], cause: [order.id] }), b.s)).toMatchObject({ shows: 'dismissal', cast: [YOU, KIT] });
    expect(deedOf(b.fact('post.taken', { post, judged: null }, { who: [KIT] }), b.s)).toMatchObject({ shows: 'empty-stool', cast: [KIT] });
    expect(deedOf(b.fact('post.empty', { post }, { by: KIT, who: [YOU] }), b.s)).toMatchObject({ shows: 'empty-stool', cast: [KIT] });
    const died = b.fact('person.died', { of: 'age', old: true } as never, { who: [MARSH] });
    expect(deedOf(b.fact('post.empty', { post }, { cause: [died.id] }), b.s)).toMatchObject({ shows: 'empty-stool', cast: [MARSH] });
  });
  it('has nobody weep at a grave who is dead or somewhere else', () => {
    const b = bench(), { people } = b.s.slices.court, died = (where: `l:${string}`, seenBy: (typeof KIT)[] = []) => deedOf(b.fact('person.died', { of: 'age', old: true } as never, { who: ['p:steward'], where, seenBy }), b.s)!.cast;
    people['p:steward']!.kin = [{ who: KIT, as: 'child' }] as never;
    expect(died(HOME), 'the child lives far away').toEqual(['p:steward', YOU]);
    expect(died(HOME, [KIT])).toEqual(['p:steward', KIT]);
    expect(died('l:red-ford')).toEqual(['p:steward']);
    people[YOU]!.dead = b.s.slices.time.now;
    expect(died(HOME)).toEqual(['p:steward']);
  });
  it('says when it was and whether the leader stands in it', () => {
    const b = bench(), d = deedOf(b.fact('quarrel', null, { at: 7 * 43200 + 23 * 60, by: KIT, who: [YOU] }), b.s)!;
    expect(d.marks).toEqual(expect.arrayContaining(['harvest', 'night', 'yours']));
    expect(d.marks).not.toContain('you');
  });
  it('finds a known picture and living people for whatever happens in three played reigns', () => {
    const met = new Set<string>();
    for (const seed of [2, 7, 11]) {
      const r = new Reign(withStubs(), seed);
      const seen = new Set<string>();
      for (let i = 0; i < 12; i++) {
        r.random(40, seed * 1000 + i * 40);
        for (const f of Object.values(r.s.facts) as Fact[]) {
          if (seen.has(f.id)) continue;
          seen.add(f.id);
          const d = deedOf(f, r.s);
          if (!d) continue;
          met.add(d.shows);
          expect(shown, f.kind).toContain(d.shows);
          for (const p of d.cast) expect(r.s.slices.court.people[p], `${f.kind} puts ${p} into a picture`).toBeDefined();
          expect(new Set(d.cast).size).toBe(d.cast.length);
          const why = behind(f, r.s);
          expect(why[0]).toBe(f.id);
          expect(why.length).toBeLessThanOrEqual(12);
          expect(why.every((id) => id in r.s.facts)).toBe(true);
        }
      }
    }
    expect(met.size).toBeGreaterThan(4);
  }, 60000);
});
