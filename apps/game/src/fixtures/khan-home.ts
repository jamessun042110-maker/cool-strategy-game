import type { Form, KnownPlace, PlaceId } from '@holds/contracts';
import { form, moment } from '@holds/contracts/canned/parts/say';
import { CAMP, P, line, on, view as make } from './khan.ts';
import { brief } from '../country/brief.ts';

const now = on(18, 30, 20), m = moment(now), day = (n: number) => on(6, 0, 20 + n);
const place = (id: string, name: string, x: number, y: number, whose: string, tents: number | null, more: Partial<KnownPlace> = {}): KnownPlace => ({ id: `l:${id}`, name, kind: 'pasture' as KnownPlace['kind'], people: 'n:mongol', x, y, whose: m.saw(whose as never), proven: true, garrisoned: m.saw(false), households: tents === null ? null : m.told(P.arslan.id, tents, now - 30 * 1440), wall: null, works: null, holder: null, voice: null, ...more });
const about = (id: string) => [`l:${id}` as PlaceId];
const f = (verb: Form['verb'], to: string[], id: string, costs: number, more: Partial<Form> = {}): Form => form(verb, CAMP, 'hall', to as never, costs, { about: about(id), ...more });
export const view = make(now, CAMP, {
  gear: 'watch',
  matters: [
    { about: 'f:20/1', at: 'l:khorkhonag', line: line(P.kadan.id, "Jamuka's men have stolen forty of your horses. Your brother wants to ride after them.", now - 90), due: null, nearest: P.kadan.id },
    { about: 'f:18/1', at: 'l:avarga', line: line(P.chagan.id, 'Two clans want the same summer pasture, and both have sworn to you.', now - 900), due: m.saw(on(6, 0, 31)), nearest: P.chagan.id },
    { about: 'f:19/4', at: 'l:black-forest', line: line(P.esen.id, 'Togrul wants to know if you still call him father.', now - 300), due: m.saw(day(6)), nearest: P.esen.id },
    { about: 'f:20/2', at: `${CAMP}/smiths`, line: line(null, 'The iron runs out in nine days.', now - 90), due: null, nearest: null },
  ],
  strip: [
    { at: day(9), label: line(null, 'The fires go out.', now, { fact: 'f:20/2' }) },    { at: on(23, 0, 20), label: line(null, 'He rides tonight.', now, { fact: 'f:20/1' }) }, { at: on(6, 0, 31), label: line(null, 'The bigger clan takes it.', now, { fact: 'f:18/1' }) }, { at: day(6), label: line(null, 'Togrul takes it as a no.', now, { fact: 'f:19/4' }) },
  ] as never,
  places: [place('blue-lake', 'Blue Lake', 0, 0, 'w:you', 400), place('deluun', 'Deluun', 200, -110, 'w:tayichiud', 700), place('avarga', 'Avarga', 10, 100, 'w:you', 900)],
  can: [form('wait', CAMP, 'hall', [], 1440), f('order', [P.arslan.id, P.kadan.id], 'deluun', 15, { aims: ['learn'] as never }), f('ask', [P.arslan.id], 'deluun', 15), f('go', [], 'deluun', 5760), ...['tent', 'felt', 'families', 'smiths', 'bows', 'stores', 'newcomers', 'horses'].map((s) => form('see', `${CAMP}/${s}` as PlaceId, 'hall', [], 240))],
  brief, counts: [{ n: '2,700', of: 'riders, if you call everybody now' }, { n: 'Six weeks', of: 'of food in the stores. Then there is milk' }],
  campPage: {
    title: 'Your camp at Blue Lake', sub: '400 tents. The people here work without orders from you. Press a place to go there.',
    places: [
      { id: `${CAMP}/tent`, kind: 'khan', tents: 80, busy: 2, name: 'Your tent', now: null }, { id: `${CAMP}/felt`, kind: 'felt', tents: 72, busy: 2, stock: 2, name: "The widows' tents", now: 'making felt for forty new tents' }, { id: `${CAMP}/families`, kind: 'families', tents: 100, busy: 2, stock: 2, name: 'The old families', now: 'moving to summer grass in May' },
      { id: `${CAMP}/smiths`, kind: 'smiths', tents: 45, busy: 2, stock: 1, name: "The smiths' row", now: 'three of four fires burn. 90 arrowheads a day' }, { id: `${CAMP}/bows`, kind: 'bows', tents: 27, busy: 2, stock: 1, name: 'The bow makers', now: 'a bow begun today is ready next spring' }, { id: `${CAMP}/stores`, kind: 'stores', tents: 0, busy: 1, stock: 1, name: 'Your stores', now: null },
      { id: `${CAMP}/newcomers`, kind: 'newcomers', tents: 31, busy: 2, stock: 1, name: 'The newcomers', now: '31 families who left Jamuka. Nobody has talked to them yet' }, { id: `${CAMP}/horses`, kind: 'horses', tents: 20, busy: 2, stock: 2, name: 'The horse herders', now: '300 foals so far this spring' },
    ],
    have: [{ n: '2,700', of: 'riders, if everybody comes', says: '31 more since March' }, { n: '5,000', of: 'horses fit for war', says: 'in autumn 13,000' }, { n: '2,100', of: 'good bows', says: 'a new one takes a year' }, { n: '18', of: 'arrows for each rider', says: 'a hard battle takes 30', low: true }, { n: '130', of: 'men with armour', says: 'most of it leather' }, { n: '9 days', of: 'of iron', says: 'two carts are late', low: true }, { n: '6 weeks', of: 'of food', says: 'then there is milk' }],
    counted: 'Sorgan, who keeps your stores, counted this on 18 April. Nobody has counted the sheep.',
  },
  isTo: { 'l:deluun': { short: line(null, '', now), long: line(null, "Targutai's land, four days' ride from your camp. You were born here.", now) } },
});
