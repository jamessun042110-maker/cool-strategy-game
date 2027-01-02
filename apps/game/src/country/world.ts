/** Mongolia in 1190, as World has measured it: every land, every river, and whose they were. And what the map needs to know from the View. */
import { palette, type CountryView, type Held, type Ruler, type World } from '@holds/cloth';
import type { PowerId, View } from '@holds/contracts';
import { plain } from '../plainly.ts';
import { RULER } from '../words.ts';
// Until World's files stand in content/world/steppe, a copy of them is here.
import lands from '../fixtures/lands-1190.json' with { type: 'json' };
import rivers from '../fixtures/rivers-1190.json' with { type: 'json' };

export const WORLD = { ...lands, rivers: rivers.rivers } as unknown as World;
const START = new Map(lands.lands.map((l) => [l.id, l.power === 'free' || l.power === 'empty' ? null : l.power]));
export const landOf = (id: string) => lands.lands.find((l) => l.id === id) ?? null;
const bare = (id: PowerId | string): string => id.replace(/^\w+:/, '');

/** Who holds what. Until the View says so, it is what World says of April 1190. */
export function heldIn(v: View): Held[] {
  const known = plain(v).lands, told = v.places?.filter((p) => p.held !== undefined) ?? [];
  if (!known && told.length > 0) return told.flatMap((p): Held[] => { const id = landId(p.id); return p.id.includes('/') || !landOf(id) ? [] : [{ id, whose: p.whose.value && peopleOf(p.whose.value), kind: p.held?.value ?? 'own', ...(p.claimed?.[0] ? { claimedBy: peopleOf(p.claimed[0]) } : {}) }]; });
  if (!known) return lands.lands.map((l) => ({ id: l.id, whose: START.get(l.id) ?? null, kind: SWORN.has(l.id) ? 'sworn' : 'own' }));
  return known.map((l) => ({ id: l.id, whose: l.whose && bare(l.whose), kind: l.held, ...(l.claimed?.[0] ? { claimedBy: bare(l.claimed[0]) } : {}) }));
}
const SWORN = new Set(['avarga', 'long-meadow']);
/** The land in which your own camp stands. */
export const SEAT = 'blue-lake';
const SEATS: Record<string, string> = { mongol: SEAT, kerait: 'black-forest', jadaran: 'khorkhonag', suldus: 'deluun', tayichiud: 'lower-onon', tatar: 'buir', merkit: 'buur', naiman: 'ulungur', onggirat: 'khalkha', oirat: 'darkhad', kyrgyz: 'kem', jin: 'linhuang', ongut: 'ongut', xixia: 'wulahai', uyghur: 'beshbalik' };
const NEAR = new Set(['kerait', 'jadaran', 'tayichiud', 'tatar', 'merkit', 'suldus']), TOWNS = new Set(['jin', 'xixia', 'uyghur']);
/** Whoever rules a people now, if the View says so. */
export const rulerOf = (v: View, id: string): string | null => { const head = v.powers?.find((p) => peopleOf(p.id) === id)?.head; return plain(v).rulers?.find((r) => bare(r.id) === id)?.ruler ?? (head && v.names[head]) ?? null; };
export const rulersIn = (v: View): Ruler[] => Object.entries(RULER).map(([id, r]) => ({
  id, big: ((r.ruler && rulerOf(v, id)) || r.big).toUpperCase(), ...(r.small ? { small: r.small } : {}), seat: SEATS[id]!, ...(NEAR.has(id) ? { near: true } : {}), ...(TOWNS.has(id) ? { looks: 'town' as const } : {}), ...(id === 'jin' ? { wall: true } : {}),
}));
export const seatOf = (id: string): string | null => SEATS[id] ?? null;
export const YOU = 'mongol';
/** The rules call your own people by what you are to them, and the map by its name. */
const peopleOf = (id: string): string => (id === 'w:you' ? YOU : bare(id));
/** The land in which your camp stands now. */
export const seatId = (v: View): string => (v.camp ? landId(v.camp.at) : SEAT);
/** The colour of a people, as on the map. */
const DYES: Record<string, string> = { mongol: palette.saffron, jadaran: palette.mallow, tayichiud: palette.verdigris, kerait: palette.sky, tatar: palette.rose, merkit: palette.clay, suldus: palette.shell };
export const dyeOf = (id: string): string => DYES[bare(id)] ?? palette.bone;
export const asView = (v: View, more: Pick<CountryView, 'size' | 'frame' | 'mute'>): CountryView => ({ ...more, ground: 'alder', you: YOU, rulers: rulersIn(v), lands: heldIn(v) });

/** A frame that shows at least so many km from left to right and from top to bottom. */
export const around = (at: readonly [number, number], wide: number, high: number) => (size: { w: number; h: number }): CountryView['frame'] => ({ at, km: Math.round(Math.max(wide, (high * size.w) / size.h)) });
/** Your own land in the middle, with enough of the neighbours to see whose border it is. */
export function home(v: View): (size: { w: number; h: number }) => CountryView['frame'] {
  const mine = heldIn(v).filter((l) => l.whose === YOU).flatMap((l) => landOf(l.id)?.place.at ?? []), lon = mine.filter((_, i) => i % 2 === 0), lat = mine.filter((_, i) => i % 2 === 1);
  if (lon.length === 0) return around([110.06, 48.21], 1180, 888);
  const [w, e, s, n] = [Math.min(...lon), Math.max(...lon), Math.min(...lat), Math.max(...lat)], km = [(e - w) * 74, (n - s) * 111] as const;
  return around([(w + e) / 2 + 0.26, (s + n) / 2 + 0.28], Math.max(1180, km[0] + 860), Math.max(888, km[1] + 640));
}
export const landId = (place: string): string => place.replace(/^l:/, '').replace(/\/.*$/, '');
