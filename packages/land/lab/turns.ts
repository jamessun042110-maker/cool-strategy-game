/**
 * How often places change their ruler in the whole game, with every part that plays: are realms glass or stone there too? Section 17 asked robots, and this
 * asks the rivals. Somebody in the start town waits and does nothing.
 *
 *   node packages/land/lab/turns.ts [--from=1] [--worlds=20] [--years=10] [--court=real]
 */
import { fileURLToPath } from 'node:url';
import type { Int, PlaceId, PowerId } from '@holds/contracts';
import { begun, DAY, forSeeds, game, row, waits, words, YEAR } from './play.ts';

const o = words(), k = game(o.court === 'real'), LARGE = 10, WITHIN = 60 * DAY;
interface Seen {
  seed: Int; years: Int; turned: Int; stormed: Int; back: Int;
  /** Realms of ten places or more, and how many of them lost half of these to others within sixty days. */
  large: Int; halved: Int;
  first: Record<string, Int>;
  acts: Record<string, Int>;
}
/** What a ruler can do for a place, and against one. */
const DOES = ['vow.made', 'post.given', 'shared', 'met', 'judged', 'person.married', 'raid.done', 'war.called', 'field.won', 'gate.opened'];

function one(seed: Int): Seen {
  const s = begun(k, seed), got: Seen = { seed, years: 0, turned: 0, stormed: 0, back: 0, large: 0, halved: 0, first: {}, acts: {} }, add = (to: Record<string, Int>, what: string): void => { to[what] = (to[what] ?? 0) + 1; };
  const has = new Map<PowerId, Set<PlaceId>>(), lost = new Map<PowerId, { at: Int; place: PlaceId; had: Int }[]>(), large = new Set<PowerId>(), halved = new Set<PowerId>(), before = new Map<PlaceId, PowerId[]>();
  for (const p of Object.values(s.slices.land.places)) if (p.answersTo) (has.get(p.answersTo) ?? has.set(p.answersTo, new Set()).get(p.answersTo)!).add(p.id);
  const grown = (): void => { for (const [w, places] of has) if (places.size >= LARGE) large.add(w); };
  grown();
  const end = waits(k, s, Number(o.years ?? 10) * YEAR, (f, now) => {
    if (f.by !== null && DOES.includes(f.kind)) add(got.acts, f.kind);
    if (f.kind === 'place.joined' && f.data.to) { (has.get(f.data.to) ?? has.set(f.data.to, new Set()).get(f.data.to)!).add(f.where as PlaceId); grown(); }
    if (f.kind !== 'place.left' || !f.data.from) return;
    const at = f.where as PlaceId, from = f.data.from, why = f.cause.map((id) => now.facts[id]).find((x) => x !== undefined), mine = has.get(from) ?? new Set(), list = lost.get(from) ?? [];
    got.turned++;
    if (why?.kind === 'gate.opened') got.stormed++;
    if (f.data.to && before.get(at)?.includes(f.data.to)) got.back++;
    before.set(at, [...(before.get(at) ?? []), from]);
    if (why?.kind !== 'place.left' && why?.kind !== 'place.joined') add(got.first, why?.kind ?? 'the accounts');
    list.push({ at: f.at, place: at, had: mine.size });
    lost.set(from, list);
    mine.delete(at);
    const lately = list.filter((x) => x.at > f.at - WITHIN), had = Math.max(...lately.map((x) => x.had));
    if (had >= LARGE && lately.length * 2 >= had) halved.add(from);
  });
  return { ...got, years: Math.max(1, Math.round(end.slices.time.now / YEAR)), large: large.size, halved: halved.size };
}

const all = await forSeeds(fileURLToPath(import.meta.url), one, 20), sum = (what: (x: Seen) => Int): Int => all.reduce((n, x) => n + what(x), 0), years = sum((x) => x.years);
const most = (what: (x: Seen) => Record<string, Int>): string => { const n: Record<string, Int> = {}; for (const x of all) for (const [w, m] of Object.entries(what(x))) n[w] = (n[w] ?? 0) + m; return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w, m]) => `${w} ${m}`).join(', '); };
row(`${all.length} countries, years played`, years);
row('places that turn in a year', Math.round((10 * sum((x) => x.turned)) / years) / 10);
row('  by storm, of a hundred', Math.round((100 * sum((x) => x.stormed)) / Math.max(1, sum((x) => x.turned))));
row('  back to somebody they had left', Math.round((100 * sum((x) => x.back)) / Math.max(1, sum((x) => x.turned))));
row('large realms that lose half within sixty days', `${Math.round((100 * sum((x) => x.halved)) / Math.max(1, sum((x) => x.large)))} of 100   (${sum((x) => x.large)} realms, section 17 wants 10 to 33)`);
row('what the first of them went by', most((x) => x.first));
row('what everybody did', most((x) => x.acts));
