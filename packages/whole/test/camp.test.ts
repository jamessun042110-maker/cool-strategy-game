import { describe, expect, it } from 'vitest';
import type { Aim, CraftId, FactKind, Form, Minute, PlaceId, Quarter } from '@holds/contracts';
import { content, steppe } from '@holds/contracts/content';
import { PARTS, whole } from '@holds/whole';
import { kinds, Reign, say } from './play.ts';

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
  it('has quarters that can be given a right before everybody, and lose it again', () => {
    const r = new Reign(k), smiths = (): Quarter => Object.values(r.s.slices.land.city!.quarters).find((x) => x.kind === 'smiths')!, { id } = smiths(), water = { that: 'gets', who: id, what: 'g:water' } as const;
    while (!r.view.can.some((f) => f.verb === 'share' && f.goals?.give?.some((g) => g.who === id))) r.wait();
    const f = r.form('share', (x) => !!x.goals?.give?.some((g) => g.who === id)), at = f.about[0] as PlaceId, until = f.untils![1] as Minute;
    const facts = r.do('share', { venue: f.venue, about: at, give: [water], until }, (x) => x.goals?.give?.[0]?.who === id), made = facts.find((x) => x.kind === 'right.given')!;
    expect(smiths().rights).toEqual([{ what: 'g:water', at, by: r.view.me.id, before: made.seenBy.filter((p) => p !== r.view.me.id), given: made.id, until }]);
    expect(smiths().rights![0]!.before.length).toBeGreaterThan(0);
    // Nobody is given what they have.
    expect(r.view.can.some((x) => x.verb === 'share' && x.goals?.give?.some((g) => g.who === id && g.what === 'g:water'))).toBe(false);
    const sent = (aim: Aim) => (x: Form): boolean => x.verb === 'order' && x.venue !== 'letter' && x.aims.length === 1 && x.aims[0] === aim && x.about.includes(id);
    const back = r.form('order', sent('collect')), told = say({ aim: 'collect', about: id, means: { stock: {}, bands: [], people: [], rights: ['g:water'] } });
    r.do('order', { to: back.to.slice(0, 1), venue: back.venue, about: id, say: told }, sent('collect'));
    for (let i = 0; i < 6 && r.made('right.taken').length === 0; i++) r.wait();
    expect(r.made('right.taken').map((x) => x.data)).toEqual([{ from: id, what: 'g:water', given: made.id }]);
    expect(smiths().rights).toEqual([]);
  });
  it('gives for good what somebody was sent to give, also with the real Mind, who picks a day for the errand', () => {
    const r = new Reign(whole(steppe, ['court', 'land', 'affairs'], { watched: true })), fits = (x: Form): boolean => x.verb === 'order' && x.venue !== 'letter' && x.aims.length === 1 && x.aims[0] === 'grant';
    while (!r.view.can.some(fits)) r.wait();
    const f = r.form('order', fits), about = f.about[0]!;
    r.do('order', { to: f.to.slice(0, 1), venue: f.venue, about, say: say({ aim: 'grant', about, means: { stock: {}, bands: [], people: [], rights: ['g:judge'] } }) }, fits);
    for (let i = 0; i < 4 && r.made('right.given').length === 0; i++) r.wait();
    expect(r.made('right.given').map((x) => x.data)).toEqual([{ to: about, what: 'g:judge', at: null, until: null }]);
  });
  it('can leave a craft at home when the riders are called, and nobody who is not there', () => {
    const r = new Reign(k);
    while (!r.view.can.some((f) => f.verb === 'call')) r.wait();
    const f = r.form('call'), smiths = Object.keys(r.s.slices.land.city!.crafts).find((x) => x.startsWith('c:smiths')) as CraftId;
    expect(f.means!.stay).toContain(smiths);
    const call = (...stay: CraftId[]): FactKind[] => {
      const x = new Reign(k, 1, r.s);
      return kinds(x.do('call', { to: f.to.slice(0, 1), about: f.about[0]!, say: say({ aim: f.aims[0]!, about: f.about[0]!, means: { stock: {}, bands: [], people: [], stay } }) }));
    };
    expect(call(smiths)).not.toContain('cannot');
    for (const wrong of [[smiths, smiths], ['c:smiths@nowhere' as const]]) expect(call(...wrong)).toContain('cannot');
  });
});
