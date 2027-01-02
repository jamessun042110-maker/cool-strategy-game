/** Mongolia in 1190, as the content has it: every land, every river, and whose they were. And what the map needs to know from the View. */
import { palette, type CountryView, type Held, type Ruler, type World } from '@holds/cloth';
import type { PowerId, View } from '@holds/contracts';
import { steppe } from '@holds/contracts/content';
import { plain } from '../plainly.ts';
import { RULER } from '../words.ts';

export const WORLD = steppe as World;
const LANDS = new Map(WORLD.lands.map((l) => [l.id as string, l])), FIRST = new Map(WORLD.realms.flatMap((r) => r.lands.map((l) => [l.at as string, { whose: r.id as string, sworn: l.held === 'sworn' }] as const)));
/** A land by its own id, or by the id of any place in it. */
export const landOf = (id: string) => LANDS.get(landId(id)) ?? null;
/** `w:` and `l:` may be missing where an id comes from a sentence or from a page address. */
const peopleOf = (id: PowerId | string): string => (id.includes(':') ? id : `w:${id}`);
/** What everybody knows of a land, in one sentence. */
const TOLD = new Map(steppe.lines.flatMap((l) => (l.key.startsWith('land.') ? [[l.key as string, l.text] as const] : [])));
export const toldOf = (id: string): string | null => TOLD.get(landOf(id)?.tells ?? '') ?? null;
export const YOU = 'w:you';
/** The land in which your own camp stands on the first day, and the one in which it stands now. */
export const SEAT = 'l:blue-lake';
export const seatId = (v: View): string => (v.camp ? landId(v.camp.at) : SEAT);
export const landId = (place: string): string => place.replace(/\/.*$/, '').replace(/^(?!\w+:)/, 'l:');

/** Who holds what. Until the View says so, it is what the content says of March 1190. Only in your own land it is shown who has sworn and who is yours in full: what stands so with others, the page of a land says. */
export function heldIn(v: View): Held[] {
  const known = plain(v).lands, told = v.places?.filter((p) => p.held !== undefined && !p.id.includes('/') && landOf(p.id)) ?? [];
  const held = (id: string, whose: string | null, kind: Held['kind'], claimed: string | undefined): Held => ({ id: landId(id), whose: whose && peopleOf(whose), kind: whose && peopleOf(whose) !== YOU && kind === 'sworn' ? 'own' : kind ?? 'own', ...(claimed ? { claimedBy: peopleOf(claimed) } : {}) });
  if (known) return known.map((l) => held(l.id, l.whose, l.held, l.claimed?.[0]));
  if (told.length > 0) return told.map((p) => held(p.id, p.whose.value, p.held?.value, p.claimed?.[0]));
  return WORLD.lands.map(({ id }) => { const r = FIRST.get(id); return held(id, r?.whose ?? null, r?.sworn ? 'sworn' : 'own', undefined); });
}
const SEATS = new Map(WORLD.realms.map((r) => [r.id as string, r.seat as string]));
const NEAR = new Set(['w:kerait', 'w:jadaran', 'w:tayichiud', 'w:tatar', 'w:merkit']), TOWNS = new Set(['w:jin', 'w:xixia', 'w:uyghur']);
/** Whoever rules a people now, if the View says so. */
export const rulerOf = (v: View, id: string): string | null => { const head = v.powers?.find((p) => p.id === id)?.head; return plain(v).rulers?.find((r) => peopleOf(r.id) === id)?.ruler ?? (head && v.names[head]) ?? null; };
export const rulersIn = (v: View): Ruler[] => Object.entries(RULER).flatMap(([id, r]) => { const seat = id === YOU ? seatId(v) : SEATS.get(id); return seat ? [{
  id, big: ((r.ruler && rulerOf(v, id)) || r.big).toUpperCase(), ...(r.small ? { small: r.small } : {}), seat, ...(NEAR.has(id) ? { near: true } : {}), ...(TOWNS.has(id) ? { looks: 'town' as const } : {}), ...(id === 'w:jin' ? { wall: 0.72 } : {}),
}] : []; });
export const seatOf = (id: string): string | null => SEATS.get(id) ?? null;
/** The colour of a people, as on the map. */
const DYES: Record<string, string> = { 'w:you': palette.saffron, 'w:jadaran': palette.mallow, 'w:tayichiud': palette.verdigris, 'w:kerait': palette.sky, 'w:tatar': palette.rose, 'w:merkit': palette.clay };
export const dyeOf = (id: string): string => DYES[peopleOf(id)] ?? palette.bone;
export const asView = (v: View, more: Pick<CountryView, 'size' | 'frame' | 'mute'>): CountryView => ({ ...more, ground: 'alder', you: YOU, rulers: rulersIn(v), lands: heldIn(v) });

/** A frame that shows at least so many km from left to right and from top to bottom. */
export const around = (at: readonly [number, number], wide: number, high: number) => (size: { w: number; h: number }): CountryView['frame'] => ({ at, km: Math.round(Math.max(wide, (high * size.w) / size.h)) });
/** The sheet counts in km from its left and upper edge, and its middle is 105 degrees east and 47 north. */
const globe = ({ x, y }: { x: number; y: number }): readonly [number, number] => { const lat = 47 + (952 - y) / 111.2; return [105 + (x - 1290) / (111.3 * Math.cos((lat * Math.PI) / 180)), lat]; };
/** Your own land in the middle, with enough of the neighbours to see whose border it is. */
export function home(v: View): (size: { w: number; h: number }) => CountryView['frame'] {
  const mine = heldIn(v).filter((l) => l.whose === YOU).flatMap((l) => landOf(l.id) ?? []), xs = mine.map((l) => l.x), ys = mine.map((l) => l.y);
  if (mine.length === 0) return around([110.06, 48.21], 1180, 888);
  const [w, e, n, s] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], [lon, lat] = globe({ x: (w + e) / 2, y: (n + s) / 2 });
  return around([lon + 0.26, lat + 0.28], Math.max(1180, e - w + 860), Math.max(888, s - n + 640));
}
