/** The night as the leader sees it: who sits there, what it means, what has just happened, and every button with its small type. */
import type { Fact, Form, Line, LineKey, Matter, PersonId, View } from '@holds/contracts';
import { isOpen, knows } from '../demand.ts';
import type { C } from '../look.ts';
import { get, is, KIND, listed, type Night, nightOf, over, THINGS } from './keep.ts';
import { type Room, roomOf, type Row, rowsOf } from './rooms.ts';
import { ROLES } from './who.ts';

const ASKS = 'night.asks.';
/** There is one sentence for each key, and most are longer than what somebody says in passing. So the whole one is taken, and not one that fits a breath. */
const books = new WeakMap<object, Map<LineKey, string>>();
export function whole(c: C, key: LineKey, slots: Record<string, string>): string {
  const { lines } = c.content, book = books.get(lines) ?? new Map<LineKey, string>();
  if (book.size === 0) { books.set(lines, book); for (const x of lines) if (/^(night|camp|office)\./.test(x.key)) book.set(x.key, x.text); }
  const filled = (book.get(key) ?? `(${key})`).replace(/\{(\w+)\}/g, (all, slot: string) => slots[slot] ?? all);
  return filled.slice(0, 1).toUpperCase() + filled.slice(1);
}
const text = (n: Night, key: LineKey, slots: Record<string, string>): string => whole(n.c, key, slots);
/** In the middle of a sentence. A name keeps its first letter. */
const small = (x: string, names: readonly string[]): string => (names.some((w) => x.startsWith(w)) ? x : x.slice(0, 1).toLowerCase() + x.slice(1));
function slotsOf(n: Night, asks: string | null, who: PersonId | null, spoken: boolean): Record<string, string> {
  const { c, R } = n, { people } = c.s.slices.court, name = (x: PersonId): string => people[x]?.name ?? '', all: Record<string, string> = Object.fromEntries(ROLES.map((r) => [r, name(R[r])])), names = Object.values(all);
  const brother = get(n, 'brother'), behind = brother === 'archers' ? 'brother' : brother === 'alone' ? 'brother.alone' : is(n, 'friend', 'ten') ? 'friend' : is(n, 'chief', 'hundred') ? 'chief' : 'none';
  all.behind = small(text(n, `night.behind.${behind}`, all), names);
  all.n = '40';
  if (who) all.who = name(who);
  if (asks) all.asks = small(text(n, `${ASKS}${asks}${spoken ? '.says' : ''}`, all), names);
  const on = get(n, 'judging');
  if (on) { const d = (Number(on) % 30) + 1, tail = d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th'; all.day = `${d}${tail}`; }
  const own = get(n, 'asked');
  if (own && own !== 'now') all.own = text(n, `night.came-for.${own}`, all);
  return all;
}
interface Told { by?: PersonId | null; who?: PersonId | null; fact?: Fact | null; asks?: string | null }
export function told(n: Night, key: LineKey, { by = null, who = null, fact = null, asks = get(n, 'asks') }: Told = {}): Line {
  return { who: by, key, fact: fact?.id ?? null, at: fact?.at ?? n.c.s.slices.time.now, text: text(n, key, slotsOf(n, asks, who, by !== null)) };
}
/** Several things that are so, said one after the other. */
const joined = (n: Night, keys: readonly string[], by: PersonId | null, who: PersonId | null = null): Line | null => {
  const all = keys.map((k) => told(n, k, { by, who })), [first] = all;
  return first ? { ...first, text: all.map((l) => l.text).join(' ') } : null;
};

const PEOPLE: Partial<Record<Room, string>> = {
  chief: 'herder.who.chief', 'chief.aside': 'herder.who.chief.aside', herder: 'herder.who.herder', families: 'families.who.captain', 'captain.aside': 'families.who.captain.aside', 'elder.aside': 'families.who.elder.aside', spy: 'families.who.spy',
  riders: 'riders.who.cousin', 'cousin.aside': 'riders.who.cousin.aside',
};
const hers = (n: Night): string => get(n, 'herder') ?? 'chief';
function means(n: Night, room: Room): string | null {
  const open = (thing: 'herder' | 'families', key: string): string | null => (get(n, thing) === null ? `${KIND}.${key}` : null);
  switch (room) {
    case 'ten': return 'night.evening';
    case 'two': return 'night.two';
    case 'chief': return open('herder', 'herder.means');
    case 'chief.aside': return `${KIND}.herder.means.aside`;
    case 'families': case 'captain.aside': case 'late.captain': return open('families', 'families.means');
    case 'elder.aside': case 'spy': return `${KIND}.families.means.aside`;
    case 'late.brother': return get(n, 'brother') === null ? 'night.late.brother.means' : null;
    case 'late.chief': return get(n, 'chief') === null ? `night.late.chief.means${is(n, 'herder', 'theirs') ? '.theirs' : ''}` : null;
    case 'riders': case 'cousin.aside': return get(n, 'riders') === null ? `${KIND}.riders.means.${hers(n)}` : null;
    case 'asked': return get(n, 'asked') === 'now' ? 'night.asked.means' : null;
    default: return null;
  }
}
/** What stands above every scene and every whole answer one can give. */
export function shotView(c: C): Partial<View> | null {
  const n = nightOf(c);
  if (!n || over(n)) return null;
  const room = roomOf(n), m = c.mine.meeting, { R } = n;
  const person = m?.who[0] ?? null, late = room?.startsWith('late.') ? `night.${room}.who` : null, key = room === 'ten' ? 'night.door.who' : late ?? (room && PEOPLE[room] ? `${KIND}.${PEOPLE[room]}` : null);
  const what = room && means(n, room), since = get(n, 'woken'), rows = room ? rowsOf(n, room) : [], asked = (get(n, 'asks') ?? '').split('.')[0] as 'chief', came = listed(n, 'came');
  const out: Partial<View> = { plainly: { who: key ? told(n, key, { by: room === 'ten' ? R.lamp : null, who: person }) : null, means: what ? told(n, what) : null, came: joined(n, came, room === 'ten' ? R.lamp : null, R[asked] ?? person) } };
  if (rows.length > 0) out.answers = rows.map((r) => ({ act: r.act, says: told(n, r.says, { who: r.who ?? r.act.to[0] ?? null }), follows: r.follows === null ? null : told(n, r.follows, { who: r.who ?? r.act.to[0] ?? null }) }));
  if (m && room) {
    const said = m.said.flatMap((id) => { const f = c.s.facts[id]; return f?.kind === 'sign' && f.data.line.startsWith('night.') ? [f] : []; }), paid = listed(n, 'paid');
    out.scene = {
      kind: 'meeting', venue: m.venue, who: m.who, leaving: false,
      said: said.slice(-9).map((f) => told(n, f.data.line, { by: f.by, who: f.who[0] ?? null, fact: f, ...(f.data.line === 'night.promised.asks' ? { asks: paid.find((x) => R[x.split('.')[0] as 'chief'] === f.who[0]) ?? null } : {}) })),
      ...(m.behind ? { behind: m.behind.map((b) => ({ of: b.of, who: b.who, men: { value: b.men, saidBy: null, asOf: c.s.slices.time.now, how: 'saw' as const } })) } : {}),
    };
  }
  // Said once, when it happens, and not again beside every later scene of that minute.
  out.woken = null;
  const { now } = c.s.slices.time;
  if (!m && since && ((room === 'ten' && now === n.opens) || (room === 'two' && now === n.two))) out.woken = { by: R.lamp, news: told(n, since, { by: since.includes('.left') ? null : R.lamp }), came: c.s.slices.time.now };
  return out;
}
export function shotMatters(c: C): Matter[] {
  const n = nightOf(c), { now } = c.s.slices.time;
  if (!n) return [];
  return c.mine.demands.filter((d) => d.say?.startsWith(KIND) && isOpen(d) && d.closes > now && knows(n.me, d.id, c)).map((d) => {
    const thing = THINGS.find((x) => d.say === `${KIND}.${x}.say`)!, fact = c.s.facts[d.id] ?? null, line = told(n, d.say!, { by: n.R.lamp, fact }), why = told(n, `${KIND}.${thing}.why`, { by: n.R.lamp }), near = told(n, `${KIND}.${thing}.nearest`, { by: n.R.lamp }), sent = is(n, 'sent', thing);
    return { about: d.id, at: d.at, line: { ...line, because: { who: why.who, text: sent ? why.text : [why.text, near.text].join(' '), key: why.key, fact: null } }, due: { value: Math.min(d.closes, n.dawn), saidBy: n.R.lamp, asOf: d.opens, how: 'told' as const }, nearest: d.nearest, who: d.who, ...(sent ? {} : { otherwise: near }) };
  });
}
export const shotLabel = (c: C, what: string): Line | null => {
  const n = nightOf(c), d = n && c.mine.demands.find((x) => x.id === what && x.say?.startsWith(KIND));
  return n && d ? told(n, d.say!.replace(/say$/, d.say!.includes('riders') && is(n, 'herder', 'theirs') ? 'until.theirs' : 'until')) : null;
};
/** One form for each button, so that what the page offers can always be done. */
export function shotForms(c: C, form: (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>) => Form): Form[] {
  const n = nightOf(c), room = n && !over(n) ? roomOf(n) : null;
  if (!n || !room) return [];
  const one = (r: Row): Form[] => (r.act.verb === 'wait' ? [] : [form({
    verb: r.act.verb, at: r.act.at, venue: r.act.venue, to: r.act.to, upTo: r.act.to.length, about: r.act.about ? [r.act.about] : [], goals: { give: r.act.give, want: r.act.want, ...(r.act.claims ? { claim: [r.act.claims] } : {}) },
    seenBy: (c.mine.meeting?.who ?? []).filter((x) => r.act.verb !== 'see' && !r.act.to.includes(x)),
  })]);
  return rowsOf(n, room).flatMap(one);
}
