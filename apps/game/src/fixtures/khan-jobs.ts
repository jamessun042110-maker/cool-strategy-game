import { act, form } from '@holds/contracts/canned/parts/say';
import type { Job } from '../plainly.ts';
import { view as home } from './khan-home.ts';
import { CAMP, P, line, on } from './khan.ts';

const now = on(9, 0, 15), sokatai = P.altani;
const give = (says: string, follows: string) => ({ act: act({ by: 'p:you', to: [P.saran.id], verb: 'name', at: CAMP }), says: line(null, says, now), follows: line(null, follows, now) });
const job = (id: string, name: string, of: string): Job => ({ id, name, line: of, ask: `Who gets ${name.toLowerCase()}?`, means: '', given: null, who: [], answers: [] });
export const view = { ...home, now, names: { ...home.names, [P.saran.id]: 'Maral', [sokatai.id]: 'Sokatai', [P.chagan.id]: 'Hugen' }, can: [...home.can, form('name', CAMP, 'hall', [P.saran.id, sokatai.id, P.chagan.id], 60, { parts: ['about'] as never })], jobs: {
  title: 'Six jobs to give', sub: '15 April 1190, your fifth day as khan. Whoever gets a job decides things there without asking you.', note: 'You can take a job away again, but that person will hold it against you.',
  all: [
    { ...job('stores', 'The stores', 'Three people want it'), means: 'Whoever has the stores decides who gets food, wool and felt, and how much is kept for the winter.', who: [
      { id: P.saran.id, is: 'Runs your household', pro: 'Your mother: “She has never taken anything for herself.”', con: "Chagan, a chief: “My people won't let a servant count their sheep.”" }, { id: sokatai.id, is: 'Speaks for the widows', pro: 'Dorbei: “She fed us last winter, when everything was gone.”', con: 'Arslan: “She will give to the widows first. She always has.”' }, { id: P.chagan.id, is: 'Keeps them now, and did for your father', pro: 'He never gives food away without a witness.', con: 'He counts with knots and sticks, and only he can read them.' },
    ], answers: [give('Give it to Maral', 'then you need somebody else for your household'), give('Give it to Sokatai', 'then Chagan says that you put widows before him'), give('Leave it with Hugen', 'then nobody else can check what you have'), give('Leave it with Hugen, and let somebody young learn his knots', "then he asks if you don't trust him")] },
    job('horses', 'The horses', 'Your friend Yadir, or Jarchi, who looks after them now'), job('guard', 'The guard', 'Arslan leads it. Your brother Kadan wants it'), job('strangers', 'The strangers', 'Yusuf, a trader, or Chagan, your proudest chief'), job('works', 'The workshops', 'Dorbei for the smiths, or Sokatai for the widows'), job('judge', 'The judge', "Chagan again, or somebody who hasn't asked"),
  ],
} };
