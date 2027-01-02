/**
 * The page is one picture and grows with the window: up to 1440 by 900 it has its own size, and above that everything becomes larger together.
 * In a window lower than 720, as on many laptops, everything becomes a little smaller, so that nothing is cut off.
 * Whatever is drawn is drawn as fine as it is shown, so the canvases are told of more dots to a pixel than the screen has.
 */
import { useEffect, useState } from 'react';

const WIDE = 1440, HIGH = 900, MOST = 2, LOW = 720, LEAST = 0.84;
let by = 1;
/** How many pixels of the window one pixel of the page takes. */
export const grown = (): number => by;

/** The window's own answer, from before anything here was changed. */
const own = typeof window === 'undefined' ? undefined : Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
const dots = (): number => (own?.get ? (own.get.call(window) as number) : 1);
function fit(): void {
  // Below 720 the page is made smaller instead of being cut off.
  by = innerHeight < LOW ? Math.max(LEAST, innerHeight / LOW) : Math.max(1, Math.min(MOST, innerWidth / WIDE, innerHeight / HIGH));
  const { style } = document.documentElement;
  style.setProperty('zoom', String(by));
  style.setProperty('--grown', String(by));
}
export function growing(): void {
  fit();
  addEventListener('resize', fit);
  if (own?.get) Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => dots() * by });
}
/** Changes when everything has to be drawn anew: another window, another screen, another zoom of the browser. */
export function useFineness(): string {
  const now = () => `${by.toFixed(3)} ${dots()}`, [is, set] = useState(now);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = () => { clearTimeout(t); t = setTimeout(() => set(now()), 180); };
    addEventListener('resize', on);
    return () => { clearTimeout(t); removeEventListener('resize', on); };
  }, []);
  return is;
}
