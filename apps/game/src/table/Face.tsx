/** One person. The canvas lies behind, and name and posture stand on the page as text, so nothing is lost without the picture. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Face as FaceData, PersonId, Venue, View } from '@holds/contracts';
import type { FaceCanvas } from '@holds/faces';
import { drawn } from '../draw.ts';
import { noteError } from '../game/clicks.ts';
import { still } from '../game/motion.ts';
import { hold, letGo } from '../game/settled.ts';
import { unseen } from '../game/sound.ts';
import { useDesk } from '../game/store.ts';
import { GreyFace } from '../grey/Face.tsx';

/** Where somebody looks, seen from this seat: -1 far left, 1 far right, 0 or null at the player. */
export function lookOf(v: View, face: FaceData | null, seat: number, speaker: PersonId | null): number | null {
  if (!face) return null;
  const at = face.bearing.at ?? (speaker !== face.id ? speaker : null);
  if (!at || at === v.me.id) return face.bearing.at === v.me.id ? 0 : null;
  const other = v.table.findIndex((f) => f?.id === at);
  return other < 0 || seat < 0 ? null : Math.max(-1, Math.min(1, (other - seat) / 6));
}
/** Each portrait keeps the page unsettled until its picture is there. */
let portraits = 0;
/** `quiet`: nobody blinks or nods. While words are open only the one who speaks does. `over`: so far hands and sleeves lie on the wood below the picture. `loose`: no table stands before them, and they end in loose threads. */
export function Portrait({ face, w, h, venue, look = null, unknown = false, quiet = false, over = 0, loose = false }: { face: FaceData | null; w: number; h: number; venue: Venue; look?: number | null; unknown?: boolean | 'eyes'; quiet?: boolean; over?: number; loose?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), open = useRef<FaceCanvas | null>(null);
  const [broken, setBroken] = useState(false), [me] = useState(() => `face ${++portraits}`);
  const { plain, motion } = useDesk().settings;
  const real = !plain && !broken;
  useEffect(() => {
    if (!real || !canvas.current) return undefined;
    try { open.current = drawn.openFace(canvas.current); } catch (e) { noteError(e, true); setBroken(true); }
    return () => { open.current?.close(); open.current = null; letGo(me); };
  }, [real]);
  useEffect(() => {
    if (!open.current) return;
    hold(me);
    try { open.current.show(face, { w, h, venue, look, still: still(), done: () => letGo(me), failed: (e) => { letGo(me); noteError(e, true); setBroken(true); }, over, loose, ...(unknown ? { unknown } : {}), ...(quiet ? { quiet } : {}) }); } catch (e) { letGo(me); noteError(e, true); setBroken(true); }
  }, [face, w, h, venue, look, unknown, quiet, over, loose, real, motion]);
  // Somebody who comes in is heard first.
  const wait = useMemo(() => unseen(face?.id), [face]);
  if (plain) return null;
  return real ? <canvas ref={canvas} className={`portrait${wait > 0 ? ' comes' : ''}`} style={{ width: w, height: h + over, ...(over > 0 && { marginBottom: -over }), animationDelay: `${wait}ms` }} aria-hidden="true" /> : <GreyFace face={face} w={w} h={h} look={look} unknown={unknown !== false} />;
}
