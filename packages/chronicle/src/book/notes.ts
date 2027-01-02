/**
 * A fact becomes a line of the book: the key of a sentence in content/lines/book, and what stands in its slots. What has no sentence there is not told, so a
 * new kind of fact needs one line of words and nothing here. In a slot stand ids, and for everything else a sign: "s:grain 20", "#12", "@4711" for a day,
 * "k:" for the key of another line, and "g:" for a goal.
 */
import type { Act, Came, Fact, FactId, Goal, Int, LineKey, Note, PersonId, PlaceId, Ref, Sentence, Stock, VoiceLine } from '@holds/contracts';
import { base, caused, causes, homeOf, leaderOf, powerOf, type S } from '../look.ts';

/** The number of a fact, without the `f:`, or the kernel would keep that fact for ever. */
export const bare = (id: FactId): string => id.slice(2);
/** The same line once more, on another day. */
export const twins = (x: Came, y: Came): boolean => x.key === y.key && x.who === y.who && x.why === y.why && JSON.stringify([x.slots, x.told ?? null]) === JSON.stringify([y.slots, y.told ?? null]);

export type Words = ReadonlyMap<LineKey, VoiceLine>;
export const wordsOf = (lines: readonly VoiceLine[]): Words => new Map(lines.flatMap((l) => (/^(?:book|month|people|phrase\.stock)\./.test(l.key) ? [[l.key, l] as const] : [])));

const num = (n: Int | null | undefined): string | null => (n ? `#${n}` : null);
/** People counted like goods: one fighter, nobody. */
const heads = (what: string, n: unknown): string | null => (typeof n === 'number' ? `s:${what} ${n}` : null);
const goods = (stock: Partial<Record<Stock, Int>> | undefined): string | null => { const all = Object.entries(stock ?? {}).filter(([, n]) => n > 0); return all.length > 0 ? all.map(([what, n]) => `s:${what} ${n}`).join('+') : null; };
const place = (at: Ref | null | undefined): string | null => (at?.startsWith('l:') ? base(at as PlaceId) : null);
const sorted = (ref: Ref | null | undefined): string => (!ref ? 'nothing' : ({ p: 'person', l: 'place', w: 'power', b: 'band', j: 'job', r: 'road', s: 'goods', f: 'news', n: 'people', h: 'title' } as Record<string, string>)[ref[0]!] ?? 'else');

/** How a goal is meant: something promised, wanted, said to be so, or ruled. */
type Mood = 'promise' | 'want' | 'that' | 'ruling';
/** The key of the phrase for it, and what stands in that. Null if there is no phrase. The kernel would have to keep a fact that is named here, so goals about facts have none. */
function goalSign(words: Words, mood: Mood, g: Goal | null | undefined, a: Partial<Act>, s: S): string | null {
  if (!g || g.what?.startsWith('f:') || g.who.startsWith('f:')) return null;
  const you = leaderOf(s), side = g.who === a.by || (a.by && g.who === powerOf(a.by, s)) ? 'self' : a.to?.includes(g.who as PersonId) && mood !== 'want' ? 'them' : g.who === you || g.who === powerOf(you, s) ? 'you' : 'other';
  const what = g.what?.startsWith('j:seat') || g.what === 't:seat' ? 'seat' : g.what?.startsWith('t:') ? g.what.slice(2) : g.what === powerOf(you, s) && g.what ? 'yours' : sorted(g.what);
  // Who gets what they already have may keep it.
  const keeps = (g.that === 'holds' || g.that === 'gets') && !g.not && !!g.what?.startsWith('l:') && s.slices.land.places[base(g.what as PlaceId)]?.holder === g.who && !g.what.includes('/');
  const key = [...(keeps ? [side, 'any'].map((x) => `book.goal.${mood}.keeps.place.${x}`) : []), ...[what, 'any'].flatMap((w) => [side, 'any'].map((x) => `book.goal.${mood}.${g.that}.${w}.${x}${g.not ? '.not' : ''}`))].find((k) => words.has(k));
  return key ? `g:${key} ${g.who} ${g.what ?? '-'} ${g.n ?? '-'}` : null;
}

/** What the parts of an act are called in a sentence. */
export function actSlots(words: Words, a: Partial<Act>, s: S): Record<string, string | null> {
  const say: Sentence | null = a.say ?? null, about = a.about ?? say?.about ?? null;
  return {
    about: about && !about.startsWith('f:') ? (place(about) ?? about) : null, at: place(say?.at), due: say?.by ? `@${say.by}` : null, goods: goods(say?.means?.stock), job: about?.startsWith('j:') ? about : null,
    goal: goalSign(words, 'promise', a.give?.[0], a, s), want: goalSign(words, 'want', a.want?.[0], a, s), claim: goalSign(words, 'that', a.claims, a, s), ruling: goalSign(words, 'ruling', a.want?.[0] ?? a.give?.[0], a, s),
    gift: a.give?.length && a.give.every((g) => g.what?.startsWith('s:')) ? goods(Object.fromEntries(a.give.map((g) => [g.what!.slice(2), g.n ?? 1]))) : null,
  };
}
/** The sentence for what the leader decided. An order holds a second one, for what somebody was told to do. */
export function deedOf(words: Words, a: Act, s: S): Pick<Note, 'key' | 'slots'> | null {
  const slots = actSlots(words, a, s), about = sorted(a.about ?? a.say?.about), task = a.say ? [`book.task.${a.say.aim}.${about}`, `book.task.${a.say.aim}`].find((k) => words.has(k) && words.get(k)!.slots.every((x) => slots[x])) : null;
  const to = a.to.length === 0 || a.to.length > 4 ? 'k:book.everybody' : a.to.join('+'), x = first(words, actKeys(a).flatMap((k) => (slots['due'] ? [`book.you.${k}.by`, `book.you.${k}`] : [`book.you.${k}`])), (slot) => (slot === 'to' ? to : slot === 'task' ? (task ? `k:${task}` : null) : slots[slot] ?? null));
  return x && task && x.slots['task'] ? { key: x.key, slots: { ...x.slots, ...Object.fromEntries(words.get(task)!.slots.map((k) => [k, slots[k]!])) } } : x;
}
/** The sentences that could fit what somebody did or said, the most exact first. */
export function actKeys(a: Partial<Act>): string[] {
  const about = sorted(a.about ?? a.say?.about), give = !!a.give?.length, want = !!a.want?.length;
  const more = [...[...(a.give ?? []), ...(a.want ?? [])].filter((g) => g.that === 'marries').map(() => 'marries'), ...(give && want ? ['trade'] : []), ...(give ? ['give'] : []), ...(want ? ['want'] : [])];
  return [...(a.verb === 'call' ? [`call.${a.say?.aim}.${about}`] : []), ...more.flatMap((m) => [`${a.verb}.${m}.${about}`, `${a.verb}.${m}`]), `${a.verb}.${about}`, `${a.verb}`];
}

/** Whoever spoke in the leader's name, if the leader had sent somebody. */
function envoyOf(f: Fact, s: S): PersonId | null {
  const who = f.act?.cause?.length ? [f, ...causes(f, s)].map((x) => caused(x, s, 'order.given')).find((x) => x?.by === leaderOf(s))?.act?.to[0] : null;
  return who && who !== f.by ? who : null;
}
const YES: readonly string[] = ['as-you-would', 'own-way', 'usual'];
/** What is told of a fact, as `as` has it. The most exact first. */
function keysOf(f: Fact, as: Fact['data'], s: S, known: boolean, apart: boolean): string[] {
  const you = leaderOf(s), mine = powerOf(you, s), d = (as ?? {}) as Record<string, unknown>, a = f.act, toYou = !!a?.to.includes(you);
  // `yours`: somebody you had sent did it in your name.
  const side = f.by === you ? 'yours' : toYou || (f.by !== a?.by && a?.by === you) ? 'you' : 'others';
  const of = (x: unknown): string => (x !== null && x === mine ? 'yours' : 'others');
  switch (f.kind) {
    case 'answered': {
      const does = YES.includes(f.data.does) ? 'yes' : f.data.does === 'says-yes-does-little' ? (known ? 'yes' : 'little') : f.data.does;
      if (apart && a?.by === you && a.verb !== 'ask') return [envoyOf(f, s) ? `answered.sent.${does}` : `answered.apart.${does}`];
      return side === 'you' || a?.by === you ? [`answered.${a?.verb}.${does}`, ...(a?.verb === 'ask' ? [] : [`answered.${does}`])] : [`answered.others.${does}`];
    }
    case 'order.done': case 'order.bent': {
      // What others do of their own accord is told in the same words, as far as there are any.
      if (caused(f, s, 'order.given')?.by !== you) return f.kind === 'order.done' && f.by !== you && f.data.aim !== 'govern' ? [`${f.kind}.${f.data.aim}`] : [];
      // Somebody was sent to look after a place that does not belong to the leader.
      if (f.kind === 'order.done' && f.data.aim === 'govern' && a?.about?.startsWith('l:') && s.slices.land.places[base(a.about as PlaceId)]?.answersTo !== mine) return [];
      return [`${f.kind}.${f.data.aim}.with`, `${f.kind}.${f.data.aim}`, ...(f.because?.[0].kind === 'cannot' ? [`${f.kind}.cannot`] : []), f.kind];
    }
    case 'vow.made': case 'vow.kept': case 'vow.broken': case 'vow.released': return a?.verb === 'tell' ? [`${f.kind}.claim`] : a?.verb === 'threaten' ? [`${f.kind}.threat.${side}`] : f.kind === 'vow.released' && caused(f, s, 'person.died') ? [`${f.kind}.${side}.dead`] : [`${f.kind}.${side}.some`, `${f.kind}.${side}`];
    case 'asked': case 'said': return f.kind === 'said' && a?.verb === 'tell' && !a.claims ? [`said.${side}.tell.about`] : a ? actKeys(a).flatMap((k) => (a.verb === 'ask' ? [] : [`${f.kind}.${side}.${k}`])) : [];
    case 'place.left': case 'place.joined': return [d['from'] === mine ? `${f.kind}.lost` : d['to'] === mine ? `${f.kind}.won` : `${f.kind}.others`];
    case 'field.won': case 'field.lost': return d['of'] === mine ? [f.kind === 'field.lost' && !d['to'] ? 'field.drawn.yours' : `${f.kind}.yours`] : d['over'] === mine || d['to'] === mine ? [] : [`${f.kind}.others`];
    case 'yielded': return [`yielded.${of(d['to'])}${d['place'] ? '.place' : ''}`];
    case 'raid.done': case 'siege.set': return [`${f.kind}.${of(d['of'])}.of`, `${f.kind}.${of(d['of'])}`];
    case 'person.died': return [`person.died.${f.data.of}`, 'person.died'];
    case 'war.over': return [...(f.by && f.by !== you ? [`war.over.${f.data.how}.others`] : []), `war.over.${f.data.how}`];
    case 'mustered': return f.by && powerOf(f.by, s) === mine ? [f.kind] : [];
    case 'war.called': return [`war.called.${toYou ? 'you' : a?.about?.startsWith('l:') && s.slices.land.places[base(a.about as PlaceId)]?.answersTo === mine ? 'yours' : 'others'}`];
    case 'place.held': return [f.data.to === mine ? `place.held.yours.${f.data.how}` : 'place.held.others'];
    case 'place.claimed': return [`place.claimed.${f.data.by === mine ? (f.data.on ? 'yours' : 'yours.dropped') : f.data.on ? 'others' : 'dropped'}`];
    case 'border.sworn': return [`border.sworn.${f.data.between.includes(mine!) ? 'yours' : 'others'}`];
    case 'border.ended': return f.data.between.includes(mine!) ? [`border.ended.${f.data.how}`] : [];
    case 'border.crossed': return [`border.crossed.${f.data.by === mine ? 'yours' : f.data.of === mine ? 'you' : 'others'}`];
    case 'people.accepted': return [`people.accepted.${of(f.data.to)}`];
    case 'title.raised': case 'title.offered': case 'title.refused': return [...(f.data.of === mine && d['by'] ? [`${f.kind}.yours.by`] : []), `${f.kind}.${of(f.data.of)}`];
    case 'ruler.under': return f.data.of === mine ? [`ruler.under.${f.data.to ? 'you' : 'free'}`] : f.data.to === mine ? ['ruler.under.yours'] : f.data.from === mine ? ['ruler.under.lost'] : f.data.to ? ['ruler.under.others'] : [];
    case 'post.empty': return s.slices.court.posts[f.data.post]?.of === mine ? [`${f.kind}.yours`, f.kind] : [];
    case 'post.given': case 'post.taken': case 'hired': case 'left-service': return [`${f.kind}.${side === 'others' && f.by !== you && f.kind === 'post.given' ? 'others' : 'yours'}`, f.kind];
    case 'spoils.shared': return [...(f.data.of === mine && f.data.broken ? [`${f.kind}.yours.broken`] : []), `${f.kind}.${of(f.data.of)}`];
    case 'men.divided': return [`${f.kind}.${of(f.data.of)}`];
    case 'stock.brought': return base(f.data.to) === homeOf(you, s) ? [f.kind] : [];
    default: return [f.kind];
  }
}
function slotOf(words: Words, slot: string, f: Fact, as: Fact['data'], s: S): string | null {
  const d = (as ?? {}) as Record<string, never>, untold: readonly string[] = d['untold'] ?? [], a = f.act, act = a ? actSlots(words, a, s) : {};
  const men = d['men'] as Int | undefined, power = (w: unknown): string | null => (typeof w === 'string' ? w : null);
  switch (slot) {
    case 'who': return f.kind.startsWith('vow.') && a?.verb === 'tell' ? a.to[0] ?? null : (f.kind.startsWith('vow.') ? [...f.who, ...(a ? [...a.to, a.by] : [])] : f.who).find((p) => p !== f.by) ?? f.who[0] ?? null;
    case 'by': return f.by;
    case 'deed': { const x = a && deedOf(words, a, s); return x ? `k:${x.key}` : null; }
    // Whoever you had sent, when something is done in your name.
    case 'envoy': return caused(f, s, 'order.given')?.act?.to[0] ?? envoyOf(f, s);
    case 'other': return f.who.find((p) => p !== f.by && p !== f.who[0]) ?? f.who[1] ?? null;
    // Who carries grain to another village sets out with it at home.
    case 'place': return (f.kind.startsWith('order.') ? place(a?.about) : null) ?? place(f.where);
    case 'asksFor': return goalSign(words, 'want', d['asksFor'], { by: f.by!, to: [leaderOf(s)] }, s);
    case 'men': return heads('riders', men);
    case 'lost': return heads('fighters', d['lost']);
    case 'households': return heads('families', d['households']);
    case 'heldFor': case 'sacks': return num(d[slot]);
    case 'n': return num(d['n'] ?? d['got']);
    case 'of': case 'from': case 'over': return power(d[slot]);
    case 'power': return power(d['to']) ?? power(d['of']) ?? power(d['by']);
    // The other side of a border, and whoever claims something or offers it.
    case 'theirs': return power((d['between'] as readonly string[] | undefined)?.find((w) => w !== powerOf(leaderOf(s), s)) ?? d['by']);
    case 'people': return d['people'] && words.has(`people.${(d['people'] as string).slice(2)}`) ? `k:people.${(d['people'] as string).slice(2)}` : null;
    case 'title': return d['title'] ? `k:book.title.${d['title']}` : null;
    // What somebody took for it, if the order did not say.
    case 'with': return untold.includes('means') || !caused(f, s, 'order.given')?.act?.say?.left.includes('means') ? null : act['goods'] ?? null;
    case 'job': return d['post'] ?? act['job'] ?? null;
    case 'work': return d['what'] ? `k:book.work.${d['what']}` : null;
    case 'took': return goods(d['took']);
    // Herds are counted in sheep.
    case 'loot': return f.kind === 'spoils.shared' ? goods({ horses: d['horses']!, sheep: d['herds']!, bows: d['bows']!, lances: d['lances']!, armour: d['armour']! }) : goods(d['got']);
    case 'goods': return untold.includes('means') ? null : act['goods'] ?? null;
    case 'at': return untold.includes('at') ? null : act['at'] ?? null;
    default: return act[slot] ?? null;
  }
}
/** `{byHe}` is he or she for whoever stands in `by`. */
export const rootOf = (slot: string): string => slot.replace(/(?:He|Him|His|Was|Name)$/, '');
/** The first sentence whose slots can all be filled. */
export function first(words: Words, keys: readonly string[], slot: (name: string) => string | null): Pick<Note, 'key' | 'slots'> | null {
  for (const key of keys) {
    const line = words.get(key);
    if (!line) continue;
    const slots = line.slots.map(rootOf).map((x) => [x, slot(x)] as const);
    if (slots.every(([, v]) => v !== null)) return { key, slots: Object.fromEntries(slots) as Record<string, string> };
  }
  return null;
}
/** `known`: as the leader was told. Otherwise as it was. `apart`: below another decision than the one it answers, so it says what that was. */
export function noteOf(words: Words, f: Fact, as: Fact['data'], s: S, known = false, apart = false): Note | null {
  const x = first(words, keysOf(f, as, s, known, apart).map((k) => `book.came.${k}`), (slot) => slotOf(words, slot, f, as, s));
  return x && { at: f.at, who: f.by ?? f.who[0] ?? null, key: x.key, slots: { ...(x.slots['deed'] && deedOf(words, f.act!, s)!.slots), ...x.slots } };
}
/** What somebody asked of the leader. */
export function askOf(words: Words, f: Fact, s: S): Note | null {
  const a = f.act, slots = a ? actSlots(words, a, s) : {}, x = a && first(words, [...actKeys(a), 'any'].map((k) => `book.asked.${k}`), (slot) => (slot === 'by' ? f.by : slots[slot] ?? null));
  return x ? { at: f.at, who: f.by, ...x } : null;
}

/** Who somebody is to the leader that day: what they do, whom they rule, whose child they are. The key of a line, and what stands in it. */
export function roleOf(who: PersonId, s: S): string | null {
  const { court, land } = s.slices, you = leaderOf(s), p = court.people[who], mine = powerOf(you, s);
  if (!p || who === you) return null;
  const power = powerOf(who, s), post = Object.values(court.posts).filter((x) => x.who === who && !/^(?:seat|warden)/.test(x.job)).sort((a, b) => Number(b.of === mine) - Number(a.of === mine) || (a.id < b.id ? -1 : 1))[0];
  const kin = court.people[you]?.kin.find((k) => k.who === who)?.as, holds = Object.values(land.places).find((x) => x.holder === who)?.id, home = homeOf(who, s);
  if (power) return `ruler ${power}`;
  if (kin && kin !== 'foster') return `${kin}.${p.sex}`;
  if (post) {
    const off = post.at[0] && base(post.at[0]) !== homeOf(you, s) ? base(post.at[0]) : null;
    return (post.of !== mine ? ['job.of', post.id, post.of] : off ? ['job.at', post.id, off] : ['job', post.id]).join(' ');
  }
  if (holds) return `holder ${holds}`;
  return court.seats.includes(who) ? 'seat' : home ? `from ${home}` : null;
}
