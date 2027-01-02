import type { PersonId, Ref, Sort, Told, Written } from '@holds/contracts';
import { view as home } from './khan-home.ts';
import { P, on } from './khan.ts';

const now = on(18, 30, 105), day = (d: number, h = 9) => on(h, 0, d);
const told = (at: number, text: string, who: PersonId | null = null, more: Partial<Told> = {}): Told => ({ at, text, who, from: null, heard: at, ...more });
const entry = (n: number, at: number, text: string, sorts: Sort[], about: Ref[], more: Partial<Written> = {}): Written => ({ n, at, where: 'l:blue-lake', how: 'did', sorts, text, words: null, open: null, asked: null, knew: [], by: null, came: [], about, vow: null, ...more });
const entries = [
  entry(1, day(14, 6), 'You kept the herder Olar and offered nine horses for the dead man.', ['judgement', 'people'], [P.nogai.id, P.bolod.id, 'w:jadaran'], {
    where: 'l:blue-lake/ford', asked: told(day(14, 6), "Jamuka's cousin Bolad came with forty riders. He wanted Olar, the herder who had shot Jamuka's brother."), knew: [told(day(13), "The brother had been stealing the herder's horses. Your captain told you that Jamuka has more riders than you.", null, { from: P.arslan.id })],
    words: "I won't give you Olar. I offer you nine horses for the dead man.", open: 'You did not say what happens if Jamuka wants more.',
    came: [told(day(14, 7), 'Bolad took the nine horses and said that Jamuka would decide.', P.bolod.id), told(day(23), 'Two families joined you, because you had stood by a poor man.'), told(day(104), 'Jamuka called his riders together. This morning was one of the reasons.', null, { heard: day(104), from: P.esen.id })],
  }),
  entry(2, day(20, 18), 'Your brother rode after the stolen horses.', ['left', 'war'], [P.kadan.id, 'l:khorkhonag'], { how: 'left', asked: told(day(20), 'Your brother Kadan asked if he may ride after the forty horses.', P.kadan.id), came: [told(day(26), 'He came back with thirty-six horses. Two of your men died.', P.kadan.id)] }),
  entry(3, day(26), 'You told Togrul, khan of the Keraits, that you will still ride to war for him.', ['promise', 'people'], ['w:kerait' as Ref, 'l:black-forest'], { words: 'I will come when you call, as I did before.', vow: { state: 'open', due: day(140) } }),
  entry(4, day(33), 'You gave the summer grass at Long Meadow to the smaller clan.', ['judgement', 'camp'], ['l:long-meadow', P.chagan.id], { came: [told(day(34), 'Chagan said before everybody that you take from the clans who made you khan.', P.chagan.id)] }),
  entry(5, day(41), 'You promised the widows a tenth of everything you win.', ['promise', 'camp'], [P.altani.id], { words: 'A tenth of everything I win goes to you, before anybody else gets a share.', vow: { state: 'open', due: null } }),
  entry(6, day(59), 'You asked the chief of the Suldus to leave Targutai and follow you.', ['war', 'people'], ['l:deluun'], {}),
  entry(7, day(68), 'You took in the Suldus with 240 tents.', ['war'], ['l:deluun'], { came: [told(day(70), 'Your land is bigger now. It reaches to the river Onon.'), told(day(90), 'Targutai took forty horses from the Suldus, because they had left him.')] }),
];
export const view = { ...home, now, opened: on(22, 0, 10), book: { entries: [...entries].reverse(), more: false } };
