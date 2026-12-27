/** The palette of the cloth as custom properties. Style sheets name threads and never a colour of their own. */
import { fade, grounds, palette, shade, type Thread } from '@holds/cloth';

export function threads(): void {
  const { style } = document.documentElement, set = (name: string, hex: string) => style.setProperty(`--${name}`, hex);
  for (const [name, hex] of Object.entries(palette)) if (typeof hex === 'string') set(name, hex);
  const mix = (name: string, from: Thread, into: Thread, percent: number) => set(name, fade(palette[from], palette[into], percent));
  // The table by lamplight and away from it, birch that has been written on, and quiet words on both.
  mix('oak-near', 'oak', 'clay', 14);
  mix('oak-seam', 'oak', 'soot', 70);
  mix('oak-line', 'oak', 'bone', 24);
  mix('bone-quiet', 'bone', 'oak', 30);
  mix('birch-worn', 'birch', 'ink', 9);
  mix('birch-bark', 'birch', 'ink', 24);
  mix('birch-line', 'birch', 'ink', 48);
  mix('ink-quiet', 'ink', 'birch', 22);
  mix('flame', 'saffron', 'cream', 30);
  set('ox-red-lit', shade(palette['ox-red'], 40));
  for (const g of grounds) { set(`ground-${g}`, palette[g]); mix(`ground-${g}-line`, g, 'bone', 20); }
}
