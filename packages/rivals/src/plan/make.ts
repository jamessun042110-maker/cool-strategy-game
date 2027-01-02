/** The thirteen things a ruler can plan, and what each takes. Whether a plan is worth it is asked elsewhere: here it only has to be possible, as this ruler sees things. */
import type { Aim, BandId, Goal, Int, Person, PersonId, PlaceId, PowerId, Ref, Sentence, Stock } from '@holds/contracts';
import { base, byId, DAY, goal, MONTH, sentence, YEAR, type C } from '../half.ts';
import { grip, might, RIDE, tryOf, type Idea, type Known } from './know.ts';
import { busy, thin, toAutumn, toGreen } from './year.ts';

export const KINDS = ['take', 'raid', 'shut', 'win', 'open', 'marry', 'shelter', 'need', 'league', 'peace', 'mend', 'holder', 'wait'] as const;
export type Kind = (typeof KINDS)[number];
export interface Plan {
  kind: Kind;
  at: PlaceId;
  say: Sentence;
  carrier: PersonId;
  /** The least number of days from now until the blow, and on the way after it. */
  ready: Int;
  days: Int;
  /** How many of the days before it only pass until the season has come. Everybody else waits for it too, so they cost nothing. */
  idle: Int;
  /** Men it is done with. With `call` they first have to be called. */
  men: Int;
  call: boolean;
  /** Men whom others have promised to bring. */
  others: Int;
  /** What it costs beside: silver, and hands that will be missing at home, for each month in which every hand is needed there. */
  silver: Int;
  hands: Int;
  /** How often in a hundred it comes off, once nobody stands in the way with more men. */
  odds: Int;
  /** What comes true with it, beside a place that changes hands, and whom else it touches. */
  brings: Goal[];
  hits: PlaceId[];
  /** The news it rests on, the newest first. */
  rests: Idea['rests'];
  /** In eighths of a point. At first the quick score, and after trying it forward the full one. */
  points: Int;
}

/** What it would take to storm a place, as this ruler reckons, and who stands on the wall. */
export const onWall = (c: C, i: Pick<Idea, 'households'>, men: Int): Int => men + Math.floor((i.households * c.tune('rivals.onWall')) / 100);
export const toStorm = (c: C, i: Pick<Idea, 'households' | 'wall'>, men: Int): Int =>
  Math.floor((onWall(c, i, men) * c.tune(i.wall === 2 ? 'rivals.storm.stone' : i.wall === 1 ? 'rivals.storm.bank' : 'rivals.storm.open')) / 100) + 1;
/** A raid only has to reach the store. They reckon with half of those whom a storm would meet, except where nobody stands at the gate: that is over before anybody has come from the fields. */
export const toRaid = (c: C, i: Pick<Idea, 'households' | 'wall'>, men: Int, bare: boolean): Int => (bare && men === 0 ? 1 : Math.floor(toStorm(c, i, men) / 2) + 1);
/** Another ruler's seat, four days' ride away or less. */
export const isNext = (k: Known, i: Idea, c: C): boolean =>
  i.whose !== null && i.whose !== k.power.id && k.at(i.id) === i.whose && i.days !== null && i.days <= RIDE && (c.ask.land.travel(k.power.seat, i.id, 'rider', k.now, c.s)?.minutes ?? Infinity) <= 4 * DAY;
/** Such a seat with nobody at the gate. There is a chest in it, so somebody will come. */
export const isBare = (k: Known, i: Idea, c: C): boolean => i.counted && i.men === 0 && isNext(k, i, c);
/** Bands of their own that stand at the seat, the men in them, and men of their friends beside them. With an enemy at the gate who is not much weaker, nobody can be spared. */
export function atHome(k: Known): { bands: BandId[]; men: Int; beside: Int } {
  const others = k.v.bands.filter((b) => b.whose !== k.power.id && !k.friends.has(b.whose) && base(b.at.value) === k.power.seat && b.at.asOf > k.now - DAY).reduce((n, b) => n + b.men.value, 0);
  const here = k.troops.filter((t) => t.whose === k.power.id && t.at === k.power.seat && t.id.startsWith('b:') && k.v.bands.some((b) => b.id === t.id)).sort(byId);
  const men = here.reduce((n, t) => n + t.men, 0);
  const beside = k.troops.reduce((n, t) => n + (t.whose !== null && t.whose !== k.power.id && t.at === k.power.seat && k.friends.has(t.whose) ? t.men : 0), 0);
  return 2 * others >= men ? { bands: [], men: 0, beside: 0 } : { bands: here.map((t) => t.id as BandId), men, beside };
}
/** Who of those at home would carry it: whoever has the post for it, or else the first who is there. A war needs a captain. */
export function carrierOf(say: Sentence, k: Known, c: C): PersonId | null {
  const { posts } = c.s.slices.court, near = (p: PersonId): boolean => k.here.includes(p) && !say.means.people.includes(p) && p !== say.about;
  if (say.means.bands.length > 0 || ['take', 'raid', 'burn'].includes(say.aim)) return say.means.bands.map((id) => c.s.slices.war.bands[id]).find((b) => b && b.captain !== k.head && near(b.captain))?.captain ?? null;
  const table = k.power.council.filter(near), can = Object.values(posts).filter((p) => p.of === k.power.id && p.who && table.includes(p.who)).sort(byId);
  // For what is nobody's job they ask whoever speaks for them abroad, or else the last at the table.
  const does = (aim: Aim): PersonId | null => can.find((p) => c.content.posts.find((x) => x.id === p.job)?.aims.includes(aim))?.who ?? null;
  return does(say.aim) ?? (['marry', 'bring', 'win-over'].includes(say.aim) ? (does('win-over') ?? table[0]) : null) ?? table.at(-1) ?? null;
}
/** Whether they have tried just this lately. Nobody asks the same again as long as the answer is still in the air. */
const tried = (k: Known, aim: Sentence['aim'], about: Ref, days: Int): boolean => (k.tried.get(tryOf(aim, about)) ?? -9 * YEAR) > k.now - days * DAY;

/** As many days' march are possible with weak horses too. */
const NEAR = 2;

type Draft = Pick<Plan, 'say'> & Partial<Plan>;
interface At {
  i: Idea; k: Known; c: C; mine: boolean; loose: Int; hungry: boolean; guard: ReturnType<typeof atHome>;
  has(s: Stock): Int;
  /** How often somebody there says yes who hangs loose, or who does not. */
  yes: Int;
}
const about = (aim: Sentence['aim'], i: Idea, what: Ref = i.id, means: Partial<Sentence['means']> = {}): Sentence =>
  sentence({ aim, about: what, at: i.id, means: { stock: {}, bands: [], people: [], ...means }, tellMe: 'when-done' });

const MAKE: Record<Kind, (x: At) => (Draft | null)[]> = {
  /** By storm if there are men enough. If they are only as many as stand inside, it takes a season and hunger. For that a member of a league counts on the others too, and whoever commands it calls them first.
   * They go now, when the grass is green, or in autumn, whichever costs least. On thin horses one rider in three does not arrive far from home, and whoever is called up in summer is missing at home. */
  take({ i, k, c, mine, guard }) {
    if (mine || k.friends.has(i.whose) || guard.men === 0) return [];
    const need = toStorm(c, i, i.men), least = onWall(c, i, i.men) + 1, others = k.word.find((x) => x.at === i.id)?.men ?? 0, say = about('take', i, i.id, { bands: guard.bands }), notice = c.tune('rivals.notice');
    const led = k.leads(i.id).length > 0, there = guard.men + (led ? guard.beside : 0), more = k.called ? 0 : k.levy, calls = !k.called && (more > 0 || led);
    const could = [notice, toGreen(k.now), toAutumn(k.now)].filter((d, n) => n === 0 || d > notice).flatMap((wait): (Draft & Pick<Plan, 'ready' | 'idle'>)[] => {
      const from = k.now + wait * DAY, come = (men: Int): Int => (i.days! > NEAR && thin(from) ? Math.floor((2 * men) / 3) : men), ready = wait + (calls ? 10 : 0);
      if (come(there) >= need) return [{ say, men: come(there), ready: wait, idle: wait - notice }];
      const men = come(there + more), called = { men, others: k.called && led ? 0 : others, call: calls, ready, idle: wait - notice }, missed = (days: Int): Int => Math.floor((more * busy(from, days)) / 30);
      if (men >= need || (led && calls && men + others >= need)) return [{ ...called, say, hands: missed(i.days! + 40) }];
      return men + others >= least && i.whose !== null ? [{ ...called, say: { ...say, by: k.now + (wait + 100 + i.days!) * DAY }, days: i.days! + 80, odds: 70, hands: missed(i.days! + 100) }] : [];
    });
    const costs = (p: Draft & Pick<Plan, 'ready' | 'idle'>): Int => 10 * (p.ready - p.idle + (p.days ?? i.days!)) + 3 * (p.hands ?? 0);
    return could.sort((a, b) => costs(a) - costs(b) || a.ready - b.ready).slice(0, 1);
  },
  /** For the store. Whoever has hurt them first may see a small place burn, as a warning. In spring only what is near can be reached. */
  raid({ i, k, c, mine, guard }) {
    const bare = isBare(k, i, c);
    if (mine || i.whose === null || k.friends.has(i.whose) || (i.days! > (thin(k.now) ? NEAR : 4) && !bare) || guard.men < toRaid(c, i, i.men, bare) || tried(k, 'raid', i.id, 180) || tried(k, 'burn', i.id, 180)) return [];
    const wrong = k.wrongs.get(i.whose), say = about('raid', i, i.id, { bands: guard.bands }), head = k.heads.get(i.whose), pays = head ? [goal('pays', head, k.head)] : [], chest = bare ? c.tune('rivals.chest') : 0, x = { men: guard.men, silver: -chest, brings: [...pays, ...loot(k, Math.max(guard.men, chest))] };
    return [{ ...x, say }, wrong && i.households <= 200 ? { ...x, say: { ...say, aim: 'burn' }, brings: [...pays, goal('loses', i.id, 's:grain')], rests: [...wrong.rests, ...i.rests].slice(0, 4) } : null];
  },
  shut({ i, k, mine, guard }) {
    const hits = mine && guard.men > 0 && !tried(k, 'hold', i.id, 360) ? k.through(i.id) : [];
    return hits.length >= 2 ? [{ say: about('hold', i, i.id, { bands: guard.bands }), men: guard.men, hits, brings: [goal('gets', k.head, 's:silver')] }] : [];
  },
  /** Whoever answers in full does not come over for an oath. Of a ruler's own places those are asked that waver. */
  win({ i, k, c, loose, mine, hungry, has, yes }) {
    const alone = i.whose !== null && k.seats.get(i.whose) === i.id && k.places.every((x) => x.whose !== i.whose || x === i);
    if (i.id === k.power.seat || (!i.holder && !i.voice) || (loose > 1 && !alone) || (mine && (alone || hungry)) || (!mine && k.friends.has(i.whose)) || tried(k, 'win-over', i.id, 360)) return [];
    const gift = Math.floor(i.households / 8) + 1, stock: Sentence['means']['stock'] = hungry && has('grain') > 8 * gift ? { grain: 4 * gift } : has('silver') > 3 * gift ? { silver: gift } : {};
    // Whoever rules one place alone gives it up only to somebody far stronger.
    const small = alone && might(k.power.id, k.places, c) < 3 * might(i.whose!, k.places, c), gives = Object.keys(stock).length > 0 ? c.tune('rivals.odds.gift') : 0;
    return [{ say: about('win-over', i, i.id, { stock }), silver: stock.silver ?? 0, odds: small ? 5 : (alone ? c.tune('rivals.odds.loose') : yes) + gives }];
  },
  /** Somebody inside who would rather have another ruler, and enough men a day off to hold it afterwards. */
  open({ i, k, mine, loose, guard, yes }) {
    const who = i.voice && i.voice !== i.holder ? i.voice : i.holder;
    if (mine || !who || i.whose === null || loose > 1 || k.friends.has(i.whose) || i.days! > 5 || 8 * guard.men < i.households || tried(k, 'open', i.id, 360)) return [];
    return [{ say: about('open', i), men: guard.men, silver: 20, odds: yes }];
  },
  marry({ i, k, c }) {
    const pair = couple(i, k, c);
    if (!pair || tried(k, 'marry', pair[1], 360)) return [];
    // One wedding a year is as much as a house can bear, unless they have set their heart on this one.
    const feast = [...k.tried].some(([x, at]) => x.startsWith('marry ') && at > k.now - YEAR);
    if (feast && ![k.card?.want, k.card?.settlesFor].some((g) => g?.that === 'marries' && g.who === pair[0])) return [];
    return [{ say: about('marry', i, pair[1], { people: pair[0] === k.head ? [] : [pair[0]] }), brings: [goal('marries', pair[0], pair[1]), goal('marries', pair[1], pair[0])], silver: 30, odds: c.tune('rivals.odds.treaty') }];
  },
  /** Whoever lost this place still has people there who speak their name. */
  shelter({ i, k, c, mine }) {
    const lost = mine || i.whose === null || k.friends.has(i.whose) ? undefined : k.lost.get(i.id);
    if (!lost) return [];
    // Only whoever is at home sees who sits at their table.
    const at = c.s.slices.time.bodies[lost.who]?.at, here = k.home && typeof at === 'string' && base(at) === k.power.seat, hits = [...k.lost].filter(([at, x]) => x.who === lost.who && k.of(at)?.whose === i.whose).map(([at]) => at);
    return hits[0] === i.id && !tried(k, here ? 'guard' : 'bring', lost.who, here ? 1080 : 360) ? [{ say: sentence({ aim: here ? 'guard' : 'bring', about: lost.who, at: here ? k.power.seat : lost.home, tellMe: 'when-done' }), hits, rests: [lost.fact, ...i.rests].slice(0, 4), silver: 20 }] : [];
  },
  need({ i, k, mine, loose, hungry, guard, has, yes }) {
    const grain = Math.min(Math.floor(has('grain') / 4), i.households), raided = i.raided !== null && i.raided.at > k.now - YEAR;
    if (i.id === k.power.seat) return [];
    const wish = mine && [k.card?.want, k.card?.settlesFor].some((g) => g?.that === 'gets' && !g.not && g.who === i.id && g.what === 's:grain');
    return [
      (hungry && grain >= Math.floor(i.households / 2) && !tried(k, 'feed', i.id, 60)) || (wish && grain > 0 && !tried(k, 'feed', i.id, 180)) ? { say: about('feed', i, i.id, { stock: { grain } }), ready: 2, silver: Math.floor(grain / 4), odds: yes, brings: mine ? [{ ...goal('gets', i.id, 's:grain'), n: grain }] : [] } : null,
      raided && (mine || i.whose === null || loose <= 0) && guard.men > 0 && !tried(k, 'guard', i.id, 180) ? { say: about('guard', i, i.id, { bands: guard.bands }), men: guard.men, odds: yes } : null,
    ];
  },
  /** Against somebody whom they fear, or who has what they want and is too strong for them alone. */
  league({ i, k, c, guard }) {
    const foe = k.at(i.id);
    if (!foe || foe === k.power.id || k.friends.has(foe) || k.leagued || tried(k, 'bring', foe, 240)) return [];
    const wish = k.wished.find((at) => k.of(at)?.whose === foe) ?? null, prize = wish ? k.of(wish)! : null, fear = k.fears.get(foe);
    if (!fear && !prize) return [];
    const mine = guard.men + k.levy, others = k.others(foe), men = mine + Math.floor(others.men / 2);
    if (others.of.length === 0 || (!fear && (!prize || mine >= toStorm(c, prize, prize.men)))) return [];
    return [{ say: sentence({ aim: 'bring', about: foe, at: wish, by: k.now + 240 * DAY, tellMe: 'when-done' }), at: wish ?? i.id, men, odds: c.tune('rivals.odds.treaty'), rests: [...(fear ?? []), ...(prize?.rests ?? [])].slice(0, 4), silver: 20 }];
  },
  peace({ i, k, c }) {
    const foe = k.at(i.id), wrong = foe ? k.wrongs.get(foe) : undefined, fear = foe ? k.fears.get(foe) : undefined;
    if (!foe || foe === k.power.id || k.friends.has(foe) || (!wrong && !fear) || tried(k, 'send-word', foe, 240)) return [];
    return [{ say: sentence({ aim: 'send-word', about: foe, at: i.id, tellMe: 'when-done' }), rests: [...(wrong?.rests ?? []), ...(fear ?? [])].slice(0, 4), brings: [goal('holds', k.power.seat, null)], odds: c.tune('rivals.odds.treaty') }];
  },
  /** Walls, what is due from their own places, and their own people back under their roof. */
  mend({ i, k, c, mine, has }) {
    const seat = i.id === k.power.seat, wall: PlaceId = `${i.id}/${i.wall === 0 ? 'bank' : 'wall'}`, named = [k.card?.want, k.card?.settlesFor].some((g) => g?.what === `${i.id}/wall`);
    // Every place brings what custom says by itself. More is asked for only if the chest is empty or somebody has set their heart on it.
    const wish = [k.card?.want, k.card?.settlesFor].find((g) => g?.that === 'gets' && !g.not && (g.what === 's:grain' || g.what === 's:silver') && [k.head, k.power.seat].includes(g.who as never)), short = has('grain') < Math.floor(k.of(k.power.seat)!.households / 2) || wish;
    const silver = !!wish && wish.what === 's:silver', much = Math.floor(i.households / (silver ? 6 : 2)), lately = [...k.tried].some(([x, at]) => x.startsWith('collect ') && at > k.now - 180 * DAY);
    const away = [k.card?.want, k.card?.settlesFor].flatMap((g) => (g && (g.that === 'returns' || g.that === 'comes') && g.who.startsWith('p:') ? [g] : [])).find((g) => homeOf(g.who as PersonId, k, c) === i.id && base((g.what ?? k.power.seat) as PlaceId) !== i.id);
    return [
      mine && i.wall < 2 && (seat || named) && !tried(k, 'build', wall, 360) && !tried(k, 'build', i.id, 360) && (i.wall === 0 || has('silver') > 500) ? { say: about('build', i, wall), ready: 2, days: i.days! + 60, silver: i.wall === 0 ? 0 : 400, brings: [goal('gets', k.head, `${i.id}/wall`)] } : null,
      mine && !seat && short && !lately && !tried(k, 'collect', i.id, 360) ? { say: about('collect', i, i.id, { stock: silver ? { silver: much } : { grain: much } }), ready: 2, brings: loot(k, much, [silver ? 's:silver' : 's:grain']) } : null,
      away && !tried(k, 'bring', away.who, 360) ? { say: about('bring', i, away.who), ready: 2, brings: [away] } : null,
    ];
  },
  /** Somebody of their own in place of a holder who has said no twice, or whom the place itself does not want. */
  holder({ i, k, mine, loose }) {
    if (!mine || i.id === k.power.seat || !i.holder || tried(k, 'govern', i.id, 360) || !((k.refused.get(i.holder) ?? 0) >= 2 || (loose <= 0 && i.voice !== null && i.voice !== i.holder))) return [];
    const who = k.power.council.filter((p) => k.here.includes(p)).at(-1);
    return who ? [{ say: about('govern', i), carrier: who, odds: 60 }] : [];
  },
  wait: ({ i, mine }) => (mine ? [] : [{ say: about('find-out', i), ready: 0 }]),
};
/** What a raid or a cart brings home. */
const loot = (k: Known, n: Int, what: Ref[] = ['s:grain', 's:silver']): Goal[] => what.flatMap((x) => [k.power.seat, k.head].map((who) => ({ ...goal('gets', who, x), n })));

/** What begins with a letter to somebody who has to say yes. */
export const LETTER: Partial<Record<Kind, Sentence['aim']>> = { open: 'open', league: 'guard', peace: 'guard' };

/** All plans of one kind about one place, as far as somebody at home could carry them. */
export function plans(kind: Kind, i: Idea, k: Known, c: C): Plan[] {
  if (i.days === null || (LETTER[kind] && !k.says('offer', LETTER[kind]))) return [];
  const mine = i.whose === k.power.id, loose = grip(k, i, c), x: At = { i, k, c, mine, loose, yes: c.tune(loose <= 0 ? 'rivals.odds.loose' : 'rivals.odds.firm'), hungry: i.short !== null && i.short > k.now - 8 * MONTH, guard: atHome(k), has: (s) => k.v.stocks[s]?.value ?? 0 };
  // What has come to nothing before is less likely to come off now.
  const wiser = (p: Plan): Plan => ({ ...p, odds: Math.floor(p.odds / (1 + (k.often.get(tryOf(p.say.aim, p.say.about)) ?? 0))) });
  return MAKE[kind](x).flatMap((d) => {
    const carrier = d && (d.carrier ?? carrierOf(d.say, k, c));
    return carrier && (LETTER[kind] || k.says('order', d.say.aim)) ? [wiser({ kind, at: i.id, ready: c.tune('rivals.notice'), days: i.days!, idle: 0, men: 0, others: 0, call: false, silver: 0, hands: 0, odds: 100, brings: [], hits: [], rests: i.rests, points: 0, ...d, carrier })] : [];
  });
}
/** Those plans are about a whole power, so they are looked for at its seat. */
export const ABROAD: ReadonlySet<Kind> = new Set<Kind>(['league', 'peace']);
export const same = (a: Pick<Plan, 'kind' | 'say'>, b: Pick<Plan, 'kind' | 'say'>): boolean => a.kind === b.kind && a.say.aim === b.say.aim && a.say.about === b.say.about;

// ------------------------------------------------------------------ houses

const homeOf = (who: PersonId, k: Known, c: C): PlaceId | null => { const p = c.s.slices.court.people[who]; return p && !k.dead(who) ? base(p.home) : null; };
const free = (p: Person | undefined, k: Known, now = k.now): p is Person => !!p && !k.dead(p.id) && p.born <= now - 18 * YEAR && p.born > now - 45 * YEAR && !p.kin.some((x) => x.as === 'spouse');
/** Who of theirs could marry whom of that house. Who is whose kin is known to everybody. What somebody has on their card goes first. */
function couple(i: Idea, k: Known, c: C): [PersonId, PersonId] | null {
  const { people } = c.s.slices.court, { seat } = k.power, abroad = (g: Goal): PlaceId | null | undefined => { const homes = [g.who, g.what].map((p) => homeOf(p as PersonId, k, c)); return homes.find((x) => x !== seat) ?? homes[0]; };
  const wish = [k.card?.want, k.card?.settlesFor].find((g) => g?.that === 'marries' && g.what?.startsWith('p:') && abroad(g) === i.id);
  if (wish) { const [a, b] = [wish.who as PersonId, wish.what as PersonId]; return free(people[a], k) && free(people[b], k) ? [a, b] : null; }
  const head = i.holder ?? i.voice;
  if (!head || head === k.head || i.id === k.power.seat) return null;
  const house = (who: PersonId): Person[] => [people[who], ...(people[who]?.kin ?? []).filter((x) => x.as !== 'spouse').map((x) => people[x.who])].filter((p) => free(p, k)).sort(byId);
  for (const a of house(k.head)) for (const b of house(head)) if (a.sex !== b.sex && Math.abs(a.born - b.born) < 12 * YEAR && !a.kin.some((x) => x.who === b.id)) return [a.id, b.id];
  return null;
}
