/** What the files of the country promise to those who deal from them. Reads the files as they are, without a package. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Figure, Land, Nuisance, Omen, PeopleKind, PlaceName, Stone, Usage, VoiceLine } from '@holds/contracts';

const here = import.meta.dirname, lineFolder = path.join(here, '../lines/world');
const all = <T>(folder: string): T[] => readdirSync(folder).filter((f) => f.endsWith('.json')).sort().flatMap((f) => JSON.parse(readFileSync(path.join(folder, f), 'utf8')) as T | T[]);
const peoples = all<PeopleKind>(path.join(here, 'peoples')), places = all<PlaceName>(path.join(here, 'places'));
const customs = all<Usage>(path.join(here, 'customs')), stones = all<Stone>(path.join(here, 'stones')), lines = all<VoiceLine>(lineFolder);
const omens = all<Omen>(path.join(here, 'omens')), nuisances = all<Nuisance>(path.join(here, 'nuisances'));
const figures = all<Figure>(path.join(here, 'figures'));
const keys = new Set(lines.map((l) => l.key));

/** One letter more, less or other. */
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) return [...a].filter((x, i) => x !== b[i]).length <= 1;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return [...long].some((_, i) => long.slice(0, i) + long.slice(i + 1) === short);
}

describe('the lines', () => {
  it('has a line for every key that a file of the country names', () => {
    const named = [
      ...peoples.flatMap((p) => { const n = p.id.slice(2); return [...p.funny, ...p.rude, `people.${n}`, `greet.${n}`, `thanks.${n}`, `no.${n}`, `argue.${n}.yes`, `argue.${n}.no`, `swear.${n}`, `of.${n}`]; }),
      ...places.map((p) => p.because), ...customs.flatMap((c) => [...c.told, ...c.broken, `custom.${c.id}.plain`]), ...stones.flatMap((s) => [...s.signs, `${s.makes}.told`]),
      ...stones.filter((s) => s.id === 'old-tally').map((s) => `${s.makes}.owing`),
      ...omens.flatMap((o) => ['seen', 'go', 'stay', 'name.go', 'name.stay', 'name.plain'].map((x) => `omen.${o.id}.${x}`)),
      ...nuisances.flatMap((n) => [...n.shows, 'knows', 'about', 'sent', 'kept', 'gone'].map((x) => `nuisance.${n.id}.${x}`)),
      ...Array.from({ length: 12 }, (_, i) => [`month.${i + 1}`, `month.why.${i + 1}`]).flat(),
      ...all<Land>(path.join(here, 'lands')).map((l) => l.tells), ...figures.flatMap((f) => f.tells),
    ];
    expect(named.filter((k) => !keys.has(k))).toEqual([]);
    expect([...keys].filter((k) => !named.includes(k) && !k.startsWith('byname.') && !k.startsWith('real.'))).toEqual([]);
  });

  it('says of everybody who lived what is known, what nobody knows and what the game made up', () => {
    const told = [...keys].filter((k) => k.startsWith('real.')).map((k) => k.split('.'));
    expect(told.filter(([, who]) => !figures.some((f) => f.id === `p:${who}`))).toEqual([]);
    for (const who of new Set(told.filter(([, , part]) => part === 'known').map(([, id]) => id))) expect(told.filter(([, id]) => id === who).map(([, , part]) => part).sort(), who).toEqual(['known', 'made', 'unknown']);
  });

  it('names only slots that it has, and speaks for peoples that exist', () => {
    const ids = peoples.map((p) => p.id);
    for (const l of lines) {
      expect([...l.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((s) => !l.slots.includes(s!)), l.key).toEqual([]);
      if (l.when.people) expect(ids, l.key).toContain(l.when.people);
    }
  });

  it('does not say everything in one rhythm', () => {
    for (const f of ['places', 'customs', 'peoples', 'stones', 'omens', 'nuisances']) {
      const own = JSON.parse(readFileSync(path.join(lineFolder, `${f}.json`), 'utf8')) as VoiceLine[];
      const joined = own.filter((l) => /, and /.test(l.text)).length;
      expect(joined * 100, `${f}: "..., and ..." in ${joined} of ${own.length}`).toBeLessThanOrEqual(own.length * 40);
    }
  });
});

describe('the peoples', () => {
  it('has three that stay and three that move, with names enough for a long reign', () => {
    expect(peoples.filter((p) => p.moves === null)).toHaveLength(3);
    expect(peoples.filter((p) => p.moves !== null)).toHaveLength(3);
    for (const p of peoples) { expect(p.names.length, p.id).toBeGreaterThanOrEqual(90); expect(p.wears.length, p.id).toBeGreaterThan(1); }
    for (const p of peoples) if (p.full?.includes('{second}')) expect(p.seconds?.length, p.id).toBeGreaterThanOrEqual(30);
  });

  it('has no two names in the country that somebody could mix up', () => {
    const names = peoples.flatMap((p) => p.names.map((n) => n.toLowerCase())), alike: string[] = [];
    names.forEach((a, i) => { for (const b of names.slice(i + 1)) if (near(a, b)) alike.push(`${a} ${b}`); });
    expect(alike).toEqual([]);
  });

  it('has no name that stands for two things', () => {
    const named = [...peoples.flatMap((p) => [...p.names, ...(p.seconds ?? [])]), ...places.map((p) => p.name)].map((n) => n.toLowerCase());
    expect(named.filter((n, i) => named.indexOf(n) !== i)).toEqual([]);
  });
});

describe('the places', () => {
  it('has enough of every kind for each of the nine deals, with one smile at most', () => {
    const need = [['town', 'river', 8], ['town', null, 27], ['harbour', null, 5], ['fort', null, 5], ['fort', 'pass', 3], ['shrine', null, 4], ['camp', null, 7]] as const;
    const stay = peoples.filter((p) => p.moves === null), move = peoples.filter((p) => p.moves !== null);
    for (const a of stay) for (const b of move) {
      const dealt = [...stay.filter((p) => p !== a), ...move.filter((p) => p !== b)].map((p) => p.id);
      const open = places.filter((p) => !p.funny && (p.people === null || dealt.includes(p.people)));
      // Twice as many as a map holds, or two campaigns would look alike.
      for (const [kind, on, n] of need) expect(open.filter((p) => p.kinds.includes(kind) && (!on || p.on?.includes(on))).length, `${dealt.join()} ${kind} ${on}`).toBeGreaterThanOrEqual(2 * n);
    }
  });

  it('has at most one funny name in eight, no name twice, and pairs that know each other', () => {
    expect(places.filter((p) => p.funny).length * 8).toBeLessThanOrEqual(places.length);
    expect(new Set(places.map((p) => p.name)).size).toBe(places.length);
    for (const p of places) if (p.beside) expect(places.find((q) => q.id === p.beside)?.beside, p.id).toBe(p.id);
  });
});

describe('the customs', () => {
  it('has forty, one rule each, on every hook', () => {
    expect(customs).toHaveLength(40);
    expect(new Set(customs.map((c) => c.rule)).size).toBe(40);
    expect(new Set(customs.map((c) => c.hook)).size).toBe(10);
    const page = readFileSync(path.join(here, 'customs.md'), 'utf8');
    for (const c of customs) expect(page, c.id).toContain(`| \`${c.id}\` |`);
  });
});

describe('the loose stones', () => {
  it('has fifteen, set loose only by things that Tempo can look up', () => {
    expect(stones).toHaveLength(15);
    const rows = readFileSync(path.join(here, '../../packages/affairs/src/goals.ts'), 'utf8');
    const holds = rows.slice(rows.indexOf('const holds'), rows.indexOf('const ROWS')), rest = rows.slice(rows.indexOf('const ROWS'));
    for (const s of stones) for (const g of s.when) {
      const ends = `${g.who.slice(0, 1)} ${g.what ? g.what.slice(0, 1) : '-'}`;
      expect(g.that === 'holds' || g.that === 'gets' ? holds.includes(`'${ends}':`) : rest.includes(`'${g.that} ${ends}':`), `${s.id}: ${g.that} ${ends}`).toBe(true);
    }
    const page = readFileSync(path.join(here, 'stones.md'), 'utf8');
    for (const s of stones) expect(page, s.id).toContain(`| \`${s.id}\` |`);
  });
});

describe('omens and nuisances', () => {
  it('has sixteen omens, one at least for every month, and each can be read both ways', () => {
    expect(omens).toHaveLength(16);
    for (let m = 1; m <= 12; m++) expect(omens.filter((o) => !o.months || o.months.includes(m)).length, `month ${m}`).toBeGreaterThanOrEqual(5);
    for (const o of omens) expect(['place', 'seat', 'road', 'river', 'sky'], o.id).toContain(o.where);
  });

  it('has six nuisances with six to nine appearances', () => {
    expect(nuisances).toHaveLength(6);
    const page = readFileSync(path.join(here, 'nuisances.md'), 'utf8');
    for (const n of nuisances) { expect(n.shows.length, n.id).toBeGreaterThanOrEqual(6); expect(n.shows.length, n.id).toBeLessThanOrEqual(9); expect(page, n.id).toContain(`\`${n.id}\``); }
  });
});
