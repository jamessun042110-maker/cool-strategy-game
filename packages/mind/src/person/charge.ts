/**
 * What an act is made of: one table for everybody. A charge names those it is done to, and whoever is not named has only seen it.
 *
 * How the verbs use the fields of an act:
 *   judge    `to` the judged, `about` the deed. `want` is what is taken from them ("loses", "pays", "dies"): with none, they are spared.
 *            `give` is what goes back to the wronged. What the judge pays for it stands in `say.means`.
 *   refuse   `want` is what they had asked for. `say.why` is the reason.
 *   tell     `about` is what is told, `claims` what is said to be so. About a wrong of theirs it is a rebuke, about one's own an admission.
 *   yield    `give` is what they had pressed for.
 *   share    one goal in `give` for each who gets something, with `n`.
 *   seat     `about` is the stool, or anything else if they leave the table.
 *   appoint, dismiss   `about` is the post.
 *   see, go  `about` a store, a book or a work, or the aims `find-out` and `count`: a look at somebody's work.
 */
import type { Act, Aim, Body, Charge, Fact, Fn, Goal, Int, PersonId, PlaceId, ReadyAct, Ref, Sentence, Stock } from '@holds/contracts';
import { between, cardOf, codeOf, DAY, holds, isFact, isPerson, isKin, isPlace, leaderOf, placeAt, placeIn, postsOf, QUARTER, type S, serves, some, within } from '../who.ts';
import { threats } from '../past.ts';
import { isOwn, isWrong, nearerSeat, ownerOf, refused, toward } from './goals.ts';

type Thing = [Fn, 1 | 0 | -1];
type Size = 1 | 2 | 3;
/** What every aim asks: the first at size 2, the second at size 1. */
export const AIM: Record<Aim, [Thing, Thing]> = {
  hold: [['F', 1], ['T', 1]], take: [['F', -1], ['P', 1]], open: [['I', 1], ['R', 1]], bring: [['P', -1], ['S', -1]], 'find-out': [['I', -1], ['T', -1]],
  'win-over': [['E', 1], ['R', 1]], guard: [['F', 1], ['T', -1]], feed: [['S', -1], ['P', -1]], build: [['P', 1], ['L', 1]], count: [['L', 1], ['P', -1]],
  chase: [['F', -1], ['E', -1]], escort: [['R', 1], ['F', 1]], collect: [['P', -1], ['F', -1]], settle: [['R', -1], ['S', 1]], govern: [['L', 1], ['F', 1]],
  marry: [['R', 1], ['S', 1]], raid: [['P', 1], ['F', -1]], burn: [['S', -1], ['F', -1]], cross: [['F', -1], ['I', 1]], leave: [['I', 1], ['R', -1]],
  spend: [['P', 1], ['S', 1]], promise: [['R', 1], ['L', 1]], 'come-back': [['S', 1], ['T', 1]], 'send-word': [['T', -1], ['L', 1]],
  shoot: [['F', 1], ['P', 1]], draw: [['T', 1], ['E', -1]], wait: [['T', 1], ['S', 1]], 'each-keeps': [['F', 1], ['P', 1]], 'one-heap': [['L', 1], ['R', 1]],
  make: [['P', 1], ['L', 1]], teach: [['I', 1], ['P', 1]], grant: [['S', 1], ['L', 1]], train: [['F', 1], ['L', 1]], divide: [['L', 1], ['R', -1]], free: [['I', 1], ['R', 1]],
  'decide-yourself': [['I', 1], ['P', 1]], 'wake-me': [['T', -1], ['L', 1]], 'keep-from-me': [['L', 1], ['S', 1]],
};
const SELF: Record<string, Thing> = { 't:rest': ['S', -1], 't:health': ['S', -1], 't:freedom': ['I', -1], 't:seat': ['L', 1] };

/** The function of whatever a fact is about. */
export function subject(f: Fact | undefined): Thing {
  if (!f) return ['L', 1];
  const k: string = f.kind;
  if (k.startsWith('vow.') || k === 'judged' || k === 'office' || k.startsWith('order.') || k === 'tenth.paid') return ['L', 1];
  if (k === 'omen' || k.startsWith('sky.') || k.startsWith('stone.') || k === 'told-late' || k === 'held' || k === 'unattended' || k === 'fire') return ['T', 1];
  if (k === 'store.short' || k === 'starved' || k === 'shared' || k === 'stock.drawn' || k.startsWith('body.')) return ['S', -1];
  if (k.startsWith('person.') || k === 'hired' || k === 'left-service' || k === 'met' || k === 'quarrel') return ['R', 1];
  if (k.startsWith('work.')) return ['P', -1];
  if (k === 'named' || k === 'said') return ['E', 1];
  if (k === 'place.left' || k === 'place.joined' || k === 'claim.made' || k.startsWith('league.') || k === 'ruler.named') return ['I', 1];
  const loud = [...f.charges].sort((a, b) => b.size - a.size)[0];
  return loud ? [loud.fn, loud.sign] : ['F', 1];
}
/** Herds feed people as grain does, and what keeps them warm is a comfort. Horses and arms are strength. Everything else is work and gain. */
const OF_GOODS: Partial<Record<Stock, Thing>> = {
  sheep: ['S', -1], cattle: ['S', -1], cloth: ['S', 1], furs: ['S', 1], felt: ['S', 1], tents: ['S', 1],
  hands: ['F', 1], horses: ['F', 1], bows: ['F', 1], arrows: ['F', 1], lances: ['F', 1], armour: ['F', 1],
};
export function thing(ref: Ref | FactRef | null, s: S): Thing {
  if (!ref) return ['R', 1];
  if (ref in SELF) return SELF[ref]!;
  if (isFact(ref)) return subject(s.facts[ref]);
  if (ref === 's:grain' || isPlace(ref) && ref.endsWith('/store')) return ['S', -1];
  if (isGood(ref)) return OF_GOODS[ref.slice(2) as Stock] ?? ['P', 1];
  if (isPerson(ref) || ref.startsWith('n:')) return ['R', 1];
  if (ref.startsWith('v:')) return s.slices.court.vows[ref as `v:${string}`]?.kind === 'forecast' ? ['T', 1] : ['L', 1];
  if (ref.startsWith('a:')) return ofGoal(s.slices.affairs.open[ref as `a:${string}`]?.wish ?? null, s);
  return ['F', 1];
}
type FactRef = `f:${string}`;
/** The function of a goal. Praise is a goal too: that somebody's own deed is remembered. */
export function ofGoal(g: Goal | null, s: S): Thing {
  if (!g) return ['L', 1];
  if (g.that === 'marries' || g.that === 'returns' || g.that === 'dies') return ['R', 1];
  if (g.that === 'is-shamed') return ['E', -1];
  if (isFact(g.what) && s.facts[g.what]?.by === g.who) return ['E', 1];
  return thing(g.what ?? g.who, s);
}
/** What counts for so and so many households: one alone, ten for whoever holds a place, leads men or heads a power, or a whole place. */
function households(who: Ref, s: S): Int {
  if (isPlace(who)) return placeAt(who, s)?.households ?? 1;
  if (!isPerson(who)) return 10;
  const heads = Object.values(s.slices.rivals.powers).some((p) => p.head === who) || Object.values(s.slices.war.bands).some((b) => b.captain === who);
  return heads || holds(who, s).length > 0 ? 10 : 1;
}
/** What one of them is worth, in thousandths of a silver. Four sacks count as one silver, and so do two sheep. The rest follows the sheep, as people trade in 1190. */
const EACH: Record<Stock, Int> = {
  grain: 250, silver: 1000, hands: 1000, sheep: 500, cattle: 3000, horses: 4500, wool: 1000, hides: 500, sinew: 1000, horn: 500, wood: 300, charcoal: 400, iron: 5000, salt: 2000, furs: 1000,
  cloth: 2000, felt: 1500, tents: 15000, bows: 4500, arrows: 25, lances: 1000, armour: 35000, carts: 2500, gear: 2500,
};
const isGood = (ref: Ref | null | undefined): ref is `s:${Stock}` => !!ref?.startsWith('s:');
/** In tenths of a silver. */
const worth = (g: Goal): Int => Math.floor(((g.n ?? 0) * (isGood(g.what) ? EACH[g.what.slice(2) as Stock] : 1000)) / 100);
/** Goods by what the receiver uses: under a month is 1, up to a season 2, above it 3. A household uses 13 tenths of a silver a month. */
export function sizeOf(g: Goal, s: S, monthly: Int = 13): Size {
  if (g.n === undefined || !isGood(g.what) || g.what === 's:hands') return 2;
  const tenths = worth(g), month = households(g.who, s) * monthly;
  return tenths < month ? 1 : tenths <= 3 * month ? 2 : 3;
}

/** The posts whose holders answer for bands, stores and works. */
const OVER = { band: ['side_captain', 'watch_captain'], store: ['quartermaster', 'steward'], work: ['works', 'engineer'], book: ['steward', 'tollmaster', 'factor'] };
function posted(jobs: readonly string[], at: PlaceId | null, s: S): PersonId | null {
  const posts = s.slices.court.posts;
  for (const job of jobs) for (const id in posts) {
    const p = posts[id as `j:${string}`]!;
    if (p.job === job && p.who && (!at || p.at.some((x) => within(at, x)))) return p.who;
  }
  return null;
}
/** Those something is done to when it is done to a thing: whoever answers for it by post, or holder and voice of a place. */
export function answers(ref: Ref | null, s: S): PersonId[] {
  if (!ref) return [];
  if (isPerson(ref)) {
    const band = Object.values(s.slices.war.bands).find((b) => b.captain === ref), over = band && posted(OVER.band, band.from, s);
    return over && over !== ref ? [over] : [];
  }
  if (isPlace(ref)) {
    const p = placeAt(ref, s), spot = ref.slice(placeIn(ref).length + 1), care = spot && (/store/.test(spot) ? OVER.store : /work/.test(spot) ? OVER.work : null);
    const who = care ? posted(care, placeIn(ref), s) : null;
    return who ? [who] : p ? [...new Set([p.holder, p.voice].filter(some))] : [];
  }
  if (ref === 's:grain') return [posted(OVER.store, null, s)].filter(some);
  if (ref === 's:silver') return [posted(OVER.book, null, s)].filter(some);
  const owner = ownerOf(ref, s);
  return owner ? [owner] : [];
}
const those = (ref: Ref, s: S): PersonId[] => (isPerson(ref) ? [ref] : answers(ref, s));

/** Three or more parts left open: that is an open order, and not a bare one. */
const isOpen = (say: Sentence): boolean => say.left.length >= 3;
const isFull = (say: Sentence): boolean => say.left.length === 0 && !!say.doNot && !!say.ifThen && !!say.tellMe && some(say.by) && !!say.why;
const cause = (act: Act, who: PersonId, s: S): boolean => !!act.cause?.some((id) => { const f = s.facts[id]; return f?.by === who && f.act?.verb === 'ask'; });
/** They have asked this season to lose that very post. What the leader does names no cause, so it is looked up. */
function askedToGo(act: Act, who: PersonId, s: S): boolean {
  for (const f of between(act.by, who, s)) { if (f.at < s.slices.time.now - QUARTER) return false; if (f.by === who && f.act?.verb === 'ask' && f.act.want.some((g) => g.that === 'loses' && g.what === act.about)) return true; }
  return false;
}

/** Whether they were already at it, or had a later date for it, and are now to be done sooner. */
function rushed(act: Act, who: PersonId, s: S): boolean {
  const body = s.slices.time.bodies[who], say = act.say, until = say?.by;
  if (!until) return false;
  const later = (a: Act | null | undefined): boolean => a?.say?.aim === say.aim && a.say.about === say.about && !!a.say.by && a.say.by > until;
  if (body && [body.doing?.act, body.paused?.act, ...body.then].some(later)) return true;
  return [...(act.cause ?? []), ...(s.about[who] ?? []).slice(-20)].some((id) => { const f = s.facts[id]; return f?.kind === 'order.given' && f.by === act.by && f.who.includes(who) && f.at < s.slices.time.now && later(f.act); });
}
/** Whoever is told, by this, that they have done wrong: the deed is theirs, or the words say that they broke something. */
const blamed = (act: Act, about: Fact | undefined): boolean =>
  (!!about && isWrong(about) && !!about.by && act.to.includes(about.by)) || (!!act.claims && !act.claims.not && act.claims.that === 'breaks' && act.to.some((x) => x === act.claims!.who));
/** Alone, about the very thing they keep silent on: that opens a mouth, and is no rebuke. */
const spoken = (act: Act, about: Fact | undefined, s: S): boolean => !!about && act.to.some((who) => s.slices.mind.silences[who]?.some((x) => x.fact === about.id && x.about === act.by));
/** Whether this concerned them and the teller has sat on it for more than three days. */
export function late(act: Act, who: PersonId, s: S): boolean {
  const f = isFact(act.about) ? s.facts[act.about] : undefined;
  if (!f || act.verb !== 'tell' || f.by === who) return false;
  const known = s.slices.court.heard[act.by]?.find((h) => h.fact === f.id)?.at, mine = f.who.includes(who) || (!!f.where && holds(who, s).some((p) => within(f.where!, p.id)))
    || (f.kind === 'person.died' && f.who.some((x) => isKin(who, x, s))) || postsOf(who, s).some((p) => p.id === (f.data as { post?: Ref } | null)?.post);
  // Whoever was there, or has it from somebody else, was not kept waiting for it.
  const before = s.slices.court.heard[who]?.some((h) => h.fact === f.id && h.at < s.slices.time.now && h.how !== 'guessed');
  return mine && !before && known !== undefined && s.slices.time.now - known > 3 * DAY;
}
/** The first dawn, an accession or a muster, in front of the whole place. */
function solemn(act: Act, s: S): boolean {
  if (act.venue !== 'hall' || act.before.length < 3 || !act.about || !isPlace(act.at) || placeIn(act.at) !== act.about) return false;
  const now = s.slices.time.now;
  if (now < 2 * DAY) return true;
  return (s.about[act.about] ?? []).slice(-20).some((id) => { const f = s.facts[id]; return !!f && now - f.at < DAY && (f.kind === 'mustered' || f.kind === 'ruler.named'); });
}

/** Whether this visit is the one evening of the week. While it lasts the kernel says so, and before it the calendar does. */
function isEvening(act: Act, s: S): boolean {
  const body = s.slices.time.bodies[act.by], now = [body?.doing, body?.paused as Body['doing']].find((x) => x?.act.verb === 'see' && x.act.to[0] === act.to[0] && x.act.venue === act.venue);
  return now ? now.evening === true : s.slices.time.evening <= s.slices.time.now;
}
export function charge(act: Act, s: S, monthly: Int = 13): Charge[] {
  const out: Charge[] = [], { to, say, verb } = act, others = act.before.filter((x) => x !== act.by && !to.includes(x));
  const alone = to.length === 1 && others.length === 0, big = solemn(act, s);
  const put = ([fn, sign]: Thing, size: Int, mode: Charge['mode'], on: PersonId[], more: Partial<Charge> = {}): void => {
    if (on.length > 0 || more.fn || mode === 'gave' || more.harm) out.push({ fn, size: Math.max(1, Math.min(3, size)) as Size, sign, mode, on: [...new Set(on)], ...more });
  };
  const why = say?.why ? (isFact(say.why) ? subject(s.facts[say.why]) : ofGoal(say.why, s)) : null;
  const about = isFact(act.about) ? s.facts[act.about] : undefined, paid = !!say && Object.values(say.means.stock).some((n) => (n ?? 0) > 0);
  let wounds = false, cost = false, due = 0, hurt = 0;
  const ready = (id: ReadyAct): Partial<Charge> => ({ act: id });

  switch (verb) {
    case 'order': case 'send-rider': if (say) {
      put(AIM[say.aim][0], 2, 'asked', to);
      put(AIM[say.aim][1], 1, 'asked', to);
      if (!why) { if (isOpen(say)) put(['I', 1], 1, 'gave', to, ready('order_open')); else put(['F', 1], 2, 'gave', to, { flat: true, ...ready('order_bare') }); }
      if (say.doNot) put(['L', 1], isFull(say) ? 2 : 1, 'pressed', to);
      if (to.some((who) => rushed(act, who, s))) put(['T', -1], 2, 'pressed', to, ready('rushed'));
    } else {
      put(act.want[0] ? ofGoal(act.want[0], s) : thing(act.about, s), 1, 'asked', to);
      put(['F', 1], 2, 'gave', to, { flat: true, ...ready('order_bare') });
    } break;
    case 'ask':
      if (act.about || act.want[0]) put(act.about ? thing(act.about, s) : ofGoal(act.want[0]!, s), 1, 'asked', to);
      if (alone && act.venue !== 'letter') put(['R', 1], 1, 'asked', to, ready('asked_frankly'));
      break;
    case 'offer':
      for (const g of act.give) put(ofGoal(g, s), big ? 3 : 1, 'gave', to);
      for (const g of act.want) if (isOath(g)) put(['R', 1], 2, 'asked', to); else put(ofGoal(g, s), 1, 'asked', to);
      break;
    case 'promise': case 'swear':
      for (const g of act.give) put(ofGoal(g, s), big ? 3 : 1, 'gave', to);
      if (act.give.length === 0 && act.about) put(thing(act.about, s), big ? 3 : 1, 'gave', to);
      put(['R', 1], others.length > 0 ? 2 : 1, 'gave', to);
      if (verb === 'swear') put(['E', 1], 1, 'gave', to);
      break;
    case 'threaten': {
      const empty = to.filter((who) => threats(who, act.by, s).empty), other = to.filter((who) => !empty.includes(who));
      if (other.length > 0) put(['F', -1], 3, 'pressed', other, ready('threatened'));
      if (empty.length > 0) put(['F', -1], 1, 'pressed', empty, ready('threatened'));
      break;
    }
    case 'refuse': {
      const g = refused(act, s)[0], what = g ? ofGoal(g, s) : thing(act.about, s);
      const dear = !!g && to.some((who) => { const c = cardOf(who, s); return [c.want, c.settlesFor].some((x) => toward(x, g) === 1); });
      const bare = !why && !act.claims;
      put(what, dear ? 2 : 1, 'pressed', to, bare ? { harm: true } : {});
      wounds = bare;
      break;
    }
    case 'share': {
      const parts = act.give.map((g) => ({ g, on: those(g.who, s) }));
      const asked = to.some((who) => cause(act, who, s));
      const goods = [...new Set(['s:grain', 's:silver', 's:hands', ...act.give.map((g) => g.what).filter(isGood).sort()])];
      for (const size of [3, 2, 1]) for (const what of goods) {
        const on = parts.filter((p) => p.g.what === what && sizeOf(p.g, s, monthly) === size).flatMap((p) => p.on);
        if (on.length > 0) put(thing(what as Ref, s), size, 'gave', on, { good: true, ...(asked || what === 's:hands' ? {} : ready('gift')) });
      }
      // Who got how much, all goods together: whoever is given grain and silver has not been given too little of either.
      const each = [...new Set(act.give.map((g) => g.who))].map((who) => ({ on: those(who, s), n: Math.floor((act.give.reduce((n, g) => n + (g.who === who ? worth(g) : 0), 0) * 100) / households(who, s)) }));
      const all = each.reduce((n, x) => n + x.n, 0), short = each.length < 2 ? [] : each.filter((x) => 2 * x.n * (each.length - 1) < all - x.n).flatMap((x) => x.on);
      if (short.length > 0) { put(['P', -1], 2, 'pressed', short, { harm: true }); wounds = true; }
      cost = parts.some((p) => (p.g.n ?? 0) > 0);
      break;
    }
    case 'tell': {
      if (blamed(act, about) && !(alone && spoken(act, about, s))) {
        if (others.length > 0) { put(['F', -1], 2, 'pressed', to, { harm: true, ...ready('rebuke_public') }); wounds = true; }
        else put(['R', -1], 2, 'gave', to, { flat: true, ...ready('rebuke_private') });
      } else put(told(act, about, s), big ? 3 : 1, 'gave', to);
      if (to.some((who) => late(act, who, s))) put(['R', -1], 1, 'pressed', to);
      break;
    }
    case 'show':
      if (act.about?.startsWith('b:')) put(['F', 1], 2, 'pressed', to);
      else put(about?.kind === 'work.done' ? ['P', -1] : thing(act.about, s), 1, 'gave', to);
      break;
    case 'see': case 'go': {
      const look = !!say && (say.aim === 'find-out' || say.aim === 'count') || isGood(act.about) || (isPlace(act.about) && /\/(?:store|work|book)/.test(act.about));
      if (to[0] && (act.by !== leaderOf(s) || isEvening(act, s))) put(['R', 1], 1, 'gave', [to[0]]);
      if (look) put(['L', 1], 1, 'pressed', answers(say?.about ?? act.about ?? act.at, s).filter((who) => who !== act.by), ready('inspected'));
      if (verb === 'see' && act.venue === 'table') put(['S', -1], 1, 'gave', to);
      break;
    }
    case 'appoint':
      put(['L', 1], 2, 'gave', to);
      { const past = act.about ? hopeful(act.about, [act.by, ...to], s) : []; if (past.length > 0) put(['F', -1], 1, 'pressed', past, { harm: true, ...ready('passed_over') }); }
      break;
    case 'dismiss': {
      const wished = to.some((who) => cause(act, who, s) || askedToGo(act, who, s));
      // Whoever has asked for it gets something, and loses nothing.
      if (wished) put(['I', 1], 2, 'gave', to);
      else put(['L', -1], 3, 'pressed', to, { harm: true });
      wounds = !wished;
      break;
    }
    case 'seat': {
      const down = to.filter((who) => nearerSeat(act, who, s) < 0), up = to.filter((who) => nearerSeat(act, who, s) > 0);
      if (up.length > 0) put(['L', 1], 1, 'gave', up);
      if (down.length > 0) { put(['L', -1], 1, 'pressed', down, { harm: true }); wounds = true; }
      break;
    }
    case 'judge': {
      const both = [...to, ...to.flatMap((who) => answers(who, s))], wronged = (about?.who ?? []).filter((x) => x !== act.by && !to.includes(x));
      due = Math.max(1, ...(about?.charges ?? []).map((c) => c.size));
      const back = act.give.flatMap((g) => those(g.who, s).map((who) => ({ who, g })));
      if (act.want.length === 0) {
        put(['R', 1], 3, 'gave', to);
        const left = wronged.filter((x) => !back.some((b) => b.who === x));
        put(['L', -1], 2, 'pressed', left.length > 0 ? left : (about?.where ? answers(about.where, s) : []).filter((x) => !to.includes(x)));
      } else {
        const hard = act.want.some((g) => g.that === 'dies') ? 3 : act.want.every((g) => g.that === 'pays') ? 1 : 2;
        put(['L', 1], hard, 'pressed', both, hard > due ? { harm: true } : {});
        for (const g of act.want) {
          if (g.that === 'dies') continue;
          const band = !!g.what && /^[bj]:/.test(g.what), seen = others.some((x) => to.some((who) => isOwn(x, who, s) || townOf(x, s) === townOf(who, s)));
          put(band ? ['F', -1] : ['P', -1], band && seen ? 3 : 2, 'pressed', band ? both : to, { harm: true });
        }
        wounds = true;
        hurt = hard;
        if (back.length === 0 && wronged.length > 0) put(['L', 1], 2, 'gave', wronged);
      }
      cost = paid;
      for (const g of act.give) put(ofGoal(g, s), 2, 'gave', those(g.who, s), paid ? { good: true } : {});
      break;
    }
    case 'name':
      if (about && (about.kind === 'omen' || about.kind.startsWith('sky.') || about.kind.startsWith('stone.'))) put(['T', 0], 1, 'gave', to);
      else put(['E', 1], 1, 'gave', about?.by ? [about.by, ...to] : to, others.length > 0 ? ready('praise_public') : {});
      break;
    case 'call': {
      put(['F', 1], 2, 'asked', to);
      if (act.venue === 'hall' && say?.about) put(['E', 1], 2, 'gave', to);
      const aimed = aimedAt(act, s);
      if (aimed.on.length > 0) put(['F', -1], aimed.size, 'pressed', aimed.on);
      break;
    }
    case 'yield': for (const g of act.give) put(ofGoal(g, s), 2, 'gave', to); if (act.give.length === 0) put(thing(act.about, s), 2, 'gave', to); break;
    case 'stand': put(['F', 1], 1, 'gave', [...to, ...act.before]); break;
    case 'ride': put(['F', -1], 1, 'gave', [...to, ...act.before]); break;
    case 'loose': put(['F', 1], 2, 'asked', [...to, ...act.before]); break;
    case 'shout': put(['E', 1], 1, 'gave', [...to, ...act.before]); break;
    case 'break-off': put(['T', -1], 1, 'gave', [...to, ...act.before]); break;
    case 'wait': break;
  }
  if (why && verb !== 'wait') put(why, 1, 'gave', to);
  const named = !!say?.means.bands.length && ['ask', 'tell', 'offer', 'threaten'].includes(verb);
  if (act.venue !== 'letter' && verb !== 'wait' && verb !== 'go') put(['F', -1], 1, 'pressed', to.filter((who) => named || armed(act.at, who, s)));
  else if (named) put(['F', -1], 1, 'pressed', to);
  if (wounds) {
    const carers = caring(to, s);
    // A death is no larger than the deed it answers, and still it is a death to whoever loved them.
    const worst = Math.max(1, hurt, ...out.filter((c) => c.harm).map((c) => c.size));
    if (carers.length > 0) put(['R', -1], worst > 1 ? 2 : 1, 'pressed', carers, { harm: true, ...ready('friend_harmed') });
  }
  if (others.length >= 3 && act.venue !== 'letter' && verb !== 'wait' && verb !== 'go') {
    const fair = verb === 'judge' && !out.some((c) => c.fn === 'L' && c.harm);
    if (!wounds) out.push({ fn: 'E', size: 1, sign: 1, mode: 'gave', on: [] });
    else out.push({ fn: 'E', size: 2, sign: -1, mode: fair ? 'gave' : 'pressed', on: [], ...(fair ? {} : { harm: true as const }) });
  }
  if (cost) out.push({ fn: 'P', size: 1, sign: -1, mode: 'gave', on: [] });
  return tidy(out.filter((c) => c.on.length > 0 || c.mode === 'gave' || c.harm));
}
const townOf = (who: PersonId, s: S): PlaceId | undefined => { const home = s.slices.court.people[who]?.home; return home && placeIn(home); };
/** Whether armed men that are not their own stand on this very spot. */
const armed = (at: PlaceId, who: PersonId, s: S): boolean =>
  at.includes('/') && Object.values(s.slices.war.bands).some((b) => b.at === at && b.men > 0 && b.captain !== who && !serves(b.captain, who, s));
/** An oath: that they stay with somebody, or stand by a word. */
const isOath = (g: Goal): boolean => g.that === 'stays' || (!!g.what && (g.what.startsWith('v:') || g.what.startsWith('w:')));

/** What is told, by what it means: good news, a wrong, a danger, a chance. */
function told(act: Act, f: Fact | undefined, s: S): Thing {
  if (f) {
    const k: string = f.kind;
    if (['enemy-in-sight', 'fire', 'store.short', 'siege.set', 'field.lost', 'sign', 'told-late'].includes(k) || k.startsWith('sky.')) return ['T', -1];
    if (isWrong(f) || k === 'person.died' || k === 'starved') return ['E', -1];
    if (['post.empty', 'place.left', 'claim.made', 'person.taken', 'league.ended', 'came'].includes(k)) return ['I', 1];
    if (['field.won', 'vow.kept', 'person.married', 'person.born', 'work.done', 'order.done', 'shared', 'gate.opened', 'war.over'].includes(k)) return ['E', 1];
    return subject(f);
  }
  const g = act.claims;
  if (!g) return thing(act.about, s);
  if (g.that === 'loses' || g.that === 'dies' || g.that === 'is-shamed') return g.not ? ['E', 1] : ['E', -1];
  if (g.that === 'comes' && /^[bw]:/.test(g.who)) return ['T', -1];
  if (g.that === 'gets' || g.that === 'is-away' || g.that === 'marries') return ['I', 1];
  if (g.that === 'returns' || g.that === 'holds') return ['E', 1];
  return ofGoal(g, s);
}
/** Who had set their heart on this post for themselves. */
function hopeful(post: Ref, not: PersonId[], s: S): PersonId[] {
  const out: PersonId[] = [], cards = s.slices.mind.cards;
  for (const id in cards) {
    const who = id as PersonId, c = cards[who]!;
    if (not.includes(who) || s.slices.court.people[who]?.dead) continue;
    if ([c.want, c.settlesFor].some((g) => g.that === 'gets' && g.what === post && g.who === who)) out.push(who);
  }
  return out;
}
/** Whoever cares for somebody who is hurt here. */
function caring(hurt: PersonId[], s: S): PersonId[] {
  const out: PersonId[] = [], cards = s.slices.mind.cards;
  for (const id in cards) if (!hurt.includes(id as PersonId) && id !== leaderOf(s) && cards[id as PersonId]!.caresFor.some((x) => hurt.includes(x))) out.push(id as PersonId);
  return out;
}
/** Who is on the way to this place with armed men, or lies before it. */
function comers(at: PlaceId, not: string | undefined, s: S): string[] {
  const out = new Set<string>(), { bands, sieges } = s.slices.war;
  for (const id in bands) {
    const b = bands[id as `b:${string}`]!;
    if (b.of !== not && within(typeof b.at === 'string' ? b.at : b.at.road[1], at)) out.add(b.of);
  }
  for (const x of sieges) if (x.at === at && x.by !== not) out.add(x.by);
  return [...out];
}
/** On whom a war is pressed: whoever comes for the place that is to be kept; the holder of one place and their ruler; one ruler and whoever has given them a word; or every ruler there is. */
function aimedAt(act: Act, s: S): { on: PersonId[]; size: Size } {
  const about = act.say?.about ?? act.about, powers = Object.values(s.slices.rivals.powers), own = powers.find((p) => p.head === act.by || p.council.includes(act.by));
  const heads = powers.filter((p) => p !== own && p.head && p.head !== act.by && !act.to.includes(p.head));
  if (isPlace(about)) {
    const p = placeAt(about, s);
    if (act.say?.aim === 'hold' || (own && p?.answersTo === own.id)) { const from = comers(placeIn(about), own?.id, s); return { size: 1, on: heads.filter((x) => from.includes(x.id)).map((x) => x.head).filter(some) }; }
    return { size: 1, on: [p?.holder, heads.find((x) => x.id === p?.answersTo)?.head].filter(some) };
  }
  const head = ownerOf(about, s);
  if (!head) return { size: 3, on: heads.map((p) => p.head).filter(some) };
  const sworn = Object.values(s.slices.court.vows).filter((v) => v.state === 'open' && (v.kind === 'oath' || v.kind === 'treaty') && (v.by === head || v.to.includes(head)));
  const friends = [...new Set(sworn.flatMap((v) => [v.by, ...v.to]))].filter((x) => x !== act.by && !act.to.includes(x) && codeOf(x, s));
  return { size: 2, on: [head, ...friends.filter((x) => x !== head)] };
}

const RANK: Record<Charge['mode'], Int> = { pressed: 3, asked: 2, gave: 1 };
export const louder = (a: Charge, b: Charge): boolean => a.size > b.size || (a.size === b.size && RANK[a.mode] > RANK[b.mode]);
/** Two charges through one function are one if the larger falls on everybody the smaller does. It keeps the name of the common act. Six at most. */
function tidy(all: Charge[]): Charge[] {
  const out: Charge[] = [];
  for (const c of all) {
    const pair = (x: Charge): [Charge, Charge] => (louder(c, x) ? [c, x] : [x, c]);
    const i = out.findIndex((x) => { const [big, small] = pair(x); return x.fn === c.fn && small.on.every((who) => big.on.includes(who)); });
    if (i < 0) { out.push(c); continue; }
    const [big, small] = pair(out[i]!);
    out[i] = big.act || !small.act ? big : { ...big, act: small.act };
  }
  return out.map((c, i) => ({ c, i })).sort((x, y) => y.c.size - x.c.size || x.i - y.i).slice(0, 6).sort((x, y) => x.i - y.i).map((x) => x.c);
}
