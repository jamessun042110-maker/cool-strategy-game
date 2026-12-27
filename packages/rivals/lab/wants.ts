import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import { rulers } from '../src/index.ts';
import { country, posts } from '../test/country.ts';
const sum: Record<string, number> = {};
for (let seed = 1; seed <= 6; seed++) {
  const s = whole(content, [], { instead: { land: country, court: posts, rivals: rulers() } }).begin(seed, { first: false, lastNight: [], rivals: 0 });
  for (const w of Object.values(s.slices.rivals.powers)) if (w.head && w.id !== 'w:you') { const k = s.slices.mind.cards[w.head]!; for (const x of ['want', 'settlesFor', 'fear'] as const) { const g = k[x], what = (r: string | null): string => (!r ? 'null' : r === w.head ? 'me' : r.startsWith('p:') ? 'person' + (w.council.includes(r as never) ? ' of council' : '') : r.startsWith('l:') ? (s.slices.land.places[r.split('/')[0] as never] as { answersTo: string }).answersTo === w.id ? 'own place' + (r.includes('/') ? '/' + r.split('/')[1] : '') : 'place' : r); const key = `${x} ${g.not ? 'not ' : ''}${what(g.who)} ${g.that} ${what(g.what)}`; sum[key] = (sum[key] ?? 0) + 1; } }
}
for (const [x, n] of Object.entries(sum).sort((a, b) => (a[0] < b[0] ? -1 : 1))) console.log(n, x);
