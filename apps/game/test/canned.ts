/** Every canned View by its name. */
import type { View } from '@holds/contracts';

const files = import.meta.glob<{ view: View }>('../../../packages/contracts/canned/*.ts', { eager: true });
export const canned: [string, View][] = Object.entries(files).map(([p, m]) => [p.replace(/^.*\/|\.ts$/g, ''), m.view]);
export const view = (name: string): View => canned.find(([n]) => n === name)![1];
