/**
 * Which deed gets which picture. A fact goes in, and out comes who stands in the picture and in which order, what can be said about it, and what it is
 * sewn on. Null: nobody would ever sew that. Who stands where in each picture is told in content/motifs/hem.
 */
import type { Act, Fact, FactId, Goal, Int, PersonId, Vow } from '@holds/contracts';
import { causes, caused, DAY, headOf, holderOf, isNight, leaderOf, powerOf, seasonOf, uniq, alive, type S } from './look.ts';

export interface Deed {
  shows: string;
  /** Whoever did it stands first. */
  cast: PersonId[];
  /** What the captions of this picture may count. */
  n?: Int;
  m?: Int;
  /** What is true of it besides, so that a caption may say so. */
  marks: string[];
}
type Who = PersonId | null | undefined;
const show = (shows: string, cast: Who[], more: Partial<Deed> = {}): Deed => ({ shows, cast: uniq(cast.filter((p): p is PersonId => !!p)), marks: [], ...more });

const isStock = (g: Goal): boolean => !!g.what?.startsWith('s:') || g.who.startsWith('s:');
const grain = (act: Act | null | undefined): Int => (act?.give ?? []).reduce((sum, g) => sum + (g.what === 's:grain' && !g.not ? g.n ?? 0 : 0), 0);
const counted = (n: Int): Pick<Deed, 'n'> => (n > 0 ? { n } : {});
const days = (minutes: Int): Pick<Deed, 'n'> => counted(Math.floor(minutes / DAY));
/** Goods may be promised to one and meant for another. Then only the first is sure to stand in the picture: whoever gave the word. */
const owed = (v: Vow): PersonId[] => { const gets = v.words.give.find(isStock)?.who; return gets?.startsWith('p:') && !v.to.includes(gets as PersonId) ? [v.by] : [v.by, ...v.to]; };
const vowOf = (f: Fact, s: S): Vow | undefined => (f.data && 'vow' in f.data ? s.slices.court.vows[f.data.vow] : undefined);
/** Whoever told them to, if anybody did. */
const orderer = (f: Fact, s: S): PersonId | null => caused(f, s, 'order.given')?.by ?? caused(f, s, 'answered')?.act?.by ?? null;
/** It was taken with armed men, or after a battle or a siege. */
const inWar = (f: Fact, s: S): boolean => f.act?.say?.aim === 'take' || causes(f, s).some((x) => x.act?.say?.aim === 'take' || ['siege.set', 'field.won', 'field.lost', 'gate.opened', 'enemy-in-sight'].includes(x.kind));
/** Somebody they will be missed by: of their own kin, or whoever led the house they lived in. */
function near(who: PersonId, s: S): PersonId | null {
  const p = s.slices.court.people[who], kin = p?.kin ?? [], leader = leaderOf(s);
  const of = (['spouse', 'child', 'parent', 'sibling', 'foster'] as const).flatMap((as) => kin.filter((k) => k.as === as && alive(k.who, s)).map((k) => k.who))[0];
  return of ?? (s.slices.court.people[leader]?.home === p?.home && who !== leader ? leader : null);
}
const KEYS = ['doorkeeper', 'quartermaster', 'steward', 'governor', 'tollmaster', 'warden'];

function find(f: Fact, as: Fact['data'], s: S): Deed | null {
  const { by, act, who } = f, others = who.filter((p) => p !== by), to = act?.to.filter((p) => p !== by) ?? [], leader = leaderOf(s);
  switch (f.kind) {
    // ---- giving, asking, a word
    case 'shared': return to.length > 1 || who.length > 2 ? show('sharing-out', [by, ...to], counted(grain(act))) : show('gift', [by, to[0] ?? others[0]], counted(grain(act)));
    case 'answered': {
      if (f.data.does !== 'refuses' || !act) return null;
      return act.verb === 'offer' ? show('refused-gift', [act.by, by]) : act.say?.aim === 'open' ? show('left-outside', [act.by, by]) : null;
    }
    case 'vow.made': {
      const v = vowOf(f, s), words = v?.words ?? act, cast = [v?.by ?? by, ...(v?.to ?? to)];
      if (v?.kind === 'treaty') return show('treaty', cast);
      if (v?.kind === 'oath' || (!v && act?.verb === 'swear')) return show('oath', cast);
      return v?.kind === 'promise' && words?.give.some(isStock) ? show('loan', v ? owed(v) : cast, counted(grain(words))) : null;
    }
    case 'vow.kept': case 'vow.broken': {
      const v = vowOf(f, s), kept = f.kind === 'vow.kept';
      if (!v || v.kind === 'threat' || v.kind === 'forecast') return null;
      // The wedding is the picture of it.
      if (kept && v.words.give.some((g) => g.that === 'marries')) return null;
      const cast = [v.by, ...v.to], stock = v.words.give.some(isStock), n = grain(v.words);
      if (kept) return stock ? show('return', owed(v), counted(n)) : show('kept-word', cast);
      if (v.words.give.some((g) => g.that === 'comes' && g.who === v.by)) return show('arriving-late', cast);
      return stock ? show('short-measure', owed(v), came(f, n, s)) : show('broken-oath', cast, { marks: [v.kind] });
    }
    case 'vow.released': { const v = vowOf(f, s); return show('pardon', [by ?? v?.to[0], v?.by]); }
    case 'league.made': return show('treaty', [by, ...others]);
    case 'league.ended': return by ? show('broken-oath', [by, ...others]) : null;
    case 'claim.made': return show('letter', [by, others[0]]);
    case 'unattended': return f.data.sent === null && who[0] && who[0] !== leader ? show('waiting', [who[0]], days(f.data.waited)) : null;
    case 'told-late': return show('at-the-door', [by, others[0] ?? leader], days((as as typeof f.data).heldFor));
    case 'met': {
      const guests = uniq([by, ...who, ...to]).filter((p): p is PersonId => !!p && p !== leader), first = guests[0];
      if (!first) return null;
      if (powerOf(first, s) && powerOf(leader, s) && powerOf(first, s) !== powerOf(leader, s)) return show('meeting-on-a-bridge', [leader, first]);
      return act?.venue === 'table' ? show('supper', [leader, ...guests]) : show('petition', [first, leader]);
    }
    // ---- a place, a post, the table
    case 'place.joined': {
      const head = headOf(f.data.to, s), holder = holderOf(f.where, s);
      return !head ? null : inWar(f, s) ? show('entering', [head, holder]) : show('kneeling', [holder ?? by, head]);
    }
    case 'place.left': return f.data.from ? show('town-leaving', [holderOf(f.where, s) ?? by, headOf(f.data.from, s)]) : null;
    case 'moved-house': return show('town-leaving', [], counted((as as typeof f.data).households));
    case 'gate.opened': return show(inWar(f, s) ? 'entering' : 'gate-opened', [by, others[0] ?? holderOf(f.where, s)]);
    case 'siege.set': return show('gate-shut', [by, holderOf(f.where, s)]);
    case 'post.given': {
      const job = f.data.post.slice(2).split('@')[0]!;
      return by ? show(KEYS.includes(job) ? 'handing-over-keys' : 'appointment', [by, others[0]], { marks: [job] }) : null;
    }
    case 'post.taken': return show('dismissal', [by, others[0]]);
    case 'post.empty': return show('empty-stool', [others[0] ?? by]);
    // Whoever else stands in these was only there.
    case 'left-service': case 'broke-down': return show('empty-stool', [by ?? who[0]]);
    case 'seat.moved': return show('moved-seat', [others[0], by]);
    case 'quarrel': return show('quarrel', [by, ...others]);
    case 'judged': return to[0] ? show('judgement', [by, to[0]]) : null;
    case 'ruler.named': return show('council', [others[0] ?? by]);
    // ---- births, deaths, bodies
    case 'person.married': return show('marriage', uniq([by, ...who].filter((p) => p !== null)).slice(0, 2));
    case 'person.fostered': return show('fostering', [others[0], by ?? who[1]]);
    case 'person.born': { const born = who.find((p) => s.slices.court.people[p]?.born === f.at); return show('birth', [uniq([by, ...who]).find((p) => p && p !== born), born]); }
    case 'person.died': { const dead = who[0], { of } = as as typeof f.data; return dead ? show(of === 'battle' ? 'the-dead' : 'burial', [dead, near(dead, s)], { marks: [of] }) : null; }
    case 'person.taken': return show('captive', [who[0], headOf(f.data.by, s)]);
    case 'starved': return show('starving', who.slice(0, 2), counted((as as typeof f.data).households));
    // ---- work, the sky
    case 'work.done': return show(({ bridge: 'crossing', bank: 'digging', canal: 'digging', road: 'mending' } as Record<string, string>)[f.data.what] ?? 'building', [by], { marks: [f.data.what] });
    case 'order.done': {
      const shows = ({ feed: 'gift', count: 'counting', collect: 'counting', 'find-out': 'counting', build: 'mending', cross: 'crossing', spend: 'feast' } as Record<string, string>)[f.data.aim];
      const sent = act?.say?.means.stock.grain ?? 0, there = holderOf(act?.at ?? f.where, s);
      return shows ? show(shows, [by, shows === 'gift' ? there : shows === 'counting' ? orderer(f, s) : null], shows === 'gift' ? counted(sent) : {}) : null;
    }
    case 'tenth.paid': {
      const { sacks, due, to: whose } = as as typeof f.data, cast = [by ?? holderOf(f.where, s), headOf(whose, s)];
      return due < 1 ? null : sacks >= due ? show('counting', cast, counted(sacks)) : 4 * sacks < 3 * due ? show('short-measure', cast, { n: due, m: sacks, marks: sacks === 0 ? ['none'] : [] }) : null;
    }
    case 'omen': return show('omen', [by ?? others[0]]);
    case 'sky.flood': case 'stone.old-dam': case 'sky.frost': case 'sky.bad-harvest': case 'sky.good-harvest':
      return show(({ 'sky.frost': 'snow', 'sky.bad-harvest': 'drought', 'sky.good-harvest': 'harvest' } as Record<string, string>)[f.kind] ?? 'flood', [holderOf(f.where, s)]);
    // ---- war
    case 'war.called': return show(act?.venue === 'letter' ? 'letter' : 'setting-out', [by, to[0] ?? others[0]]);
    case 'mustered': return show('muster', [by, others[0]]);
    case 'war.over': return f.data.how === 'aim-met' ? show('feast', [by ?? who[0], others[0]]) : f.data.how === 'treaty' ? show('treaty', [by, ...others]) : show('turning-back', [by ?? who[0]], { marks: [f.data.how] });
    case 'field.refused': case 'field.none': return show('turning-back', [by ?? who[0]]);
    case 'field.won': return show('line', [by ?? headOf(f.data.of, s), headOf(f.data.over, s)], counted((as as typeof f.data).lost));
    case 'field.lost': {
      const went = caused(f, s, 'nerve.lost'), standard = went?.kind === 'nerve.lost' && went.data.why === 'standard-went';
      return show(standard ? 'standard-leaving' : 'rout', [by ?? headOf(f.data.of, s), ...others], counted((as as typeof f.data).lost));
    }
    case 'raid.done': return show('raid', [by ?? headOf(f.data.of, s), holderOf(f.where, s)], counted((as as typeof f.data).took.grain ?? 0));
    case 'place.burned': return show('burning-town', [by], counted((as as typeof f.data).households));
    case 'fire': return show('burning-town', []);
    default: return ofBody(f, by, who);
  }
}
/** Court names what happens to bodies as it goes along, so these go by what stands in the word. */
function ofBody(f: Fact, by: PersonId | null, who: PersonId[]): Deed | null {
  const [family, what = ''] = f.kind.split('.') as [string, string?], one = who[0] ?? by;
  if (family === 'after') return /quarter|spared|let-go/.test(what) && by ? show('pardon', [by, who.find((p) => p !== by)]) : null;
  if (family !== 'body' || !one || what === 'turn' || what === 'leader') return null;
  const shows = /well|better|mended|risen/.test(what) ? 'recovery' : /hurt|wound|fell|fall|broke/.test(what) ? 'fall' : /old|grey|blind|lame/.test(what) ? 'old-age' : /fever|ill|sick|cough/.test(what) ? 'sickbed' : null;
  return shows ? show(shows, [one, who.find((p) => p !== one)]) : null;
}
/** What came of a promise of goods, if somebody counted it. */
function came(f: Fact, n: Int, s: S): Partial<Deed> {
  const sent = causes(f, s).filter((x) => x.kind === 'shared' || (x.kind === 'order.done' && x.data.aim === 'feed'));
  const m = sent.reduce((sum, x) => sum + (x.kind === 'shared' ? grain(x.act) : x.act?.say?.means.stock.grain ?? 0), 0);
  return n < 1 || m >= n ? counted(n) : m > 0 ? { n, m } : counted(n);
}

/** `as` is the deed as somebody has heard it: a wrong number stays wrong. */
export function deedOf(f: Fact, s: S, as: Fact['data'] = f.data): Deed | null {
  const d = find(f, as, s), leader = leaderOf(s);
  if (!d) return null;
  d.marks.push(seasonOf(f.at), ...(isNight(f.at) ? ['night'] : []), ...(d.cast[0] === leader ? ['you'] : []), ...(d.cast[1] === leader ? ['yours'] : []));
  return d;
}

/** What it is sewn on: whatever cloth belonged to it. */
const SCRAPS: Record<string, string[]> = {
  'what-for': ['door curtain', 'table cloth'],
  gift: ['grain sack', 'basket cloth'], 'refused-gift': ['good linen', 'basket cloth'], 'short-measure': ['grain sack'], loan: ['grain sack', 'apron'], return: ['grain sack', 'cart cover'],
  kneeling: ['cloak hem', 'linen'], petition: ['blanket', 'cloak hem'], letter: ['linen', 'saddle cloth'], waiting: ['horse blanket', 'cloak hem'], 'at-the-door': ['door curtain', 'apron'],
  oath: ['linen', 'table cloth'], marriage: ['wedding cloth'], fostering: ['blanket'], treaty: ['table cloth', 'good linen'], 'broken-oath': ['torn linen', 'cloak hem'], 'kept-word': ['good linen'],
  'gate-opened': ['barn sacking', 'cart cover'], 'gate-shut': ['tent cloth', 'barn sacking'], 'handing-over-keys': ['apron', 'cloak hem'], entering: ['saddle cloth', 'mantle'], 'left-outside': ['blanket', 'hood'],
  'setting-out': ['saddle cloth', 'tent cloth'], crossing: ['sail'], 'meeting-on-a-bridge': ['sail', 'mantle'], 'turning-back': ['tent cloth', 'saddle cloth'], 'arriving-late': ['hood', 'blanket'],
  building: ['leather apron', 'barn sacking'], mending: ['leather apron'], digging: ['barn sacking', 'leather apron'], counting: ['grain sack', 'linen'], harvest: ['grain sack'],
  supper: ['table cloth'], 'moved-seat': ['table cloth', 'curtain'], 'empty-stool': ['apron', 'cloak hem'], council: ['mantle', 'table cloth'], quarrel: ['table cloth', 'torn linen'],
  judgement: ['good linen', 'mantle'], pardon: ['cloak hem', 'linen'], dismissal: ['apron', 'cloak hem'], appointment: ['good linen', 'apron'], 'sharing-out': ['grain sack', 'barn sacking'],
  muster: ['tent cloth'], line: ['tent cloth', 'saddle cloth'], 'standard-leaving': ['tent cloth'], rout: ['saddle cloth', 'torn blanket'], 'the-dead': ['shroud'],
  'burning-town': ['curtain', 'blanket'], flood: ['sail'], starving: ['empty sack'], burial: ['shroud'], 'town-leaving': ['cart cover', 'blanket'],
  birth: ['sheet'], sickbed: ['sheet', 'bandage'], fall: ['bandage'], recovery: ['blanket', 'bandage'], 'old-age': ['cloak', 'blanket'],
  omen: ['linen', 'hood'], snow: ['blanket', 'hood'], drought: ['empty sack'], feast: ['table cloth', 'feast cloth'], nothing: ['apron'], raid: ['grain sack', 'barn sacking'], captive: ['cloak hem', 'torn blanket'],
};
export const shown: readonly string[] = Object.keys(SCRAPS);
export const scrapsOf = (shows: string): readonly string[] => SCRAPS[shows] ?? ['linen'];
/** People tell one another about a loss far more often than about a victory, and so does she. */
const LOSSES = ['short-measure', 'refused-gift', 'waiting', 'at-the-door', 'broken-oath', 'gate-shut', 'left-outside', 'arriving-late', 'empty-stool', 'quarrel', 'dismissal', 'standard-leaving', 'rout', 'the-dead', 'burning-town', 'flood', 'starving', 'burial', 'town-leaving', 'fall', 'raid', 'captive'];
export const isLoss = (shows: string): boolean => LOSSES.includes(shows);
/** The first of each of these in a reign is said plainly, because nobody may misunderstand it. */
const HEAVY = ['burning-town', 'town-leaving', 'broken-oath', 'the-dead', 'line', 'raid', 'treaty', 'marriage'];
export const isHeavy = (shows: string): boolean => HEAVY.includes(shows);

/** One event makes several facts in the same minute at the same place, such as a battle won by one and lost by the other. It gets one picture. */
export const sameEvent = (a: Fact, b: Fact): boolean => a.at === b.at && a.where === b.where && (a.where !== null || a.kind === b.kind);
/** Of a battle she tells her own side, whoever won. */
export function isTheirSide(f: Fact, s: S): boolean {
  const mine = powerOf(leaderOf(s), s);
  return !!mine && ((f.kind === 'field.won' && f.data.over === mine) || (f.kind === 'field.lost' && f.data.to === mine));
}
export type { FactId };
