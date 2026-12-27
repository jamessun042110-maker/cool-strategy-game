/** A grey shape with initials, until Faces has a face. Posture moves the head a little, and age and people change nothing. */
import type { Bearing, Face } from '@holds/contracts';

const HEAD: Record<Bearing['pose'], [x: number, y: number, turn: number, size: number]> = {
  still: [0, 0, 0, 1], 'leaning-in': [0, 6, 0, 1.12], 'eyes-shut': [0, 1, 0, 1], 'looking-at': [3, 0, 6, 1], amused: [0, 0, 4, 1], 'jaw-set': [0, 0, 0, 1.02], 'nodding-fast': [0, 3, 0, 1],
  'looking-down': [0, 6, 0, 0.98], 'looking-at-door': [8, 0, 14, 1], slumped: [0, 14, -8, 1], laughing: [0, -3, -8, 1.02], 'face-in-hands': [0, 16, 0, 0.96], 'turned-away': [-14, 0, -18, 0.96],
  'moved-closer': [0, 4, 3, 1.16], 'hands-busy': [0, 5, -3, 1],
};
export function GreyFace({ face, w, h, look, unknown }: { face: Face | null; w: number; h: number; look: number | null; unknown?: boolean }) {
  if (!face && unknown) return <span className="grey-face unknown" style={{ width: w, height: h }} aria-hidden="true"><i className="shoulders" style={{ width: w * 0.86, height: h * 0.42 }} /><i className="head" style={{ width: w * 0.38, height: w * 0.46, left: w * 0.31, top: h * 0.2 }} /></span>;
  if (!face) return <span className="grey-stool" style={{ width: w, height: h }} aria-hidden="true"><i /></span>;
  const [x, y, turn, size] = HEAD[face.bearing.pose];
  const head = Math.round(Math.min(w * 0.44, h * 0.4) * size);
  const initials = face.name.replace(/^(the|a) /i, '').split(/\s+/).map((s) => s[0]).join('').slice(0, 2).toUpperCase();
  return (
    <span className={`grey-face${unknown ? ' unknown' : ''}`} style={{ width: w, height: h }} aria-hidden="true">
      <i className="shoulders" style={{ width: w * 0.86, height: h * 0.4 }} />
      <i className="head" style={{ width: head * 0.8, height: head, left: w / 2 - head * 0.4 + x + (look ?? 0) * 8, top: h * 0.26 + y + face.bearing.tired * 2, transform: `rotate(${turn}deg)` }}>{unknown ? '' : initials}</i>
    </span>
  );
}
