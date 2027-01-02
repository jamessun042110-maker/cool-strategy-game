/** A matter of the camp as the leader sees it: what has come up, who settles it if nothing is said, both sides, and every answer with what follows. */
import type { Fact, FactId, Form, Line, LineKey, Matter, PersonId, View } from '@holds/contracts';
import type { C } from '../look.ts';
import { listed } from '../night/keep.ts';
import { whole } from '../night/show.ts';
import { type Case, isCamp, line, waiting } from './book.ts';
import { hearing, roomOf, type Row, rowsOf } from './rooms.ts';

function told(x: Case, key: LineKey, { by = null, who = null, fact = null }: { by?: PersonId | null; who?: PersonId | null; fact?: Fact | null } = {}): Line {
  const { people } = x.c.s.slices.court, name = (p: PersonId): string => people[p]?.name ?? '';
  return { who: by, key, fact: fact?.id ?? null, at: fact?.at ?? x.c.s.slices.time.now, text: whole(x.c, key, { one: name(x.R.one), other: name(x.R.other), who: name(x.R.who), ...(who ? { them: name(who) } : {}) }) };
}
const asked = (x: Case, rows: Row[]): NonNullable<View['answers']> => rows.map((r) => ({ act: r.act, says: told(x, r.says, { who: r.who ?? null }), follows: r.follows === null ? null : told(x, r.follows, { who: r.who ?? null }) }));

export function campView(c: C): Partial<View> | null {
  const on = roomOf(c), m = c.mine.meeting;
  if (!on || !m) return null;
  const { x, room } = on, ids = room === 'both' ? (listed(x, 'known') as FactId[]) : m.said, said = ids.flatMap((id) => { const f = c.s.facts[id]; return f?.kind === 'sign' && isCamp(f.data.line) ? [f] : []; });
  return {
    plainly: { who: told(x, room === 'both' ? line(x, 'who') : 'camp.aside.who', { who: room === 'both' ? null : x.R[room] }), means: room === 'both' ? told(x, line(x, 'nothing')) : null, came: null },
    answers: asked(x, rowsOf(x, room)),
    scene: { kind: 'meeting', venue: m.venue, who: m.who, leaving: false, said: said.slice(-9).map((f) => told(x, f.data.line, { by: f.by, fact: f })) },
  };
}
/** They stand on the map until they are settled, each with what happens if nobody decides. */
export const campMatters = (c: C): Matter[] => waiting(c).map((x) => {
  const f = c.s.facts[x.f!] ?? null, why = told(x, line(x, 'nothing'), { by: x.R.who });
  return { about: x.f!, at: x.seat, line: { ...told(x, line(x, 'opens'), { by: x.R.who, fact: f }), because: { who: why.who, text: why.text, key: why.key, fact: null } }, due: { value: x.until, saidBy: x.R.who, asOf: f?.at ?? x.a.moved, how: 'told' as const }, nearest: null, who: x.R.who, otherwise: why };
});
export const campLabel = (c: C, what: string): Line | null => { const x = waiting(c).find((y) => y.f === what); return x ? told(x, line(x, 'title')) : null; };
/** One form for each button. */
export function campForms(c: C, form: (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>) => Form): Form[] {
  const on = roomOf(c), rows = on ? rowsOf(on.x, on.room) : c.mine.meeting ? [] : waiting(c).map(hearing);
  return rows.filter((r) => r.act.verb !== 'wait').map((r) => form({
    verb: r.act.verb, at: r.act.at, venue: r.act.venue, to: r.act.to, upTo: r.act.to.length, about: r.act.about ? [r.act.about] : [], goals: { give: r.act.give, want: r.act.want },
    seenBy: (c.mine.meeting?.who ?? []).filter((p) => r.act.verb !== 'see' && !r.act.to.includes(p)),
  }));
}
