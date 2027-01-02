/** What the leader can see of all this. Everything in it has reached them, as they were told it, and nothing says how it stands in truth. */
import type { Begun, Fact, FactId, Line, LineKey, Matter, Peg, PersonId, Reason, Ref, Said, View } from '@holds/contracts';
import { boss, isOpen, knows } from './demand.ts';
import { atHome } from './door.ts';
import { type C, lately, sort } from './look.ts';
import { isNight } from './night.ts';
import { isCamp } from './camp/book.ts';
import { campLabel, campMatters, campView } from './camp/page.ts';
import { jobsMatter, jobsView } from './night/jobs.ts';
import { visitOf } from './camp/visit.ts';
import { KIND } from './night/keep.ts';
import { shotLabel, shotMatters, shotView } from './night/show.ts';
import { mineOpen, stillWanted } from './undertaking.ts';

interface Told { who?: PersonId | null; fact?: Fact | null; slots?: Record<string, string>; because?: Reason | null; at?: number }
/** Any key in words. Voice fills what stands in the fact, and turns an id in a slot into a name. */
export function line(c: C, key: LineKey, { who = null, fact = null, slots = {}, because = null, at }: Told = {}): Line {
  const said: Said = { at: at ?? fact?.at ?? c.s.slices.time.now, who, key, slots, fact: fact?.id ?? null, because }, { voice } = c.ask;
  const why = because && { who, text: voice.text({ ...said, key: because.line }, c.s), key: because.line, fact: because.fact };
  return { who, text: voice.text(said, c.s), key, fact: said.fact, at: said.at, ...(why ? { because: why } : {}) };
}
/** The words in which it was said to the leader, if Voice kept them, or its plain name. */
function words(id: FactId, c: C, who?: PersonId | null): Line | null {
  const f = c.s.facts[id], kept = c.s.slices.voice.said.find((x) => x.fact === id);
  if (kept) return { who: kept.who, text: c.ask.voice.text(kept, c.s), key: kept.key, fact: id, at: kept.at };
  return f ? line(c, f.kind === 'sign' ? f.data.line : `tell.${f.kind}`, { who: who ?? f.by, fact: f }) : null;
}

function meeting(c: C): Partial<View> {
  const m = c.mine.meeting;
  if (!m) return {};
  const said = m.said.filter((id) => c.s.facts[id]?.kind !== 'met').slice(-6).map((id) => words(id, c)).filter((x): x is Line => x !== null);
  return { scene: { kind: 'meeting', venue: m.venue, who: m.who, leaving: m.who.some((x) => (m.patience[x] ?? 2) <= 1), said, ...visitOf(c, (key, t) => line(c, key, { who: t.who, fact: t.fact ? (c.s.facts[t.fact] ?? null) : null, slots: t.slots })) } };
}
const slots = (who: PersonId | null, at: Ref): Record<string, string> => ({ ...(who ? { who } : {}), at });
function matters(c: C): Matter[] {
  const me = boss(c), { now } = c.s.slices.time;
  const known = c.mine.demands.filter((d) => !d.say?.startsWith(KIND) && !isCamp(d.say) && isOpen(d) && d.closes > now && knows(me, d.id, c)).map((d) => ({ d, peg: c.mine.pegs.find((p) => p.what === d.id) }));
  return [...shotMatters(c), ...jobsMatter(c), ...campMatters(c), ...known.sort((a, b) => (a.peg?.at ?? a.d.closes) - (b.peg?.at ?? b.d.closes) || (a.d.id < b.d.id ? -1 : 1)).map(({ d, peg }) => {
    const heard = c.ask.court.knows(me, d.id, c.s), from = heard?.from ?? null;
    return {
      about: d.id, at: d.at, line: line(c, d.say ?? `tell.${c.s.facts[d.id]?.kind}`, { who: from, fact: c.s.facts[d.id] ?? null, slots: slots(d.who, d.at), at: heard?.at ?? d.opens, because: isNight(d) ? (c.s.facts[d.id]?.because?.[0] ?? null) : null }),
      due: peg ? { value: peg.at, saidBy: peg.saidBy, asOf: heard?.at ?? d.opens, how: peg.sure } : null, nearest: d.nearest,
    };
  })];
}
const LABEL: Record<string, string> = { f: 'strip.matter', v: 'strip.vow', p: 'strip.journey', l: 'strip.gathering', a: 'strip.begun' };
const label = (p: Peg, c: C): Line => {
  const shot = shotLabel(c, p.what) ?? campLabel(c, p.what);
  if (shot) return shot;
  const sent = sort(p.what) === 'p' && p.saidBy === p.what && p.sure === 'told', night = c.mine.demands.find((d) => d.id === p.what && isNight(d));
  return line(c, night?.say ? night.say.replace(/say$/, 'until') : sent ? 'strip.errand' : (LABEL[sort(p.what)] ?? 'strip.date'), { who: p.saidBy, fact: p.what.startsWith('f:') ? (c.s.facts[p.what as FactId] ?? null) : null, slots: { what: p.what, who: p.what } });
};
function begun(c: C): Begun[] {
  return mineOpen(c).map((a) => {
    const said = a.since ? c.s.facts[a.since] : undefined, seen = a.inCharge ? [...lately(a.inCharge, { s: c.s, since: said?.at ?? 0 })].find((f) => f.id !== a.since && (a.tried.includes(f.id) || f.cause.some((x) => x === a.since)) && knows(boss(c), f.id, c)) : undefined;
    return {
      about: a.id, wish: a.wish, said: line(c, 'begun.said', { who: boss(c), fact: said ?? null, slots: { what: a.wish.what ?? a.wish.who } }), before: said?.act?.before ?? [], inCharge: a.inCharge,
      needs: stillWanted(a, c), last: seen ? words(seen.id, c, a.inCharge) : null,
    };
  });
}
/** What stopped the clock in this minute, and who thought so. */
function woken(c: C): View['woken'] {
  const { now } = c.s.slices.time;
  for (const f of lately(boss(c), { s: c.s, since: now })) if (f.kind === 'wake') {
    const news = f.cause.map((id) => c.s.facts[id]).find((x) => x && x.kind !== 'told-late'), d = c.mine.demands.find((x) => x.id === news?.id);
    // Whoever came in at once needs no announcing.
    if (!news || (d && !isOpen(d))) continue;
    const told = { who: f.by ?? news.by, fact: news, because: f.because?.[0] ?? null, at: now };
    return { by: f.by, news: d?.say ? line(c, d.say, { ...told, slots: slots(d.who, d.at) }) : line(c, news.kind === 'sign' ? news.data.line : `tell.${news.kind}`, told), came: news.at };
  }
  return null;
}

export function view(who: PersonId, c: C): Partial<View> {
  const me = boss(c);
  if (who !== me) return {};
  const stands = atHome(c) ? c.mine.waiting : [];
  return {
    ...meeting(c), matters: matters(c), begun: begun(c), woken: woken(c),
    door: stands.map((x) => ({ who: c.ask.court.face(x.who, me, 'hall', c.s), since: x.since })),
    strip: [...c.mine.pegs].filter((p) => p.at > c.s.slices.time.now).sort((a, b) => a.at - b.at).map((p) => ({ at: p.at, label: label(p, c), sure: p.sure })),
    standing: c.mine.standing.map((w) => line(c, w.about ? `standing.${w.does}` : `standing.${w.does}.${w.kind}`, { who: me, slots: w.about ? { what: w.about } : {} })),
    ...(shotView(c) ?? jobsView(c) ?? campView(c)),
  };
}
