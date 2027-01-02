/**
 * Which deed gets which picture. A fact goes in, and out comes who stands in the picture and in which order, what can be said about it, and what it is
 * sewn on. Null: nobody would ever sew that. Who stands where in each picture is told in content/motifs/hem.
 */
import type { Act, Fact, FactId, Goal, Int, PersonId, PlaceId, PostId, PowerId, Stock, Vow, Work } from '@holds/contracts';
import { base, causes, caused, DAY, headOf, holderOf, homeOf, isNight, leaderOf, polite, powerOf, seasonOf, uniq, alive, type S } from './look.ts';

export interface Deed {
  shows: string;
  /** Whoever did it stands first. Only those stand in it who were there. */
  cast: PersonId[];
  /** Whom it is about, where that is somebody else: an envoy swears for the lord, and a town leaves a ruler who sits at home. Words that hold from afar go by these. */
  named?: (PersonId | null)[];
  /** What the captions of this picture may count. */
  n?: Int;
  m?: Int;
  /** What is true of it besides, so that a caption may say so. */
  marks: string[];
  /** What else a caption may name. say.ts finds the words for it. */
  about?: About;
}
export interface About {
  goods?: { what: Stock; n: Int };
  /** What was promised, or what a judge said must happen, and who said it to whom. */
  goal?: { is: Goal; by: PersonId | null; to: readonly PersonId[] };
  post?: PostId;
  work?: Work['what'];
  /** The other ruler in it: whom the war is against, whom a town has joined or left, whose prisoner somebody is. */
  other?: PowerId | PersonId | null;
  /** Where somebody or something went. */
  goes?: PlaceId;
  /** Their own and the enemy's, when the battle began. */
  men?: readonly [Int, Int];
  /** What it was about, if that is known. */
  news?: FactId;
}
type Who = PersonId | null | undefined;
const show = (shows: string, cast: Who[], more: Partial<Deed> = {}): Deed => ({ shows, cast: uniq(cast.filter((p): p is PersonId => !!p)), marks: [], ...more });

/** Whoever was there when it happened: a town that comes in knows only its own people, and the oath of the same minute the others. Nobody at all means that nobody wrote it down. */
const eyes = (f: Fact, s: S): PersonId[] => [f, ...causes(f, s).filter((x) => x.at === f.at && x.where === f.where)].flatMap((x) => x.seenBy);
/** The envoy who said it in their name, before the people there. */
const envoy = (p: PersonId, f: Fact, s: S): PersonId | undefined => [f, ...causes(f, s)].flatMap((x) => (x.act?.by === p ? x.act.before.slice(0, 1) : [])).find((x) => eyes(f, s).includes(x));
/** Something that happened at one spot before people's eyes. Whoever was not there is not sewn there, only named. */
function seen(f: Fact, s: S, shows: string, all: Who[], more: Partial<Deed> = {}): Deed {
  const people = all.map((p) => p ?? null), saw = eyes(f, s), stood = people.map((p) => (!p || saw.length === 0 || saw.includes(p) ? p : envoy(p, f, s) ?? null)), first = stood.findIndex((p) => !p), cast = uniq((first < 0 ? stood : stood.slice(0, first)) as PersonId[]);
  return { shows, cast, marks: [], ...(people.some((p, i) => p !== (cast[i] ?? null)) && { named: people }), ...more };
}

const isStock = (g: Goal): boolean => !!g.what?.startsWith('s:') || g.who.startsWith('s:');
const grain = (act: Act | null | undefined): Int => (act?.give ?? []).reduce((sum, g) => sum + (g.what === 's:grain' && !g.not ? g.n ?? 0 : 0), 0);
/** What was given in goods: the first kind of it, and all of that kind. */
function goodsIn(act: Act | null | undefined): Pick<About, 'goods'> {
  const all = (act?.give ?? []).filter((g) => g.what?.startsWith('s:') && !g.not), what = all[0]?.what;
  return what ? { goods: { what: what.slice(2) as Stock, n: all.reduce((sum, g) => sum + (g.what === what ? g.n ?? 0 : 0), 0) } } : {};
}
/** What a vow was about. Goods are said as goods. */
const vowed = (v: Vow | undefined, act: Act | null = null): About => { const words = v?.words ?? act, is = words?.give[0]; return { ...goodsIn(words), ...(words && is && { goal: { is, by: v?.by ?? words.by, to: v?.to ?? words.to } }) }; };
/** What people said it was about: the nearest thing behind it that has a name. */
const over = (f: Fact, s: S, not: readonly Fact['kind'][] = []): Pick<About, 'news'> => { const x = causes(f, s).find((y) => NAMED.includes(y.kind) && !not.includes(y.kind)); return x ? { news: x.id } : {}; };
/** The facts that `hem.news.*` has words for. */
export const NAMED: readonly Fact['kind'][] = ['person.died', 'person.taken', 'person.married', 'body.ill', 'place.burned', 'raid.done', 'field.won', 'field.lost', 'field.refused', 'vow.broken', 'place.left', 'post.taken', 'starved', 'store.short', 'ruler.named', 'fire', 'siege.set', 'war.called', 'league.made'];
const counted = (n: Int): Pick<Deed, 'n'> => (n > 0 ? { n } : {});
const days = (minutes: Int): Pick<Deed, 'n'> => counted(Math.floor(minutes / DAY));
/** Goods may be promised to one and meant for another. Then only the first is sure to stand in the picture: whoever gave the word. */
const owed = (v: Vow): PersonId[] => { const gets = v.words.give.find(isStock)?.who; return gets?.startsWith('p:') && !v.to.includes(gets as PersonId) ? [v.by] : [v.by, ...v.to]; };
const vowOf = (f: Fact, s: S): Vow | undefined => (f.data && 'vow' in f.data ? s.slices.court.vows[f.data.vow] : undefined);
/** Whoever told them to, if anybody did. */
const orderer = (f: Fact, s: S): PersonId | null => caused(f, s, 'order.given')?.by ?? caused(f, s, 'answered')?.act?.by ?? null;
/** It was taken with armed men, or after a battle or a siege. */
const inWar = (f: Fact, s: S): boolean => f.act?.say?.aim === 'take' || causes(f, s).some((x) => x.act?.say?.aim === 'take' || ['siege.set', 'field.won', 'field.lost', 'gate.opened', 'enemy-in-sight'].includes(x.kind));
/** Somebody they will be missed by, if they can stand at the grave: of their own kin, or whoever led the house they lived in. */
function near(who: PersonId, f: Fact, s: S): PersonId | null {
  const kin = s.slices.court.people[who]?.kin ?? [], leader = leaderOf(s), at = f.where ? base(f.where) : homeOf(who, s), fell = f.kind === 'person.died' && f.data.of === 'battle';
  const comes = (p: PersonId): boolean => p !== who && alive(p, s) && (f.seenBy.includes(p) || (!fell && homeOf(p, s) === at));
  return (['spouse', 'child', 'parent', 'sibling', 'foster'] as const).flatMap((as) => kin.filter((k) => k.as === as && comes(k.who)).map((k) => k.who))[0] ?? (comes(leader) && homeOf(leader, s) === homeOf(who, s) ? leader : null);
}
/** Whoever led the side that lost. The same minute knows it, but not the winner's own news of it. */
const beaten = (f: Fact, s: S): PersonId | null => (f.where ? s.about[f.where] ?? [] : []).flatMap((id) => s.facts[id] ?? []).findLast((x) => x.kind === 'field.lost' && x.at === f.at)?.by ?? null;
/** Taken by storm, and by whom. A battle somewhere else may have moved them, too, but then they went by themselves. */
const stormed = (f: Fact, s: S): Fact | undefined => causes(f, s).find((x) => x.kind === 'gate.opened' && x.where === f.where && inWar(x, s));
const KEYS = ['doorkeeper', 'quartermaster', 'steward', 'governor', 'tollmaster', 'warden'];

function find(f: Fact, as: Fact['data'], s: S): Deed | null {
  const { by, act, who } = f, others = who.filter((p) => p !== by), to = act?.to.filter((p) => p !== by) ?? [], leader = leaderOf(s);
  switch (f.kind) {
    // ---- giving, asking, a word
    case 'shared': return to.length > 1 || who.length > 2 ? show('sharing-out', [by, ...to], { ...counted(grain(act)), about: goodsIn(act) }) : seen(f, s, 'gift', [by, to[0] ?? others[0]], { ...counted(grain(act)), about: goodsIn(act) });
    case 'answered': {
      if (f.data.does !== 'refuses' || !act || polite(f)) return null;
      return act.verb === 'offer' ? show('refused-gift', [act.by, by], { about: vowed(undefined, act) }) : act.say?.aim === 'open' ? show('left-outside', [act.by, by]) : null;
    }
    case 'vow.made': {
      const v = vowOf(f, s), words = v?.words ?? act, cast = [v?.by ?? by, ...(v?.to ?? to)];
      if (v?.kind === 'treaty') return show('treaty', cast, { about: vowed(v) });
      if (v?.kind === 'oath' || (!v && act?.verb === 'swear')) return seen(f, s, 'oath', cast, { about: vowed(v, act) });
      return v?.kind === 'promise' && words?.give.some(isStock) ? seen(f, s, 'loan', v ? owed(v) : cast, { ...counted(grain(words)), about: vowed(v, act) }) : null;
    }
    case 'vow.kept': case 'vow.broken': {
      const v = vowOf(f, s), kept = f.kind === 'vow.kept';
      if (!v || v.kind === 'threat' || v.kind === 'forecast') return null;
      // The wedding is the picture of it.
      if (kept && v.words.give.some((g) => g.that === 'marries')) return null;
      const cast = [v.by, ...v.to], stock = v.words.give.some(isStock), n = grain(v.words), about = vowed(v);
      if (kept) return stock ? show('return', owed(v), { ...counted(n), about }) : show('kept-word', cast, { about });
      if (v.words.give.some((g) => g.that === 'comes' && g.who === v.by)) return show('arriving-late', cast, { about: { goal: { is: v.words.give.find((g) => g.that === 'comes' && g.who === v.by)!, by: v.by, to: v.to } } });
      return stock ? show('short-measure', owed(v), { ...came(f, n, s), about }) : show('broken-oath', cast, { marks: [v.kind], about });
    }
    // Whoever it was promised to lets the other off. If one of them has died, nobody did.
    case 'vow.released': { const v = vowOf(f, s); return !v || caused(f, s, 'person.died') || [v.by, ...v.to].some((p) => !alive(p, s)) ? null : show('pardon', [v.to[0], v.by], { about: vowed(v) }); }
    case 'league.made': return show('treaty', [by, ...others], { about: { other: f.data.against } });
    case 'league.ended': { const made = s.facts[f.data.league]; return by ? show('broken-oath', [by, ...others], { marks: [f.data.how], about: { other: made?.kind === 'league.made' ? made.data.against : null } }) : null; }
    case 'claim.made': return show('letter', [by, others[0]], { about: { other: f.data.of } });
    case 'unattended': return f.data.sent === null && who[0] && who[0] !== leader ? show('waiting', [who[0]], days(f.data.waited)) : null;
    case 'told-late': return show('at-the-door', [by, others[0] ?? leader], { ...days((as as typeof f.data).heldFor), about: { news: f.data.news } });
    case 'met': {
      const guests = uniq([by, ...who, ...to]).filter((p): p is PersonId => !!p && p !== leader), first = guests[0];
      if (!first) return null;
      const at = f.where ? base(f.where) : null, theirs = at !== null && at !== homeOf(leader, s) && homeOf(first, s) === at, host = theirs ? first : leader, comes = theirs ? leader : first;
      // On nobody's own ground, two rulers meet halfway.
      if (!theirs && at !== homeOf(leader, s) && powerOf(first, s) && powerOf(leader, s) && powerOf(first, s) !== powerOf(leader, s)) return show('meeting-on-a-bridge', [leader, first]);
      return act?.venue === 'table' ? show('supper', theirs ? [host, comes] : [leader, ...guests]) : show('petition', [comes, host]);
    }
    // ---- a place, a post, the table
    case 'place.joined': {
      const head = headOf(f.data.to, s), holder = holderOf(f.where, s);
      return !head ? null : stormed(f, s) ? seen(f, s, 'entering', [stormed(f, s)!.by ?? head, holder], { about: { other: f.data.from } }) : seen(f, s, 'kneeling', [holder ?? by, head], { about: { other: f.data.from } });
    }
    case 'place.left': {
      if (!f.data.from) return null;
      return stormed(f, s) ? seen(f, s, 'entering', [stormed(f, s)!.by ?? headOf(f.data.to, s), by ?? holderOf(f.where, s)], { about: { other: f.data.from } }) : seen(f, s, 'town-leaving', [by ?? holderOf(f.where, s), headOf(f.data.from, s)], { marks: [f.data.to ? 'joined' : 'alone'], about: { other: f.data.to, ...over(f, s, ['place.left', 'war.called']) } });
    }
    case 'moved-house': return show('town-leaving', [], { ...counted((as as typeof f.data).households), about: { goes: f.data.to, ...over(f, s) } });
    case 'gate.opened': return show(inWar(f, s) ? 'entering' : 'gate-opened', [by, others[0] ?? holderOf(f.where, s)]);
    case 'siege.set': return show('gate-shut', [by, holderOf(f.where, s)]);
    case 'post.given': {
      const job = f.data.post.slice(2).split('@')[0]!;
      return by ? show(KEYS.includes(job) ? 'handing-over-keys' : 'appointment', [by, others[0]], { marks: [job], about: { post: f.data.post } }) : null;
    }
    // Whoever is put in somebody's place by an order was put there by whoever gave it.
    case 'post.taken': { const lost = who.find((p) => p !== by) ?? null, took = by ?? orderer(f, s); const about = { post: f.data.post }; return took && took !== lost ? show('dismissal', [took, lost], { marks: f.data.judged ? ['judged'] : [], about }) : show('empty-stool', [lost], { about }); }
    case 'post.empty': return show('empty-stool', [by ?? others[0] ?? caused(f, s, 'person.died')?.who[0]], { marks: caused(f, s, 'person.died') ? ['dead'] : [], about: { post: f.data.post } });
    // Whoever else stands in these was only there.
    case 'left-service': case 'broke-down': return show('empty-stool', [by ?? who[0]]);
    case 'seat.moved': return show('moved-seat', [others[0], by]);
    case 'quarrel': return show('quarrel', [by, ...others], { marks: f.because?.[0].kind === 'load' ? ['tired'] : [], about: over(f, s) });
    case 'judged': { const is = [...(act?.want ?? []), ...(act?.give ?? [])].find((g) => g.who === to[0]); return to[0] ? show('judgement', [by, to[0]], { about: is ? { goal: { is, by, to } } : {} }) : null; }
    case 'ruler.named': return show('council', [others[0] ?? by], { about: { other: f.data.after }, marks: f.data.after ? ['after'] : [] });
    // ---- births, deaths, bodies
    case 'person.married': return show('marriage', uniq([by, ...who].filter((p) => p !== null)).slice(0, 2));
    case 'person.fostered': return show('fostering', [others[0], by ?? who[1]]);
    case 'person.born': { const born = who.find((p) => s.slices.court.people[p]?.born === f.at); return show('birth', [uniq([by, ...who]).find((p) => p && p !== born), born]); }
    case 'person.died': { const dead = who[0], { of } = as as typeof f.data; return dead ? show(of === 'battle' ? 'the-dead' : 'burial', [dead, near(dead, f, s)], { marks: [of] }) : null; }
    case 'person.taken': return seen(f, s, 'captive', [who[0], headOf(f.data.by, s)], { about: { other: f.data.by } });
    case 'starved': return show('starving', who.slice(0, 2), counted((as as typeof f.data).households));
    // ---- work, the sky
    case 'work.done': return show(({ bridge: 'crossing', bank: 'digging', canal: 'digging', road: 'mending' } as Record<string, string>)[f.data.what] ?? 'building', [by], { marks: [f.data.what], about: { work: f.data.what } });
    case 'order.done': {
      const shows = ({ feed: 'gift', count: 'counting', collect: 'counting', 'find-out': 'counting', build: 'mending', cross: 'crossing', spend: 'feast' } as Record<string, string>)[f.data.aim];
      const sent = act?.say?.means.stock.grain ?? 0, host = holderOf(act?.at ?? f.where, s);
      return shows ? seen(f, s, shows, [by, ...(shows === 'gift' ? [host] : shows === 'counting' ? [orderer(f, s)] : [])], { marks: [f.data.aim], ...(shows === 'gift' && { ...counted(sent), about: { goods: { what: 'grain', n: sent } } }) }) : null;
    }
    case 'tenth.paid': {
      const { sacks, due, to: whose } = as as typeof f.data, cast = [by ?? holderOf(f.where, s), headOf(whose, s)];
      return due < 1 ? null : sacks >= due ? seen(f, s, 'counting', cast, counted(sacks)) : 4 * sacks < 3 * due ? show('short-measure', cast, { n: due, m: sacks, marks: sacks === 0 ? ['none'] : [] }) : null;
    }
    case 'omen': return show('omen', [by ?? others[0]]);
    case 'sky.flood': case 'stone.old-dam': case 'sky.frost': case 'sky.bad-harvest': case 'sky.good-harvest':
      return show(({ 'sky.frost': 'snow', 'sky.bad-harvest': 'drought', 'sky.good-harvest': 'harvest' } as Record<string, string>)[f.kind] ?? 'flood', [holderOf(f.where, s)]);
    // ---- war
    case 'war.called': { const about = { other: against(f, s), ...target(act) }; return act?.venue === 'letter' ? show('letter', [by, to[0] ?? others[0]], { about }) : seen(f, s, 'setting-out', [by, to[0] ?? others[0]], { about }); }
    case 'mustered': return show('muster', [by, others[0]], { about: { other: against(caused(f, s, 'war.called'), s) } });
    case 'war.over': { const about = { other: against(caused(f, s, 'war.called'), s) }; return f.data.how === 'aim-met' ? show('feast', [by ?? who[0], others[0]], { about }) : f.data.how === 'treaty' ? show('treaty', [by, ...others]) : show('turning-back', [by ?? who[0]], { marks: [f.data.how], about }); }
    case 'field.refused': case 'field.none': return show('turning-back', [by ?? who[0]]);
    case 'field.won': return { ...seen(f, s, 'line', [by ?? headOf(f.data.of, s), beaten(f, s) ?? headOf(f.data.over, s)], { ...counted((as as typeof f.data).lost), about: { men: (as as typeof f.data).men } }), named: [by ?? headOf(f.data.of, s), headOf(f.data.over, s)] };
    case 'field.lost': {
      const went = caused(f, s, 'nerve.lost'), standard = went?.kind === 'nerve.lost' && went.data.why === 'standard-went';
      return show(standard ? 'standard-leaving' : 'rout', [by ?? headOf(f.data.of, s), ...others], { ...counted((as as typeof f.data).lost), about: { other: f.data.to, men: (as as typeof f.data).men } });
    }
    case 'raid.done': return seen(f, s, 'raid', [by ?? headOf(f.data.of, s), holderOf(f.where, s)], counted((as as typeof f.data).took.grain ?? 0));
    case 'place.burned': return show('burning-town', [by], counted((as as typeof f.data).households));
    case 'fire': return show('burning-town', []);
    default: return ofBody(f, by, who);
  }
}
/** Whoever a war is against: the power that was named, or whoever the place in question belongs to. */
function against(f: Fact | undefined, s: S): PowerId | null {
  const about = f?.act?.say?.about ?? f?.act?.about, mine = f?.by ? powerOf(f.by, s) : null;
  const of = about?.startsWith('w:') ? about as PowerId : about?.startsWith('l:') ? s.slices.land.places[about as PlaceId]?.answersTo ?? null : null;
  return of === mine ? null : of;
}
/** The place they march for. */
const target = (act: Act | null): Pick<About, 'goes'> => { const at = act?.say?.aim === 'take' ? act.say.about ?? act.about : null; return at?.startsWith('l:') ? { goes: at as PlaceId } : {}; };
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
  const [one, two] = [0, 1].map((i) => d.cast[i] ?? d.named?.[i]);
  d.marks.push(seasonOf(f.at), ...(isNight(f.at) ? ['night'] : []), ...(one === leader ? ['you'] : []), ...(two === leader ? ['yours'] : []));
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
