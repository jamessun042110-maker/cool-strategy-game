/** What a good player does whatever the plan is. The attentive one and the nine ways of rising share it, so that they differ in how they rise and in nothing else. */
import type { Act, Aim, KnownPlace, PersonId, PlaceId } from '@holds/contracts';
import { DAY } from './campaign.ts';
import { call, march, plays, type Habit } from './habit.ts';
import type { Look } from './look.ts';
import { Acquaintance, company, suited } from './people.ts';
import type { Player } from './player.ts';
import { keepWord, pledge } from './word.ts';

/** One way to bring a place in, or to hold it. Null: there is nothing to do there now. */
export type Approach = (l: Look, a: Acquaintance, p: KnownPlace) => Act | null;

/** Sends whoever suits the task best, tells them why if they have said no before, and remembers who went. */
export function send(l: Look, a: Acquaintance, aim: Aim, about: PlaceId, more: { stock?: { grain?: number; silver?: number }; bands?: 'all' } = {}): Act | null {
  for (const who of suited(l, a, aim, l.mine).slice(0, 4)) {
    const inFull = a.of(who).no > a.of(who).yes, act = (inFull ? l.do('order', { to: who, about, aim, ...more, inFull }) : null) ?? l.do('order', { to: who, about, aim, ...more });
    if (act) { l.did(`sent ${who}`); return act; }
  }
  return null;
}
const heads = (l: Look, p: KnownPlace): PersonId[] => [...new Set([p.holder?.value, p.voice?.value])].filter((x): x is PersonId => !!x && x !== l.me);
const soon = (l: Look, days: number): number => l.now + days * DAY;
/** What can be said face to face, and how many days it lasts. */
const SAY: Record<string, { days: number; say: (l: Look, who: PersonId) => Act | null }> = {
  safety: { days: 180, say: (l, who) => l.do('promise', { to: who, by: soon(l, 90) }) },
  oath: { days: 360, say: (l, who) => pledge(l, 'swear', who, 40, 60) ?? l.do('swear', { to: who }) },
  ask: { days: 60, say: (l, who) => l.do('ask', { to: who }) },
  voice: { days: 120, say: (l, who) => l.do('tell', { to: who }) },
};
/** Goes there and says it to holder and voice, one after the other. Where that needs a talk, it asks for one and remembers what it came for. */
const visit = (key: keyof typeof SAY & string): Approach => (l, _a, p) => {
  const { days, say } = SAY[key]!;
  if (l.isHere(p.id)) return l.each(days, key, heads(l, p), (who) => say(l, who)) ?? l.each(10, `sit ${key}`, heads(l, p).filter((who) => l.isDue(days, `${key} ${who}`)), (who) => {
    const act = l.do('see', { to: who, venue: 'table' }) ?? l.do('see', { to: who });
    if (act) l.mem.notes.set(`came to ${who}`, key);
    return act;
  });
  return l.home ? l.every(30, `${key} to ${p.id}`, () => l.do('go', { at: p.id })) : null;
};
/** Says what it came for, once somebody sits across from it. */
const speak: Habit = (l) => {
  if (!l.talk || l.talk.leaving) return null;
  for (const who of l.talk.who) {
    const key = l.mem.notes.get(`came to ${who}`), it = key && SAY[key];
    if (!it) continue;
    l.mem.notes.delete(`came to ${who}`);
    const act = l.every(it.days, `${key} ${who}`, () => it.say(l, who));
    if (act) return act;
  }
  return null;
};

/** Nobody marches in winter or without a month of bread, and whoever never attacks need not think of it. */
export const canAttack = (l: Look): boolean => l.v.date.season !== 'winter' && l.stock('grain') >= l.month && l.wouldGo('take');
/** Half a year of pay has to lie in the chest for every man of a larger guard. */
const arm = (l: Look, n: number): Act | null => l.every(60, 'arm', () => {
  const own = l.v.bands.find((b) => b.whose === l.power && l.isHere(b.at.value)), most = Math.min(n, Math.floor(l.stock('silver') / 6));
  return own && most > own.men.value ? l.do('order', { about: own.id, aim: 'spend', want: { what: 's:hands', n: most } }) : null;
});
/** The five ties, and what a leader without a tie can do. */
export const BY = {
  force: (l, _a, p) => (!canAttack(l) || p.whose.value === l.power ? null : march(l, p.id, 'take', l.enough(p)) ?? arm(l, l.enough(p)) ?? call(l, p.id, 'take')),
  safety: (l, a, p) => l.every(60, `guard ${p.id}`, () => send(l, a, 'guard', p.id, { bands: 'all' }) ?? send(l, a, 'escort', p.id)) ?? visit('safety')(l, a, p),
  // One load at a time: what has been ordered still lies in the store and is counted twice otherwise.
  bread: (l, a, p) => (l.stock('grain') > 2 * l.month ? l.every(15, 'load', () => l.every(60, `feed ${p.id}`, () => send(l, a, 'feed', p.id, { stock: { grain: Math.floor(l.month / 2) } }) ?? l.each(60, 'loaf', heads(l, p), (who) => l.do('share', { to: who, give: { what: 's:grain', n: 60 } })))) : null),
  trade: (l, a, p) => l.every(90, `open ${p.id}`, () => send(l, a, 'open', p.id)) ?? l.each(90, 'trade', heads(l, p), (who) => l.do('offer', { to: who, venue: 'letter', give: { what: 's:silver', n: 5 }, want: { who } })),
  word: visit('oath'),
  office: (l, a, p) => l.each(180, 'office', heads(l, p), (who) => l.do('appoint', { to: who })) ?? l.every(120, `govern ${p.id}`, () => send(l, a, 'govern', p.id)),
  verdict: (l, a, p) => l.every(20, 'verdict', () => l.do('judge')) ?? visit('ask')(l, a, p),
  name: (l, a, p) => l.every(120, 'name', () => l.do('name')) ?? l.each(90, 'word of', heads(l, p), (who) => l.do('tell', { to: who, venue: 'letter' })) ?? visit('voice')(l, a, p),
  settlers: (l, a, p) => l.every(90, `settle ${p.id}`, () => send(l, a, 'settle', p.id)),
  talk: (l, a, p) => l.every(45, `win ${p.id}`, () => send(l, a, 'win-over', p.id)),
} satisfies Record<string, Approach>;
export type Tie = keyof typeof BY;

/** Goes to what waits, if there is still time for it, otherwise sends somebody, and at least a word. The nearest date first. */
export const tend = (a: Acquaintance): Habit => (l) => {
  if (l.talk || !l.here) return null;
  for (const m of [...l.v.matters].sort((x, y) => (x.due?.value ?? Infinity) - (y.due?.value ?? Infinity))) {
    if (!m.at) continue;
    const key = `matter ${m.about}`, late = m.due !== null && l.now + l.days(l.here, m.at) * DAY > m.due.value;
    if (l.isHere(m.at)) { const act = l.once(key, () => l.do('see', { about: m.about }) ?? (m.nearest ? l.do('see', { to: m.nearest }) : null)); if (act) return act; continue; }
    if (!late && l.days(l.here, m.at) <= 4 && !l.mem.last.has(`${key} ride`)) return l.once(`${key} ride`, () => l.do('go', { at: m.at! }));
    const sent = l.once(`${key} sent`, () => send(l, a, 'find-out', m.at!));
    if (sent) return sent;
    const word = m.nearest ? l.once(`${key} word`, () => l.do('tell', { to: m.nearest!, about: m.about })) : null;
    if (word) return word;
  }
  return null;
};
/** Asks whoever is there, gives what was asked for if it is small, and lets them go. */
export const listen = (a: Acquaintance): Habit => (l) => {
  if (!l.talk || l.talk.leaving) return null;
  for (const who of l.talk.who) {
    if (!a.of(who).asks || l.mem.last.has(`gave ${who} ${l.times('see')}`)) continue;
    l.did(`gave ${who} ${l.times('see')}`);
    const act = pledge(l, 'promise', who, 20, 30) ?? l.do('offer', { to: who, give: { what: 's:silver', n: 5 } });
    if (act) return act;
  }
  return null;
};
export const evening = (a: Acquaintance): Habit => (l) => {
  if (!l.here || l.talk) return null;
  return l.every(7, 'evening', () => { const who = company(l, a), act = who ? l.do('see', { to: who, venue: 'table' }) : null; if (act) l.did(`evening ${who}`); return act; });
};
/** A store for the winter and a full wall before anything new is begun. */
export const house = (a: Acquaintance): Habit => (l) => {
  if (!l.home || l.talk || !l.seat) return null;
  const far = l.places.filter((p) => p.id !== l.seat).map((p) => p.id);
  return (l.v.date.season === 'harvest' ? l.each(300, 'fetch', far, (at) => send(l, a, 'collect', at, { stock: { grain: 200 } })) : null)
    ?? (l.stock('grain') < 2 * l.month ? l.every(120, 'granary', () => send(l, a, 'build', l.seat!)) : null)
    ?? l.every(180, 'watch', () => send(l, a, 'guard', l.seat!));
};
/** In a battle it watches its own line, and sends the reserve where that is about to go. */
const lead: Habit = (l) => {
  if (l.v.scene.kind !== 'field') return null;
  const weak = l.v.scene.see.find((x) => x.side === 'ours' && x.part !== 'reserve' && ['leaking', 'running', 'gone'].includes(x.stance));
  return weak ? l.do('loose', { about: `x:${weak.part}` }) : null;
};
/** Who does what is due anyway, and then `rise`. */
export function able(id: string, says: string, rise: (a: Acquaintance) => Habit): Player {
  const known = new WeakMap<object, { a: Acquaintance; all: Habit[] }>();
  return plays(id, says, (l) => {
    let mine = known.get(l.mem);
    if (!mine) { const a = new Acquaintance(); known.set(l.mem, (mine = { a, all: [keepWord, speak, listen(a), tend(a), house(a), rise(a), evening(a)] })); }
    mine.a.look(l);
    for (const h of mine.all) { const act = h(l); if (act) return act; }
    return null;
  }, { field: lead });
}
/** Rises by these ties and no others, at the nearest places first, and holds what it has by the same. */
export const by = (...ties: Tie[]) => (a: Acquaintance): Habit => (l) => {
  if (l.talk) return null;
  for (const p of [...l.others.slice(0, 4), ...l.places.filter((x) => x.id !== l.seat)]) for (const t of ties) { const act = BY[t](l, a, p); if (act) return act; }
  return null;
};
