/** Deeds that have been sewn. A back can be read from the first midwinter after the deed, and it holds only what has come out by then. */
import type { Line, Minute, PersonId, Picture } from '@holds/contracts';
import { onDate, picture } from './say.ts';

/** The old woman who sews the hem. */
const SEWER = 'p:hessa';

const words = (at: Minute, who: PersonId | null, text: string, key: string): Line => ({ who, text, key, fact: null, at });
const caption = (at: Minute, text: string) => words(at, SEWER, text, 'caption');
const back = (at: Minute, ...lines: [PersonId, string][]): Line[] => lines.map(([who, text]) => words(at, who, text, 'back'));

const gate = onDate(1, 1, 1, 23), oath = onDate(1, 8, 12, 19), sacks = onDate(1, 11, 9, 15), married = onDate(3, 5, 3, 12);
const ford = onDate(4, 6, 20, 16), kilns = onDate(5, 2, 8, 12), stairs = onDate(6, 6, 3, 17);

/** Oldest first. `now` decides which are finished: all that were sewn before the last midwinter. */
export function hem(now: Minute): Picture[] {
  const all: Picture[] = [
    picture({
      at: gate, shows: 'gate-opened', scrap: 'barn sacking', cast: ['p:nessit', 'p:dorrem'], places: ['l:eel-weir'], sewnBy: SEWER, margin: 'ladle',
      caption: caption(gate, "THE GATE WAS OPENED. THE BEANS WERE ULPET'S."),
      back: back(gate, ['p:nessit', 'I asked at her door and her son had the key. You had not said what I could use.'], ['p:dorrem', 'I wanted one order, from anybody.']),
    }),
    picture({
      at: oath, shows: 'oath', scrap: 'linen', cast: ['p:you', 'p:oslet'], places: ['l:cold-kitchen'], sewnBy: SEWER, margin: 'loaf',
      caption: caption(oath, 'FORTY SACKS WERE SWORN OVER SUPPER.'),
      back: back(oath, ['p:oslet', 'Our cut was under water. I asked for thirty and was given forty.']),
    }),
    picture({
      at: sacks, shows: 'short-measure', scrap: 'grain sack', cast: ['p:oslet', 'p:hesk'], sizes: [10, 8], places: ['l:cold-kitchen'], sewnBy: SEWER, loose: true, margin: 'bent nail',
      caption: caption(sacks, 'FORTY SWORN. TWENTY-EIGHT CAME.'),
      back: back(sacks, ['p:teske', 'Twelve of the forty were seed. I told Nessit on the ninth.'], ['p:nessit', 'I meant to tell you when you had slept.']),
    }),
    picture({
      at: married, shows: 'marriage', scrap: 'cloak hem', cast: ['p:vennick', 'p:timsel'], places: ['l:thin-acre'], sewnBy: SEWER, margin: 'two spoons',
      caption: caption(married, 'VENNICK MARRIED. NOTHING ELSE THAT SPRING.'), back: back(married, ['p:vennick', 'My sister would not come home without a feast.']),
    }),
    picture({
      at: ford, shows: 'standard-leaving', scrap: 'tent cloth', cast: ['p:you', 'p:kolmet', 'p:daro'], sizes: [8, 10, 10], places: ['l:sarn-ford'], sewnBy: SEWER, margin: 'boot',
      caption: caption(ford, 'THE WARDEN RODE LEFT AND THE MIDDLE RAN.'), back: back(ford, ['p:kolmet', 'The middle saw your standard go left. Nobody had told them why.']),
    }),
    picture({
      at: kilns, shows: 'gate-opened', scrap: 'kiln apron', cast: ['p:pell', 'p:you'], places: ['l:nine-kilns'], sewnBy: SEWER,
      caption: caption(kilns, 'NINE KILNS OPENED AND KEPT ITS WALL.'), back: back(kilns, ['p:pell', 'You had won two fields in one year. I counted them.']),
    }),
    picture({
      at: stairs, shows: 'rout', scrap: 'saddle cloth', cast: ['p:you', 'p:tovrel'], sizes: [8, 10], places: ['l:grey-stairs'], sewnBy: SEWER, margin: 'empty bowl',
      caption: caption(stairs, 'THE STAIR AT GREY STAIRS IS STEEP. WE WENT DOWN IT.'),
    }),
  ];
  const midwinter = (at: Minute) => onDate(1, 11, 16, 0) + Math.ceil((at - onDate(1, 11, 16, 0)) / 518400) * 518400;
  return all.filter((p) => p.at < now).map((p) => (midwinter(p.at) <= now ? p : { ...p, finished: false, back: [] }));
}
