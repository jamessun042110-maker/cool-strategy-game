/** Whether anything may move. The setting wins over the computer. */
import type { Settings } from './types.ts';

const asked = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
let setting: Settings['motion'] = 'system';
export const still = (): boolean => (setting === 'system' ? asked?.matches ?? false : setting === 'less');
export function applyMotion(s: Settings['motion']): void {
  setting = s;
  document.documentElement.dataset.motion = still() ? 'less' : 'full';
}
