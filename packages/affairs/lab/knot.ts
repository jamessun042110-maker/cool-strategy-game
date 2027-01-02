/**
 * One crowded week told as it happened: what came first, who wanted what because of it, what the leader did, and what came of it. For the page to
 * Direction, and for whoever asks why everything comes at once.   node packages/affairs/lab/knot.ts <world> <years> <player> [which knot]
 */
import type { Fact, FactId, Goal, State } from '@holds/contracts';
import { playerCalled } from '@holds/robots';
import { DAY } from '../src/look.ts';
import { reign } from './real.ts';

const [seed, years, who, which] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 2), process.argv[4] ?? 'goes-in-person', process.argv[5]];
const { knots, told, s } = reign(seed, await playerCalled(who), years);
const day = (at: number): string => { const t = ((at % DAY) + DAY) % DAY; return `day ${Math.floor(at / DAY)}, ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const name = (r: string | null | undefined, st: State): string => { const p = r?.startsWith('p:') ? st.slices.court.people[r as `p:${string}`] : undefined; return p ? `${p.name} (${r!.slice(2)}, ${p.home.slice(2)})` : (r ?? '-'); };
const goal = (g: Goal | undefined, st: State): string => (g ? `${name(g.who, st)} ${g.not ? 'not ' : ''}${g.that} ${g.n ?? ''} ${name(g.what, st)}` : '');
function tell(f: Fact, st: State): string {
  const a = f.act;
  return `${day(f.at)}  ${f.id} ${f.kind} by ${name(f.by, st)} at ${f.where ?? '-'}${f.who.length > 0 ? `, ${f.who.map((x) => name(x, st)).join(' + ')}` : ''}${a ? `: ${a.verb} ${a.say?.aim ?? ''} ${name(a.about, st)} ${a.venue}${a.want[0] ? `, wants that ${goal(a.want[0], st)}` : ''}` : ''} ${f.data ? JSON.stringify(f.data).slice(0, 120) : ''}`;
}
const back = (id: FactId | undefined | null, st: State, deep = 0): void => { const f = id ? st.facts[id] : undefined; if (!f || deep > 4) return; console.log(`${'   '.repeat(deep + 1)}because of ${tell(f, st)}`); for (const x of f.cause.slice(0, 2)) back(x, st, deep + 1); };
knots.forEach((n, i) => {
  if (which !== undefined && Number(which) !== i) return;
  console.log(`\n=== knot ${i}: days ${n.from} to ${n.to}, ${n.demands.length} matters`);
  for (const x of told.filter((t) => n.demands.some((d) => d.opens === t.at && d.hurts === t.d.hurts))) {
    const a = x.d.from ? (s.slices.affairs.open[x.d.from] ?? null) : null;
    console.log(`\n${x.d.from ?? x.f.kind}  hurts ${x.d.hurts}, closes ${day(x.d.closes)}, ${x.went ? 'the leader went' : x.d.state}${a ? `, now wants ${goal(a.wish, s)}` : ''}`);
    console.log(`  ${tell(x.f, s)}`);
    for (const c of x.f.cause) back(c, s);
    const after = Object.values(s.facts).filter((f): f is Fact => !!f && f.at >= x.at && f.at < x.at + 20 * DAY && f.id !== x.f.id && (f.cause.includes(x.f.id) || (f.by === 'p:you' && !!x.d.who && (f.act?.to.includes(x.d.who) ?? false)))).slice(0, 8);
    for (const f of after) console.log(`      then ${tell(f, s)}`);
  }
});
