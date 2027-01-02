/** Sewn people, as they stand in the pictures of the hem: a body in one of some fifteen poses, and a head that can be changed. */
import { motif, motifs } from './motifs.ts';
import type { Point } from './path.ts';
import { place, sew, type Roles, type Stitch } from './sew.ts';

export const poses: readonly string[] = [...motifs.keys()].filter((id) => /^body\.[a-z]+$/.test(id)).map((id) => id.slice(5));
/** Down to the ankles with a woven belt, to the knees with a cord, a short coat over wide trousers, or a mantle over one shoulder. */
export const dresses = ['long', 'short', 'riders', 'cloak'] as const;
export interface Looks extends Roles { head: string; dress?: (typeof dresses)[number] }

/** A person `size` px tall standing with their feet on `foot`. All look to the right unless mirrored. */
export function figure(pose: string, foot: Point, size: number, looks: Looks, key: string, more: { yarn?: number; mirrored?: boolean; loose?: boolean } = {}): Stitch[] {
  const { head: name, dress, ...roles } = looks, body = motifs.get(`body.${pose}.${dress}`) ?? motif(`body.${pose}`), box = size / 0.9;
  const [fx, fy] = place({ x: 0, y: 0, size: box, ...(more.mirrored && { mirrored: true }) })(body.anchors['foot']!);
  const at = { x: foot[0] - fx, y: foot[1] - fy, size: box, ...more };
  const [hx, hy] = place(at)(body.anchors['head']!), tilt = (body.anchors['tilt']?.[0] ?? 0) * (more.mirrored ? -1 : 1), small = (body.anchors['scale']?.[0] ?? 1000) / 1000;
  const over = motifs.get(`body.${pose}.over`), hands = over ? sew(over, at, roles, `${key} over`) : [], own = sew(motif(`head.${name}`), { ...at, x: hx, y: hy, size: box * 0.5 * small, turn: tilt }, roles, `${key} head`);
  // What lies before the face lies behind the head of somebody who turns their back.
  return [...sew(body, at, roles, key), ...(name.startsWith('back') ? [...hands, ...own] : [...own, ...hands])];
}
