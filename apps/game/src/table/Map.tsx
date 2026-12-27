/** The map: Cloth's canvas behind, and over it a real button for every place and every thing that waits. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { KnownPlace, Matter, PlaceId, View } from '@holds/contracts';
import { plainSpot, sewn, type Camera, type ClothMap, type Size, type Spot } from '../draw.ts';
import { noteError } from '../game/clicks.ts';
import { still } from '../game/motion.ts';
import { sewingBegins, sewingEnds } from '../game/settled.ts';
import { keepHoles, openLeaf, useDesk, usePage, useView } from '../game/store.ts';
import { CLOTH } from '@holds/cloth';
import { MARKS, OLD_NEWS } from '../numbers.ts';
import { nameOf, placeOf, untilWhen, whose } from '../say.ts';
import { MAP, MATTER, REGION, cap, theDay, when } from '../words.ts';
import { GreyMap } from '../grey/Map.tsx';
import { layOut, type Box } from './layout.ts';
import { useLarge } from './regions.tsx';

const ZOOMS = [1, 1.7] as const;
/** The middle of the window over the cloth, so that no more of the table shows than has to. */
const within = (at: number, from: number, to: number, wide: number): number => (to - from <= wide ? (from + to) / 2 : Math.max(from + wide / 2, Math.min(to - wide / 2, at)));

export function MapRegion({ children, quiet = false }: { children?: React.ReactNode; quiet?: boolean }) {
  const v = useView(), last = usePage((p) => p.last), leaf = usePage((p) => p.leaf), large = useLarge();
  const { settings, folded, holes: scars } = useDesk(), holes = useRef(scars);
  holes.current = scars;
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), map = useRef<ClothMap | null>(null);
  const [size, setSize] = useState<Size>(large ? { w: 1256, h: 440 } : { w: 1120, h: 356 });
  const [zoom, setZoom] = useState(0), [shift, setShift] = useState({ x: 0, y: 0 }), [broken, setBroken] = useState(false);
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const leafW = (large ? 420 : 380) * (leaf?.kind === 'sentence' ? 1.5 : 1);
  /** What the lines of *Meanwhile* cover, at the lower left. */
  const [covered, setCovered] = useState<Size>({ w: 0, h: 0 }), low = quiet ? 0 : Math.min(150, covered.h);

  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => {
      const lines = el.querySelector<HTMLElement>('.meanwhile'), w = lines?.offsetWidth ?? 0, h = lines?.offsetHeight ?? 0;
      setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
      setCovered((s) => (s.w === w && s.h === h ? s : { w, h }));
    };
    read();
    const o = new ResizeObserver(read);
    o.observe(el);
    for (const x of el.querySelectorAll('.meanwhile')) o.observe(x);
    return () => o.disconnect();
  }, [v.meanwhile, settings.text, large]);

  // Your own seat stands in the middle of the part that no leaf covers. A place whose leaf is open is brought there.
  const seat = typeof v.at === 'string' ? placeOf(v.at) : placeOf(v.at.road[1]);
  const concerned = leaf?.kind === 'place' ? leaf.id : leaf?.kind === 'matter' ? v.matters.find((m) => m.about === leaf.id)?.at ?? null : null;
  const scale = ZOOMS[zoom]!;
  const camera = useMemo<Camera>(() => {
    const home = v.places.find((p) => p.id === seat) ?? v.places[0] ?? { x: 550, y: 450 };
    const free = size.w - leafW;
    // A country that fits is shown whole. A larger one is seen from your seat.
    const xs = v.places.map((p) => p.x), ys = v.places.map((p) => p.y);
    const fits = xs.length > 1 && (Math.max(...xs) - Math.min(...xs)) * scale < free - 160 && (Math.max(...ys) - Math.min(...ys)) * scale < size.h - 130;
    let x = (fits ? (Math.max(...xs) + Math.min(...xs)) / 2 : home.x) + shift.x, y = (fits ? (Math.max(...ys) + Math.min(...ys)) / 2 + 10 / scale : home.y) + shift.y + low / 2 / scale;
    x = within(x, CLOTH.left, CLOTH.right, size.w / scale);
    y = within(y, CLOTH.top, CLOTH.bottom + low / scale, size.h / scale);
    const c = concerned ? v.places.find((p) => p.id === placeOf(concerned)) : null;
    if (c) {
      const sx = (c.x - x) * scale + size.w / 2, sy = (c.y - y) * scale + size.h / 2;
      if (sx > free - 90) x += (sx - free * 0.6) / scale;
      if (sy > size.h - 90 || sy < 60) y = within(c.y, CLOTH.top, CLOTH.bottom, size.h / scale);
    }
    return { x, y, zoom: scale };
  }, [v.places, seat, size, scale, shift, concerned, leafW, low]);
  const toScreen = useCallback((x: number, y: number) => ({ x: (x - camera.x) * camera.zoom + size.w / 2, y: (y - camera.y) * camera.zoom + size.h / 2 }), [camera, size]);

  const real = !!sewn.openMap && !settings.plain && !broken;
  useEffect(() => {
    if (!real || !canvas.current) return undefined;
    try { map.current = sewn.openMap!(canvas.current); } catch (e) { noteError(e, true); setBroken(true); }
    return () => { sewingEnds('map'); map.current?.close(); map.current = null; };
  }, [real]);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    try {
      sewingBegins('map', () => m.finish());
      m.show(v, camera, size, { still: still() || quiet, holes: holes.current, settled: () => { sewingEnds('map'); keepHoles(m.holes()); } });
      if (!m.busy()) sewingEnds('map');
      const next = m.spots();
      setSpots((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next));
    } catch (e) { noteError(e, true); sewingEnds('map'); setBroken(true); }
  }, [v, camera, size, quiet, real, settings.motion]);

  const spotOf = (p: KnownPlace) => spots?.find((s) => s.id === p.id) ?? plainSpot(p);
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number } } | null>(null);
  const down = (e: PointerEvent) => { if ((e.target as Element).closest('button')) return; drag.current = { x: e.clientX, y: e.clientY, from: shift }; (e.currentTarget as Element).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { const d = drag.current; if (d) setShift({ x: d.from.x - (e.clientX - d.x) / scale, y: d.from.y - (e.clientY - d.y) / scale }); };
  const up = () => { drag.current = null; };

  // The first to close stand first. What was folded waits without a mark.
  const waiting = [...v.matters].filter((m) => !folded.includes(m.about)).sort((a, b) => (a.due?.value ?? Infinity) - (b.due?.value ?? Infinity));
  const marks = waiting.slice(0, MARKS);
  const first = v.places.length <= 4 && !leaf;
  const bounds: Box = { x: 8, y: 8, w: (leaf || quiet || waiting.length > 0 ? size.w - (leaf ? leafW : 0) : size.w) - 16, h: size.h - 16 }, under: Box = { x: 0, y: size.h - covered.h, ...covered };
  const anchors = marks.map((m) => {
    const w = map.current?.where(m.about) ?? null;
    const at = v.places.find((p) => p.id === placeOf(m.at ?? seat)) ?? v.places.find((p) => p.id === seat);
    const p = w ? { x: w[0], y: w[1] } : at ? { x: at.x, y: at.y } : { x: camera.x, y: camera.y };
    return toScreen(p.x, p.y);
  });
  const names = v.places.map((p) => { const s = spotOf(p), at = toScreen(s.name.x, s.name.y); const w = p.name.length * 8 + 8; return { x: at.x - (s.name.align === 'center' ? w / 2 : s.name.align === 'right' ? w : 0), y: at.y - 12, w, h: 24 }; });
  const patches = v.places.map((p) => { const s = spotOf(p), at = toScreen(s.x, s.y), r = Math.max(34, s.r * camera.zoom); return { x: at.x - r, y: at.y - r, w: r * 2, h: r * 2 }; });
  const big = 1 + settings.text * 0.12;
  const sizes = marks.map((m) => (first ? { w: Math.round(244 * big), h: Math.round((36 + Math.ceil(m.line.text.length / 29) * 23) * big) } : { w: Math.round(Math.min(250, 26 + nameOf(v, m.about).length * 8.8) * big), h: Math.round(32 * big) }));
  const tags = quiet ? [] : layOut(anchors, sizes, bounds, [...names, ...patches], covered.h > 0 ? [under] : []);

  return (
    <section ref={box} className={`map ground-${v.look.ground}${quiet ? ' quiet' : ''}`} aria-label={REGION.map} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {real ? <canvas ref={canvas} aria-hidden="true" /> : !settings.plain && <GreyMap v={v} toScreen={toScreen} zoom={camera.zoom} spotOf={spotOf} />}
      <ul className="places">
        {v.places.map((p) => <PlaceButton key={p.id} v={v} p={p} spot={spotOf(p)} toScreen={toScreen} zoom={camera.zoom} here={p.id === seat} hidden={quiet} left={last?.places.find((q) => q.id === p.id)?.whose.value !== p.whose.value} />)}
      </ul>
      {!quiet && (
        <ul className="marks">
          {marks.map((m, i) => <Mark key={m.about} v={v} m={m} box={{ ...tags[i]!, ...sizes[i]! }} anchor={anchors[i]!} full={first} />)}
        </ul>
      )}
      {!quiet && waiting.length > MARKS && <p className="more">{MAP.more(waiting.length - MARKS)}</p>}
      {!quiet && v.places.length > 4 && (
        <div className="zoom">
          <button type="button" className="word" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}>{MAP.nearer}</button>
          <button type="button" className="word" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>{MAP.farther}</button>
        </div>
      )}
      {children}
    </section>
  );
}

function PlaceButton({ v, p, spot, toScreen, zoom, here, hidden }: { v: View; p: KnownPlace; spot: Spot; toScreen: (x: number, y: number) => { x: number; y: number }; zoom: number; here: boolean; hidden: boolean; left: boolean }) {
  const at = toScreen(spot.x, spot.y), name = toScreen(spot.name.x, spot.name.y);
  const r = Math.max(16, spot.r * zoom);
  const old = v.now - p.whose.asOf > OLD_NEWS ? when(v.now, p.whose.asOf) : null;
  const line = `${whose(v, p.whose)}${old ? ` ${theDay(p.whose.asOf)}` : ''}`;
  return (
    <li>
      <button type="button" className="place" disabled={hidden} style={{ left: at.x - r, top: at.y - r, width: r * 2, height: r * 2 }} aria-label={`${p.name}. ${line}${here ? ` ${MAP.you}.` : ''}`} onClick={() => openLeaf({ kind: 'place', id: p.id as PlaceId })}>
        <span className="tag" aria-hidden="true">{line}</span>
      </button>
      <span className={`name ${spot.name.align}`} style={{ left: name.x, top: name.y }} aria-hidden="true">{p.name}{old ? <em> {old}</em> : null}</span>
    </li>
  );
}
function Mark({ v, m, box, anchor, full }: { v: View; m: Matter; box: Box; anchor: { x: number; y: number }; full: boolean }) {
  const open = usePage((p) => p.leaf?.kind === 'matter' && p.leaf.id === m.about);
  const title = cap(nameOf(v, m.at ?? m.about)), name = cap(nameOf(v, m.about));
  const from = { x: Math.max(box.x, Math.min(box.x + box.w, anchor.x)), y: Math.max(box.y, Math.min(box.y + box.h, anchor.y)) };
  const dx = anchor.x - from.x, dy = anchor.y - from.y, length = Math.hypot(dx, dy);
  return (
    <li>
      {length > 8 && <i className="thread" aria-hidden="true" style={{ left: from.x, top: from.y, width: length, transform: `rotate(${Math.atan2(dy, dx)}rad)` }} />}
      <button type="button" className={`mark${full ? ' full' : ''}`} aria-expanded={open} style={{ left: box.x, top: box.y, width: box.w, minHeight: box.h }} aria-label={`${title}: ${m.line.text}${m.due ? ` ${MATTER.until(untilWhen(v, m.due.value))}` : ''}`} onClick={() => openLeaf({ kind: 'matter', id: m.about })}>
        <b>{full ? title : name}</b>{full && <q>{m.line.text}</q>}
      </button>
    </li>
  );
}
