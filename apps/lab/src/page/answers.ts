/** What the reader of the Lab thinks of what they saw. It stays in their browser until they copy it. */
import type { Code } from '@holds/contracts';
import type { Met, Scene } from '../scenes.ts';
import { answer, posture, taken } from '../words.ts';

export interface Answer { code: Code; scene: string; rings: 'true' | 'false' | null; remark: string; seen: string }
export type Answers = Record<string, Answer>;
export const keyOf = (code: Code, scene: Scene): string => `${code} ${scene.id}`;
/** What stood on the page when they judged it, because the rules will have changed when somebody reads it. */
export const seen = (m: Met): string => [posture(m.bearing), taken(m.reading), m.decision && answer(m.decision), m.says && `"${m.says}"`].filter(Boolean).join(' ');

const SHELF = 'holds-lab-answers';
export function kept(): Answers {
  try { return JSON.parse(localStorage.getItem(SHELF) ?? '{}') as Answers; } catch { return {}; }
}
export function keep(all: Answers): void {
  try { localStorage.setItem(SHELF, JSON.stringify(all)); } catch { /* Some frames give a page no store. Then the answers last as long as the page is open. */ }
}
export const given = (all: Answers): Answer[] => Object.values(all).filter((a) => a.rings !== null || a.remark.trim() !== '');
/** As text that can be put into a message. */
export function asText(all: Answers, scenes: readonly Scene[]): string {
  const title = (id: string) => scenes.find((s) => s.id === id)?.title ?? id;
  return given(all)
    .map((a) => [`${a.code}, ${title(a.scene)}: ${a.rings === 'true' ? 'rings true' : a.rings === 'false' ? 'rings false' : 'a remark'}.`, a.remark.trim(), `(On the page: ${a.seen})`].filter(Boolean).join('\n'))
    .join('\n\n');
}
