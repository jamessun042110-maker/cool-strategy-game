import type { FactId, Int, Minute, PersonId, PlaceId } from '@holds/contracts';
import { craftsOf, tentsOf } from './crafts.ts';
import { guestsOf, quartersOf, totalOf, worth } from './herds.ts';
import { div, sum, up } from './numbers.ts';
import type { Camp, City, CityContent, Craft, CraftId, Good, Month, Quarter, QuarterId, Step, Why } from './types.ts';

/*
 * What somebody can see, hear or smell who walks into a place. Every sign is worked out from what the state holds, so whoever looks closely learns something
 * true. Nothing is rolled here, nothing is stored, and no sign is made up because a picture would look empty. The sentences stand in content, under the id.
 */
export interface Sign {
  /** 'sign.smiths.cold-fire' */
  id: string;
  /** Whose sign it is. From the tents of a quarter one also notices what nobody can miss in the crafts that work beside them. */
  of: QuarterId | CraftId | PlaceId;
  /** How hard it is to miss. */
  strength: 1 | 2 | 3;
  /** The plain truth behind it: 'truth.iron-gone'. What begins with 'truth.well.' is nobody's trouble. */
  means: string;
  /** Numbers and names for the words. `until` is the month, 1 is March, in which the year itself puts it right. */
  slots: Record<string, Int | string>;
  /** The newest facts that explain it. */
  why: FactId[];
  /** Who there can explain it. */
  tells: PersonId | null;
  /** Who there sees it differently. */
  against: PersonId | null;
}
const MONTH = 43200;

/** What every craft can show, and the truth behind it. */
const SKILL = {
  'no-master': 'master-dead', 'tries-alone': 'learns-alone', 'new-master': 'master-new', masterpiece: 'learner-ready', learner: 'well.learning', 'old-hands': 'no-learner',
  'empty-bench': 'craftsmen-away', enough: 'well.enough-made', busy: 'well.runs',
} as const;
/** What holds a craft back, and how it looks there. A good with `!` is gone, without it is short. Hands and masters are missing at one step. */
const LACK: Record<string, Record<string, string>> = {
  felt: { 'wool!': 'idle-sticks', wool: 'thin-mats', 'sinew!': 'pinned-covers', sinew: 'long-stitches', 'beat:hands': 'wool-waits', 'roll:hands': 'short-row', 'sew:hands': 'few-needles', 'roll:masters': 'uneven-rolls', 'sew:masters': 'one-cutter' },
  arrows: { 'iron!': 'bone-heads', iron: 'counted-heads', 'charcoal!': 'cold-tongs', charcoal: 'shared-fire', 'wood!': 'empty-rack', wood: 'crooked-shafts', 'sinew!': 'loose-feathers', sinew: 'short-thread', 'heads:hands': 'heads-alone', 'heads:masters': 'one-hammer' },
  bows: { 'horn!': 'empty-horn-basket', horn: 'narrow-strips', 'wood!': 'no-birch', wood: 'last-birch', 'sinew!': 'clean-glue-pot', sinew: 'thin-layers', 'horn:hands': 'uncut-horn', 'glue:hands': 'cooling-glue', 'glue:masters': 'glue-queue', 'string:hands': 'unstrung-row', 'string:masters': 'one-stringer' },
  smiths: { 'iron!': 'cold-fire', iron: 'one-fire', 'charcoal!': 'swept-pit', charcoal: 'last-charcoal', 'wood!': 'no-smoke', wood: 'thin-smoke', 'charcoal:hands': 'lone-burner', 'forge:hands': 'hanging-hammer', 'forge:masters': 'waiting-helpers' },
  carts: { 'wood!': 'empty-yard', wood: 'last-trunks', 'gear!': 'no-pins', gear: 'old-pins', 'fell:hands': 'quiet-axes', 'wheels:hands': 'half-wheels', 'wheels:masters': 'wheel-queue' },
  armour: { 'hides!': 'empty-tubs', hides: 'half-tubs', 'sinew!': 'loose-plates', sinew: 'short-laces', 'tan:hands': 'unscraped-hides', 'lace:hands': 'half-coats', 'lace:masters': 'waiting-lacers' },
};
/** What only this craft can show. */
const OWN = {
  felt: { beating: 'well.felt-begun', rolling: 'well.felt-rolled', 'white-tents': 'well.felt-new', 'sticks-away': 'well.felt-over', 'wool-heaps': 'well.wool-came', 'empty-handed': 'felt-not-enough', 'families-wait': 'no-felt', patching: 'felt-old', 'torn-heap': 'felt-old', 'wool-sacks': 'wool-left' },
  arrows: { whittling: 'well.shafts-cut', 'headless-shafts': 'shafts-wait', 'thin-quivers': 'arrows-few', 'arrow-stacks': 'arrows-pile' },
  bows: { 'hanging-bows': 'well.bows-dry', 'wrapped-bows': 'bows-wait', 'cracked-bow': 'bows-break', 'glue-smell': 'well.bows-glued', 'shared-bow': 'bows-few' },
  smiths: { 'iron-heap': 'well.iron-came', 'small-heap': 'iron-few', 'counted-iron': 'iron-must-last', 'black-hill': 'well.charcoal-full', 'hill-smoke': 'well.charcoal-burns', 'now-and-then': 'little-made', 'done-by-noon': 'half-made', 'kettle-queue': 'gear-few' },
  carts: { felling: 'well.wood-felled', timber: 'well.wood-dries', axes: 'well.felling-soon', 'broken-carts': 'carts-worn', 'tied-loads': 'carts-few' },
  armour: { 'tan-smell': 'well.tanning', 'frozen-hides': 'tanning-waits', 'bare-laces': 'plates-gone', 'plates-heap': 'plates-wait', 'shared-coat': 'armour-few', 'coat-each': 'well.armour-all' },
} as const;
/** What every quarter can show. Each has pictures of its own for the same truth, because people live differently there. */
const QUARTER = {
  'empty-places': 'dying', 'killed-ewes': 'eats-mothers', 'thin-soup': 'hungry', 'meat-from-others': 'fed-by-others', 'milk-from-others': 'fed-by-others', 'full-racks': 'well.food', 'last-strips': 'food-low',
  'loaded-carts': 'will-leave', 'women-ride': 'riders-away', 'bare-poles': 'no-felt', 'grey-patches': 'felt-old', 'cut-ears': 'animals-lent', 'two-milkings': 'animals-lent', 'counted-from-afar': 'animals-lent-out', 'owner-counts': 'animals-lent-out',
  'pot-for-others': 'feeds-others', 'mares-for-others': 'feeds-others', 'deep-grass': 'good-grass', 'scraped-snow': 'poor-grass', 'pegged-skins': 'slaughter-done', 'crossed-ropes': 'grown', 'cold-hearths': 'shrunk',
  'outer-row': 'stage-none', 'own-ring': 'stage-quarter', 'own-judge': 'stage-rights', 'long-horse-line': 'animals-many', 'one-pen': 'animals-few', 'lambs-inside': 'well.lambs',
  'shared-helmet': 'armour-few', 'thin-quivers': 'arrows-few', 'saddled-horses': 'horses-ready',
} as const;
const CAMP = {
  'round-horses': 'well.animals-fat', ribs: 'animals-thin', 'trampled-ground': 'grass-full', 'tracks-out': 'grass-guests', 'empty-pens': 'herds-away', 'digging-horses': 'no-other-grass', 'frozen-sheep': 'animals-dying', 'bone-heap': 'many-died',
  'lamb-ropes': 'well.lambs', 'quiet-ewes': 'lambs-few', 'foal-ropes': 'well.milk', shearing: 'well.wool', 'hanging-meat': 'well.meat', 'trader-tents': 'well.traders', 'few-trader-tracks': 'iron-few', 'arrow-stacks': 'arrows-pile', 'rusty-iron': 'iron-left',
  'tied-loads': 'carts-few', 'one-kettle': 'gear-few', 'grey-patches': 'felt-old', 'bare-poles': 'no-felt', 'loaded-carts': 'will-leave', 'no-riders': 'riders-away', 'asking-children': 'hungry', 'at-your-door': 'quarrel-yours', 'at-the-officer': 'quarrel-theirs', 'quiet-morning': 'well.quiet',
} as const;
/** What one sees of a dispute at either side of it, before anybody speaks of it. */
const QUARREL: Record<string, readonly [string, string]> = {
  hunger: ['looks-at-herd', 'night-watch'], loan: ['notched-stick', 'red-threads'], grass: ['boys-on-ridge', 'muddy-scouts'],
  ground: ['stone-ring', 'cattle-between-tents'], iron: ['bed-on-chest', 'two-scales'], pupil: ['half-a-day', 'boy-between'],
};
const ofLack = (key: string): string => { const at = key.indexOf(':'); return at >= 0 ? `${key.slice(at + 1)}-missing` : key.endsWith('!') ? `${key.slice(0, -1)}-gone` : `${key}-short`; };
/** Every sign there can be, and the truth behind it. Whoever writes the sentences can check that none is missing. */
export const SIGNS: Readonly<Record<string, string>> = (() => {
  const all: Record<string, string> = {}, put = (kind: string, names: Readonly<Record<string, string>>): void => { for (const [name, truth] of Object.entries(names)) all[`sign.${kind}.${name}`] = `truth.${truth}`; };
  for (const [kind, lacks] of Object.entries(LACK)) { put(kind, Object.fromEntries(Object.entries(lacks).map(([key, name]) => [name, ofLack(key)]))); put(kind, OWN[kind as keyof typeof OWN]); put(kind, SKILL); }
  for (const kind of ['circle', 'guard', 'house', 'newcomers', 'smiths', 'widows']) put(kind, QUARTER);
  put('camp', CAMP);
  for (const [kind, names] of Object.entries(QUARREL)) put(kind, Object.fromEntries(names.map((n) => [n, `quarrel-${kind}`])));
  // Women make the felt, so nobody of that craft rides. Nobody feeds the ruler's house, and only it and the circle feed others. Only the young riders show
  // their helmets, quivers and saddled horses.
  delete all['sign.felt.empty-bench'];
  for (const kind of ['guard', 'newcomers', 'smiths', 'widows']) for (const name of ['pot-for-others', 'mares-for-others']) delete all[`sign.${kind}.${name}`];
  for (const name of ['meat-from-others', 'milk-from-others']) delete all[`sign.house.${name}`];
  for (const kind of ['circle', 'house', 'newcomers', 'smiths', 'widows']) for (const name of ['shared-helmet', 'thin-quivers', 'saddled-horses']) delete all[`sign.${kind}.${name}`];
  return all;
})();

/** One look at a camp. */
interface Look { camp: Camp; s: City; c: CityContent; month: Int; now: Minute; tents: Int; all: Quarter[]; crafts: Craft[]; away: Month['away'] }
interface More { slots?: Sign['slots']; why?: Why | undefined; tells?: PersonId | null; against?: PersonId | null }
type Put<N extends string> = (name: N, strength: Sign['strength'], more?: More) => void;
const onto = <N extends string>(out: Sign[], of: Sign['of'], kind: string, truths: Readonly<Record<string, string>>, tells: PersonId | null, against: PersonId | null): Put<N> =>
  (name, strength, more = {}) => {
    // One person can speak for a quarter and lead a craft in it. Nobody sees a thing differently from themselves.
    const teller = more.tells === undefined ? tells : more.tells, other = more.against === undefined ? against : more.against;
    out.push({ id: `sign.${kind}.${name}`, of, strength, means: `truth.${truths[name]!}`, slots: more.slots ?? {}, why: more.why ?? [], tells: teller, against: other === teller ? null : other });
  };

/** The state holds no date. But in some craft or quarter something has changed within the last year, so the month of the visit says which year it is. */
function today(s: City, month: Int): Minute {
  const newest = div(Math.max(0, ...Object.values(s.crafts).map((t) => t.narrow.since), ...Object.values(s.quarters).map((q) => q.since)), MONTH);
  return (newest + ((((month - 1 - newest) % 12) + 12) % 12)) * MONTH;
}
const during = (month: Int, from: Int, to: Int): boolean => (from <= to ? month >= from && month <= to : month >= from || month <= to);
/** The month in which the year brings a good of itself: iron with the traders, wool at the shearing, hides, sinew and horn at the slaughter, wood when it is felled. */
const COMES: Partial<Record<Good, Int>> = { iron: 7, wool: 4, hides: 9, sinew: 9, horn: 9, wood: 9 };
/** Below this nothing is left that one could work with. The same number as in the month of the crafts. */
const GONE = 5;

/** How many pieces a step sends on in a month in which every hand is at it. Nobody beats more wool than the tents need. */
function full(t: Craft, i: Int, x: Look): Int {
  const kind = x.c.crafts[t.kind]!, p = kind.steps[i]!, n = p.all ? div(x.tents * (p.much ?? 0), 10) : (t.hands[i] ?? 0) * (p.much ?? 0);
  return kind.good === 'felt' ? Math.min(n, div(x.tents, 5) + x.all.reduce((a, q) => a + q.bare, 0)) : n;
}
/** For how many days a good lasts, if every craft that wants it works as hard as it can. */
function days(g: Good, x: Look): Int {
  const use = x.crafts.reduce((n, t) => n + x.c.crafts[t.kind]!.steps.reduce((a, p, i) => a + div(full(t, i, x) * (p.needs?.[g] ?? 0), p.of ?? 10), 0), 0);
  return div((x.camp.store[g] ?? 0) * 30, Math.max(1, use));
}
const open = (p: Step, month: Int): boolean => !p.rest && (!p.months || p.months.includes(month));
const old = (x: Look): Int => div((x.camp.felt[3] + x.camp.felt[4]) * 100, Math.max(1, x.tents));
const per = (g: Good, x: Look): Int => div((x.camp.store[g] ?? 0) * 100, Math.max(1, x.tents));

/**
 * Has somebody become a master here within about a year? The state does not say so. But it remembers what held the craft back in each month, and if masters
 * were missing at first and never again, and now there are more than the hands need, then it is so. A lost dispute over iron also takes hands away.
 */
function newMaster(t: Craft, steps: Step[], x: Look): boolean {
  if (x.s.rulings.some((r) => r.kind === 'iron' && x.now - r.at < 13 * MONTH)) return false;
  return steps.some((p, i) => {
    if (!p.led || t.masters * p.led <= t.hands[i]!) return false;
    const was = Array.from({ length: 12 }, (_, k) => t.usual[(x.month + k) % 12] ?? '').filter((u) => u.startsWith(`${i}:`)).map((u) => u === `${i}:masters`);
    return was[0] === true && !was.at(-1) && !was.some((y, k) => y && k > 0 && !was[k - 1]);
  });
}

function craftSigns(t: Craft, x: Look): Sign[] {
  const { camp, c, month, tents, now } = x, kind = c.crafts[t.kind], out: Sign[] = []; if (!kind) return out;
  const steps = kind.steps, home = x.all.find((q) => q.kind === kind.home), lacks = LACK[t.kind] ?? {}, made = t.made.at(-1) ?? 0;
  // Who would like to have the same hands: the other craft of the quarter, or whoever speaks against its speaker.
  const beside = x.crafts.find((o) => o !== t && c.crafts[o.kind]?.home === kind.home)?.head ?? home?.second ?? null;
  // Who sees a lack differently: another craft that wants the same good, then the craft that makes it, then whoever speaks against the speaker.
  const rival = (g: Good): PersonId | null => {
    const others = x.crafts.filter((o) => o !== t), wants = (p: Step): boolean => (p.needs?.[g] ?? 0) > 0, want = others.filter((o) => c.crafts[o.kind]?.steps.some(wants));
    return (want.find((o) => c.crafts[o.kind]!.steps.some((p) => wants(p) && open(p, month))) ?? want[0] ?? others.find((o) => c.crafts[o.kind]?.good === g))?.head ?? home?.second ?? null;
  };
  const add = onto<keyof typeof SKILL>(out, t.id, t.kind, SKILL, t.head, beside), lack = onto<string>(out, t.id, t.kind, Object.fromEntries(Object.entries(lacks).map(([key, name]) => [name, ofLack(key)])), t.head, beside);
  const wants = t.narrow.what !== 'enough', rate = Math.min(...steps.map((p, i) => (p.all || p.rest || p.makes ? Infinity : full(t, i, x))));

  const gone = home && kind.ride > 0 ? x.away(home) : null;
  if (gone?.craftsmen && gone.riders > 0) add('empty-bench', gone.why.length > 0 ? 3 : 2, { slots: { riders: gone.riders }, why: gone.why });
  let short = false;
  // What lies in the store. Iron always holds the smiths back, because they make it last. It is short when a month of full fires would use it up.
  for (const g of [...new Set(steps.filter((p) => open(p, month)).flatMap((p) => Object.keys(p.needs ?? {}) as Good[]))].sort()) {
    const left = camp.store[g] ?? 0, until = COMES[g], why = camp.why[g], more: More = { slots: { left, days: days(g, x), ...(until ? { until } : {}) }, why, against: rival(g) };
    if (!wants || !lacks[g]) continue;
    if (left < GONE) { short = true; lack(lacks[`${g}!`]!, until || why ? 3 : 2, more); }
    else if (days(g, x) < 30 || (g !== 'iron' && t.narrow.what === g)) { short = true; lack(lacks[g]!, 2, more); }
  }
  // Hands or masters, at a step that is being done now and has something lying in front of it. Less than nine tenths of a full month can be seen from afar.
  const i = t.narrow.step, p = steps[i], name = p && lacks[`${p.id}:${t.narrow.what}`];
  if (p && name && t.masters > 0 && open(p, month) && (i === 0 || steps[i - 1]!.makes || t.stock[i]! > 0)) lack(name, made * 10 < rate * 9 ? 2 : 1, { slots: { months: div(now - t.narrow.since, MONTH) + 1, masters: t.masters, hands: t.hands[i]! } });

  const ready = t.learners.length > 0 ? Math.max(0, up(Math.min(...t.learners) - now, MONTH)) : null;
  if (t.masters === 0) {
    // crafts.ts can leave an older reason standing beside a new lack. Beside a lack of masters it is the right one.
    const why = t.narrow.what === 'masters' ? t.why : []; add('no-master', why.length > 0 ? 3 : 2, { why });
    if (ready !== null) add('tries-alone', 2, { slots: { months: ready } });
  } else {
    if (newMaster(t, steps, x)) add('new-master', 2, { slots: { masters: t.masters } });
    if (ready !== null && ready <= 6) add('masterpiece', 2, { slots: { months: ready } });
    // Somebody learns where the master is at work, and nowhere else.
    else if (steps.some((y) => y.led && open(y, month))) { if (ready !== null) add('learner', 1, { slots: { learners: t.learners.length, months: ready } }); else add('old-hands', 1, { slots: { masters: t.masters } }); }
  }
  if (!wants) add('enough', 1, { slots: { n: camp.store[kind.good] ?? 0 } });
  if (!short && open(steps.at(-1)!, month) && made > 0 && made * 10 >= rate * 6) add('busy', 1, { slots: { made } });
  own(t, x, rate, out, rival);
  return out;
}

/** What only one craft can show: its own season, and what has piled up or runs out beside it. */
function own(t: Craft, x: Look, rate: Int, out: Sign[], rival: (g: Good) => PersonId | null): void {
  const { camp, month, tents } = x, store = (g: Good): Int => camp.store[g] ?? 0, home = x.all.find((q) => q.kind === x.c.crafts[t.kind]!.home);
  const on = <K extends keyof typeof OWN>(kind: K): Put<keyof (typeof OWN)[K] & string> => onto(out, t.id, kind, OWN[kind], t.head, home?.second ?? null);
  if (t.kind === 'smiths') {
    const add = on('smiths'), iron = days('iron', x), slots = { left: store('iron'), days: iron, until: 7 }, keep = x.c.crafts[t.kind]!.steps.find((p) => p.makes)?.keep ?? 0, against = rival('iron');
    if (iron >= 30 && during(month, 7, 9)) { if (camp.why.iron) add('small-heap', 2, { slots, why: camp.why.iron, against }); else add('iron-heap', 1, { slots, against }); }
    else if (iron >= 30 && iron < (((7 - month) % 12) + 12) % 12 * 30) add('counted-iron', 1, { slots, why: camp.why.iron, against });
    if (per('charcoal', x) * 100 >= keep * 85) add('black-hill', 1, { slots: { left: store('charcoal') } }); else if (store('wood') >= GONE) add('hill-smoke', 1, { slots: { left: store('charcoal') } });
    // A forge can be heard from far off, and so can one that is mostly still.
    const made = t.made.at(-1) ?? 0; if (made > 0 && made * 10 < rate * 6) add(made * 10 < rate * 3 ? 'now-and-then' : 'done-by-noon', 1, { slots: { made, could: rate } });
    if (per('gear', x) < 100) add('kettle-queue', 2, { slots: { each: per('gear', x) }, against: rival('gear') });
  }
  if (t.kind === 'arrows') {
    const add = on('arrows'), each = div(per('arrows', x), 100);
    if (during(month, 8, 12) && store('wood') >= GONE) add('whittling', 1);
    if (during(month, 2, 6) && t.stock[1]! > rate * 3) add('headless-shafts', store('iron') < GONE ? 2 : 1, { slots: { n: t.stock[1]! } });
    if (each < 30) add('thin-quivers', 2, { slots: { each } }); else if (each >= 150) add('arrow-stacks', 1, { slots: { each, n: store('arrows') } });
  }
  if (t.kind === 'bows') {
    const add = on('bows'), made = t.made.at(-1) ?? 0;
    if (during(month, 4, 6) && sum(t.lying) > 0) add('hanging-bows', 1, { slots: { n: sum(t.lying) } });
    if (during(month, 4, 6) && t.stock[3]! > 0) add('wrapped-bows', 1, { slots: { n: t.stock[3]!, until: 7 } });
    // One bow in ten breaks when it is strung for the first time.
    if (made >= 9 && open(x.c.crafts.bows!.steps.at(-1)!, month)) add('cracked-bow', 1, { slots: { made } });
    if (during(month, 9, 12) && (t.lying.at(-2) ?? 0) > 0) add('glue-smell', 1, { slots: { n: t.lying.at(-2)! } });
    if (per('bows', x) < 100) add('shared-bow', 2, { slots: { each: per('bows', x) } });
  }
  if (t.kind === 'carts') {
    const add = on('carts'), wood = store('wood') >= GONE;
    if (during(month, 9, 1) && wood) add('felling', 1, { slots: { left: store('wood') }, against: rival('wood') });
    if (during(month, 2, 6) && wood && days('wood', x) >= 60) add('timber', 1, { slots: { left: store('wood') }, against: rival('wood') });
    if (during(month, 7, 8)) add('axes', 1, { slots: { until: 9 } });
    // In February the year's broken carts are counted. Of eight one is lost, so one for each seven that are left.
    if (during(month, 12, 2) && store('carts') >= 7) add('broken-carts', 2, { slots: { n: div(store('carts'), 7) } });
    if (per('carts', x) < 100) add('tied-loads', 2, { slots: { each: per('carts', x) } });
  }
  if (t.kind === 'felt') {
    const add = on('felt'), bare = x.all.reduce((n, q) => n + q.bare, 0), years = div(store('wool') * 10, Math.max(1, full(t, 0, x) * (x.c.crafts.felt!.steps[0]!.needs?.wool ?? 10)));
    if (during(month, 4, 5) && store('wool') > 0) add('wool-heaps', 1, { slots: { left: store('wool') } });
    if (during(month, 4, 6) && bare > 0) add('families-wait', 2, { slots: { n: bare, until: 6 } });
    if (month === 4 && t.stock[1]! > 0) add('beating', 1, { slots: { n: t.stock[1]! } });
    if (month === 5 && t.stock[2]! > 0) add('rolling', 1, { slots: { n: t.stock[2]! } });
    if (during(month, 7, 9) && camp.felt[0] * 10 >= tents) add('white-tents', 1, { slots: { n: camp.felt[0] } });
    if (during(month, 7, 9) && camp.felt[4] + bare > 0) add('empty-handed', 2, { slots: { n: camp.felt[4] + bare, until: 4 } });
    if (during(month, 9, 11) || (month === 8 && t.stock[2] === 0)) add('sticks-away', 1, { slots: { until: 4 } });
    if (during(month, 10, 1) && old(x) >= 30) add('patching', 1, { slots: { share: old(x) } });
    if (during(month, 2, 3) && old(x) >= 30) add('torn-heap', 2, { slots: { share: old(x), until: 4 } });
    if (during(month, 12, 3) && years >= 2) add('wool-sacks', 1, { slots: { left: store('wool'), years } });
  }
  if (t.kind === 'armour') {
    const add = on('armour'), plates = t.stock[1]!, wants = t.narrow.what !== 'enough';
    if (during(month, 3, 8) && wants && plates > 0 && store('hides') >= GONE) add('tan-smell', 2);
    if (during(month, 9, 1) && store('hides') >= 120) add('frozen-hides', 1, { slots: { n: store('hides'), until: 3 } });
    if (during(month, 9, 2) && wants && plates < rate) add('bare-laces', 2, { slots: { until: 3 } });
    if (plates >= rate * 6) add('plates-heap', 1, { slots: { n: plates } });
    if (per('armour', x) < 50) add('shared-coat', 2, { slots: { each: per('armour', x) } }); else if (per('armour', x) >= 100) add('coat-each', 1);
  }
}

function quarterSigns(q: Quarter, x: Look): Sign[] {
  const { camp, c, month, all } = x, out: Sign[] = [], k = c.quarters[q.kind], n = Math.max(1, q.tents); if (q.tents <= 0) return out;
  const add = onto<keyof typeof QUARTER>(out, q.id, q.kind, QUARTER, q.speaker, q.second), food = div(q.food, n), has = worth(q.herd, c), warm = during(month, 4, 8), months = div(x.now - q.since, MONTH) + 1;
  const felt = x.crafts.find((t) => t.kind === 'felt')?.head ?? null, speaker = (id: QuarterId): PersonId | null => x.s.quarters[id]?.speaker ?? null;

  if (q.rung === 4) add('empty-places', 3, { slots: { months }, why: q.why });
  if (q.rung === 3) add('killed-ewes', 3, { slots: { months }, why: q.why });
  if (q.rung === 2) add('thin-soup', 3, { slots: { months }, why: q.why });
  if (q.rung === 1) add(warm ? 'milk-from-others' : 'meat-from-others', 1, { slots: { months, from: all.find((o) => o.kind === k?.fedBy[0])?.id ?? '' } });
  if (q.rung === 0 && food >= 50) add('full-racks', 1, { slots: { days: food } });
  // In June the pots fill again, and nobody counts what hangs there.
  if (q.rung === 0 && food < 25 && !warm) add('last-strips', 2, { slots: { days: food, until: 3 } });
  if (q.leaving) add('loaded-carts', q.leaving.length > 0 ? 3 : 2, { slots: { until: 9 }, why: q.leaving });
  const gone = x.away(q); if (gone.riders * 4 >= n) add('women-ride', gone.why.length > 0 ? 3 : 2, { slots: { riders: gone.riders, tents: q.tents }, why: gone.why });
  if (q.bare > 0) add('bare-poles', q.bare * 10 >= n ? 3 : 2, { slots: { n: q.bare, until: during(month, 9, 4) ? 4 : 6 }, against: felt });
  if (old(x) >= 50) add('grey-patches', 1, { slots: { share: old(x) }, against: felt });
  // Animals that belong to somebody else: at the milking in summer, and in winter when they stand close together in the pen.
  if (q.lent && has > 0) {
    const part = div((q.lent.sheep * c.herds.sheep.worth + q.lent.cattle * c.herds.cattle.worth + q.lent.horses * c.herds.horses.worth) * 100, has), more: More = { slots: { sheep: q.lent.sheep, cattle: q.lent.cattle, by: q.lent.by }, why: q.lent.why, against: speaker(q.lent.by) };
    if (warm) add('two-milkings', part >= 50 ? 2 : 1, more); else if (during(month, 9, 1) && part >= 25) add('cut-ears', part >= 50 ? 2 : 1, more);
  }
  const holds = all.filter((o) => o.lent?.by === q.id), out1 = holds[0]?.lent;
  if (out1 && (warm || during(month, 9, 1))) add(warm ? 'owner-counts' : 'counted-from-afar', 1, { slots: { sheep: sum(holds.map((o) => o.lent!.sheep)), quarters: holds.length, to: holds[0]!.id }, why: out1.why, against: holds[0]!.speaker });
  const fed = all.filter((o) => o.rung === 1 && c.quarters[o.kind]?.fedBy.includes(q.kind));
  if (sum(fed.map((o) => o.tents)) * 5 >= x.tents) add(warm ? 'mares-for-others' : 'pot-for-others', 1, { slots: { tents: sum(fed.map((o) => o.tents)), quarters: fed.length } });
  if (during(month, 1, 3) && camp.fat > 0 && camp.winter !== 'killing' && q.herd.sheep >= n * 20) add('lambs-inside', 1, { slots: { sheep: div(q.herd.sheep, n) } });
  // Which slope they stand on shows while snow lies.
  const other = all.find((o) => o.good !== q.good && o.kind !== 'house');
  if (other && during(month, 10, 1)) add(q.good ? 'deep-grass' : 'scraped-snow', q.good || camp.fat >= 2 ? 1 : 2, { slots: { until: 2 }, why: q.good ? q.raisedBy.slice(-1) : [], against: other.speaker });
  if (during(month, 9, 10) && worth(q.killed, c) >= n * 12) add('pegged-skins', 1, { slots: { sheep: q.killed.sheep, cattle: q.killed.cattle, horses: q.killed.horses } });
  // Larger or smaller than such a quarter is in a first camp, as a part of the whole.
  const first = Object.values(c.quarters).reduce((a, y) => a + (all.some((o) => o.kind === y.id) ? y.tents : 0), 0), part = div(q.tents * first * 100, Math.max(1, x.tents * (k?.tents ?? q.tents)));
  if (all.length > 1 && part >= 125) add('crossed-ropes', 2, { slots: { tents: q.tents } });
  if (all.length > 1 && part <= 70) add('cold-hearths', 2, { slots: { tents: q.tents } });
  if (q.stage >= 2) add(q.stage === 3 ? 'own-judge' : 'own-ring', 1, { why: q.raisedBy.slice(-1) });
  if (has < n * Math.max(60, k?.least ?? 0)) add('one-pen', 2, { slots: { each: div(has, n) } });
  if (q.kind === 'guard') {
    if (per('armour', x) < 50) add('shared-helmet', 2, { slots: { each: per('armour', x) }, against: x.crafts.find((t) => t.kind === 'armour')?.head ?? q.second });
    if (per('arrows', x) < 3000) add('thin-quivers', 2, { slots: { each: div(per('arrows', x), 100) }, against: x.crafts.find((t) => t.kind === 'arrows')?.head ?? q.second });
  }
  // What is always so is only noticed where little else is to be seen.
  if (q.stage === 0 && out.length < 3) add('outer-row', 1);
  if (q.kind === 'guard' && q.herd.horses >= n * 2 && out.length < 2) add('saddled-horses', 1, { slots: { horses: div(q.herd.horses, n) } });
  if (has >= n * 300 && out.length < 3) add('long-horse-line', 1, { slots: { horses: div(q.herd.horses, n), each: div(has, n) } });
  return out;
}

function campSigns(x: Look): Sign[] {
  const { camp, c, month, all, s, tents } = x, out: Sign[] = [], total = totalOf(all, c), bad = camp.winter === 'hard' || camp.winter === 'killing', died = camp.why.winter;
  // Whoever has most animals knows most about them, and whoever has the poorest grass sees it differently.
  const rich = [...all].sort((a, b) => worth(b.herd, c) - worth(a.herd, c) || (a.id < b.id ? -1 : 1))[0], poor = all.find((q) => !q.good && q !== rich) ?? null, head = (kind: string): PersonId | null => x.crafts.find((t) => t.kind === kind)?.head ?? null;
  const add = onto<keyof typeof CAMP>(out, camp.at, 'camp', CAMP, rich?.speaker ?? null, poor?.speaker ?? null);

  const cases = Object.values(s.disputes).filter((d) => d.at === camp.at).sort((a, b) => a.until - b.until || (a.id < b.id ? -1 : 1));
  for (const [name, some] of [['at-your-door', cases.filter((d) => d.gate > 0)], ['at-the-officer', cases.filter((d) => d.gate === 0)]] as const) if (some[0]) add(name, name === 'at-your-door' ? 3 : 2, { slots: { n: some.length, over: some[0].kind, decides: some[0].falls }, why: some.flatMap((d) => d.why.slice(0, 1)), tells: some[0].sides[0]!.who, against: some[0].sides[1]!.who });
  const hungry = [...all].filter((q) => q.rung >= 2).sort((a, b) => b.rung - a.rung || (a.id < b.id ? -1 : 1))[0], leaves = all.filter((q) => q.leaving), gone = all.map(x.away), riders = sum(gone.map((g) => g.riders)), bare = sum(all.map((q) => q.bare));
  if (hungry) add('asking-children', 3, { slots: { where: hungry.id, tents: hungry.tents }, why: hungry.why, tells: hungry.speaker, against: rich === hungry ? hungry.second : rich!.speaker });
  if (leaves[0]) add('loaded-carts', leaves[0].leaving!.length > 0 ? 3 : 2, { slots: { where: leaves[0].id, quarters: leaves.length }, why: leaves[0].leaving, tells: leaves[0].speaker, against: leaves[0].second });
  if (riders * 4 >= tents && riders > 0) { const why = gone.find((g) => g.why.length > 0)?.why ?? []; add('no-riders', why.length > 0 ? 3 : 2, { slots: { riders, tents }, why }); }

  // The count of the dead is cleared in April. Until then these three together say whether many died: the winter, how fat they were, and whether part of them found other grass.
  const many = died && (camp.winter === 'hard' ? !camp.away && camp.fat < 2 : !camp.away || camp.fat < 3);
  if (many && during(month, 2, 4)) add('bone-heap', 3, { slots: { winter: camp.winter }, why: died });
  if (bad && during(month, 9, 1)) add(camp.away ? 'empty-pens' : 'digging-horses', died ? 3 : 2, { slots: { winter: camp.winter, until: 2 }, why: died });
  const dead = div(camp.dead * 100, Math.max(1, total + camp.dead)); if (dead >= 6 && during(month, 10, 1)) add('frozen-sheep', 2, { slots: { share: dead }, why: died ?? camp.why.fat });
  // How they went into the winter shows from October until the new grass.
  if (during(month, 8, 2)) { if (camp.fat >= 2) add('round-horses', 1); else add('ribs', camp.fat === 0 && camp.why.fat ? 3 : 2, { slots: { until: 3 }, why: camp.why.fat }); }
  const guest = camp.guests?.[0]; if (guest) add('tracks-out', 2, { slots: { at: guest.at, sheep: guestsOf(camp), until: 1 }, why: guest.why });
  if (total - guestsOf(camp) > camp.grass && during(month, 4, 8)) add('trampled-ground', 2, { slots: { percent: div(total * 100, Math.max(1, camp.grass)) }, ...(month === 8 ? { why: camp.why.fat } : {}) });
  if (during(month, 1, 3)) { if (camp.fat === 0 || camp.winter === 'killing') add('quiet-ewes', 2, { slots: { until: 1 }, why: died ?? camp.why.fat }); else add('lamb-ropes', 1); }
  if (during(month, 4, 7)) add('foal-ropes', 1);
  if (month === 4) add('shearing', 1);
  if (during(month, 9, 11)) add('hanging-meat', 1, { slots: { sheep: sum(all.map((q) => q.killed.sheep)) } });

  if (x.crafts.length > 0) {
    if (during(month, 7, 9) && camp.why.iron) add('few-trader-tracks', 2, { slots: { left: camp.store.iron ?? 0 }, why: camp.why.iron, tells: head('smiths'), against: head('arrows') });
    else if (month === 7) add('trader-tents', 1, { slots: { iron: camp.store.iron ?? 0 }, tells: head('smiths'), against: head('arrows') });
    if (during(month, 3, 6) && days('iron', x) >= 60) add('rusty-iron', 1, { slots: { left: camp.store.iron ?? 0, until: 7 }, tells: head('smiths'), against: head('arrows') });
  }
  if (per('arrows', x) >= 15000) add('arrow-stacks', 1, { slots: { each: div(per('arrows', x), 100), n: camp.store.arrows ?? 0 }, tells: head('arrows') ?? rich?.speaker ?? null, against: head('smiths') });
  if (per('carts', x) < 100) add('tied-loads', 2, { slots: { each: per('carts', x) }, tells: head('carts') ?? rich?.speaker ?? null });
  if (per('gear', x) < 100) add('one-kettle', 2, { slots: { each: per('gear', x) }, tells: head('smiths') ?? rich?.speaker ?? null, against: head('carts') });
  if (bare > 0) add('bare-poles', bare * 10 >= tents ? 3 : 2, { slots: { n: bare, until: during(month, 9, 4) ? 4 : 6 }, against: head('felt') });
  if (old(x) >= 50) add('grey-patches', 1, { slots: { share: old(x) }, against: head('felt') });
  if (!out.some((y) => y.strength > 1)) add('quiet-morning', 1);
  return out;
}

/** One dispute, as it looks where one of the two sides lives or works. */
function quarrelSigns(of: QuarterId | CraftId, x: Look): Sign[] {
  const out: Sign[] = [];
  for (const d of Object.values(x.s.disputes).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const i = d.sides.findIndex((y) => y.of === of), name = QUARREL[d.kind]?.[i]; if (d.at !== x.camp.at || !name) continue;
    onto<string>(out, of, d.kind, { [name]: `quarrel-${d.kind}` }, d.sides[i]!.who, d.sides[1 - i]!.who)(name, d.gate > 0 ? 3 : 2, { slots: { decides: d.falls, due: d.until }, why: d.why });
  }
  return out;
}

/** As many signs as a page has room for. */
const PAGE = 5;
const NOBODY: Month['away'] = () => ({ riders: 0, craftsmen: false, why: [] });
/**
 * What can be noticed in a place: in one craft, among the tents of a quarter, or in the camp as a whole. `month` is the month that the city has
 * counted last, 1 is March. Who is away with the army does not stand in the city, so whoever knows gives the same function that a month gets.
 * The strongest come first, and among equals what troubles somebody. Of two signs for the same truth only the first stays. A page has room for three to
 * five, so it takes them from the front.
 */
export function signsOf(at: PlaceId, of: QuarterId | CraftId | PlaceId, s: City, c: CityContent, month: Int, away: Month['away'] = NOBODY): Sign[] {
  const camp = s.camps[at]; if (!camp) return [];
  const x: Look = { camp, s, c, month, now: today(s, month), tents: tentsOf(at, s), all: quartersOf(at, s), crafts: craftsOf(at, s), away };
  const craft = (t: Craft): Sign[] => [...quarrelSigns(t.id, x), ...craftSigns(t, x)], well = (y: Sign): Int => (y.means.startsWith('truth.well.') ? 1 : 0);
  const q = s.quarters[of as QuarterId], t = s.crafts[of as CraftId], seen = new Set<string>(), all = of === at ? campSigns(x) : t?.at === at ? craft(t) : [];
  if (q?.at === at) {
    // The workshops stand beside the tents. What is plain to see there is seen from here, and the rest only if the tents themselves show little.
    const beside = x.crafts.filter((y) => c.crafts[y.kind]?.home === q.kind).sort((a, b) => Number(b.kind === q.kind) - Number(a.kind === q.kind)).flatMap(craft).sort((a, b) => well(a) - well(b));
    all.push(...quarrelSigns(q.id, x), ...quarterSigns(q, x), ...beside.filter((y) => y.strength > 1)); all.push(...beside.filter((y) => y.strength === 1).slice(0, Math.max(0, PAGE - all.length)));
  }
  return all.sort((a, b) => b.strength - a.strength || well(a) - well(b)).filter((y) => !seen.has(y.means) && seen.add(y.means));
}
