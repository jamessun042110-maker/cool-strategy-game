/** From the globe to the cloth: the projection that World uses for the steppe (Lambert, true at 43 and 51 degrees north, middle at 105 E 47 N). One unit is two kilometres. */
import type { Point } from './path.ts';

const RADIUS = 6378.137, FLAT = 1 / 298.257223563, E = Math.sqrt(2 * FLAT - FLAT * FLAT), rad = (d: number): number => (d * Math.PI) / 180;
const m = (p: number): number => Math.cos(p) / Math.sqrt(1 - (E * Math.sin(p)) ** 2);
const t = (p: number): number => Math.tan(Math.PI / 4 - p / 2) / ((1 - E * Math.sin(p)) / (1 + E * Math.sin(p))) ** (E / 2);
const [A, B, LAT, LON] = [rad(43), rad(51), rad(47), rad(105)];
const N = (Math.log(m(A)) - Math.log(m(B))) / (Math.log(t(A)) - Math.log(t(B))), F = (RADIUS * m(A)) / (N * t(A) ** N), FAR = F * t(LAT) ** N;
/** The zero of the cloth lies 1290 km west and 760 km north of the middle. */
const WEST = -1290, NORTH = 760, KM = 2;

export const onCloth = ([lon, lat]: Point): Point => {
  const r = F * t(rad(lat)) ** N, a = N * (rad(lon) - LON);
  return [(r * Math.sin(a) - WEST) / KM, (NORTH - (FAR - r * Math.cos(a))) / KM];
};
/** World's frame, in km from the middle. */
export const frameOf = ({ x, y }: { x: readonly number[]; y: readonly number[] }): { left: number; top: number; right: number; bottom: number } =>
  ({ left: (x[0]! - WEST) / KM, right: (x[1]! - WEST) / KM, top: (NORTH - y[1]!) / KM, bottom: (NORTH - y[0]!) / KM });
