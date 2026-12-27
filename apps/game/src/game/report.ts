/** One file that lets somebody else stand where the player stood. tools/play reads it, and nothing is sent anywhere. */
import type { Act, Save } from '@holds/contracts';
import { clicks, error, type Click } from './clicks.ts';
import { BUILD } from './player.ts';

export interface Report {
  report: 1;
  said: string;
  build: string;
  save: Save | null;
  state: string;
  leaf: string | null;
  viewHash: string;
  clicks: Click[];
  size: [number, number];
  browser: string;
  error: string | null;
  /** The act that was being done when the rules failed. It stands in no list of acts. */
  tried: Act | null;
}
export function makeReport(said: string, save: Save | null, viewHash: string, tried: Act | null = null): Report {
  const { state = '', leaf } = document.documentElement.dataset;
  return {
    report: 1, said, build: BUILD, save, state, leaf: leaf ?? null, viewHash, clicks: clicks(),
    size: [innerWidth, innerHeight], browser: navigator.userAgent, error: error(), tried,
  };
}
/** The same on every machine: FNV-1a over the View as text. */
export function hashOf(v: unknown): string {
  const text = JSON.stringify(v);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
