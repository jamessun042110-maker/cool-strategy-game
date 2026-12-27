/**
 * The proof without a screen: docs/plan/land-and-rivals.md, section 17.
 *
 *   node packages/land/lab/proof/index.ts mixtures --worlds=400 [--from=1] [--minds=minds.json] [--set=land.goneMore:2] [--given=absentHurts:2] [--only=even,reader]
 *   node packages/land/lab/proof/index.ts waves --worlds=100
 *
 * `--set` changes a number of tuning/, `--given` one of those the proof takes for granted. `--minds` is a list of how people weigh their ties:
 * without it they are thrown one by one, as often as they occur in Mind's table.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Int, TieKind } from '@holds/contracts';
import type { Weights } from '../mind.ts';
import * as mixtures from './mixtures.ts';
import * as waves from './waves.ts';
import { GIVEN } from './realm.ts';

const [what = 'mixtures', ...rest] = process.argv.slice(2);
const o = Object.fromEntries(rest.map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k!, v ?? 'true']; })) as Record<string, string>;
const part = what === 'waves' ? waves : mixtures, worlds = Number(o.worlds ?? 40), from = Number(o.from ?? 1), names = o.only?.split(',') ?? part.NAMES;
const pairs = (text = ''): Record<string, number> => Object.fromEntries(text.split(',').filter(Boolean).map((x) => { const [k, v] = x.split(':'); return [k!, Number(v)]; }));
Object.assign(GIVEN, pairs(o.given));

/** How often each weight from 0 to 3 occurs among all codes, of 384. */
const OFTEN: Record<TieKind, [Int, Int, Int, Int]> = { force: [132, 168, 60, 24], need: [4, 80, 156, 144], word: [48, 96, 96, 144], office: [84, 132, 84, 84], name: [60, 120, 108, 96] };
function thrown(): Weights[] {
  const nth = (often: readonly Int[], n: Int): Int => { let left = n; for (const [w, count] of often.entries()) { if (left < count) return w; left -= count; } return 0; };
  return Array.from({ length: 384 }, (_, i) => ({
    tie: Object.fromEntries((Object.keys(OFTEN) as TieKind[]).map((k, j) => [k, nth(OFTEN[k], (i * [5, 7, 11, 13, 17][j]! + j * 97) % 384)])) as Weights['tie'],
    first: nth([48, 96, 144, 96], (i * 19) % 384), after: [0, 1440, 5760, 8640][i % 4]!,
  }));
}

if (o.part) {
  const set = { table: o.minds ? (JSON.parse(readFileSync(o.minds, 'utf8')) as Weights[]) : thrown(), changed: pairs(o.set) }, [n, of] = o.part.split('/').map(Number) as [number, number];
  for (let seed = from; seed < from + worlds; seed++) if (seed % of === n) for (const name of names) process.stdout.write(`${JSON.stringify(part.one(seed, name, set))}\n`);
} else {
  const of = availableParallelism();
  const parts = await Promise.all(Array.from({ length: of }, (_, n) => new Promise<string>((done, fail) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), what, ...rest, `--part=${n}/${of}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', (d: Buffer) => { text += String(d); });
    p.on('close', (code) => (code === 0 ? done(text) : fail(new Error(`Part ${n} ended with ${code}.`))));
  })));
  const lines = parts.join('').split('\n').filter(Boolean).map((x) => JSON.parse(x) as never);
  console.log(part.show(lines).join('\n'));
}
