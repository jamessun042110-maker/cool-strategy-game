/** Everything one person can see and do. Each system fills its own fields, and the pieces are laid together here. */
import type { Line, PersonId, Shows, SliceName, State, View } from '@holds/contracts';
import { forms, lineOf } from './forms.ts';
import type { Rules } from './rules.ts';

/** Who fills which field. A battle, a meeting and the end of a reign each bring a scene, and the forms are the kernel's. */
const OWNER: { [F in Exclude<keyof View, 'can' | 'scene'>]-?: { [K in SliceName]: F extends Shows[K] ? K : never }[SliceName] } = {
  now: 'time', opened: 'time', at: 'time', date: 'time', gear: 'time', evening: 'time', look: 'time', pause: 'time',
  me: 'court', table: 'court', people: 'court', vows: 'court', names: 'court', riders: 'court', asked: 'court',
  places: 'land', roads: 'land', borders: 'land', stocks: 'land', isTo: 'land', camp: 'land', count: 'land', knowHow: 'land', shown: 'land', powers: 'rivals', bands: 'war', captive: 'war',
  door: 'affairs', strip: 'affairs', matters: 'affairs', begun: 'affairs', standing: 'affairs', woken: 'affairs', plainly: 'affairs', answers: 'affairs', brief: 'affairs',
  hem: 'chronicle', myByNames: 'chronicle', book: 'chronicle', meanwhile: 'voice',
};
const FIELDS = [...Object.keys(OWNER), 'scene', 'can'] as (keyof View)[];
/** Reads one field after the other, and asks each system at most once, when the first of its fields is read. */
function reader(r: Rules, s: State, who: PersonId): (field: keyof View) => unknown {
  const seen = new Map<SliceName, Partial<View>>(), read = new Map<keyof View, unknown>();
  const of = (name: SliceName): Partial<View> => {
    let piece = seen.get(name);
    if (!piece) seen.set(name, (piece = r.each.find((x) => x.name === name)!.see(who, r.ctxOf(s))));
    return piece;
  };
  const work = (field: keyof View): unknown => {
    if (field === 'can') return forms(r, s, who);
    // The end comes first, then a battle, then a meeting. Otherwise it is the map.
    if (field === 'scene') return of('chronicle').scene ?? of('war').scene ?? of('affairs').scene ?? { kind: 'map' };
    if (field === 'me') return of('court').me ?? r.ask.court.face(who, who, 'hall', s);
    return of(OWNER[field])[field] ?? NOTHING[field as keyof typeof NOTHING];
  };
  return (field) => {
    if (!read.has(field)) read.set(field, work(field));
    return read.get(field);
  };
}
type Needed = { [F in keyof View]-?: undefined extends View[F] ? never : F }[keyof View];
/** What a field holds if its system has nothing to say. The clock and the kernel always say something. */
const NOTHING: Pick<View, Exclude<Needed, 'now' | 'at' | 'date' | 'gear' | 'look' | 'me' | 'scene' | 'can'>> = {
  table: [null, null, null, null, null, null, null], door: [], people: [], strip: [], matters: [], begun: [], places: [], roads: [], powers: [], bands: [],
  stocks: { grain: null, silver: null, hands: null }, riders: { free: 0, back: [] }, hem: [], myByNames: [], vows: [], names: {}, standing: [], meanwhile: [],
  woken: null, captive: null, pause: null,
};
export function viewOf(r: Rules, s: State, who: PersonId): View {
  const read = reader(r, s, who), view: Partial<Record<keyof View, unknown>> = {};
  for (const field of FIELDS) { const value = read(field); if (value !== undefined) view[field] = value; }
  return view as unknown as View;
}
/** The same for a system that asks. Each field is worked out when it is first read, so nobody pays for what they do not look at. */
export function glance(r: Rules, s: State, who: PersonId): View {
  const read = reader(r, s, who), view = {};
  for (const field of FIELDS) Object.defineProperty(view, field, { enumerable: true, configurable: true, get: () => read(field) });
  return view as View;
}

const SPOKEN: readonly string[] = ['said', 'asked', 'answered', 'order.given', 'vow.made', 'vow.kept', 'vow.broken', 'vow.released', 'judged', 'named'];
/** What was said and promised, as far as this person knows, the oldest first. */
export function ledgerOf(r: Rules, s: State, who: PersonId): Line[] {
  const lines: Line[] = [], said = new Map(s.slices.voice.said.map((x) => [x.fact, x]));
  for (const h of s.slices.court.heard[who] ?? []) {
    const f = s.facts[h.fact];
    if (!f || !SPOKEN.includes(f.kind)) continue;
    const spoken = said.get(f.id);
    if (spoken) lines.push({ who: spoken.who, text: r.ask.voice.text(spoken, s), key: spoken.key, fact: f.id, at: f.at });
    else lines.push(lineOf(r, s, `ledger.${f.kind}`, { who: f.by, fact: f.id, at: f.at }));
  }
  return lines;
}
