/** What is written down: pictures, notes, reports, and everything a tester did. First beside the game, then copied into the shared folder. */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const SHARED = '/mnt/project-files';

/** Width and height in points, and how many dots of the screen make one point. */
export type Size = [width: number, height: number, ratio: number];
/** "1440x900", or "1440x900@2" where two dots of the screen make one point. */
export function sizeOf(text: string): Size | null {
  const m = text.match(/^(\d{3,4})x(\d{3,4})(?:@(\d(?:\.\d+)?))?$/i), ratio = Number(m?.[3] ?? 1);
  return m && ratio >= 0.5 && ratio <= 4 ? [Number(m[1]), Number(m[2]), ratio] : null;
}

/** `at`: what stands behind the address, for example one canned view. `size`: the window it opens in if nobody names another. `numbered`: a release, whose reports go to the shared folder. */
export interface Build { build: string; commit: string | null; at?: string; size?: Size; numbered?: boolean }
/** `home` is the folder with the game, the saves and `play` in it. */
export function buildIn(home: string): Build {
  const file = path.join(home, 'build.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Build) : { build: 'unnumbered', commit: null };
}
function reportsRoot(home: string, build: Build): string {
  return process.env['PLAY_REPORTS'] ?? (build.numbered && existsSync(SHARED) ? path.join(SHARED, 'play', 'reports') : path.join(home, 'reports'));
}

export class Kept {
  /** Here the tester's own files stand. */
  readonly dir: string;
  readonly shared: string;
  readonly session: string;
  readonly tester: string;
  private since = 0;

  constructor(home: string, build: Build, tester: string) {
    this.tester = tester;
    this.dir = path.join(home, 'kept', tester);
    this.shared = path.join(reportsRoot(home, build), build.build, tester);
    mkdirSync(this.dir, { recursive: true });
    this.session = `s${this.next(/^s(\d+)-/, 2)}`;
    this.write('transcript.txt', '');
  }

  /** The first number nobody has used, here or in the shared folder. A tester's old files are never written over. */
  private next(name: RegExp, digits: number): string {
    const used = [this.dir, this.shared].flatMap((d) => (existsSync(d) ? readdirSync(d) : [])).map((f) => Number(f.match(name)?.[1] ?? 0));
    return String(Math.max(0, ...used) + 1).padStart(digits, '0');
  }
  picture = (): string => path.join(this.dir, `p-${this.next(/^p-(\d+)\./, 4)}.png`);
  report = (): string => `r-${this.next(/^r-(\d+)\./, 4)}`;

  write(name: string, text: string): void { appendFileSync(path.join(this.dir, `${this.session}-${name}`), text); }
  row(name: 'log' | 'notes' | 'faults', value: object): void { this.write(`${name}.jsonl`, `${JSON.stringify(value)}\n`); }

  /** What the shared folder has already, by size. */
  private there = new Map<string, number>();
  /** Copies everything that is not there yet. The shared folder is a network drive and can be away: then the files wait here for the next time. */
  share(): boolean {
    this.since = 0;
    try {
      mkdirSync(this.shared, { recursive: true });
      for (const f of readdirSync(this.dir)) {
        const size = statSync(path.join(this.dir, f)).size;
        if (this.there.get(f) === size) continue;
        copyFileSync(path.join(this.dir, f), path.join(this.shared, f));
        this.there.set(f, size);
      }
      return true;
    } catch { return false; }
  }
  /** Where somebody finds a file: in the shared folder if it got there. */
  where = (name: string): string => path.join(this.there.has(name) ? this.shared : this.dir, name);
  /** Every twentieth command, so that a container that stops loses little. */
  tick(): void { if (++this.since >= 20) this.share(); }

  json(name: string, value: object): void { writeFileSync(path.join(this.dir, `${name}.json`), JSON.stringify(value, null, 1)); }
}
