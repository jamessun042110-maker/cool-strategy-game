/**
 * Twenty years of a country in which rulers fear, call leagues, die and are followed, with the real Mind and stand-ins for the rest.
 * It answers three questions: how many leagues a reign sees and how they end, how often a succession is contested, and whether anybody is left hanging.
 *
 *   node packages/rivals/lab/league/reign.ts --seeds=1-8 --years=20
 */
import { content } from '@holds/contracts/content';
import { whole, PARTS } from '@holds/whole';
import type { Act, Fact, FactKind, Int, PowerId, State } from '@holds/contracts';
import { DAY, nothing, sentence, due, join, type C, type Half, type Out } from '../../src/half.ts';
import { rulers } from '../../src/index.ts';
import { league } from '../../src/league/index.ts';
import { convene, whom } from '../../src/league/convene.ts';
import { bound } from '../../src/league/pacts.ts';
import { rated, threats } from '../../src/league/threat.ts';
import { days } from '../../src/league/words.ts';
import { plan } from '../../src/plan/index.ts';
import { choosing, sending, turns } from '../../test/league/country.ts';
import { court } from '../../test/league/court.ts';
import { country as large, posts } from '../../test/country.ts';

const arg = (name: string, other: string): string => process.argv.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? other;
const [from, to] = arg('seeds', '1-4').split('-').map(Number) as [Int, Int], YEARS = Number(arg('years', '20')), TAKES = Number(arg('takes', '60'));
/** `--real`: the rulers of `src/plan`, in their country of 48 places. `--war`: with the real War. */
const WAR = process.argv.includes('--war'), REAL = process.argv.includes('--real'), LARGE = REAL || process.argv.includes('--large');
const seen = { asked: 0, yes: 0, turns: 0, threat: 0, sizes: new Map<Int, Int>() };

const all = { leagues: [] as Int[], how: [] as string[], named: 0, contested: 0, holders: new Map<string, Int>(), split: [] as [Int, boolean][] };

/** Rulers as simple as they can be. Whoever is stronger takes a neighbour's place now and then, a league takes what it was made for, and whoever is afraid calls one. */
const simple: Half = {
  begin(setup, c, cast) {
    const out = plan.begin!(setup, c, cast);
    return { ...out, dues: Object.keys(c.mine.powers).sort().map((w, i) => due('turn.now', DAY * (5 + 7 * i), w)) };
  },
  due(d, c): Out {
    if (d.what !== 'turn.now' && d.what !== 'turn.season') return nothing(c);
    const id = d.data as PowerId, w = c.mine.powers[id], again = d.what === 'turn.season' || c.s.slices.time.now < 90 * DAY ? [due('turn.season', c.s.slices.time.now + 90 * DAY, id)] : [];
    if (!w?.head || w.id === 'w:you' || c.s.slices.war.taken[w.head]) return { ...nothing(c), dues: again };
    const { places } = c.s.slices.land, mine = Object.values(places).filter((p) => p.answersTo === id);
    if (mine.length === 0) return { ...nothing(c), dues: again };
    const v = c.view(w.head), all = rated(c, w, v), afraid = threats(c, w, v), out: Out[] = [{ ...nothing(c), dues: again }];
    seen.turns++;
    if (all[0]) seen.sizes.set(all[0].size, (seen.sizes.get(all[0].size) ?? 0) + 1);
    if (afraid[0]) { seen.threat++; if (c.dice.chance(500, 'calls', id, String(c.s.slices.time.now))) out.push(convene(c, w, sentence({ aim: 'bring', about: afraid[0].of, at: v.places.filter((p) => p.whose.value === afraid[0]!.of).map((p) => p.id).sort((a, b) => days(c, w.seat, a) - days(c, w.seat, b))[0] ?? null }))); }
    const wants = bound(c, w)[0];
    // A league wins what it is for in one season of three. Whoever is large takes something beside them in some of a thousand (--takes).
    if (wants && c.dice.chance(330, 'wins', id, String(c.s.slices.time.now))) out.push({ ...nothing(c), dues: [turns(c.s.slices.time.now + 20 * DAY, wants.at, id)] });
    else if (mine.length >= 4 && c.dice.chance(TAKES, 'takes', id, String(c.s.slices.time.now))) {
      const near = Object.values(places).filter((p) => p.answersTo !== id && p.answersTo !== 'w:you').map((p) => ({ p, n: days(c, w.seat, p.id) })).sort((a, b) => a.n - b.n || (a.p.id < b.p.id ? -1 : 1))[0];
      if (near && near.n <= 8) out.push({ ...nothing(c), dues: [turns(c.s.slices.time.now + 20 * DAY, near.p.id, id)] });
    }
    return join(c, out);
  },
};

/** The real rulers, with a count of how often one who sits down to think is afraid of somebody, and how many there are to call. */
const watched: Half = {
  ...plan,
  due(d, c): Out {
    const x = d.data as string | { who?: string }, w = d.what.startsWith('turn') ? c.mine.powers[(typeof x === 'string' ? x : x.who) as PowerId] : null, v = w?.head && w.id !== 'w:you' ? c.view(w.head) : null;
    if (w && v && v.places.some((p) => p.whose.value === w.id)) {
      const all = rated(c, w, v), afraid = threats(c, w, v);
      seen.turns++;
      if (all[0]) seen.sizes.set(all[0].size, (seen.sizes.get(all[0].size) ?? 0) + 1);
      if (afraid[0]) { seen.threat++; const n = whom(c, w, afraid[0].of, v).length; seen.asked += n > 0 ? 1 : 0; }
    }
    return plan.due!(d, c);
  },
};

function reign(seed: Int): State {
  const k = whole(content, PARTS.filter((p) => p !== 'mind' && !(WAR && p === 'war')), { instead: { rivals: rulers({ plan: REAL ? watched : simple, league }), land: LARGE ? sending(large) : choosing, court: LARGE ? posts : court } });
  let s = k.begin(seed, { first: false, lastNight: [], rivals: 0 });
  let n = seed * 7919;
  const roll = (m: Int): Int => { n = (n * 1103515245 + 12345) % 2147483648; return Math.floor(n / 65536) % m; };
  for (let day = 30; day <= YEARS * 360 && !s.slices.chronicle.end; day += 30) {
    // One head in thirty dies each year, and one in eight once they are sixty.
    for (const w of Object.values(s.slices.rivals.powers)) {
      const p = w.head && w.id !== 'w:you' ? s.slices.court.people[w.head] : null, old = p ? Math.floor((s.slices.time.now - p.born) / (360 * DAY)) : 0;
      if (p && roll(old >= 60 ? 96 : 360) === 0) s.slices.time.queue.unshift({ at: s.slices.time.now + 1, lane: 3, began: s.slices.time.now, tie: 0, seq: s.slices.time.seq++, what: { due: { at: s.slices.time.now + 1, to: 'court', what: 'test.dies', data: p.id } } });
    }
    while (s.slices.time.now < day * DAY && !s.slices.chronicle.end) {
      const f = k.view(s, 'p:you').can.find((x) => x.verb === 'wait' && !x.blocked);
      if (!f) break;
      s = k.play(s, { by: 'p:you', verb: 'wait', to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: day * DAY } as Act).state;
    }
    for (const f of Object.values(s.facts)) {
      keep(seed, f, s.slices.rivals.powers);
      if (f.kind !== 'ruler.named' || f.at <= (day - 30) * DAY) continue;
      const w = s.slices.rivals.powers[f.data.of], n = Object.values(s.slices.land.places).filter((p) => p.answersTo === f.data.of && p.holder !== w?.head).length;
      all.holders.set(f.id, n);
    }
  }
  return s;
}
const kept = new Map<string, Fact>();
/** Letters that call for a league, their answers, and what came of them. */
const keep = (seed: Int, f: Fact, powers: State['slices']['rivals']['powers']): void => {
  if ((f.kind === 'asked' || f.kind === 'answered') && !(f.act?.verb === 'offer' && f.act.about?.startsWith('w:') && powers[f.act.about as PowerId]?.head !== f.act.to[0])) return;
  if (['league.made', 'league.ended', 'ruler.named', 'claim.made', 'person.died', 'asked', 'answered'].includes(f.kind)) kept.set(`${seed} ${f.id}`, f);
};

const count = (list: readonly string[]): string => [...list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, Int>())].sort().map(([x, n]) => `${x} ${n}`).join(', ') || 'none';
for (let seed = from; seed <= to; seed++) {
  kept.clear();
  const began = performance.now(), s = reign(seed), facts = [...kept.values()], of = <K extends FactKind>(kind: K) => facts.filter((f): f is Extract<Fact, { kind: K }> => f.kind === kind);
  const named = of('ruler.named'), claims = of('claim.made'), made = of('league.made'), ended = of('league.ended');
  const offers = of('asked'), yes = of('answered');
  all.leagues.push(made.length); all.how.push(...ended.map((f) => f.data.how)); all.named += named.length;
  const isContested = (f: Extract<Fact, { kind: 'ruler.named' }>): boolean => claims.some((x) => x.data.of === f.data.of && x.at >= f.at && x.at < f.at + 60 * DAY), contested = named.filter(isContested).length;
  for (const f of named) all.split.push([all.holders.get(f.id) ?? 0, isContested(f)]);
  all.contested += contested;
  const powers = Object.values(s.slices.rivals.powers), heads = powers.flatMap((p) => p.head ?? []), land = (id: PowerId): Int => Object.values(s.slices.land.places).filter((p) => p.answersTo === id).length;
  const bad = [
    ...(new Set(heads).size < heads.length ? ['somebody heads two powers'] : []),
    ...powers.filter((p) => p.head && s.slices.court.people[p.head]?.dead !== null).map((p) => `${p.id} is ruled by the dead`),
    ...powers.filter((p) => !p.head && land(p.id) > 0 && !s.slices.time.queue.some((q) => 'due' in q.what && q.what.due.what === 'heir.funeral')).map((p) => `${p.id} has land and no head`),
    ...powers.flatMap((p) => { const over = p.under ? s.slices.rivals.powers[p.under] : null; return over && (over.under || !over.head || land(over.id) === 0) ? [`${p.id} answers to ${over.id}, who ${over.under ? 'answers to somebody' : 'rules nothing'}`] : []; }),
  ];
  if (process.argv.includes('--tell')) for (const f of facts.sort((a, b) => a.at - b.at)) console.log(Math.floor(f.at / DAY), f.kind, f.by ?? '-', f.who.slice(0, 3).join(' '), f.act?.verb ?? '', f.act?.about ?? '', JSON.stringify(f.data));
  const mine = s.slices.time.queue.filter((q) => 'due' in q.what && /^(league|heir|claim)\./.test(q.what.due.what)).length;
  console.log(`${seed}: leagues ${made.length} (${count(ended.map((f) => f.data.how))}), offers ${offers.length} (${count(yes.map((f) => f.data.does))}), named ${named.length}, contested ${contested}, claims ${claims.length}, powers ${powers.length}, with land ${powers.filter((p) => land(p.id) > 0).length}, dues ${mine}, ${Math.round(performance.now() - began)} ms${bad.length > 0 ? `\n   WRONG: ${bad.join('; ')}` : ''}`);
}
console.log(`\nleagues in ${YEARS} years: ${all.leagues.join(' ')}. Ends: ${count(all.how)}\nsuccessions ${all.named}, contested ${all.contested}, by how many holders there were beside the ruler: ${[0, 1, 2, 3, 4, 5, 6].map((n) => `${n}: ${all.split.filter(([m, x]) => m === n && x).length}/${all.split.filter(([m]) => m === n).length}`).join(', ')}\nturns ${seen.turns}, with a threat ${seen.threat}, with somebody to call ${seen.asked}. Largest rating: ${[...seen.sizes].sort((a, b) => a[0] - b[0]).map(([x, n]) => `${x}:${n}`).join(' ')}`);
