/**
 * Plays a saved reign again, for example one that somebody sent because something went wrong in it, and says whether it comes out the same.
 *   npm run replay -w @holds/whole -- reign.json [--to=120] [--stub=mind]
 * `--to` stops after so many acts and shows the last ones, so that the moment of the fault can be looked at. The snapshot in the file is left aside.
 */
import { readFileSync } from 'node:fs';
import type { Act, Save } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { copy, open, stubsIn, whole } from '@holds/whole';

const words = process.argv.slice(2), file = words.find((w) => !w.startsWith('--')), to = Number(words.find((w) => w.startsWith('--to='))?.slice(5) ?? Infinity);
if (!file) throw new Error('Which file? npm run replay -w @holds/whole -- reign.json');
const save = JSON.parse(readFileSync(file, 'utf8')) as Save, k = whole(content, stubsIn(words));
const day = (minute: number): string => `day ${Math.floor(minute / 1440)}, ${String(Math.floor((minute % 1440) / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const told = (a: Act): string => [a.verb, a.say?.aim, a.venue, a.at, a.to.join(' '), a.about ?? a.say?.about].filter(Boolean).join(' ');

let s = k.begin(save.seed, save.setup), n = 0;
const last: string[] = [];
for (const act of save.acts.slice(0, to)) {
  const from = s.slices.time.now;
  try {
    const p = k.play(s, copy(act)), no = p.happened.map((id) => p.state.facts[id]).filter((f) => f?.kind === 'cannot' && f.by === act.by);
    last.push(`${n} ${day(from)}: ${told(act)}${no.length > 0 ? `  REFUSED ${no[0]!.because?.[0]?.line}` : ''}`);
    s = p.state;
  } catch (e) {
    console.log([...last.slice(-10), `${n} ${day(from)}: ${told(act)}  THROWS`].join('\n'));
    throw e;
  }
  n++;
}
if (Number.isFinite(to)) console.log(last.slice(-10).join('\n'));
console.log(`${n} of ${save.acts.length} acts, ${day(s.slices.time.now)}, ${k.hash(s)}, made with build ${save.build}.`);
if (n === save.acts.length) {
  const same = k.hash(s) === save.hash, shot = save.snapshot ? open(k, save).same : null;
  console.log(same ? 'The same moment.' : `Another world: the file says ${save.hash}.`);
  if (shot !== null) console.log(shot ? 'Its snapshot leads to the same moment.' : 'Its snapshot leads somewhere else.');
  if (!same) process.exitCode = 1;
}
