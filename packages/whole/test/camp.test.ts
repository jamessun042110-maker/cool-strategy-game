import { describe, expect, it } from 'vitest';
import type { Form } from '@holds/contracts';
import { content, steppe } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { Reign } from './play.ts';

/** Stand-ins on the real map, with the real voice, so that every word of the camp can be read. */
const words = PARTS.filter((x) => x !== 'voice'), k = whole(steppe, words, { watched: true });
const walk = (r: Reign, spot: string): Form | undefined => r.view.can.find((f) => f.verb === 'see' && f.at === spot);

describe('the camp of the leader', () => {
  it('has crafts and quarters with names, and says what each is at and what holds it up', () => {
    const { camp, count } = new Reign(k).view, all = [...camp!.crafts, ...camp!.quarters];
    expect(new Set(all.map((x) => x.spot)).size).toBe(all.length);
    expect([camp!.crafts.length, camp!.quarters.length]).toEqual([6, 6]);
    for (const x of all) expect([x.name, x.does.text].filter((t) => /^[a-z]/.test(t) || t.includes('.does.'))).toEqual([]);
    for (const x of camp!.crafts) expect(x.held!.text).not.toMatch(/^craft\./);
    expect(count!.find((x) => x.what === 'arrows' && x.per === 'rider')!.note!.text).toMatch(/battle/);
  });
  it('can be walked into, and then shows what there is to see beside the talk', () => {
    const r = new Reign(k), { camp } = r.view, here = camp!.crafts.find((x) => x.kind === 'smiths')!;
    while (!walk(r, here.spot)) r.wait();
    const f = walk(r, here.spot)!;
    r.do('see', { at: f.at, venue: f.venue, to: f.to.slice(0, 1) });
    const { scene } = r.view;
    expect(scene).toMatchObject({ kind: 'meeting', visit: { what: here.id, matters: [] } });
    expect(scene.kind === 'meeting' && scene.visit!.signs.map((x) => x.line.text)[0]).toMatch(/iron/);
  });
  it('is not there in the country that is dealt, where nothing changes', () => {
    const r = new Reign(whole(content, words, { watched: true }));
    expect([r.view.camp, r.view.count, r.view.knowHow]).toEqual([undefined, undefined, undefined]);
  });
});
