/** What Cloth and Faces draw for the page. What a package does not have yet is a grey shape in its place, and so is whatever fails to draw. */
import type { KnownPlace, Minute, Picture } from '@holds/contracts';
import * as cloth from '@holds/cloth';
import * as faces from '@holds/faces';

export type { Camera, ClothMap, Holes, Spot } from '@holds/cloth';
export interface Size { w: number; h: number }
/** `opened`: days on which an old copy was opened again. */
export interface PictureHow { still: boolean; opened?: Minute[] }

/** Agreed with Cloth and not there yet. */
interface Coming {
  drawPicture?: (canvas: HTMLCanvasElement, picture: Picture, px: number, how: PictureHow) => void;
  drawSeam?: (canvas: HTMLCanvasElement, h: number) => void;
}
export const sewn = cloth as typeof cloth & Coming;
export const drawn = faces;

/** Where a place lies while there is no cloth: on its patch, with the name below. */
export const plainSpot = (p: KnownPlace): cloth.Spot => ({ id: p.id, x: p.x, y: p.y, r: 40, name: { x: p.x, y: p.y + 52, align: 'center' } });
