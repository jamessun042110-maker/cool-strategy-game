/**
 * A very small sculptor's bench. A form is a grid of points, it is turned and looked at from straight ahead, and what comes out
 * is not a picture but a *view*: for every point of it which form is there, how deep, which way its surface faces and which way thread runs on it.
 * Units are those of the head (a head is 200 high, y goes down, z comes towards whoever looks).
 */

export type P3 = [number, number, number];

/** One point of a form. `along` says which way thread runs: so much along the row, so much down the column. `u` and `v` are where on the face it lies. */
export interface Point { p: P3; along: [number, number]; u: number; v: number }

export interface Form {
  cols: number;
  rows: number;
  /** The last column meets the first. */
  round: boolean;
  /** What it is made of, an index the sewing knows. */
  stuff: number;
  /** Holes and hems, finer than the grid: false where there is nothing. */
  keep?: (u: number, v: number) => boolean;
  /** Forms of one layer have no outline between them. */
  layer: number;
  pos: Float32Array;
  along: Float32Array;
  uv: Float32Array;
  /** Its far side is hidden by its near side. */
  closed?: boolean;
  /** What of it lies on the table: only what is nearer than this is seen below the table's far edge. Without it nothing is. */
  front?: number;
  /** 0: there is no surface at this point. */
  there: Uint8Array;
}

export function form(cols: number, rows: number, round: boolean, stuff: number, layer: number, at: (i: number, j: number) => Point | null, keep?: Form['keep']): Form {
  const n = cols * rows;
  const f: Form = {
    cols, rows, round, stuff, layer,
    pos: new Float32Array(n * 3), along: new Float32Array(n * 2), uv: new Float32Array(n * 2), there: new Uint8Array(n),
    ...(keep && { keep }),
  };
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++, k++) {
    const q = at(i, j);
    if (!q) continue;
    f.there[k] = 1;
    f.pos[k * 3] = q.p[0]; f.pos[k * 3 + 1] = q.p[1]; f.pos[k * 3 + 2] = q.p[2];
    f.along[k * 2] = q.along[0]; f.along[k * 2 + 1] = q.along[1];
    f.uv[k * 2] = q.u;
    f.uv[k * 2 + 1] = q.v;
  }
  return f;
}

/** Turns about a pivot: `yaw` to the right as we see it, `pitch` down, `roll` clockwise. In degrees. */
export interface Turn { yaw: number; pitch: number; roll: number; pivot: P3; move: P3 }

export function turner(t: Turn): (p: P3) => P3 {
  const d = Math.PI / 180;
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(t.yaw * d), Math.sin(t.yaw * d), Math.cos(t.pitch * d), Math.sin(t.pitch * d), Math.cos(t.roll * d), Math.sin(t.roll * d)];
  const [px, py, pz] = t.pivot;
  return ([x0, y0, z0]) => {
    const x = x0 - px, y = y0 - py, z = z0 - pz;
    const x1 = x * cy + z * sy, z1 = z * cy - x * sy;
    const y2 = y * cp + z1 * sp, z2 = z1 * cp - y * sp;
    return [x1 * cr - y2 * sr + px + t.move[0], x1 * sr + y2 * cr + py + t.move[1], z2 + pz + t.move[2]];
  };
}

export function turned(f: Form, turn: (p: P3, k: number) => P3): Form {
  const pos = new Float32Array(f.pos.length);
  for (let k = 0; k < f.there.length; k++) {
    if (!f.there[k]) continue;
    const p = turn([f.pos[k * 3]!, f.pos[k * 3 + 1]!, f.pos[k * 3 + 2]!], k);
    pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2];
  }
  return { ...f, pos };
}

/** What can be seen, point by point. `grain` is how many points there are to a pixel, each way. */
export interface Seen {
  w: number;
  h: number;
  /** The row where the table begins. */
  edge: number;
  grain: number;
  z: Float32Array;
  stuff: Uint8Array;
  layer: Uint8Array;
  /** Which way the surface faces. */
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  /** Which way thread runs, in the picture. */
  dx: Float32Array;
  dy: Float32Array;
  u: Float32Array;
  v: Float32Array;
}

/** `place` puts the head into the picture: pixels = head units times `scale`, plus `x`, `y`. */
export interface Place { scale: number; x: number; y: number }

export function look(forms: readonly Form[], w: number, h: number, grain: number, at: Place, edge = h): Seen {
  const W = Math.ceil(w * grain), H = Math.ceil(h * grain), n = W * H;
  const s: Seen = {
    w: W, h: H, edge: Math.min(H, Math.round(edge * grain)), grain, z: new Float32Array(n).fill(-1e9), stuff: new Uint8Array(n), layer: new Uint8Array(n),
    nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n), dx: new Float32Array(n), dy: new Float32Array(n),
    u: new Float32Array(n), v: new Float32Array(n),
  };
  // What is put on last lies in front most of the time, and whatever it hides costs nothing.
  for (let i = forms.length - 1; i >= 0; i--) paint(forms[i]!, s, at.scale * grain, at.x * grain, at.y * grain);
  return s;
}

/** Eight numbers for every corner: normal (3), thread (2), place on the face (2), depth. */
const EACH = 8;

function paint(f: Form, s: Seen, k: number, ox: number, oy: number): void {
  const { cols, rows, pos, there, along, uv, round } = f, n = there.length;
  const sx = new Float32Array(n), sy = new Float32Array(n), has = new Float32Array(n * EACH);
  for (let j = 0, m = 0; j < rows; j++) for (let i = 0; i < cols; i++, m++) {
    if (!there[m]) continue;
    const x = pos[m * 3]!, y = pos[m * 3 + 1]!, e = m * EACH;
    sx[m] = x * k + ox;
    sy[m] = y * k + oy;
    let l = i > 0 ? m - 1 : round ? m + cols - 1 : m, r = i < cols - 1 ? m + 1 : round ? m - cols + 1 : m, u = j > 0 ? m - cols : m, d = j < rows - 1 ? m + cols : m;
    if (!there[l]) l = m;
    if (!there[r]) r = m;
    if (!there[u]) u = m;
    if (!there[d]) d = m;
    l *= 3; r *= 3; u *= 3; d *= 3;
    let ax = pos[r]! - pos[l]!, ay = pos[r + 1]! - pos[l + 1]!, az = pos[r + 2]! - pos[l + 2]!, bx = pos[d]! - pos[u]!, by = pos[d + 1]! - pos[u + 1]!, bz = pos[d + 2]! - pos[u + 2]!;
    const la = Math.sqrt(ax * ax + ay * ay + az * az) || 1, lb = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
    ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
    // Rows run to the right and columns down, so this points outwards for a form seen from the front.
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, p = along[m * 2]!, q = along[m * 2 + 1]!;
    has[e] = nx / ln; has[e + 1] = ny / ln; has[e + 2] = nz / ln; has[e + 3] = ax * p + bx * q; has[e + 4] = ay * p + by * q;
    has[e + 5] = uv[m * 2]!; has[e + 6] = uv[m * 2 + 1]!; has[e + 7] = pos[m * 3 + 2]!;
  }
  for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < (round ? cols : cols - 1); i++) {
    const a = j * cols + i, b = i < cols - 1 ? a + 1 : j * cols, c = b + cols, d = a + cols;
    if (!(there[a]! & there[b]! & there[c]! & there[d]!)) continue;
    // The far side of a closed form is never seen.
    if (f.closed && has[a * EACH + 2]! < -0.12 && has[b * EACH + 2]! < -0.12 && has[c * EACH + 2]! < -0.12 && has[d * EACH + 2]! < -0.12) continue;
    triangle(f, s, sx, sy, has, a, b, c);
    triangle(f, s, sx, sy, has, a, c, d);
  }
}

function triangle(f: Form, s: Seen, sx: Float32Array, sy: Float32Array, has: Float32Array, a: number, b: number, c: number): void {
  const ax = sx[a]!, ay = sy[a]!, bx = sx[b]!, by = sy[b]!, cx = sx[c]!, cy = sy[c]!, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (area < 1e-6 && area > -1e-6) return;
  const lx = ax < bx ? (ax < cx ? ax : cx) : bx < cx ? bx : cx, hx = ax > bx ? (ax > cx ? ax : cx) : bx > cx ? bx : cx;
  const ly = ay < by ? (ay < cy ? ay : cy) : by < cy ? by : cy, hy = ay > by ? (ay > cy ? ay : cy) : by > cy ? by : cy;
  const x0 = Math.max(0, Math.ceil(lx - 0.5)), x1 = Math.min(s.w - 1, Math.floor(hx - 0.5)), y0 = Math.max(0, Math.ceil(ly - 0.5)), y1 = Math.min((f.front === undefined ? s.edge : s.h) - 1, Math.floor(hy - 0.5)), front = f.front ?? 1e9;
  if (x0 > x1 || y0 > y1) return;
  const A = a * EACH, B = b * EACH, C = c * EACH, za = has[A + 7]!, zb = has[B + 7]!, zc = has[C + 7]!, one = 1 / area, depth = s.z, { keep } = f;
  const stepC = -(by - ay) * one, stepB = (cy - ay) * one;
  for (let y = y0; y <= y1; y++) {
    const py = y + 0.5, px = x0 + 0.5;
    let wc = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * one, wb = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) * one, m = y * s.w + x0;
    for (let x = x0, within = false; x <= x1; x++, m++, wc += stepC, wb += stepB) {
      const wa = 1 - wb - wc;
      // A row enters a triangle once and leaves it once.
      if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) { if (within) break; continue; }
      within = true;
      const z = wa * za + wb * zb + wc * zc;
      if (z <= depth[m]! || (y >= s.edge && z < front)) continue;
      const u = wa * has[A + 5]! + wb * has[B + 5]! + wc * has[C + 5]!, v = wa * has[A + 6]! + wb * has[B + 6]! + wc * has[C + 6]!;
      if (keep && !keep(u, v)) continue;
      const nz = wa * has[A + 2]! + wb * has[B + 2]! + wc * has[C + 2]!;
      // The inside of an open form, such as the far edge of a hood, faces us with its back.
      const out = nz < 0 ? -1 : 1;
      depth[m] = z;
      s.stuff[m] = f.stuff;
      s.layer[m] = f.layer;
      s.nx[m] = out * (wa * has[A]! + wb * has[B]! + wc * has[C]!);
      s.ny[m] = out * (wa * has[A + 1]! + wb * has[B + 1]! + wc * has[C + 1]!);
      s.nz[m] = out * nz;
      s.dx[m] = wa * has[A + 3]! + wb * has[B + 3]! + wc * has[C + 3]!;
      s.dy[m] = wa * has[A + 4]! + wb * has[B + 4]! + wc * has[C + 4]!;
      s.u[m] = u;
      s.v[m] = v;
    }
  }
}

/** Lets thread run the way `way` points, as nearly as the surface allows. */
export function combed(f: Form, way: (p: P3, k: number) => P3): Form {
  const along = new Float32Array(f.along.length), { cols, rows, pos } = f;
  const at = (i: number, j: number): number => Math.min(rows - 1, Math.max(0, j)) * cols + (f.round ? (i + cols) % cols : Math.min(cols - 1, Math.max(0, i)));
  const side = (a: number, b: number): P3 => {
    const v: P3 = [pos[b * 3]! - pos[a * 3]!, pos[b * 3 + 1]! - pos[a * 3 + 1]!, pos[b * 3 + 2]! - pos[a * 3 + 2]!], l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++, k++) {
    if (!f.there[k]) continue;
    const a = side(at(i - 1, j), at(i + 1, j)), b = side(at(i, j - 1), at(i, j + 1)), d = way([pos[k * 3]!, pos[k * 3 + 1]!, pos[k * 3 + 2]!], k);
    const ab = dot(a, b), da = dot(d, a), db = dot(d, b), n = 1 - ab * ab || 1;
    along[k * 2] = (da - ab * db) / n;
    along[k * 2 + 1] = (db - ab * da) / n;
  }
  return { ...f, along };
}
