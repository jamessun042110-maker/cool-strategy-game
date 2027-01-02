/** The map: Cloth's canvas behind, and over it a real button for every place and every thing that waits. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { KnownPlace, Matter, PlaceId, Ref, View } from '@holds/contracts';
import { plainSpot, sewn, type Camera, type ClothMap, type Size, type Spot } from '../draw.ts';
import { noteError } from '../game/clicks.ts';
import { still } from '../game/motion.ts';
import { grown } from '../style/grow.ts';
import { sewingBegins, sewingEnds } from '../game/settled.ts';
import { keepHoles, openLeaf, useDesk, usePage, useView } from '../game/store.ts';
import { CLOTH } from '@holds/cloth';
import { MARKS, OLD_NEWS } from '../numbers.ts';
import { plain } from '../plainly.ts';
import { nameOf, placeOf, untilWhen, whose } from '../say.ts';
import { MAP, MATTER, REGION, cap, theDay } from '../words.ts';
import { GreyMap } from '../grey/Map.tsx';
import { beside, covering, knot, layOut, type Box, type Lay } from './layout.ts';
import { useLarge } from './regions.tsx';

/** The names of those at the table stand on this much of the cloth's upper edge. */
const EDGE = 6;
/** Its sewn border stays out of sight, because the table goes on. */
const INNER = { left: CLOTH.left + 26, top: CLOTH.top + 26, right: CLOTH.right - 26, bottom: CLOTH.bottom - 26 };
const NEAREST = 2.2;
/** A name that is too long for one line has two. Nothing is cut. */
const tagSize = (name: string, big: number): Size => { const wide = 14 + name.length * 8.6, two = wide > 150; return { w: Math.round((two ? Math.max(96, 26 + wide / 2) : wide) * big), h: Math.round((two ? 46 : 26) * big) }; };
export const NEWS_WIDE = { small: 300, large: 340 } as const;
/** The middle of the window over the cloth, so that no more of the table shows than has to. */
const within = (at: number, from: number, to: number, wide: number): number => (to - from <= wide ? (from + to) / 2 : Math.max(from + wide / 2, Math.min(to - wide / 2, at)));

/** Where each tag lay the last time. A talk takes the map away and brings it back, so this outlives the map. */
const LAY = new Map<string, Lay>();
/** The last View that somebody has seen sewn. A talk or a run of days takes the map away, and when it is back, what has changed since is unpicked and sewn before their eyes. */
let seen: View | null = null;
const sameLand = (a: View, b: View): boolean => a.now <= b.now && a.me.id === b.me.id && a.look.ground === b.look.ground && a.places.every((p) => b.places.some((q) => q.id === p.id && q.name === p.name && q.x === p.x && q.y === p.y));
/** `news`: the birch with what was said meanwhile lies at the right. */
export function MapRegion({ children, quiet = false, news = false, caller }: { children?: ReactNode; quiet?: boolean; news?: boolean; caller?: { at: Ref | View['at']; look: ReactNode } }) {
  const v = useView(), last = usePage((p) => p.last), leaf = usePage((p) => p.leaf), large = useLarge();
  const { settings, folded, holes: scars } = useDesk(), holes = useRef(scars);
  holes.current = scars;
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), map = useRef<ClothMap | null>(null), shown = useRef(false);
  const [size, setSize] = useState<Size>(large ? { w: 1256, h: 440 } : { w: 1120, h: 356 });
  const [zoom, setZoom] = useState(0), [shift, setShift] = useState({ x: 0, y: 0 }), [broken, setBroken] = useState(false);
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const leafW = (large ? 420 : 380) * (leaf?.kind === 'sentence' ? 1.5 : 1);
  /** What lies on the right side of the cloth: a leaf, or the birch with the news. */
  const right = leaf ? leafW : news ? (large ? NEWS_WIDE.large : NEWS_WIDE.small) : 0;

  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    read();
    const o = new ResizeObserver(read);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  // Your own seat stands in the middle of the part that no leaf covers. A place whose leaf is open is brought there.
  const seat = typeof v.at === 'string' ? placeOf(v.at) : placeOf(v.at.road[1]);
  const called = typeof caller?.at === 'string' ? v.places.find((p) => p.id === placeOf(caller.at as string)) : undefined;
  const concerned = called ? called.id : leaf?.kind === 'place' ? leaf.id : leaf?.kind === 'matter' ? v.matters.find((m) => m.about === leaf.id)?.at ?? null : null;
  /** With few places nothing hides them, and the notes stand open beside them. */
  const few = v.places.length <= 4;
  const { camera, wider } = useMemo<{ camera: Camera; wider: boolean }>(() => {
    const home = v.places.find((p) => p.id === seat) ?? v.places[0] ?? { x: 550, y: 450 };
    // The camera stays where it is when a leaf is opened, so the room for one is left free from the start.
    const free = size.w - (large ? 420 : 380) + (few ? 0 : 60), high = size.h - EDGE;
    // Every place with its patch and its name.
    const xs = v.places.map((p) => p.x), ys = v.places.map((p) => p.y), x0 = Math.min(...xs) - 60, x1 = Math.max(...xs) + 60, y0 = Math.min(...ys) - 48, y1 = Math.max(...ys) + 62;
    // As near as the country allows, and never so far that the end of the cloth is in sight.
    const least = size.w / (INNER.right - INNER.left), fit = Math.min((free - (few ? 200 : 40)) / (x1 - x0), (high - (few ? 40 : 10)) / (y1 - y0));
    const base = Math.max(least, Math.min(NEAREST, fit)), wider = fit < least * 0.96;
    // One step farther the whole country is in sight, and the table round the cloth as well.
    const scale = zoom < 0 ? fit : zoom === 0 ? base : Math.min(3, base * 1.7), all = v.places.length > 1 && (zoom < 0 || (fit >= base * 0.8 && zoom === 0));
    // Where the middle of it stands on the page: left of where a leaf would lie, and below the names on the edge.
    const mx = few ? size.w * 0.42 : free / 2, my = EDGE + high / 2;
    let x = (all ? (x0 + x1) / 2 : home.x) + shift.x + (size.w / 2 - mx) / scale, y = (all ? (y0 + y1) / 2 : home.y) + shift.y + (size.h / 2 - my) / scale;
    x = within(x, INNER.left, INNER.right, size.w / scale);
    y = within(y, INNER.top - EDGE / scale, INNER.bottom, size.h / scale);
    // A town lies wholly on the cloth or not on it at all, unless somebody has moved the map by hand.
    if (!all && zoom === 0 && shift.x === 0 && shift.y === 0) {
      const top = size.h / 2, cut = (by: number) => v.places.reduce((n, p) => { const at = (p.y - y - by) * scale + top, up = at - 40 * scale, low = at + 44 * scale; return n + ((up < EDGE && low > EDGE) || (up < size.h && low > size.h) ? 1 : 0); }, 0);
      const ways = Array.from({ length: 61 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5).filter((by) => within(y + by, INNER.top - EDGE / scale, INNER.bottom, size.h / scale) === y + by);
      const best = ways.reduce((a, by) => (cut(by) < cut(a) ? by : a), 0);
      y += best;
    }
    const c = concerned ? v.places.find((p) => p.id === placeOf(concerned)) : null;
    if (c) {
      const sx = (c.x - x) * scale + size.w / 2, sy = (c.y - y) * scale + size.h / 2, open = size.w - leafW;
      if (sx > open - 90) x += (sx - open * 0.6) / scale;
      if (sy > size.h - 90 || sy < EDGE + 40) y = within(c.y, INNER.top, INNER.bottom, size.h / scale);
    }
    return { camera: { x, y, zoom: scale }, wider };
  }, [v.places, seat, size, zoom, shift, concerned, leafW, large, few]);
  const scale = camera.zoom;
  const toScreen = useCallback((x: number, y: number) => ({ x: (x - camera.x) * camera.zoom + size.w / 2, y: (y - camera.y) * camera.zoom + size.h / 2 }), [camera, size]);

  const real = !!sewn.openMap && !settings.plain && !broken;
  useEffect(() => {
    if (!real || !canvas.current) return undefined;
    try { map.current = sewn.openMap!(canvas.current); } catch (e) { noteError(e, true); setBroken(true); }
    return () => { sewingEnds('map'); map.current?.close(); map.current = null; shown.current = false; };
  }, [real]);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    try {
      sewingBegins('map', () => m.finish());
      const done = () => { sewingEnds('map'); if (!quiet) seen = v; keepHoles(m.holes()); };
      // A new canvas knows nothing. It is shown the last thing that was seen, and sews on from there.
      if (!quiet && !shown.current && seen && seen !== v && sameLand(seen, v)) m.show(seen, camera, size, { still: true, holes: holes.current });
      shown.current = true;
      m.show(v, camera, size, { still: still() || quiet, holes: holes.current, settled: done });
      if (!m.busy()) { sewingEnds('map'); if (!quiet) seen = v; }
      const next = m.spots();
      setSpots((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next));
    } catch (e) { noteError(e, true); sewingEnds('map'); setBroken(true); }
  }, [v, camera, size, quiet, real, settings.motion]);

  const spotOf = (p: KnownPlace) => spots?.find((s) => s.id === p.id) ?? plainSpot(p);
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number } } | null>(null);
  const down = (e: PointerEvent) => { if ((e.target as Element).closest('button')) return; drag.current = { x: e.clientX, y: e.clientY, from: shift }; (e.currentTarget as Element).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { const d = drag.current; if (d) setShift({ x: d.from.x - (e.clientX - d.x) / scale / grown(), y: d.from.y - (e.clientY - d.y) / scale / grown() }); };
  const up = () => { drag.current = null; };
  /** Whoever goes from place to place with the keys takes the map along. */
  const bring = (p: KnownPlace) => { const at = toScreen(p.x, p.y); if (at.x < 20 || at.y < EDGE + 20 || at.x > size.w - right - 20 || at.y > size.h - 30) setShift({ x: shift.x + p.x - camera.x, y: shift.y + p.y - camera.y }); };

  // The first to close stand first. What was folded waits without a mark.
  const waiting = [...v.matters].filter((m) => !folded.includes(m.about)).sort((a, b) => (a.due?.value ?? Infinity) - (b.due?.value ?? Infinity));
  // While a sentence is being put together only what it is about has a tag.
  const marks = leaf?.kind === 'sentence' ? waiting.filter((m) => m.at !== null && m.at === concerned) : waiting.slice(0, MARKS);
  const first = few && !leaf;
  const bounds: Box = { x: 10, y: EDGE + 8, w: size.w - right - 20, h: size.h - EDGE - 18 };
  const anchors = marks.map((m) => {
    const w = map.current?.where(m.about) ?? null;
    const at = v.places.find((p) => p.id === placeOf(m.at ?? seat)) ?? v.places.find((p) => p.id === seat);
    const p = w ? { x: w[0], y: w[1] } : at ? { x: at.x, y: at.y } : { x: camera.x, y: camera.y };
    return toScreen(p.x, p.y);
  });
  const names = v.places.map((p) => { const s = spotOf(p), at = toScreen(s.name.x, s.name.y); const old = agedOf(v, p), w = Math.max(p.name.length * 8, (old?.length ?? 0) * 7) + 8; return { x: at.x - (s.name.align === 'center' ? w / 2 : s.name.align === 'right' ? w : 0), y: at.y - 12, w, h: old ? 42 : 24 }; });
  const patches = v.places.map((p) => { const s = spotOf(p), at = toScreen(s.x, s.y), r = Math.max(34, s.r * camera.zoom); return { x: at.x - r, y: at.y - r, w: r * 2, h: r * 2 }; });
  const big = 1 + settings.text * 0.12;
  const sizes = marks.map((m) => (first ? { w: Math.round(286 * big), h: Math.round((52 + Math.ceil(m.line.text.length / 29) * 24) * big) } : tagSize(nameOf(v, m.about), big)));
  const zoomed: Box[] = v.places.length > 4 ? [{ x: 0, y: EDGE, w: 170, h: waiting.length > MARKS ? 62 : 34 }] : [];
  const icons = marks.flatMap((m) => { const w = map.current?.where(m.about); if (!w) return []; const at = toScreen(w[0], w[1]), r = 20 * camera.zoom; return [{ x: at.x - r, y: at.y - r * 1.3, w: r * 2, h: r * 2 }]; });
  const ways = marks.length === 0 ? [] : (map.current?.lines() ?? []).flatMap((l) => pieces(l.map(([x, y]) => toScreen(x, y))));
  // The houses in the middle of a town: no thread runs through them, not even one that begins at its edge.
  const cores = patches.map((p) => ({ x: p.x + p.w * 0.22, y: p.y + p.h * 0.22, w: p.w * 0.56, h: p.h * 0.56 })), taken = [...names, ...patches, ...cores, ...icons, ...zoomed];
  // Kept as so far from the place it belongs to, so that a tag stays where it is when the cloth is moved, and when another tag goes.
  const homes = marks.map((m) => { const p = v.places.find((q) => q.id === placeOf(m.at ?? seat)); return p ? toScreen(p.x, p.y) : { x: 0, y: 0 }; });
  const key = (i: number) => `${marks[i]!.about} ${sizes[i]!.w}`;
  const was = marks.map((_, i): Lay | undefined => { const l = LAY.get(key(i)), h = homes[i]!; return l && { x: h.x + l.x, y: h.y + l.y, covers: l.covers }; });
  // Open notes may lie further off on a long thread. A bare title stands close beside its needle or not at all.
  const tags: (Box | null)[] = quiet ? [] : first ? layOut(anchors, sizes, bounds, taken, ways, was) : beside(anchors, sizes, bounds, [...names, ...patches, ...icons, ...zoomed, ...ways], [...names, ...cores], was);
  // Before the cloth is there nobody knows where a needle hangs, and what is laid then is not worth keeping.
  useEffect(() => { if (spots || !real) tags.forEach((t, i) => { if (t) LAY.set(key(i), { x: t.x - homes[i]!.x, y: t.y - homes[i]!.y, covers: covering(t, anchors[i]!, taken) }); }); });

  return (
    <section ref={box} className={`map ground-${v.look.ground}${quiet ? ' quiet' : ''}`} aria-label={REGION.map} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {real ? <canvas ref={canvas} aria-hidden="true" /> : !settings.plain && <GreyMap v={v} toScreen={toScreen} zoom={camera.zoom} spotOf={spotOf} />}
      <i className="shade" aria-hidden="true" />
      <ul className="places">
        {v.places.map((p) => <PlaceButton key={p.id} v={v} p={p} spot={spotOf(p)} toScreen={toScreen} zoom={camera.zoom} here={p.id === seat} hidden={quiet} onFocus={() => bring(p)} left={last?.places.find((q) => q.id === p.id)?.whose.value !== p.whose.value} />)}
      </ul>
      {!quiet && (
        <ul className="marks">
          {marks.map((m, i) => <Mark key={m.about} v={v} m={m} box={tags[i] ?? null} anchor={anchors[i]!} full={first} />)}
        </ul>
      )}
      {!quiet && waiting.length > MARKS && <p className="more">{MAP.more(waiting.length - MARKS)}</p>}
      {!quiet && v.places.length > 4 && (
        <div className="zoom">
          <button type="button" className="word" disabled={zoom === 1} onClick={() => setZoom(zoom + 1)}>{MAP.nearer}</button>
          <button type="button" className="word" disabled={zoom === (wider ? -1 : 0)} onClick={() => setZoom(zoom - 1)}>{MAP.farther}</button>
        </div>
      )}
      {called && <div className="caller" style={{ left: toScreen(called.x, called.y).x - 60 * camera.zoom, top: toScreen(called.x, called.y).y + 40 * camera.zoom }}>{caller!.look}</div>}
      {children}
    </section>
  );
}

/** A road or a river as a row of small boxes. */
function pieces(line: readonly { x: number; y: number }[]): Box[] {
  const out: Box[] = [], side = 22;
  let last: { x: number; y: number } | null = null;
  for (const p of line) if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= side) { out.push({ x: p.x - side / 2, y: p.y - side / 2, w: side, h: side }); last = p; }
  return out;
}
/** Word that is old carries its day, on a line of its own beneath the name. */
const agedOf = (v: View, p: KnownPlace): string | null => (v.now - p.whose.asOf > OLD_NEWS ? MAP.old(Math.floor((v.now - p.whose.asOf) / 1440)) : isTo(v, p));
/** What a place is to you, where the name does not say so already. */
const isTo = (v: View, p: KnownPlace): string | null => { const s = plain(v).isTo?.[p.id as PlaceId]?.short.text; return s && s !== p.name ? s : null; };
function PlaceButton({ v, p, spot, toScreen, zoom, here, hidden, onFocus }: { v: View; p: KnownPlace; spot: Spot; toScreen: (x: number, y: number) => { x: number; y: number }; zoom: number; here: boolean; hidden: boolean; left: boolean; onFocus: () => void }) {
  const at = toScreen(spot.x, spot.y), name = toScreen(spot.name.x, spot.name.y);
  const r = Math.max(16, spot.r * zoom);
  const old = agedOf(v, p);
  const known = plain(v).isTo?.[p.id as PlaceId]?.short.text, line = known !== undefined ? (known === p.name ? '' : known) : `${whose(v, p.whose, p.name)}${old ? ` ${theDay(p.whose.asOf)}` : ''}`;
  return (
    <li>
      <button type="button" className="place" disabled={hidden} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) onFocus(); }} style={{ left: at.x - r, top: at.y - r, width: r * 2, height: r * 2 }} aria-label={`${p.name}.${line ? ` ${cap(line)}${line.endsWith('.') ? '' : '.'}` : ''}${here ? ` ${MAP.you}.` : ''}`} onClick={() => openLeaf({ kind: 'place', id: p.id as PlaceId })}>
        {line && known === undefined && <span className="tag" aria-hidden="true">{line}</span>}
      </button>
      {name.y > EDGE + 6 && <span className={`name ${spot.name.align}`} style={{ left: name.x, top: name.y }} aria-hidden="true">{p.name}{old ? <em>{old}</em> : null}</span>}
    </li>
  );
}
/** Without a `box` there was no room for the title, and the needle itself is what can be pressed. */
const NEEDLE = 40;
function Mark({ v, m, box, anchor, full }: { v: View; m: Matter; box: Box | null; anchor: { x: number; y: number }; full: boolean }) {
  const open = usePage((p) => p.leaf?.kind === 'matter' && p.leaf.id === m.about);
  const name = cap(nameOf(v, full ? m.at ?? m.about : m.about)), due = m.due ? ` ${MATTER.until(untilWhen(v, m.due.value))}` : '';
  const at = box ?? { x: anchor.x - NEEDLE / 2, y: anchor.y - NEEDLE * 0.7, w: NEEDLE, h: NEEDLE };
  const from = knot(at, anchor), dx = anchor.x - from.x, dy = anchor.y - from.y, length = Math.hypot(dx, dy);
  return (
    <li>
      {box && length > 8 && <i className="thread" aria-hidden="true" style={{ left: from.x, top: from.y, width: length, transform: `rotate(${Math.atan2(dy, dx)}rad)` }} />}
      <button type="button" className={`mark${full ? ' full' : box ? '' : ' bare'}`} aria-expanded={open} style={{ left: at.x, top: at.y, width: at.w, minHeight: at.h }} aria-label={`${name}: ${m.line.text}${due}`} onClick={() => openLeaf({ kind: 'matter', id: m.about })}>
        <b>{name}</b>{full && <q>{m.line.text}</q>}{!box && <span className="tag" aria-hidden="true">{name}</span>}
      </button>
    </li>
  );
}
