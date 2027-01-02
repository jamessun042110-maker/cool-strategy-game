import { describe, expect, it } from 'vitest';
import type { FactOf, Form, PlaceId, Sentence } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { DAY, Reign } from './play.ts';

/** Stand-ins on the real map, with the real voice, because a warning nobody can read warns nobody. */
const k = whole(steppe, PARTS.filter((x) => x !== 'voice'), { watched: true }), MONTH = 30 * DAY;
const riders = (r: Reign): Form[] => r.view.can.filter((f) => f.means?.bands.length);
const warned = (r: Reign, at: PlaceId): string[] => riders(r).flatMap((f) => f.warns ?? []).filter((w) => w.at === at).map((w) => w.line.text);

/** Names and owners are World's to change, so they are looked up: the first land over the border, and the realm that holds it. */
const ours = steppe.realms!.find((w) => w.id === 'w:you')!.lands.map((x) => x.at), holder = (at: string | null): string | undefined => steppe.realms!.find((w) => w.lands.some((l) => l.at === at))?.id;
const way = steppe.ways!.find((r) => r.over && ours.includes(r.a) !== ours.includes(r.b) && holder(r.a) && holder(r.b))!, NEXT = ours.includes(way.a) ? way.b : way.a, THEIRS = steppe.realms!.find((w) => w.id === holder(NEXT))!;
const nameOf = (at: PlaceId): string => steppe.lands!.find((l) => l.id === at)!.name;

describe('the real country', () => {
  it('opens in April 1190, and the year on the page changes with January', () => {
    const r = new Reign(k);
    expect(r.view.date).toMatchObject({ year: 1, season: 'spring', month: 2, real: { year: 1190, month: 4 } });
    expect(r.now).toBe(steppe.sheets![0]!.begins!.opens);
    r.until(10 * MONTH + 360);
    expect(r.view.date).toMatchObject({ year: 1, season: 'winter', month: 11, real: { year: 1191, month: 1 } });
  });
  it('keeps the first night until morning, whatever minute it opens in', () => {
    const r = new Reign(k), dawn = r.now - (r.now % DAY) + DAY + 360;
    expect(r.view.gear).toBe('watch');
    expect(r.view.opened).toBe(r.now);
    expect(r.view.door).toHaveLength(1);
    while (r.now < dawn) r.wait();
    expect([r.now, r.view.door.length]).toEqual([dawn, 1]);
  });
  it('has every land of the map in it, and whoever lived there by name', () => {
    const r = new Reign(k), { places } = r.s.slices.land, { powers } = r.s.slices.rivals;
    expect(Object.keys(places).sort()).toEqual(steppe.lands!.map((l) => l.id).sort());
    for (const w of steppe.realms!) {
      expect(powers[w.id]).toMatchObject({ name: w.name, title: { is: w.title }, peoples: w.peoples, under: w.under });
      for (const x of w.lands) expect(places[x.at]).toMatchObject({ answersTo: w.id, held: x.held });
    }
    for (const f of steppe.figures!) expect(r.s.slices.court.people[f.id]).toMatchObject({ name: f.name, sex: f.sex });
  });
  it('shows one border for each neighbour, and nothing that lies between two others', () => {
    const r = new Reign(k), seams = steppe.edges!.filter((e) => e.sides.filter((x) => ours.includes(x!)).length === 1);
    const { borders = [] } = r.view, neighbours = new Set(seams.map((e) => r.s.slices.land.places[e.sides.find((x) => x && !ours.includes(x)) ?? 'l:']?.answersTo).filter(Boolean));
    expect(new Set(borders.map((b) => b.with))).toEqual(neighbours);
    for (const b of borders) for (const e of b.along) expect(seams.map((x) => x.id)).toContain(e);
  });
});

describe('a border at peace', () => {
  it('is named on the form before riders are sent over it, and no land of your own is', () => {
    const r = new Reign(k);
    expect(warned(r, NEXT)[0]).toContain(`${nameOf(NEXT)} belongs to the ${THEIRS.name}. `);
    for (const at of ours) expect(warned(r, at)).toEqual([]);
    // Nobody holds the desert. What the warning is about is the land on the way there.
    for (const l of steppe.lands!.filter((x) => x.people === null)) for (const text of warned(r, l.id)) expect(text).not.toContain(l.name);
  });
  it('is crossed by whoever comes over it under arms, and a goal can wait for that', () => {
    const r = new Reign(k), band = Object.values(r.s.slices.war.bands).find((b) => b.of === 'w:you')!, goal = { that: 'crosses', who: 'w:you', what: NEXT } as const;
    const say: Sentence = { aim: 'hold', about: null, at: null, by: null, means: { stock: {}, bands: [band.id], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [] };
    // Somebody may catch up with them on the road, and then they ride on.
    for (let n = 0; n < 9 && r.view.at !== NEXT; n++) r.do('go', { at: NEXT, say });
    const crossed = (r.made('border.crossed') as FactOf<'border.crossed'>[]).find((f) => f.data!.by === 'w:you' && f.where === NEXT);
    expect(crossed?.data).toMatchObject({ of: THEIRS.id, men: band.men });
    expect(steppe.edges!.find((e) => e.id === crossed!.data!.over)?.sides).toContain(NEXT);
    const now = r.now;
    r.wait(goal);
    expect(r.now).toBe(now);
    // Whoever stands there already crosses nothing by staying.
    expect(warned(r, NEXT)).toEqual([]);
  });
});

describe('the book', () => {
  it('has a page to turn to, and it is empty until Chronicle writes one', () => {
    const r = new Reign(k);
    expect(k.book(r.s)).toEqual({ entries: [], more: false });
    expect(k.book(r.s, { before: 3, sort: 'war' })).toEqual({ entries: [], more: false });
  });
});
