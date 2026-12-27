/**
 * `<html data-settled>`: true when no act runs, nothing is being sewn, the fonts are loaded and the visible map is drawn.
 * Testers and tests wait for it, so it turns false in the instant of a commit.
 */
const holding = new Set<string>();

/** One thing often ends just before the next begins, so the page is settled only when nothing has begun for this long. */
const QUIET_MS = 50;
let soon: ReturnType<typeof setTimeout> | undefined;
function write() {
  clearTimeout(soon);
  if (holding.size > 0) { document.documentElement.dataset.settled = 'false'; return; }
  soon = setTimeout(() => { document.documentElement.dataset.settled = 'true'; }, QUIET_MS);
}
/** Something is under way. The name says what, and is let go of once. */
export function hold(what: string): void { holding.add(what); write(); }
export function letGo(what: string): void { if (holding.delete(what)) write(); }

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
