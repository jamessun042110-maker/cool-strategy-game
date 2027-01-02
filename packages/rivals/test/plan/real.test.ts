/** The rulers of a country that exists begin as who they were. */
import { describe, expect, it } from 'vitest';
import type { Casting, Content, Fact, Figure, Make, PersonId, PowerId } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { stubs } from '@holds/stubs';
import { PARTS, whole } from '@holds/whole';
import { World } from '../play.ts';

const KERAIT: PowerId = 'w:kerait', TATAR: PowerId = 'w:tatar', JIN: PowerId = 'w:jin', YOU: PersonId = 'p:you';
/** Whom Court was asked to make. The stand-in for Court gives no posts to other rulers' people. */
let asked: Casting[] = [];
const court: Make<'court'> = (kit) => { const p = stubs.court(kit); return { ...p, system: { ...p.system, begin(setup, c, cast) { asked = [...cast]; return p.system.begin(setup, c, cast); } } }; };
const begin = (content: Content): World => new World(whole(content, PARTS.filter((x) => x !== 'rivals'), { instead: { court } }));
const togrul = steppe.figures!.find((f) => f.id === steppe.realms!.find((w) => w.id === KERAIT)!.head)!;
/** Three people beside him: one who can speak, one who can count, and one who has learnt nothing that a post asks for. */
const beside = (id: PersonId, as: Figure['as'], skill: Figure['skill']): Figure => ({ ...togrul, id, name: id.slice(2), as, kin: [], skill, card: {}, tells: [] });
const more: Content = {
  ...steppe,
  figures: [...steppe.figures!, beside('p:old-adviser', 'council', { speak: 5 }), beside('p:his-son', 'heir', { count: 3, speak: 2 }), beside('p:his-aunt', 'council', {})],
  realms: steppe.realms!.map((w) => (w.id === KERAIT ? { ...w, heir: 'p:his-son' as const } : w)),
};

describe('in a country that exists', () => {
  const w = begin(steppe), { powers } = w.s.slices.rivals;
  it('every realm has its name, its title, its peoples and whoever stands above it', () => {
    for (const x of steppe.realms!) {
      expect(powers[x.id], x.id).toMatchObject({ name: x.name, seat: x.seat, under: x.under, peoples: x.peoples, title: { is: x.title, rests: null } });
      if (x.head) expect(powers[x.id]!.head).toBe(x.head);
    }
  });
  it('and the player sees all of that on the first day, and no war yet', () => {
    const seen = w.view(YOU).powers, of = (id: PowerId) => seen.find((p) => p.id === id)!;
    expect(of(KERAIT)).toMatchObject({ name: 'Keraits', title: 'khan', peoples: ['n:kerait'], under: null });
    expect(of(TATAR).under?.value).toBe(JIN);
    expect(seen.filter((p) => p.war)).toEqual([]);
  });
  it('hears later than it happens that somebody answers to another ruler now', () => {
    const late = begin(steppe), head = late.s.slices.rivals.powers[TATAR]!.head!, now = late.now;
    late.s.slices.rivals.powers[TATAR]!.under = KERAIT;
    late.s.facts['f:test-under'] = { id: 'f:test-under', kind: 'ruler.under', at: now, where: null, by: head, who: [], act: null, charges: [], cause: [], seenBy: [head], data: { of: TATAR, from: JIN, to: KERAIT } } as unknown as Fact;
    (late.s.about[TATAR] ??= []).push('f:test-under');
    const under = (who: PersonId): PowerId | undefined => late.view(who).powers.find((p) => p.id === TATAR)!.under?.value;
    expect([under(YOU), under(head)]).toEqual([JIN, KERAIT]);
  });
});

it('whoever sat at the table in truth sits there, on the post they can fill best, and only the rest is invented', () => {
  const w = begin(more), { council } = w.s.slices.rivals.powers[KERAIT]!, job = (who: PersonId): string | undefined => asked.find((x) => x.id === who && x.job)?.job;
  expect(council).toEqual(expect.arrayContaining(['p:old-adviser', 'p:his-son']));
  expect(council).not.toContain('p:his-aunt');
  expect(new Set(council).size).toBe(council.length);
  expect(job('p:old-adviser')).toBe('envoy');
  expect(job('p:his-son')).toBe('steward');
  expect(council.length).toBe(begin(steppe).s.slices.rivals.powers[KERAIT]!.council.length);
});
