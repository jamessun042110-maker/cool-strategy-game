/**
 * `<html data-settled>`: true when no act runs, nothing is being sewn, the fonts are loaded and the visible map is drawn.
 * Testers and tests wait for it, so it turns false in the instant of a commit.
 */
const holding = new Set<string>();
const waiting: (() => void)[] = [];

function write() {
  const settled = holding.size === 0;
  document.documentElement.dataset.settled = String(settled);
  if (settled) for (const go of waiting.splice(0)) go();
}
/** Something is under way. The name says what, and is let go of once. */
export function hold(what: string): void { holding.add(what); write(); }
export function letGo(what: string): void { if (holding.delete(what)) write(); }
export const isSettled = (): boolean => holding.size === 0;
export const settled = (): Promise<void> => (isSettled() ? Promise.resolve() : new Promise((ok) => waiting.push(ok)));

export function watchFonts(): void {
  hold('fonts');
  const done = () => letGo('fonts');
  document.fonts.ready.then(done, done);
}

/** Everything that is being sewn now, so that one key or click can end all of it. */
const sewing = new Map<string, () => void>();
export function sewingBegins(what: string, finish: () => void): void { sewing.set(what, finish); hold(`sewing ${what}`); }
export function sewingEnds(what: string): void { sewing.delete(what); letGo(`sewing ${what}`); }
export function endSewing(): void { for (const finish of [...sewing.values()]) finish(); }
