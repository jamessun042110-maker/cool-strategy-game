/** The end, in the eighteenth year. The cloth lies open and they come one at a time. Two have been. Teske is the third, and nobody says what she will do. */
import type { Face, View } from '@holds/contracts';
import { as, empty, form, onDate, picture, pose } from './parts/say.ts';
import { hem } from './parts/hem.ts';
import { dorrem, tibbroc, leader, names, nessit, older, place, powers, realm, roads, teske } from './parts/realm.ts';

const NOW = onDate(18, 4, 11, 16), HOME = 'l:eel-weir';
const { line, saw, told, known } = realm(NOW);
const old = (who: Face, p: Parameters<typeof pose>[0], more?: Parameters<typeof pose>[1]) => older(who, 17, pose(p, more));
const visitor = as(old(teske, 'still', { hands: 'gesture.T' }), pose('still', { hands: 'gesture.T' }), [{ what: 'tally cord', from: null }, { what: 'mourning thread', from: 'p:tibbroc' }]);
const days = (n: number) => NOW - n * 1440;
const wide = onDate(9, 9, 2, 12), burnt = onDate(11, 3, 19, 6), heir = onDate(14, 5, 5, 12), last = NOW - 1440;

export const view = {
  ...empty(NOW, older(leader, 17, pose('still', { tired: 3 })), HOME),
  scene: {
    kind: 'end', stage: 'they-come', who: [visitor],
    said: [
      line('p:teske', 'You sat up with the tablets for me in the second winter, when I could not see. I have brought a needle.', 'end.visit.owed', {
        fact: 'f:tablets', because: line('p:teske', 'I never said it at the time. You were busy with the bridge.', 'because.owed.S', { fact: 'f:tablets' }),
      }),
    ],
    did: [
      { who: 'p:oslet-son', how: 'cut', at: 'l:cold-kitchen' },
      { who: 'p:pell', how: 'stood', at: null },
      { who: 'p:teske', how: 'mended', at: 'l:nine-kilns' },
    ],
    codes: {}, nearest: null,
  },
  myByNames: [line('p:hesk', 'Short Loaf', 'byname.short-loaf', { at: onDate(1, 12, 11, 9) }), line('p:drusk', 'Counts to Ten', 'byname.counts-to-ten', { at: onDate(12, 2, 2, 9) })],
  table: [old(nessit, 'looking-down'), visitor, null, null, null, null, null],
  people: [
    known(old(nessit, 'looking-down'), saw(HOME), 'keeps the door'), known(visitor, saw(HOME), 'kept the stores'),
    known(old(dorrem, 'still'), saw(`${HOME}/gate`), 'keeps the gate'), known({ ...tibbroc, age: 45 }, null, 'died in the eleventh year'),
  ],
  places: [
    place(HOME, saw('w:you'), { proven: true, garrisoned: saw(true), households: told('p:nessit', 1410, days(140)), holder: saw('p:you'), wall: saw(2) }),
    ...(['l:thin-acre', 'l:ladder-ford', 'l:sarn-ford', 'l:iron-stair', 'l:nine-kilns', 'l:oxwait'] as const).map((id, i) => place(id, told('p:nessit', 'w:you', days(9 + 7 * i)), { proven: i !== 4 })),
    place('l:cold-kitchen', told('p:nessit', 'w:own:cold-kitchen', days(12))),
    place('l:sallow-weir', told('p:nessit', 'w:long-table', days(50))),
    place('l:long-table', told('p:nessit', 'w:long-table', days(30)), { garrisoned: told('p:nessit', true, days(30)) }),
    place('l:grey-stairs', told('p:nessit', 'w:ruvane', days(44)), { households: told('p:nessit', 0, days(44)) }),
  ],
  roads,
  powers,
  riders: { free: 0, back: [] },
  hem: [
    ...hem(NOW),
    picture({
      at: wide, shows: 'crossing', scrap: 'sail', cast: ['p:oddoc', 'p:you'], places: [HOME], sewnBy: 'p:hessa', margin: 'bent nail',
      caption: line('p:hessa', 'THE BRIDGE IS UP. ODDOC WALKED IT FIRST.', 'caption', { at: wide }), back: [line('p:oddoc', 'I had lent somebody a small boat once.', 'back', { at: wide })],
    }),
    picture({
      at: burnt, shows: 'burning-town', scrap: 'wall hanging', cast: ['p:tibbroc'], places: ['l:grey-stairs'], sewnBy: 'p:hessa', loose: true,
      caption: line('p:hessa', 'GREY STAIRS BURNED TWO DAYS. HARL WENT IN.', 'caption', { at: burnt }), back: [line('p:nessit', 'You told him to take it. You did not say what not to do.', 'back', { at: burnt })],
    }),
    picture({
      at: heir, shows: 'appointment', scrap: 'linen', cast: ['p:timsel', 'p:you'], places: [HOME], sewnBy: 'p:mip', margin: 'two spoons',
      caption: line('p:mip', 'TIMSEL WAS NAMED. HER BROTHER WALKED OUT.', 'caption', { at: heir }), back: [line('p:vennick', 'She is mine by blood and yours by supper.', 'back', { at: heir })],
    }),
    picture({
      at: last, shows: 'old-age', scrap: 'cloak', cast: ['p:you'], places: [HOME], sewnBy: 'p:mip', finished: false,
      caption: line('p:you', 'IT HELD WHILE SOMEBODY WAS THERE.', 'caption', { at: last }), back: [],
    }),
  ],
  names: { ...names, 'p:oslet-son': "Oslet's son", 'f:tablets': 'a night with the tablets' },
  can: [form('wait', HOME, 'hall', [], 0, { also: [line('p:nessit', 'There are four more in the yard.', 'end.more')] })],
} satisfies View;
