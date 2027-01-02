/**
 * Reigns in which the ruler never says a word. Run with node from the root of the repository.
 *   node packages/city/lab/reigns.ts                          200 camps, 20 years
 *   node packages/city/lab/reigns.ts --war                    250 riders away from August to October of the second year, and what it costs
 *   node packages/city/lab/reigns.ts --story --seed=3         what happened in one camp in three years, each with a person and its reasons
 */
import { readFileSync } from 'node:fs';
import type { FactId, Int, PersonId, PlaceId } from '@holds/contracts';
import { cityContent, comeHome, found, month, rideOut, ripe, settle, tentsOf, worth } from '../src/index.ts';
import type { City, CityContent, Dice, Dispute, Month, News, Quarter } from '../src/index.ts';

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../../content/city/${name}/camp.json`, import.meta.url), 'utf8')) as never;
const knobs = JSON.parse(readFileSync(new URL('../../../tuning/city.json', import.meta.url), 'utf8')) as { id: string; value: Int }[];
export const content = cityContent({ herds: read('herds'), crafts: read('crafts'), quarters: read('quarters') }, (id) => knobs.find((k) => k.id === id)!.value) as CityContent;

/** The same roll for the same key, whatever else is rolled. */
export function diceOf(seed: Int, at: () => Int): Dice {
  const roll = (key: string[]): Int => { let h = 2166136261 ^ seed; for (const ch of `${at()}|${key.join('|')}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return (h ^ (h >>> 16)) >>> 0; };
  return { chance: (p, ...key) => roll(key) % 1000 < p, int: (low, high, ...key) => low + (roll(key) % (high - low + 1)) };
}
export const AT = 'l:avarga' as PlaceId;
export interface Reign { s: City; facts: Record<FactId, News & { at: Int }>; step(): void; rule(d: Dispute, to: Dispute['sides'][number]): void; at: Int; army: { riders: Int; craftsmen: boolean }; roads: boolean }
export function reign(seed: Int, tents = 400): Reign {
  const facts: Reign['facts'] = {}, name = (kind: string, n: Int) => `p:${kind}-${n}` as PersonId; let seq = 0, call: FactId[] = [];
  const r: Reign = { s: found(AT, tents, content, name), facts, at: -24 * 43200, army: { riders: 0, craftsmen: true }, roads: true, rule: (d, to) => settle(d, to, 'p:ruler' as PersonId, r.s, now()), step: () => { const m = now(); ripe(AT, r.s, m); month(AT, r.s, m); } };
  const now = (): Month => {
    const tell = (n: News): FactId => { const id = `f:${seq++}` as FactId; facts[id] = { ...n, at: r.at }; return id; }, all = tentsOf(AT, r.s);
    if (r.army.riders === 0) call = []; else if (call.length === 0) call = [tell({ what: 'called', who: 'p:ruler' as PersonId, about: AT, n: r.army.riders, because: [] })];
    const called = call;
    return {
      at: r.at, month: (((r.at / 43200) % 12) + 12) % 12 + 1, content, ruler: 'p:ruler' as PersonId, dice: diceOf(seed, () => r.at), tell,
      away: (q: Quarter) => ({ riders: Math.floor((r.army.riders * q.tents) / all), craftsmen: r.army.craftsmen && r.army.riders > 0, why: called }),
      riders: () => r.army.riders, realm: () => 5000,
      elsewhere: () => ({ who: 'p:neighbour' as PersonId, why: [], allows: diceOf(seed, () => r.at).chance(600, 'elsewhere') }),
      weather: (camp) => { const d = diceOf(seed, () => r.at); return { rain: d.int(0, 99, 'rain', camp.at), cold: d.int(0, 99, 'winter', camp.at), why: [] }; },
      pasture: () => ({ at: null, who: null, worth: 0, why: [] }), goes: () => undefined,
      comes: (_, n) => ({ tents: n, herd: { sheep: n * 42, cattle: n * 3, horses: n * 4 }, why: [] }),
      caravan: () => ({ who: 'p:trader' as PersonId, why: [], comes: r.roads }),
      officer: (_, of) => `p:${of}` as PersonId,
      // An officer whom nobody watches gives way to whoever has been nearest for longest.
      leans: (who, sides) => (diceOf(seed, () => r.at).chance(650, who) ? [...sides].sort((a, b) => near(a) - near(b))[0]! : sides[0]!),
    };
  }, once = r.step;
  r.step = () => { once(); r.at += 43200; };
  // Two years before the game, so that there is a past that explains the first spring.
  while (r.at < 0) r.step();
  return r;
}
const ORDER = ['house', 'circle', 'guard', 'smiths', 'arrows', 'bows', 'carts', 'widows', 'felt', 'armour', 'newcomers'], near = (p: PersonId): Int => ORDER.indexOf(p.slice(2, -2));

const MONTHS = ['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February'];
export const when = (at: Int): string => `${MONTHS[(((at / 43200) % 12) + 12) % 12]} ${1190 + Math.floor((at / 43200 + 2) / 12)}`;
const tell = (f: News & { at: Int }): string => `${f.what}${f.word ? ` ${f.word}` : ''}${f.n !== undefined ? ` ${f.n}` : ''} (${f.about}${f.who ? `, ${f.who}` : ''})`;
/** The longest line of reasons behind a fact. */
export function chain(id: FactId, facts: Reign['facts']): FactId[] { const f = facts[id]; if (!f) return []; const rest = f.because.map((x) => chain(x, facts)).sort((a, b) => b.length - a.length)[0] ?? []; return [id, ...rest]; }

if (process.argv[1]?.endsWith('reigns.ts')) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))) as Record<string, string | undefined>, pc = (xs: Int[], p: Int): Int => [...xs].sort((a, b) => a - b)[Math.floor(((xs.length - 1) * p) / 100)]!;
  if ('war' in arg) {
    const rows: Int[][] = [], less: Int[][] = [[], [], [], []], back: Int[] = [];
    for (let seed = 1; seed <= Number(arg.reigns ?? 100); seed++) {
      const a = reign(seed), b = reign(seed); let took = { horses: 0, arrows: 0, bows: 0, armour: 0 }, home = -1;
      for (let i = 0; i < 72; i++) {
        if (i === 17) { took = rideOut(AT, b.s, 250); b.army = { riders: 250, craftsmen: !('home' in arg) }; }
        if (i === 20) { comeHome(AT, b.s, { horses: Math.floor((took.horses * 9) / 10), arrows: took.arrows - Math.min(took.arrows, 9000) + ('home' in arg ? 0 : 2500), bows: took.bows - 60, armour: took.armour - 20 }); b.army.riders = 0; }
        const was = (r: Reign): Record<string, Int> => ({ ...Object.fromEntries(Object.values(r.s.crafts).map((t) => [t.kind, t.made.at(-1) ?? 0])), charcoal: r.s.camps[AT]!.store.charcoal ?? 0 });
        a.step(); b.step();
        if (i >= 17 && i < 21) { const x = was(a), y = was(b); less[i - 17]!.push(Object.keys(x).filter((k) => x[k]! > 3 && y[k]! * 10 < x[k]! * 8).length); }
        if (i === 20) rows.push([a.s.camps[AT]!.store.arrows!, b.s.camps[AT]!.store.arrows!, a.s.camps[AT]!.store.bows!, b.s.camps[AT]!.store.bows!]);
        if (home < 0 && i > 20 && b.s.camps[AT]!.store.arrows! * 100 >= a.s.camps[AT]!.store.arrows! * 95) home = i - 20;
      }
      back.push(home < 0 ? 99 : home);
    }
    console.log('arrows and bows after the war, without and with it:', [0, 1, 2, 3].map((k) => pc(rows.map((r) => r[k]!), 50)).join(', '));
    console.log('trades that make at least a fifth less, in the first, second, third month away and the first at home:', less.map((xs) => `${pc(xs, 5)}/${pc(xs, 50)}/${pc(xs, 95)}`).join('  '));
    console.log('months until the arrows are made good:', pc(back, 5), pc(back, 50), pc(back, 95));
  } else if ('story' in arg) {
    const r = reign(Number(arg.seed ?? 3)); for (let i = 0; i < 12 * Number(arg.years ?? 3); i++) r.step();
    for (const id of Object.keys(r.facts) as FactId[]) { const f = r.facts[id]!; if (f.at < 0) continue; console.log(when(f.at).padEnd(15), tell(f), ...chain(id, r.facts).slice(1).map((x) => `\n                  because ${tell(r.facts[x]!)}, ${when(r.facts[x]!.at)}`)); }
  } else {
    const n = Number(arg.reigns ?? 200), years = Number(arg.years ?? 20), ends: City[] = [], rungs: Record<string, Int[]> = {}, told: Record<string, Int> = {}, links: Int[] = [], narrow: Record<string, Record<string, Int>> = {}; let low: Int[] = [];
    for (let seed = 1; seed <= n; seed++) {
      const r = reign(seed); let least = 9999;
      for (let i = 0; i < years * 12; i++) { r.step(); least = Math.min(least, tentsOf(AT, r.s)); for (const q of Object.values(r.s.quarters)) (rungs[q.kind] ??= [0, 0, 0, 0, 0])[q.rung]!++; for (const t of Object.values(r.s.crafts)) { const k = `${t.kind}: ${content.crafts[t.kind]!.steps[t.narrow.step]!.id} ${t.narrow.what}`; (narrow[t.kind] ??= {})[k] = (narrow[t.kind]![k] ?? 0) + 1; } }
      for (const f of Object.values(r.facts)) told[f.what === 'settled' || f.what === 'quarrel' ? `${f.what} ${f.word}` : f.what] = (told[f.what === 'settled' || f.what === 'quarrel' ? `${f.what} ${f.word}` : f.what] ?? 0) + 1;
      for (const id of Object.keys(r.facts) as FactId[]) links.push(chain(id, r.facts).length);
      ends.push(r.s); low.push(least);
    }
    const line = (name: string, xs: Int[]) => console.log(name.padEnd(34), 'low', String(pc(xs, 5)).padStart(6), ' middle', String(pc(xs, 50)).padStart(6), ' high', String(pc(xs, 95)).padStart(6));
    console.log(`${n} reigns of ${years} years without a word. 5, 50 and 95 of 100:`);
    line('tents', ends.map((s) => tentsOf(AT, s))); line('fewest tents ever', low);
    for (const kind of Object.keys(content.quarters)) { line(`  ${kind}: tents`, ends.map((s) => s.quarters[`q:${kind}@avarga`]!.tents)); line(`  ${kind}: worth a tent`, ends.map((s) => { const q = s.quarters[`q:${kind}@avarga`]!; return Math.floor(worth(q.herd, content) / Math.max(1, q.tents)); })); }
    for (const g of ['bows', 'arrows', 'armour', 'carts', 'iron', 'charcoal', 'wood', 'sinew', 'horn', 'hides', 'gear'] as const) line(g, ends.map((s) => s.camps[AT]!.store[g] ?? 0));
    line('masters', ends.map((s) => Object.values(s.crafts).reduce((a, t) => a + t.masters, 0))); line('links in a chain of reasons', links);
    console.log('\nMonths of 100 on each rung of hunger:'); for (const k in rungs) { const all = rungs[k]!.reduce((a, b) => a + b, 0); console.log(k.padEnd(12), rungs[k]!.map((x) => String(Math.round((1000 * x) / all) / 10).padStart(6)).join('')); }
    console.log('\nTold in one reign:', Object.entries(told).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k} ${Math.round((10 * x) / n) / 10}`).join(', '));
    console.log('\nWhat holds each trade back:'); for (const k in narrow) { const all = Object.values(narrow[k]!).reduce((a, b) => a + b, 0); console.log(Object.entries(narrow[k]!).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w, x]) => `${w} ${Math.round((100 * x) / all)}`).join(', ')); }
  }
}
