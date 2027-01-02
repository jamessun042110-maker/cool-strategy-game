/**
 * Words for whatever a caption may name: who somebody is, how many sacks, what was promised, what it was about. The words stand in
 * content/lines/captions/words.json. Whoever knows nothing of this world must be able to tell from the caption alone who did what.
 */
import type { FactId, Fact, Goal, Int, LineKey, PersonId, PlaceId, PostId, PowerId, Ref, Stock } from '@holds/contracts';
import { base, headOf, homeOf, leaderOf, powerOf, seasonOf, type S } from './look.ts';
import type { Deed } from './deeds.ts';

/** Longer than this a number is hard to read, and it is written in figures. */
const SPELLED = 12;
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** In words. What nobody would count on a cloth is left out, and nothing is ever rounded. */
export function spelled(n: Int): string | null {
  if (n < 1 || n > 9999) return null;
  if (n < 20) return ONES[n]!;
  if (n < 100) return [TENS[Math.floor(n / 10)]!, ...(n % 10 ? [ONES[n % 10]!] : [])].join('-');
  const [size, unit] = n >= 1000 ? [1000, 'thousand'] : [100, 'hundred'], rest = n % size;
  return [spelled(Math.floor(n / size))!, unit, ...(rest ? [...(rest < 100 ? ['and'] : []), spelled(rest)!] : [])].join(' ');
}
const count = (n: Int): string | null => { const words = spelled(n); return words && words.length <= SPELLED ? words : n > 0 ? String(n) : null; };

/** `full` says who it is as well, for somebody the cloth has not named often yet. `short` does so without the place, for a word that hangs on to the name. */
export interface Called { bare: string; short: string; full: string }
export interface Say {
  name(ref: Ref, s: S): string | null;
  person(who: PersonId, s: S, away: boolean): Called | null;
  ruler(of: PowerId | PersonId, s: S, away: boolean): Called | null;
  /** Everything but the people: goods, a promise, a post, what it was about. */
  things(d: Deed, f: Fact, s: S, away: boolean): Record<string, string>;
}

export function saying(words: ReadonlyMap<LineKey, string>): Say {
  const say = (key: LineKey, slots: Record<string, string | null | undefined> = {}): string | null => {
    const text = words.get(`hem.${key}`), all = text?.replace(/\{(\w+)\}/g, (gap, slot: string) => slots[slot] ?? gap);
    return all && !all.includes('{') ? all : null;
  };
  /** A name is a key with words, or in a world made by hand the name itself. */
  const called = (key: LineKey): string => words.get(key) ?? key.slice(key.lastIndexOf('.') + 1).replace(/-/g, ' ');
  function name(ref: Ref, s: S): string | null {
    const { court, land, rivals } = s.slices, id = ref as never;
    const key = ref.startsWith('p:') ? (court.people[id] as { name: LineKey } | undefined)?.name : ref.startsWith('l:') ? (land.places[id] as { name: LineKey } | undefined)?.name : (rivals.powers[id] as { name: LineKey } | undefined)?.name;
    return key ? called(key) : null;
  }
  const jobOf = (post: PostId): string => post.slice(2).split('@')[0]!;
  /** What they do, as long as they do it, and for the dead what they did last. */
  function job(who: PersonId, s: S): string | null {
    const held = Object.values(s.slices.court.posts).find((p) => p.who === who && !/^(?:seat|warden)/.test(p.job))?.job;
    if (held || s.slices.court.people[who]?.dead === null) return held ? say(`job.${held}`) : null;
    const last = [...(s.about[who] ?? [])].reverse().map((id) => s.facts[id]).find((f) => f?.kind === 'post.empty' && f.who.includes(who));
    return last?.kind === 'post.empty' ? say(`job.${jobOf(last.data.post)}`) : null;
  }
  function person(who: PersonId, s: S, away: boolean): Called | null {
    const leader = leaderOf(s), p = s.slices.court.people[who], bare = name(who, s);
    if (who === leader) {
      const office = words.get('caption.leader'), at = name(homeOf(leader, s) ?? 'l:nowhere', s);
      return office ? { bare: office, short: office, full: (away && at && say('who.of', { who: office, at })) || office } : null;
    }
    if (!p || !bare) return null;
    const power = powerOf(who, s), holds = Object.values(s.slices.land.places).find((x) => x.holder === who), home = homeOf(who, s), kin = s.slices.court.people[leader]?.kin.find((k) => k.who === who)?.as;
    const title = power ? say('who.ruler') : job(who, s) ?? (holds ? say('who.holder') : null) ?? (kin ? say(`who.${kin}.${p.sex}`) : null) ?? (s.slices.court.seats.includes(who) ? say('who.seat') : null);
    const at = name(power ?? holds?.id ?? home ?? 'l:nowhere', s), near = home === homeOf(leader, s) && !away && !power && !holds, short = title ? `${title} ${bare}` : bare;
    return { bare, short, full: near && title ? short : (at && say(title ? 'who.of' : 'who.from', { who: short, at })) || short };
  }
  /** A ruler, or if nobody rules there the land itself. */
  function ruler(of: PowerId | PersonId, s: S, away: boolean): Called | null {
    const who = of.startsWith('p:') ? of as PersonId : headOf(of as PowerId, s), land = name(of, s);
    return who ? person(who, s, away) : land ? { bare: land, short: land, full: land } : null;
  }

  const goods = (what: string, n: Int | undefined): string | null => (n === 1 ? say(`goods.${what}.one`) : n ? say(`goods.${what}`, { n: count(n) }) : null) ?? say(`goods.${what}.some`);
  /**
   * What somebody promised, as it stands behind "promised them". `one` says it from the promiser, `them` of whoever it was promised to, `other` of anybody else.
   * What there are no words for is left out, and the caption then speaks of a promise and no more.
   */
  function goal(g: Goal, whose: 'goal' | 'ruling', by: PersonId | null, to: readonly PersonId[], s: S, away: boolean): string | null {
    const { what, who } = g, at = what?.startsWith('l:') ? name(what, s) : null, of = (ref: Ref): string | null => (ref.startsWith('p:') ? person(ref as PersonId, s, away)?.bare ?? null : name(ref, s));
    const sort = !what ? 'none' : what.startsWith('s:') ? 'goods' : what.startsWith('l:') ? 'place' : what.startsWith('j:seat') ? 'seat' : what.startsWith('j:') ? 'job' : what.startsWith('p:') ? 'person' : what.startsWith('w:') ? 'power' : 'else';
    const side = who === by ? 'one' : to.includes(who as PersonId) ? 'them' : 'other';
    const key = [whose, g.that, sort, ...(whose === 'goal' ? [side] : []), ...(g.not ? ['not'] : [])].join('.');
    return say(key, { who: of(who), at, other: what ? of(what) : null, goods: sort === 'goods' ? goods(what!.slice(2), g.n) : null, job: sort === 'job' ? say(`job.${jobOf(what as PostId)}`) : null });
  }
  /** What it was about. Only if the leader has heard of that as well, or the cloth would tell them. */
  function news(id: FactId, s: S, away: boolean): string | null {
    const f = s.facts[id], leader = leaderOf(s);
    if (!f || away || !(f.by === leader || f.seenBy.includes(leader) || (s.slices.court.heard[leader] ?? []).some((h) => h.fact === id))) return null;
    const who = f.who[0] ?? f.by, by = f.by && person(f.by, s, away)?.bare;
    return say(`news.${f.kind}`, { who: who && person(who, s, away)?.bare, by, place: f.where && name(base(f.where), s) });
  }

  return {
    name, person, ruler,
    things(d, f, s, away) {
      const x = d.about ?? {}, where = (at: PlaceId | null | undefined): string | null => (at ? name(base(at), s) : null), [men, foes] = x.men ?? [0, 0];
      const all: Record<string, string | null | undefined> = {
        place: where(f.where), goes: where(x.goes), season: say(`season.${seasonOf(f.at)}`), n: d.n !== undefined && d.n > 1 ? count(d.n) : null, m: d.m ? count(d.m) : null,
        goods: x.goods && goods(x.goods.what, x.goods.n || undefined), promise: x.goal && goal(x.goal.is, 'goal', x.goal.by, x.goal.to, s, away), ruling: x.goal && goal(x.goal.is, 'ruling', x.goal.by, x.goal.to, s, away),
        job: x.post && say(`job.${jobOf(x.post)}`), work: x.work && say(`work.${x.work}`), men: men > 1 && foes > 1 ? count(men) : null, foes: men > 1 && foes > 1 ? count(foes) : null, news: x.news && news(x.news, s, away),
      };
      return Object.fromEntries(Object.entries(all).filter((e): e is [string, string] => !!e[1]));
    },
  };
}
export type { Stock };
