/** The last clicks and keys with the names of the controls, for a report. Nothing is sent anywhere. */
import { CLICKS_KEPT } from '../numbers.ts';

/** `at` in milliseconds since the page opened, `state` the base that was open. */
export interface Click { at: number; how: 'click' | 'key'; what: string; state: string }
const kept: Click[] = [];
let lastError: string | null = null;

/** The name a screen reader would say, more or less. */
export function nameOf(el: Element | null): string {
  if (!el) return 'the page';
  const control = el.closest('button, a, input, textarea, select, [role="option"]') ?? el;
  const label = control.getAttribute('aria-label') ?? (control as HTMLInputElement).labels?.[0]?.textContent ?? control.textContent ?? '';
  return label.replace(/\s+/g, ' ').trim().slice(0, 80) || control.tagName.toLowerCase();
}
function keep(how: Click['how'], what: string) {
  kept.push({ at: Math.round(performance.now()), how, what, state: document.documentElement.dataset.state ?? '' });
  if (kept.length > CLICKS_KEPT) kept.splice(0, kept.length - CLICKS_KEPT);
}
export function watchClicks(): void {
  addEventListener('click', (e: MouseEvent) => keep('click', nameOf(e.target as Element)), true);
  addEventListener('keydown', (e: KeyboardEvent) => {
    // What somebody types into a field is theirs. Only that a key was pressed is kept.
    const typing = (e.target as Element | null)?.matches?.('input, textarea') && e.key.length === 1;
    keep('key', `${typing ? 'a letter' : e.key} on ${nameOf(document.activeElement)}`);
  }, true);
  addEventListener('error', (e: ErrorEvent) => noteError(e.error ?? e.message));
  addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => noteError(e.reason));
}
/** An error the page has caught. It also goes to the console, where testers' tools look. */
export function noteError(e: unknown, tell = false): void {
  lastError = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e);
  if (tell) console.error(e);
}
export const clicks = (): Click[] => [...kept];
export const error = (): string | null => lastError;
