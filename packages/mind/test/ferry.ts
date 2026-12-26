/** The worked example of docs/plan/people.md, section 18: Low Ferry, the widow's grain, and four people who see one judgement. */
import type { Fact } from '@holds/contracts';
import { DAY, goal, say, World, YOU } from './world.ts';

export function ferry(): { w: World; judgement: Fact; theft: Fact; oath: Fact } {
  const w = new World(), town = 'l:ferry' as const, shrine = 'l:ferry/shrine' as const;
  w.now = 20 * DAY;
  w.person('p:bredo', 'LSI-NHDC-L');
  w.person('p:radda', 'SEE-CDHN', { courage: 4 }, {
    want: goal('gets', 'p:radda', 'b:morl'), settlesFor: goal('returns', 'p:morl'), caresFor: ['p:morl'], elsewhere: ['l:herds'], rolls: { pro: 60, con: 0, silence: 0 },
  });
  w.person('p:oshenne', 'EIE-CNHD', {}, { protects: shrine });
  w.person('p:corrow', 'SEI-HNCD', {}, { fear: goal('learns', YOU, 'f:spears') });
  w.person('p:morl', 'SLE-DCNH');
  w.person('p:widow', 'ESI-NHDC');
  w.place(town, { holder: YOU, voice: 'p:corrow' });
  w.post('quartermaster', 'p:bredo');
  w.post('side_captain', 'p:radda');
  w.post('priest', 'p:oshenne');
  w.band('b:morl', 'p:morl', 30);
  const spears = w.fact('sign', { line: 'sign.cart-tracks' }, { by: null, seenBy: ['p:corrow'] });
  w.s.slices.mind.silences['p:corrow'] = [{ fact: spears.id, about: YOU, rung: 2, because: 'self' }];
  const oath = w.fact('vow.made', { vow: 'v:oath' }, { who: ['p:oshenne', 'p:corrow'], where: shrine, seenBy: [YOU, 'p:oshenne', 'p:corrow'] });
  w.now += 10 * DAY;
  const theft = w.fact('stock.drawn', { from: town, stock: 'grain', n: 12, to: null }, {
    by: 'p:morl', who: ['p:widow'], charges: [{ fn: 'P', size: 2, sign: -1, mode: 'pressed', on: ['p:widow'], harm: true }], seenBy: ['p:morl', 'p:widow'],
  });
  w.s.slices.court.heard[YOU]!.push({ fact: theft.id, as: theft.data, from: 'p:widow', at: w.now, how: 'told' });
  w.now += DAY;
  const judgement = w.does('judge', ['p:morl'], {
    before: ['p:bredo', 'p:radda', 'p:oshenne', 'p:corrow', 'p:widow'], about: theft.id, want: [goal('loses', 'p:morl', 'b:morl')], give: [goal('gets', town, 's:grain', 12)],
    say: say('settle', theft.id, { why: oath.id, means: { stock: { grain: 12 }, bands: [], people: [] } }),
  }, 'judged');
  return { w, judgement, theft, oath };
}
