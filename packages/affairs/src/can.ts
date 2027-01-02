/** What somebody could do now that this part answers for: see somebody, begin something of their own, and leave a word with whoever keeps the door. */
import type { FactId, FactKind, Form, PersonId, PlaceId, Ref } from '@holds/contracts';
import { boss, isOpen, knows } from './demand.ts';
import { keeper } from './door.ts';
import { alive, base, byId, type C, headed, onRoad, whereIs } from './look.ts';
import { campForms } from './camp/page.ts';
import { visitForms } from './camp/visit.ts';
import { jobsForms } from './night/jobs.ts';
import { elsewhere, knocking, nightForms } from './night.ts';
import { seatOfLeader } from './out.ts';
import { present } from './step.ts';
import { mineOpen, wishes } from './undertaking.ts';

const form = (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>): Form => ({ to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], ...f });
const SIX = 6;

/** The kinds of news that a word at the door can name. */
export const NAMED: readonly FactKind[] = ['fire', 'raid.done', 'person.died', 'place.left', 'place.joined', 'war.called', 'store.short', 'post.empty'];

/** Everybody of whom this person has heard lately, and whoever holds a place, because that is no secret. */
function heardOf(who: PersonId, c: C): PersonId[] {
  const found = new Set<PersonId>();
  for (const p of Object.values(c.s.slices.land.places)) if (p.holder) found.add(p.holder);
  for (const w of Object.values(c.s.slices.rivals.powers)) if (w.head) found.add(w.head);
  for (const h of (c.s.slices.court.heard[who] ?? []).slice(-60)) { const f = c.s.facts[h.fact]; for (const x of [f?.by, ...(f?.who ?? [])]) if (x) found.add(x); }
  found.delete(who);
  return [...found].filter((x) => alive(x, c.s)).sort(byId);
}

function seeing(who: PersonId, here: PlaceId, c: C): Form[] {
  const leader = who === boss(c), m = leader ? c.mine.meeting : null, waits = leader ? c.mine.waiting.filter((x) => whereIs(x.who, c.s) === here).map((x) => x.who) : [];
  const about = c.mine.demands.filter((d) => isOpen(d) && d.who && waits.includes(d.who) && knows(who, d.id, c)).map((d) => d.id);
  if (m) {
    const more = waits.filter((x) => !m.who.includes(x)), list: Form[] = more.length > 0 ? [form({ verb: 'see', at: m.at, venue: m.venue, to: more, upTo: SIX, about })] : [];
    // One of them can be taken aside, and is somebody else without the others.
    if (m.venue === 'hall' && !knocking(c)) list.push(form({ verb: 'see', at: m.at, venue: 'table', to: m.who }));
    return list;
  }
  const out = leader ? elsewhere(c) : new Set<PersonId>(), room = present(here, c).filter((x) => x !== who && !waits.includes(x) && !out.has(x)), list: Form[] = [];
  // Whoever has come can be heard before everybody, or taken aside.
  if (waits.length > 0) for (const venue of ['hall', 'table'] as const) list.push(form({ verb: 'see', at: here, venue, to: waits, upTo: SIX, about, ...(venue === 'hall' ? { seenBy: room } : {}) }));
  if (room.length > 0) list.push(form({ verb: 'see', at: here, venue: 'table', to: room, upTo: SIX }));
  if (leader && here === seatOfLeader(c)) list.push(form({ verb: 'see', at: here, venue: 'hall', seenBy: room }));
  const there = new Map<PlaceId, PersonId[]>();
  // They are looked for where they live. Whoever is out will not be there.
  for (const x of heardOf(who, c)) { const at = base(c.s.slices.court.people[x]?.home ?? here); if (at !== here) there.set(at, [...(there.get(at) ?? []), x]); }
  for (const [at, to] of [...there].sort((a, b) => byId(a[0], b[0]))) {
    // At home they need no matter to be seen: whoever waits there has a form of their own once the leader is back.
    const wants = leader && at !== seatOfLeader(c) ? c.mine.demands.filter((d) => isOpen(d) && base(d.at) === at && knows(who, d.id, c)).map((d) => d.id) : [];
    if (c.s.slices.land.places[at]) list.push(form({ verb: 'see', at, venue: 'hall', to: to.slice(0, 12), upTo: SIX, about: wants }));
  }
  return list;
}

/** "I want a bridge here, and it is yours." It has to be said before somebody. */
function beginning(here: PlaceId, c: C): Form[] {
  const me = boss(c), m = c.mine.meeting, own = headed(me, c.s), room = (m ? m.who : present(here, c)).filter((x) => x !== me), at = m?.at ?? here, venue = m?.venue ?? 'hall';
  const list: Form[] = [], open = mineOpen(c);
  const ours = room.filter((x) => c.s.slices.court.seats.includes(x) || c.ask.court.post(x, c.s).some((j) => j.of === own) || c.s.slices.land.places[base(c.s.slices.court.people[x]?.home ?? here)]?.answersTo === own);
  if (open.length < c.tune('undertaking.most') && room.length > 1) {
    const want = wishes(c);
    if (want.length > 0) for (const to of ours) list.push(form({ verb: 'order', at, venue, to: [to], goals: { want }, seenBy: room.filter((x) => x !== to) }));
  }
  // The same wish again, to somebody else: from then on it is theirs.
  for (const u of open) {
    for (const to of room.length > 1 ? ours.filter((x) => x !== u.inCharge) : []) list.push(form({ verb: 'order', at, venue, to: [to], goals: { want: [u.wish] }, seenBy: room.filter((x) => x !== to) }));
    const to = u.inCharge && room.includes(u.inCharge) ? [u.inCharge] : u.inCharge ? [] : room;
    if (to.length > 0) list.push(form({ verb: 'order', at, venue, to, about: [u.id], aims: ['leave'], parts: ['about'], seenBy: venue === 'hall' ? room : [] }));
    else if (u.inCharge && !m) list.push(form({ verb: 'order', at: here, venue: 'letter', to: [u.inCharge], about: [u.id], aims: ['leave'], parts: ['about'] }));
  }
  return list;
}

/** Up to three words left at the door. A thing, a person, or news like this news. The leader and the seat are no thing to name. */
function words(here: PlaceId, c: C): Form[] {
  const me = boss(c), by = keeper(c), seat = seatOfLeader(c), at = c.mine.meeting?.at ?? here;
  if (!by || whereIs(by, c.s) !== here || (c.mine.meeting && !c.mine.meeting.who.includes(by))) return [];
  const news: FactId[] = [], had = new Set<FactKind>(), heard = c.s.slices.court.heard[me] ?? [];
  for (let i = heard.length - 1; i >= 0; i--) { const f = c.s.facts[heard[i]?.fact as FactId]; if (f && NAMED.includes(f.kind) && !had.has(f.kind)) { had.add(f.kind); news.push(f.id); } }
  const places = Object.values(c.s.slices.land.places).filter((p) => p.id !== seat).map((p) => p.id).sort(byId), people = heardOf(me, c).filter((x) => x !== by);
  const about: Ref[] = [...news, ...places, ...people];
  return about.length > 0 ? [form({ verb: 'order', at, venue: c.mine.meeting?.venue ?? 'table', to: [by], about, aims: ['wake-me', 'keep-from-me'], parts: ['aim', 'about'] })] : [];
}

export function can(who: PersonId, c: C): Form[] {
  const here = whereIs(who, c.s), leader = who === boss(c), { field, taken } = c.s.slices.war;
  // On the eve of a battle there is still time to talk.
  if (!here || onRoad(who, c.s) || taken[who] || (field && field.breath > 0 && field.standards.some((x) => x.who === who))) return [];
  if (!leader && headed(who, c.s) === null) return [];
  return leader ? [...nightForms(c, form), ...jobsForms(c, form), ...campForms(c, form), ...visitForms(here, c, form), ...seeing(who, here, c), ...beginning(here, c), ...words(here, c)] : seeing(who, here, c);
}
