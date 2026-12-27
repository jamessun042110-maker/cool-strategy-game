/** What can be sewn as the last words: capitals and a few signs, three lines of eighteen, and no word cut. */
import { CAPTION_LINE, CAPTION_LONG } from '../numbers.ts';

/** Whatever has no stitched letter is left out, so that nobody types into nothing. */
export const stitched = (text: string): string => text.normalize('NFD').toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/[^A-Z0-9 .,'\-?&]/g, '').replace(/ {2,}/g, ' ').slice(0, CAPTION_LONG);

/** The lines as they would be sewn, or null if they do not fit. */
export function wrap(text: string): string[] | null {
  const out: string[] = [];
  for (const word of text.trim().split(' ').filter(Boolean)) {
    if (word.length > CAPTION_LINE) return null;
    const last = out[out.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= CAPTION_LINE) out[out.length - 1] = `${last} ${word}`; else out.push(word);
  }
  return out.length <= CAPTION_LONG / CAPTION_LINE ? out : null;
}
