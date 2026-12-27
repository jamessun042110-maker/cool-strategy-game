/** What every canned view is made with: claims, lines, faces, forms and an empty View. The folder parts/ holds no views. */
import type { Act, Bearing, Claim, Face, Form, How, Line, Minute, PersonId, Picture, Sentence, View } from '@holds/contracts';

export const DAY = 1440, WATCH = 240, BREATH = 5;
/** The clock time on a day counted from 1, as in "the 4th at 18:00". */
export const on = (day: number, hour: number, minute = 0): Minute => (day - 1) * DAY + hour * 60 + minute;

/** The clock time on a day of a later year, all counted from 1. A year has twelve months of thirty days. */
export const onDate = (year: number, month: number, day: number, hour: number): Minute => on((year - 1) * 360 + (month - 1) * 30 + day, hour);
const SEASONS = ['spring', 'summer', 'harvest', 'winter'] as const;
export function dateOf(now: Minute): View['date'] {
  const day = Math.floor(now / DAY), month = Math.floor((day % 360) / 30);
  return { year: 1 + Math.floor(day / 360), season: SEASONS[Math.floor(month / 3)]!, month: 1 + month, day: 1 + (day % 30) };
}

/** Everything said and seen at one minute. */
export function moment(now: Minute) {
  const claim = <T>(how: How, value: T, saidBy: PersonId | null, asOf: Minute): Claim<T> => ({ value, saidBy, asOf, how });
  return {
    now,
    saw: <T>(value: T, asOf = now) => claim('saw', value, null, asOf),
    told: <T>(saidBy: PersonId, value: T, asOf = now) => claim('told', value, saidBy, asOf),
    counted: <T>(saidBy: PersonId, value: T, asOf = now) => claim('counted', value, saidBy, asOf),
    guessed: <T>(saidBy: PersonId, value: T, asOf = now) => claim('guessed', value, saidBy, asOf),
    /** Somebody says it. With `who` null nobody speaks it: a sign, or the game's own places and dates. */
    line: (who: PersonId | null, text: string, key: string, more: Partial<Line> = {}): Line => ({ who, text, key, fact: null, at: now, ...more }),
  };
}

export const pose = (p: Bearing['pose'], more: Partial<Omit<Bearing, 'pose'>> = {}): Bearing => ({ pose: p, at: null, tired: 0, hands: null, ...more });
/** The same face with another posture, or wearing something else. */
export const as = (face: Face, bearing: Bearing, wears = face.wears): Face => ({ ...face, bearing, wears });

/** A form that needs nothing but a verb, a place, somebody and a price. */
export const form = (
  verb: Form['verb'], at: Form['at'], venue: Form['venue'], to: PersonId[], costs: Minute, more: Partial<Form> = {},
): Form => ({ verb, at, venue, to, about: [], aims: [], parts: [], costs, full: null, seenBy: [], ...more });

const said: Sentence = {
  aim: 'hold', about: null, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [],
};
export const sentence = (more: Partial<Sentence> & Pick<Sentence, 'aim'>): Sentence => ({ ...said, ...more });
export const act = (more: Partial<Act> & Pick<Act, 'by' | 'verb' | 'to' | 'at'>): Act =>
  ({ venue: 'hall', before: [], about: null, say: null, give: [], want: [], until: null, ...more });

export const picture = (more: Partial<Picture> & Pick<Picture, 'at' | 'shows' | 'scrap' | 'cast' | 'caption' | 'sewnBy'>): Picture =>
  ({ sizes: more.cast.map(() => 10), places: [], loose: false, margin: null, behind: [], finished: true, back: [], ...more });

/** A View in which nothing has happened yet. Every canned view says what is different. */
export const empty = (now: Minute, me: Face, at: View['at']): View => ({
  now, at, me,
  date: dateOf(now),
  gear: 'watch',
  scene: { kind: 'map' },
  myByNames: [],
  look: { ground: 'ox-red', scale: 0, root: 110 },
  table: [null, null, null, null, null, null, null],
  door: [], people: [], strip: [], matters: [], begun: [], places: [], roads: [], powers: [], bands: [],
  stocks: { grain: null, silver: null, hands: null },
  riders: { free: 4, back: [] },
  hem: [], vows: [], names: {}, standing: [], meanwhile: [], can: [],
  woken: null, captive: null, pause: null,
});
