/**
 * The ground the tests of Rivals stand on: sixteen places, five rulers and you, on the real kernel. Rivals is the only part under test. All others
 * are the stand-ins of packages/stubs with a little more to them, so that a test decides what is so, what a ruler has been told, and who agrees.
 * "Rivals 11" beside something is section 11 of docs/plan/land-and-rivals.md. Nothing here knows how Rivals works inside.
 *
 * 1 The switch · 2 The country · 3 Land and War · 4 Court, Mind, Affairs · 5 Looking over Rivals' shoulder · 6 The stage · 7 Finding things
 */
import { it } from 'vitest';
import { content } from '@holds/contracts/content';
import type {
  Act, Aim, Card, Claim, Decision, Fact, FactId, FactKind, FactOf, Form, Goal, How, Int, Json, Kernel, Kit, Make, Minute, NewFact, Outcome, Person, PersonId,
  Place, PlaceId, PowerId, Ref, Sentence, Services, State, Tie, TieKind,
} from '@holds/contracts';
import { stubs } from '@holds/stubs';
import { copy, part, PARTS, whole } from '@holds/whole';
import { toy } from './toy.ts';

// ------------------------------------------------------------------ 1. The switch

/**
 * For whatever needs the real package. It runs only on request: HOLDS_PROVE=rivals npx vitest run accept/rules/rivals
 * The first test that asks for a world lives through it for all others, so each has two minutes. How fast Rivals is, is measured elsewhere.
 */
export const proof = (name: string, fn: () => void | Promise<void>, timeout = 120_000): void => {
  ((process.env['HOLDS_PROVE'] ?? '').includes('rivals') ? it : it.skip)(name, fn, timeout);
};
/** With HOLDS_TOY=yes the toy plays in place of the package. For whoever changes a proof and wants to see that it can be passed. */
export const theirs = (): Make<'rivals'> => (process.env['HOLDS_TOY'] ? toy : part('rivals'));

export const DAY = 1440;
const MONTH = 30 * DAY, YEAR = 360 * DAY;
export const goal = (that: Goal['that'], who: Ref, what: Ref | null = null, n?: Int): Goal => ({ that, who, what, ...(n === undefined ? {} : { n }) });

// ------------------------------------------------------------------ 2. The country

export const YOU: PersonId = 'p:you';
interface Town { id: PlaceId; x: Int; y: Int; kind: Place['kind']; households: Int; of: PowerId | null }
/** Four rows of four. A step to the side is one day on foot, a step down two. */
const ROWS: [id: string, kind: Place['kind'], households: Int, of: string | null][][] = [
  [['kettle', 'town', 900, 'kettle'], ['kettle-hay', 'town', 320, 'kettle'], ['mid-bank', 'town', 260, null], ['saltby', 'harbour', 900, 'saltby']],
  [['kettle-ford', 'town', 340, 'kettle'], ['oxen', 'town', 240, null], ['salt-ford', 'town', 300, 'saltby'], ['salt-weir', 'town', 330, 'saltby']],
  [['harrow-mill', 'town', 310, 'harrow'], ['long-field', 'town', 250, null], ['dun-bridge', 'town', 300, 'dunmoor'], ['ferrow-end', 'town', 280, 'ferrow']],
  [['harrow', 'town', 900, 'harrow'], ['two-ovens', 'town', 420, 'you'], ['dunmoor', 'town', 900, 'dunmoor'], ['ferrow', 'town', 900, 'ferrow']],
];
const TOWNS: readonly Town[] = ROWS.flatMap((row, y) => row.map(([id, kind, households, of], x): Town =>
  ({ id: `l:${id}`, x: 200 + 100 * x, y: 200 + 200 * y, kind, households, of: of ? `w:${of}` : null })));
/** Each ruler wants a place that belonged to their house and answers to a neighbour today. The second is as far away, and wanted only if a test says so. */
export const WANTS: Readonly<Record<PowerId, readonly [PlaceId, PlaceId]>> = {
  'w:kettle': ['l:harrow-mill', 'l:salt-ford'], 'w:saltby': ['l:ferrow-end', 'l:dun-bridge'], 'w:harrow': ['l:kettle-ford', 'l:dun-bridge'],
  'w:dunmoor': ['l:salt-ford', 'l:ferrow-end'], 'w:ferrow': ['l:dun-bridge', 'l:salt-weir'],
};
export const RULED = Object.keys(WANTS) as PowerId[];
type Giant = 'w:saltby' | 'w:you';
/**
 * One of them has swallowed its neighbours within five years, broken three oaths and keeps more men than all others together. Each of the others wants
 * something it holds. By Rivals 13 that is 3 for the men, counted double, and 3 for the oaths, so 9 points before anybody asks what "unseated" means.
 */
const GIANTS: Readonly<Record<Giant, { took: readonly PlaceId[]; wants: Readonly<Record<PowerId, PlaceId>> }>> = {
  'w:saltby': { took: ['l:mid-bank', 'l:oxen'], wants: { 'w:kettle': 'l:mid-bank', 'w:harrow': 'l:oxen', 'w:dunmoor': 'l:salt-ford', 'w:ferrow': 'l:salt-weir',
    'w:saltby': 'l:kettle-hay' } },
  'w:you': { took: ['l:long-field', 'l:oxen', 'l:mid-bank'], wants: { 'w:kettle': 'l:mid-bank', 'w:harrow': 'l:long-field', 'w:dunmoor': 'l:long-field',
    'w:ferrow': 'l:oxen', 'w:saltby': 'l:oxen' } },
};

const name = (id: string): string => id.slice(2);
export const rulerAt = (w: PowerId): PersonId => `p:${name(w)}`;
/** The ruler holds the seat in person. Everywhere the voice is somebody else. */
const holderOf = (t: Town): PersonId => (t.of && seat(t.of) === t.id ? rulerAt(t.of) : `p:holder-${name(t.id)}`);
export const voiceOf = (at: PlaceId): PersonId => `p:voice-${name(at)}`;
export const captainOf = (w: PowerId): PersonId => `p:captain-${name(w)}`;
export const seat = (w: PowerId): PlaceId => (w === 'w:you' ? 'l:two-ovens' : `l:${name(w)}`);
/** As the stand-in of War deals it. */
const guard = (t: Town): Int => Math.max(40, Math.floor(t.households / 7));
/** No two seeds deal the same number of households. */
export const townsOf = (o: Options): readonly Town[] =>
  TOWNS.map((t, i) => ({
    ...t, households: o.giant && seat(o.giant) === t.id ? 5600 : t.households + 10 * ((((o.seed ?? 1) * 37 + i * 53) % 9) - 4),
    of: o.giant && GIANTS[o.giant].took.includes(t.id) ? o.giant : t.of,
  }));
const wallOf = (t: Town): 0 | 1 => (t.of && seat(t.of) === t.id ? 1 : 0);
const wantOf = (w: PowerId, o: Options): PlaceId => (o.giant ? GIANTS[o.giant].wants[w]! : WANTS[w]![0]);

/** What somebody has told a ruler about a place, true or not. It stands in `State.ext`, so that a copy of a world remembers it. */
export interface Word { whose?: PowerId | null; holder?: PersonId; voice?: PersonId; households?: Int; men?: Int; how?: How; from?: PersonId; at?: Minute }
type Told = Partial<Record<PowerId, Partial<Record<PlaceId, Word>>>>;
const toldIn = (s: Readonly<State>): Told => (s.ext['stage'] ?? {}) as Told;

export interface Options {
  seed?: Int;
  /** `Setup.rivals`. */
  level?: 0 | 1 | 2;
  giant?: Giant;
  /** What each ruler wants, if it is not the place in the table above. */
  wants?: Partial<Record<PowerId, Goal>>;
  /** What somebody answers. Nothing: whoever belongs to the same house does as they would, and others go their own way. */
  says?: (who: PersonId, asked: Act, s: Readonly<State>) => Decision['does'] | null;
  /** What is different from the first minute on, before anybody has thought of anything. */
  change?: (s: State) => void;
  /** Whoever writes where they own nothing is stopped by name. Slow. */
  watched?: true;
  /**
   * The whole game in place of this country: every part its team has built, and the stand-in only where there is none yet. The other options but `seed` and
   * `level` mean nothing then.
   */
  game?: true;
  /** Of all that Rivals asks other parts, only this is written down. Many long worlds would fill the memory otherwise. */
  asks?: readonly string[];
  rivals?: Make<'rivals'>;
}

// ------------------------------------------------------------------ 3. Land and War

const none = <K extends keyof State['slices']>(mine: State['slices'][K]): Outcome<K> => ({ mine, facts: [], dues: [], acts: [] });
const base = (at: PlaceId): PlaceId => at.split('/')[0] as PlaceId;
export const headed = (who: PersonId, s: Readonly<State>): PowerId | null => Object.values(s.slices.rivals.powers).find((w) => w.head === who)?.id ?? null;
/** Whose people somebody is one of. Rulers belong to themselves. */
export const houseOf = (who: PersonId, s: Readonly<State>): PowerId | null =>
  headed(who, s) ?? s.slices.land.places[base(s.slices.court.people[who]?.home ?? 'l:none')]?.answersTo ?? null;
const heardOf = (who: PersonId, about: Ref, s: Readonly<State>): Fact[] => {
  const ids = new Set(s.about[about] ?? []);
  return (s.slices.court.heard[who] ?? []).filter((h) => ids.has(h.fact)).flatMap((h) => s.facts[h.fact] ?? []);
};
/** Every place is held by the ruler's word and, near a band, by force. The carrier's death ends a tie for whoever has heard of it. */
function ties(who: PersonId, to: PowerId, s: Readonly<State>, knower: PersonId = who): Tie[] {
  const p = Object.values(s.slices.land.places).find((x) => x.holder === who || x.voice === who), head = s.slices.rivals.powers[to]?.head;
  if (!p || !head || (believed(knower, p.id, s) ?? p.answersTo) !== to) return [];
  const rests = heardOf(knower, p.id, s).filter((f) => f.kind === 'place.joined').map((f) => f.id).slice(-1);
  const dead = (carrier: PersonId): boolean => heardOf(knower, carrier, s).some((f) => f.kind === 'person.died' && f.who.includes(carrier));
  const made = (kind: TieKind, carrier: PersonId, firm: 1 | 2): Tie[] => (dead(carrier) ? [] : [{ kind, to, carrier, firm, rests, ending: null }]);
  return [...made('word', head, 1), ...made('force', captainOf(to), p.id === seat(to) ? 2 : 1)];
}
/** Whose a place is, as somebody has heard it. Undefined: nobody ever told them anything. */
function believed(who: PersonId, at: PlaceId, s: Readonly<State>): PowerId | null | undefined {
  const word = toldIn(s)[houseOf(who, s) ?? 'w:none']?.[at];
  if (word?.whose !== undefined && word.how !== 'guessed') return word.whose;
  const changes = heardOf(who, at, s).filter((f): f is FactOf<'place.joined' | 'place.left'> => f.kind === 'place.joined' || f.kind === 'place.left');
  return changes.filter((f) => f.where === at).at(-1)?.data.to;
}
const past = <K extends 'place.joined' | 'place.left' | 'vow.made' | 'vow.broken'>(kind: K, at: Minute, more: Partial<FactOf<K>> & Pick<FactOf<K>, 'data'>): NewFact =>
  ({ where: null, by: null, who: [], act: null, charges: [], cause: [], seenBy: [], ...more, kind, at }) as unknown as NewFact;

const land = (o: Options): Make<'land'> => (kit) => {
  const { api, system } = stubs.land(kit), towns = townsOf(o), dealt = new Map(towns.map((t) => [t.id, t]));
  return {
    api: {
      ...api, ties,
      burdens(who, to, s) {
        const { people } = s.slices.court, lost = heardOf(who, people[who]?.home ?? 'l:none', s).filter((f) => f.kind === 'place.left' && f.data.to === to);
        return lost.filter((f) => f.by !== null && people[f.by]?.dead === null).map((f) => f.id).slice(-1);
      },
      doors: (who, s) => {
        const home = s.slices.court.people[who]?.home ?? 'l:none', now = houseOf(who, s);
        const others = Object.values(s.slices.rivals.powers).filter((w) => w.head && w.id !== now && w.id !== 'w:you');
        const near = others.map((w) => ({ id: w.id, far: api.travel(home, w.seat, 'foot', s.slices.time.now, s)?.minutes ?? 99 * DAY }));
        return near.filter((x) => x.far <= 4 * DAY).sort((a, b) => a.far - b.far || (a.id < b.id ? -1 : 1)).map((x) => x.id);
      },
      margins(at, s) {
        const p = s.slices.land.places[base(at)], to = p?.answersTo;
        const of = (who: PersonId | null): Int => (who && to ? ties(who, to, s).reduce((n, t) => n + t.firm, 0) : 0);
        return { holder: of(p?.holder ?? null), voice: of(p?.voice ?? null) };
      },
    },
    system: {
      ...system,
      begin(_setup, c) {
        for (const t of towns) c.mine.places[t.id] = {
          id: t.id, name: name(t.id), people: 'n:river', x: t.x, y: t.y, kind: t.kind, households: t.households, larder: t.households * 30,
          stock: { grain: t.households * 4, silver: t.households, hands: t.households }, wall: wallOf(t), gift: null,
          holder: holderOf(t), voice: voiceOf(t.id), answersTo: t.of, works: [],
        };
        const at = (x: Int, y: Int): Town | undefined => (x < 4 && y < 4 ? towns[4 * y + x] : undefined);
        const road = (a: Town, b: Town | undefined, days: Int) => (b ? [{ id: `r:${name(a.id)}--${name(b.id)}` as const, a: a.id, b: b.id, kind: 'road' as const,
          days: { summer: days, winter: days } }] : []);
        c.mine.roads = towns.flatMap((t, i) => [...road(t, at((i % 4) + 1, Math.floor(i / 4)), 1), ...road(t, at(i % 4, Math.floor(i / 4) + 1), 2)]);
        c.mine.sky = [{ until: 100 * YEAR, harvest: 100, rain: 0, frost: false, flood: false }];
        const people = 'n:river' as const, everyone = RULED.map(rulerAt);
        const cast = towns.flatMap((t) => [
          holderOf(t) === `p:holder-${name(t.id)}` ? { id: holderOf(t), as: 'holder' as const, at: t.id, people, ...(t.of ? { of: t.of } : {}) }
            : { id: holderOf(t), as: 'head' as const, at: t.id, people, of: t.of! },
          { id: voiceOf(t.id), as: 'voice' as const, at: t.id, people },
        ]);
        const kin = RULED.flatMap((w) => KIN.map(([who, , as]) => ({ id: `${rulerAt(w)}-${who}` as const, as: 'household' as const, at: seat(w), people,
          kinOf: as ? { who: rulerAt(w), as } : { who: `${rulerAt(w)}-sister` as const, as: 'child' as const } })));
        // How each place came to whoever has it, and who had it before. Every ruler knows that, so nobody has to act without a cause, and you know it too.
        const joined = towns.filter((t) => t.of).map((t, i) => past('place.joined', -(9 - (i % 3)) * YEAR,
          { where: t.id, who: [holderOf(t)], data: { from: null, to: t.of }, seenBy: [...new Set([holderOf(t), voiceOf(t.id), ...everyone, YOU])] }));
        const lost = RULED.map((w, i) => past('place.left', -6 * YEAR + i * MONTH,
          { where: wantOf(w, o), by: rulerAt(w), data: { from: w, to: dealt.get(wantOf(w, o))!.of }, seenBy: everyone }));
        const big = o.giant, feared = !big ? [] : [
          ...GIANTS[big].took.map((id, i) => past('place.joined', -(i + 1) * YEAR,
            { where: id, by: rulerAt(big), data: { from: `w:own:${id}`, to: big }, seenBy: everyone })),
          ...RULED.filter((w) => w !== big).slice(0, 3).flatMap((w, i) => {
            const words = act({ by: rulerAt(big), verb: 'swear', to: [rulerAt(w)], at: seat(w), venue: 'hall', give: [goal('stays', rulerAt(big), seat(big))] });
            return [
              past('vow.made', -(3 - i) * YEAR, { where: seat(w), by: words.by, who: words.to, act: words, data: { vow: `v:old-${i}` }, seenBy: everyone }),
              past('vow.broken', -(3 - i) * YEAR + 6 * MONTH, { where: seat(w), by: words.by, who: words.to, act: words, data: { vow: `v:old-${i}` }, seenBy: everyone }),
            ];
          }),
        ];
        return { ...none(c.mine), cast: [...cast, ...kin], past: [...joined, ...lost, ...feared], dues: [{ at: MONTH - 60, to: 'land', what: 'month', data: null }] };
      },
      /** What somebody took by force leaves again when no band of theirs stands there. Otherwise nothing on this stage could ever be lost. */
      due(d, c) {
        const out = system.due(d, c), { now } = c.s.slices.time;
        if (d.what !== 'month') return out;
        for (const p of Object.values(c.mine.places)) {
          const last = (c.mine.kept[p.id] ?? []).map((id) => c.s.facts[id]).filter((f) => f?.kind === 'place.joined').at(-1);
          const why = last?.cause[0] ? c.s.facts[last.cause[0]] : null;
          if (!last || !p.answersTo || why?.kind !== 'gate.opened' || last.at > now - 20 * DAY
            || Object.values(c.s.slices.war.bands).some((b) => b.of === p.answersTo && b.at === p.id)) continue;
          const own = dealt.get(p.id)!.of, back = own && own !== p.answersTo && c.s.slices.rivals.powers[own]?.head ? own : null;
          const seenBy = [p.holder, p.voice].filter((x) => x !== null), data = { from: p.answersTo, to: back };
          const common = { at: now, where: p.id, by: p.holder, who: [], act: null, charges: [], cause: [last.id], seenBy, data };
          p.answersTo = back;
          out.facts.push({ ...common, kind: 'place.left' });
          if (back) out.facts.push({ ...common, kind: 'place.joined' });
        }
        return out;
      },
      /** To win over the holder of a place that answers to nobody is to win the place. */
      hear(f, c) {
        const about = f.kind === 'order.done' && f.data.aim === 'win-over' ? f.act?.say?.about : null;
        const p = about?.startsWith('p:') ? Object.values(c.mine.places).find((x) => x.holder === about) : null;
        return system.hear(p && f.act?.say ? { ...f, act: { ...f.act, say: { ...f.act.say, about: p.id } } } as Fact : f, c);
      },
      /** Your own places as they are. All others as somebody told you, with their name and a date. */
      see(who, c) {
        const { s } = c, own = houseOf(who, s) ?? 'w:none', { now } = s.slices.time, words = toldIn(s)[own] ?? {}, by = voiceOf(seat(own));
        return {
          ...system.see!(who, c),
          places: Object.values(s.slices.land.places).map((p) => {
            const mine = p.answersTo === own, t = dealt.get(p.id)!, word = words[p.id] ?? {},
              change = heardOf(who, p.id, s).filter((f) => f.at >= 0 && (f.kind === 'place.joined' || f.kind === 'place.left' || f.kind === 'person.died')).at(-1);
            const claim = <T>(real: T, dealtAs: T, told: T | undefined): Claim<T> => mine ? { value: real, saidBy: null, asOf: now, how: 'counted' }
              : told !== undefined ? { value: told, saidBy: word.from ?? by, asOf: word.at ?? 0, how: word.how ?? 'told' }
                : { value: change ? real : dealtAs, saidBy: by, asOf: change?.at ?? -MONTH, how: 'told' };
            const whose = believed(who, p.id, s);
            return {
              id: p.id, name: p.name, kind: p.kind, people: p.people, x: p.x, y: p.y, proven: mine, works: null, wall: claim(p.wall, wallOf(t), undefined),
              whose: word.how === 'guessed' && word.whose !== undefined ? claim(p.answersTo, null, word.whose)
                : { ...claim(p.answersTo, null, undefined), value: mine ? p.answersTo : whose === undefined ? t.of : whose },
              garrisoned: claim(p.id === seat(p.answersTo ?? 'w:none'), t.of !== null && seat(t.of) === p.id, undefined),
              households: claim(p.households, t.households, word.households),
              holder: claim(p.holder ?? holderOf(t), holderOf(t), word.holder), voice: claim(p.voice ?? voiceOf(p.id), voiceOf(p.id), word.voice),
            };
          }),
        };
      },
    },
  };
};

/** Your own bands as they are, the guard of every other ruler as you were told. */
const war = (o: Options): Make<'war'> => (kit) => {
  const { api, system } = stubs.war(kit), towns = townsOf(o);
  return { api, system: { ...system, see(who, c) {
    const own = houseOf(who, c.s) ?? 'w:none', words = toldIn(c.s)[own] ?? {}, mine = system.see!(who, c), by = voiceOf(seat(own));
    const others = towns.filter((t) => t.of && t.of !== own && seat(t.of) === t.id).map((t) => {
      const word = words[t.id] ?? {}, claim = <T>(value: T): Claim<T> => ({ value, saidBy: word.from ?? by, asOf: word.at ?? -MONTH, how: word.how ?? 'told' });
      return { id: `b:guard-${name(t.of!)}` as const, whose: t.of!, men: claim(word.men ?? guard(t)), at: claim(t.id) };
    });
    return { ...mine, bands: [...(mine.bands ?? []).filter((b) => !others.some((x) => x.id === b.id)), ...others] };
  } } };
};

// ------------------------------------------------------------------ 4. Court, Mind, Affairs

/** Who lives under a ruler's roof: how old they are, and what they are to the ruler. The nephew is the sister's son. */
const KIN: readonly [who: string, age: Int, as: 'child' | 'sibling' | null][] = [['eldest', 27, 'child'], ['younger', 22, 'child'], ['sister', 44, 'sibling'],
  ['nephew', 24, null]];
function family(s: State): void {
  const { people } = s.slices.court, born = (who: PersonId, age: Int): Person => { const p = people[who]!; p.born = -age * YEAR; return p; };
  for (const w of RULED) {
    const me = rulerAt(w), one = born(me, 50);
    for (const [who, age, as] of KIN) born(`${me}-${who}`, age).kin = as === 'child' ? [{ who: me, as: 'parent' }] : as ? [{ who: me, as }] : [];
    one.kin = KIN.flatMap(([who, , as]) => (as ? [{ who: `${me}-${who}` as const, as }] : []));
    people[`${me}-sister`]!.kin.push({ who: `${me}-nephew`, as: 'child' });
    people[`${me}-nephew`]!.kin.push({ who: `${me}-sister`, as: 'parent' });
  }
}

const AIMS: readonly Aim[] = [
  'hold', 'take', 'open', 'bring', 'find-out', 'win-over', 'guard', 'feed', 'build', 'count', 'chase', 'escort', 'collect', 'settle', 'govern', 'marry', 'raid', 'burn',
  'cross', 'leave', 'spend', 'promise', 'come-back', 'send-word', 'decide-yourself',
];
const PARTS_OF: Form['parts'] = ['aim', 'about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];
/** Writes down whatever reaches anybody and when, because Court itself keeps only the newest. */
const noting = (make: Make<'court'>, known: Stage['known']): Make<'court'> => (kit) => {
  const { api, system } = make(kit);
  const noted = (o: Outcome<'court'>): Outcome<'court'> => {
    for (const { who, news } of o.told ?? []) if (!known.has(`${who} ${news.fact}`)) known.set(`${who} ${news.fact}`, news.at);
    return o;
  };
  const all = <T extends object>(of: T | undefined): T => Object.fromEntries(Object.entries(of ?? {}).map(([k, does]) =>
    [k, (a: Act, c: never) => noted((does as (a: Act, c: never) => Outcome<'court'>)(a, c))])) as T;
  return { api, system: {
    ...system, begin: (setup, c, cast) => noted(system.begin(setup, c, cast)), due: (d, c) => noted(system.due(d, c)), hear: (f, c) => noted(system.hear(f, c)),
    act: all(system.act), aim: all(system.aim), ...(system.news ? { news: (who, h, c) => noted(system.news!(who, h, c)) } : {}),
  } };
};
const YES: readonly Decision['does'][] = ['as-you-would', 'own-way', 'usual'];
/**
 * The stand-in lets a ruler speak of few things. Here they may say and offer whatever the plans of Rivals 11 ask for, so a plan never fails for want of a form.
 *
 * It also makes nothing of a yes. By people.md 6 a yes to an offer binds, and by Rivals 13 a league is a `treaty` vow with an aim, a commander and a last day.
 * Only Court may make a vow, so here it makes one of every yes to an offer about a power. Nobody rides off because of it: what they agreed on is still to come.
 */
const court: Make<'court'> = (kit) => {
  const { api, system } = stubs.court(kit), wide = <T>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])];
  return { api, system: {
    ...system,
    due(d, c) {
      const out = system.due(d, c), a = d.act, yes = out.facts.find((f): f is NewFact<'answered'> => f.kind === 'answered' && YES.includes(f.data.does));
      if (d.what !== 'arrive.answer' || a?.verb !== 'offer' || !a.say || !a.about?.startsWith('w:') || !yes) return out;
      const vow = `v:treaty-${c.s.slices.time.now}-${a.by.slice(2)}-${yes.by!.slice(2)}` as const;
      c.mine.vows[vow] = { id: vow, kind: 'treaty', by: a.by, to: [yes.by!], words: a, heard: a.before, due: a.say.by, state: 'open' };
      const made: NewFact<'vow.made'> = { ...yes, kind: 'vow.made', data: { vow } };
      return { ...out, facts: [...out.facts, made], acts: [] };
    },
    /** When a league is over, nobody is bound by it any more. */
    hear(f, c) {
      const league = f.kind === 'league.ended' ? c.s.facts[f.data.league] : null;
      if (league?.kind === 'league.made') for (const v of Object.values(c.mine.vows)) {
        if (v.kind === 'treaty' && v.state === 'open' && v.by === league.by && v.words.about === league.data.against) v.state = 'released';
      }
      return system.hear(f, c);
    },
    can(who, c) {
      const { s } = c, forms = system.can!(who, c), own = headed(who, s);
      if (who === YOU || !own) return forms;
      const powers = Object.values(s.slices.rivals.powers), places = Object.values(s.slices.land.places);
      const people = Object.values(s.slices.court.people).filter((p) => p.dead === null && p.id !== who).map((p) => p.id),
        about: Ref[] = [...places.map((p) => p.id), ...powers.map((w) => w.id), ...people];
      const goals = (to: PersonId[]): Goal[] => [
        ...places.flatMap((p) => [goal('gets', who, p.id), goal('holds', own, p.id), goal('holds', who, p.id), goal('comes', who, p.id),
          ...powers.map((w) => goal('loses', w.id, p.id)), ...to.map((x) => goal('gets', x, p.id))]),
        ...powers.flatMap((w) => [goal('loses', w.id, null), goal('breaks', w.id, null)]),
        ...to.flatMap((x) => [goal('stays', x, null), goal('comes', x, null), goal('marries', who, x)]),
      ];
      /**
       * What two rulers can agree on: against whom, to what end, who leads and until when. That somebody opens a gate is not among it, because the stand-in of
       * War knows no open gate.
       */
      const treaty = (f: Form): Form[] => {
        const to = f.to.filter((x) => headed(x, s)), heads = powers.flatMap((w) => w.head ?? []), peace = powers.flatMap((w) => [who, ...to].map((x) => goal('stays', x, w.id)));
        return to.length === 0 ? [] : [{ ...f, to, about, aims: AIMS.filter((x) => x !== 'open'), parts: [...PARTS_OF], means: { stock: f.means?.stock ?? {}, bands: [], people: heads },
          goals: { give: [...(f.goals?.give ?? []), ...goals(to), ...peace], want: [...(f.goals?.want ?? []), ...goals(to), ...peace] } }];
      };
      const more = (f: Form): Form => ['order', 'show', 'ask', 'offer', 'promise', 'threaten', 'tell'].includes(f.verb) ? {
        ...f, about: wide(f.about, about), ...(f.verb === 'order' || f.verb === 'show'
          ? { aims: [...AIMS], parts: [...PARTS_OF] } : {}),
        goals: { ...f.goals, ...(f.goals?.give ? { give: wide(f.goals.give, goals(f.to)) } : {}), ...(f.goals?.want ? { want: wide(f.goals.want, goals(f.to)) } : {}) },
      } : f;
      const near = forms.find((f) => f.verb === 'promise' && f.venue !== 'letter');
      return [...forms.map(more), ...forms.filter((f) => f.verb === 'offer').flatMap(treaty), ...(near ? [more({ ...near, verb: 'swear', venue: 'hall' })] : [])];
    },
  } };
};

const MARCHES: readonly Aim[] = ['take', 'raid', 'burn', 'guard', 'escort', 'cross', 'chase'];
/** Everybody is mild, but each ruler has a wish and a fear, and a test may say who answers what. */
const mind = (o: Options): Make<'mind'> => (kit) => {
  const { api, system } = stubs.mind(kit);
  return { system, api: {
    ...api,
    /**
     * Rivals 13 counts one of four brackets double, by what `manner` answers. Beside a giant it is the one for men, because nobody can read that in two
     * ways. "Unseated" is not defined, so a proof must not hang on it.
     */
    manner: (...asked) => ({ ...api.manner(...asked), ...(o.giant ? { fn: 'F' as const } : {}) }),
    makeCard(who, s, dice): Card {
      const w = headed(who.id, s), card = api.makeCard(who, s, dice);
      if (!w || w === 'w:you') return card;
      return { ...card, want: o.wants?.[w] ?? goal('gets', who.id, wantOf(w, o)), settlesFor: goal('gets', who.id, 's:silver', 60), fear: goal('loses', who.id, seat(w)),
        rolls: { pro: 50, con: 50, silence: 5 } };
    },
    decide(who, about, s) {
      const does = o.says?.(who, about, s) ?? (houseOf(who, s) === houseOf(about.by, s) ? 'as-you-would' : 'own-way');
      return { by: who, about, does, asksFor: does === 'asks-for' ? goal('gets', who, 's:silver', 20) : null, hides: null,
        because: [{ kind: does === 'refuses' ? 'fear' : 'want', weight: 2, fact: null, fn: null, line: 'because.want' }] };
    },
    /**
     * Whoever has to march and is not told with whom takes the band they lead, or else one of the same house that stands where they are, so a ruler may send
     * a councillor as well as a captain. Whoever is sent to somebody goes where that person lives.
     */
    fill(who, told, s, answer) {
      const out = api.fill(who, told, s, answer), bands = Object.values(s.slices.war.bands), here = s.slices.time.bodies[who]?.at;
      const band = bands.find((b) => b.captain === who) ?? bands.find((b) => b.of === houseOf(who, s) && typeof here === 'string' && b.at === base(here));
      const home = told.about?.startsWith('p:') ? s.slices.court.people[told.about as PersonId]?.home : null;
      for (const a of out.does) {
        if (a.say && band && a.say.means.bands.length === 0 && MARCHES.includes(a.say.aim)) a.say.means.bands.push(band.id);
        if (a.say && home && told.at === null) a.at = a.say.at = base(home);
      }
      return out;
    },
  } };
};

/** Whatever a test wants to happen happens on its day. */
const eventful = (make: Make<'affairs'>): Make<'affairs'> => (kit) => {
  const { system } = make(kit);
  return { system: { ...system, due: (d, c) => (d.what === 'stage' ? { ...none(c.mine), facts: [d.data as never] } : system.due(d, c)) } };
};
/**
 * When your reign is over the thirty years after it begin at once. The stand-in goes straight to the turned cloth, and by look-sound-words.md that comes when
 * those years are behind everybody. As long as they last there is one thing left to do, the `wait` to their end (time-and-trouble.md 2, The end), and the kernel
 * leaves it to Chronicle to hand that out.
 */
const after: Make<'chronicle'> = (kit) => {
  const { system } = stubs.chronicle(kit);
  return { system: {
    ...system,
    hear(f, c) {
      const was = c.mine.end, out = system.hear(f, c);
      if (!was && c.mine.end) c.mine.end.stage = 'years-after';
      return out;
    },
    can(who, { s }) {
      const at = s.slices.time.bodies[who]?.at;
      if (who !== s.slices.court.leader || s.slices.chronicle.end?.stage !== 'years-after' || typeof at !== 'string') return [];
      const wait: Form = { verb: 'wait', at: base(at), venue: 'hall', to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [] };
      return [{ ...wait, untils: [s.slices.time.now + 30 * YEAR] }];
    },
  } };
};
/** Nobody knocks at your door. */
const quiet: Make<'affairs'> = (kit) => {
  const { system } = stubs.affairs(kit);
  return { system: { ...system, begin: (setup, c, cast) => ({ ...system.begin(setup, c, cast), dues: [] }) } };
};

// ------------------------------------------------------------------ 5. Looking over Rivals' shoulder

/** One call of another part while Rivals was thinking. */
export interface Asked { what: string; args: readonly unknown[] }
/** Everything Rivals did in one answer to the kernel. Answers in which nothing happened are left out. */
export interface Move {
  at: Minute; on: 'begin' | 'due' | 'hear' | 'news'; acts: Act[]; facts: NewFact[];
  /** Through whose eyes Rivals looked, and what it asked. */
  saw: PersonId[]; asked: Asked[];
  /** The plans that are other ones than before, and the powers whose ruler sat down to think, by `Mood.turns`. */
  plans: Partial<Record<PowerId, Sentence[]>>; turned: PowerId[];
  /** Causes that whoever acts had not heard of in that minute, or that are no facts at all. */
  unheard: { by: PersonId; id: FactId }[];
}
/** What answers with the truth, whoever asks. By War 3 it is only for the time after your death. */
export const TRUTH: readonly string[] = ['war.strength'];
function over(ask: Services, note: (a: Asked) => void): Services {
  const seen = <T extends object>(of: T, name: string): T => new Proxy(of, { get(target, key): unknown {
    const f: unknown = Reflect.get(target, key);
    if (typeof f !== 'function') return f;
    return (...args: unknown[]): unknown => { note({ what: `${name}.${String(key)}`, args }); return Reflect.apply(f, target, args) as unknown; };
  } });
  // The kernel fills `ask` only when all parts have been made, so nothing is looked up before it is used.
  return new Proxy(ask, { get(target, key): unknown {
    const api: unknown = Reflect.get(target, key);
    return api && typeof api === 'object' ? seen(api, String(key)) : api;
  } });
}
function listen(make: Make<'rivals'>, { o, moves, known, rulers, sat }: Pick<Stage, 'o' | 'moves' | 'known' | 'rulers' | 'sat'>): Make<'rivals'> {
  let now: Move | null = null;
  const note = (a: Asked): void => { if (!o.asks || o.asks.includes(a.what)) now?.asked.push(a); };
  return (kit: Kit) => {
    const { system } = make({ ...kit, ask: over(kit.ask, note) });
    type C = Parameters<typeof system.due>[1];
    const during = (on: Move['on'], c: C, does: (c: C) => Outcome<'rivals'>): Outcome<'rivals'> => {
      const { mine } = c, all = Object.keys(mine.powers) as PowerId[], old = new Map(all.map((w) => [w, JSON.stringify(mine.plans[w] ?? [])]));
      const last = new Map(all.map((w) => [w, Math.max(...(mine.moods?.[w]?.turns ?? []), -Infinity)]));
      const m: Move = (now = { at: c.s.slices.time.now, on, acts: [], facts: [], saw: [], asked: [], plans: {}, turned: [], unheard: [] });
      const out = does({ s: c.s, get mine() { return c.mine; }, ask: over(c.ask, note), dice: c.dice, content: c.content, tune: c.tune,
        view: (who) => { m.saw.push(who); return c.view(who); } });
      now = null;
      for (const w of Object.values(out.mine.powers)) {
        if (w.head && w.id !== 'w:you') rulers.set(w.head, w.id);
        sat.set(w.id, new Set([...(sat.get(w.id) ?? []), ...w.council]));
      }
      Object.assign(m, copy({ acts: out.acts, facts: out.facts }));
      for (const w of Object.keys(out.mine.powers) as PowerId[]) {
        const plans = out.mine.plans[w] ?? [];
        if ((old.get(w) ?? '[]') !== JSON.stringify(plans)) m.plans[w] = copy(plans);
      }
      m.turned = (Object.keys(out.mine.powers) as PowerId[]).filter((w) => out.mine.moods?.[w]?.turns.some((t) => t > (last.get(w) ?? -Infinity)));
      const heard = (by: PersonId, id: FactId): boolean => known.has(`${by} ${id}`) || c.s.facts[id]?.by === by || c.ask.court.knows(by, id, c.s) !== null;
      m.unheard = m.acts.flatMap((a) => (a.cause ?? []).filter((id) => !heard(a.by, id)).map((id) => ({ by: a.by, id })));
      if (m.acts.length + m.facts.length + m.saw.length + m.turned.length + Object.keys(m.plans).length > 0 || m.asked.some((q) => TRUTH.includes(q.what))) moves.push(m);
      return out;
    };
    return { system: {
      ...system, begin: (setup, c, cast) => during('begin', c, (x) => system.begin(setup, x, cast)), due: (d, c) => during('due', c, (x) => system.due(d, x)),
      hear: (f, c) => during('hear', c, (x) => system.hear(f, x)), ...(system.news ? { news: (who, h, c) => during('news', c, (x) => system.news!(who, h, x)) } : {}),
      ...(system.see ? { see: (who, c) => system.see!(who, c) } : {}), ...(system.can ? { can: (who, c) => system.can!(who, c) } : {}),
    } };
  };
}

// ------------------------------------------------------------------ 6. The stage

export const act = (a: Pick<Act, 'by' | 'verb' | 'at'> & Partial<Act>): Act => ({ to: [], venue: 'table', before: [], about: null, say: null, give: [], want: [],
  until: null, ...a });
/** A fact that a test makes happen, seen by nobody unless you say so. */
export const event = <K extends FactKind>(kind: K, more: Partial<FactOf<K>> & Pick<FactOf<K>, 'data'>): NewFact =>
  ({ at: 0, where: null, by: null, who: [], act: null, charges: [], cause: [], seenBy: [], ...more, kind }) as unknown as NewFact;

/** One world, with you at home in Two Ovens doing nothing. */
export class Stage {
  readonly k: Kernel;
  s: State;
  readonly moves: Move[] = [];
  /** Everything anybody has ever heard, as "person fact", and when. What Court keeps is cut back after a while. */
  readonly known = new Map<string, Minute>();
  /** Whoever has headed a power at any time, and which, except you. */
  readonly rulers = new Map<PersonId, PowerId>();
  /** Whoever has sat on the council of a power at any time. */
  readonly sat = new Map<PowerId, ReadonlySet<PersonId>>();
  /** Every fact there ever was. The kernel forgets the old ones. */
  readonly all = new Map<FactId, Fact>();
  constructor(readonly o: Options = {}, from?: State) {
    const rivals = listen(o.rivals ?? theirs(), this), watched = o.watched ?? false;
    this.k = o.game ? whole(content, [], { watched, instead: { court: noting(part('court'), this.known), affairs: eventful(part('affairs')), rivals } })
      : whole(content, PARTS, { watched, instead: { land: land(o), war: war(o), court: noting(court, this.known), mind: mind(o), affairs: eventful(quiet), chronicle: after, rivals } });
    this.s = from ? copy(from) : this.k.begin(o.seed ?? 1, { first: false, lastNight: [], rivals: o.level ?? 0 });
    if (from || o.game) return;
    family(this.s);
    for (const v of Object.values(this.s.slices.court.vows)) v.state = 'broken';
    o.change?.(this.s);
  }
  get now(): Minute { return this.s.slices.time.now; }
  get day(): Int { return Math.floor(this.now / DAY); }
  /** Lets time run until noon of that day. The world goes on when your reign is over. */
  until(day: Int): this {
    const end = day * DAY + 720;
    this.keep();
    for (let still = 0, kept = this.now; this.now < end;) {
      const { now } = this, me = this.s.slices.court.leader, body = this.s.slices.time.bodies[me]?.at;
      // Asking for the form is slow, and on this ground you sit in your hall for as long as you live.
      const form = this.o.game || this.s.slices.chronicle.end ? this.k.view(this.s, me).can.find((f) => f.verb === 'wait' && !f.blocked) : null;
      const venue = form?.venue ?? 'hall', at = form?.at ?? (typeof body === 'string' ? body : 'l:two-ovens');
      this.s = this.k.play(this.s, act({ by: me, verb: 'wait', venue, at, until: end })).state;
      if ((still = this.now === now ? still + 1 : 0) > 200) throw new Error(`Day ${this.day} never ends.`);
      if (this.now > kept + 300 * DAY) { kept = this.now; this.keep(); }
    }
    this.keep();
    return this;
  }
  private keep(): void { for (const f of Object.values(this.s.facts)) if (f) this.all.set(f.id, f); }
  /** The same world once more, in the hands of a kernel that has never seen it. */
  twin(change: (s: State) => void = () => undefined, more: Partial<Options> = {}): Stage {
    const other = new Stage({ ...this.o, ...more }, this.s);
    for (const [x, at] of this.known) other.known.set(x, at);
    for (const [p, w] of this.rulers) other.rulers.set(p, w);
    for (const [w, council] of this.sat) other.sat.set(w, council);
    for (const [id, f] of this.all) other.all.set(id, f);
    change(other.s);
    return other;
  }
  /** The head of a power now. Null: nobody. */
  head(w: PowerId): PersonId | null { return this.s.slices.rivals.powers[w]?.head ?? null; }
  facts<K extends FactKind>(...kinds: K[]): FactOf<K>[] { return [...this.all.values()].filter((f): f is FactOf<K> => (kinds as FactKind[]).includes(f.kind)); }
  /** The powers a fact has to do with: whoever did it, whoever it happened to, and whoever it names. */
  about(f: Fact): Set<PowerId> {
    const named = Object.values(f.data ?? {}).filter((x): x is PowerId => typeof x === 'string' && x.startsWith('w:'));
    return new Set([...[f.by, ...f.who].flatMap((p) => (p && houseOf(p, this.s)) ?? []), ...named]);
  }
  /** All acts Rivals has handed in, each with its move. */
  get acts(): { a: Act; m: Move }[] { return this.moves.flatMap((m) => m.acts.map((a) => ({ a, m }))); }
  /** What came back as impossible, of all that Rivals has handed in. What a ruler was sent into by somebody else's answer is not its doing. */
  get refused(): FactOf<'cannot'>[] {
    const theirs = new Set(this.acts.map(({ a }) => JSON.stringify(a)));
    return this.facts('cannot').filter((f) => theirs.has(JSON.stringify(f.act)));
  }
  /** Every power a person, or a place, has ever belonged to. A house of today may not be the house of the day in question. */
  houses(x: PersonId | PlaceId): Set<PowerId | null> {
    const at = base(x.startsWith('l:') ? (x as PlaceId) : (this.s.slices.court.people[x as PersonId]?.home ?? 'l:none'));
    return new Set([x.startsWith('p:') ? (this.rulers.get(x as PersonId) ?? null) : null, townsOf(this.o).find((t) => t.id === at)?.of ?? null,
      this.s.slices.land.places[at]?.answersTo ?? null, ...this.facts('place.joined').filter((f) => f.where === at).map((f) => f.data.to)]);
  }
  /**
   * The days on which a ruler sat down to think: by `Mood.turns`. That field is optional, so if no mood is kept, whenever Rivals looked through their eyes
   * and asked for ties, as Rivals 11, step 3 has it in every turn.
   */
  turns(w: PowerId): Int[] {
    const kept = this.s.slices.rivals.moods?.[w] !== undefined, searched = (m: Move): boolean => m.asked.some((a) => a.what === 'land.ties');
    const thought = this.moves.filter((m) => m.on !== 'begin' && (kept ? m.turned.includes(w) : m.saw.includes(rulerAt(w)) && searched(m)));
    return [...new Set(thought.map((m) => Math.floor(m.at / DAY)))];
  }
}
/** Something happens on that day, at noon. Whoever stands in `seenBy` knows it at once, and Court carries it on from there. */
export function happens(s: State, day: Int, f: NewFact): void {
  const at = Math.max(day * DAY + 720, s.slices.time.now), { queue } = s.slices.time;
  const item = { at, lane: 3 as const, began: s.slices.time.now, tie: 0, seq: s.slices.time.seq++,
    what: { due: { at, to: 'affairs' as const, what: 'stage', data: copy({ ...f, at }) as unknown as Json } } };
  const i = queue.findIndex((q) => q.at > at || (q.at === at && q.lane > 3));
  queue.splice(i < 0 ? queue.length : i, 0, item);
}
export const dies = (s: State, day: Int, who: PersonId): void => {
  const at = s.slices.court.people[who]!.home;
  happens(s, day, event('person.died', { where: at, who: [who], data: { of: 'age' },
    seenBy: Object.values(s.slices.court.people).filter((p) => p.home === at && p.id !== who).map((p) => p.id) }));
};
/** Somebody tells a ruler something about a place. It stands in their View from now on, with the name of the teller, and it need not be true. */
export function tell(s: State, w: PowerId, at: PlaceId, word: Word): void {
  const said: Word = { how: 'told', from: voiceOf(seat(w)), at: s.slices.time.now, ...word }, told = toldIn(s), who = rulerAt(w);
  s.ext['stage'] = { ...told, [w]: { ...told[w], [at]: { ...told[w]?.[at], ...said } } } as unknown as Json;
  const claims = said.whose ? goal('holds', said.whose, at) : said.holder ? goal('holds', said.holder, at) : null, id: FactId = `f:${s.slices.time.seq++}`;
  s.facts[id] = { id, at: s.slices.time.now, where: seat(w), by: said.from!, who: [who], act: null, charges: [], cause: [], seenBy: [who], kind: 'said',
    data: { claims } };
  for (const x of [at, who, said.from!, ...(said.whose ? [said.whose] : [])]) (s.about[x] ??= []).push(id);
  (s.slices.court.heard[who] ??= []).push({ fact: id, as: { claims }, from: said.from!, at: s.slices.time.now, how: said.how! });
}

// ------------------------------------------------------------------ 7. Finding things

/** The aims with which somebody comes to hurt. */
export const HARM: readonly Aim[] = ['take', 'raid', 'burn'];
export const isHarm = (a: Pick<Act, 'say'>): boolean => a.say !== null && HARM.includes(a.say.aim);
/** What a sentence, or an act with one, is about. */
export const names = (x: Pick<Sentence, 'about' | 'at'>, ...any: (Ref | null)[]): boolean => any.some((r) => r !== null && (x.about === r || x.at === r));
/** Orders to go and hurt somebody, and calls to arms for it. What is only shown to a council is none. */
export const attacks = (x: Stage, w?: PowerId): { a: Act; m: Move }[] => x.acts.filter(({ a }) => (a.verb === 'order' || a.verb === 'call') && isHarm(a)
  && (!w || a.by === rulerAt(w)));
/** Everything a ruler planned or did after some day, as sentences. */
export const wills = (x: Stage, w: PowerId, from: Int = 0): Sentence[] => x.moves.filter((m) => m.at >= from * DAY).flatMap((m) => [
  ...(m.plans[w] ?? []), ...m.acts.filter((a) => (a.by === rulerAt(w) || a.by === x.head(w)) && a.say).map((a) => a.say!)]);
/** Every fact that led to this one, the nearest first. */
export function causes(x: Stage, f: Pick<Fact, 'cause'>): Fact[] {
  const found = new Map<FactId, Fact>(), next = [...f.cause];
  for (let id = next.shift(); id; id = next.shift()) { const c = x.all.get(id); if (c && !found.has(id)) { found.set(id, c); next.push(...c.cause); } }
  return [...found.values()];
}
/** A band has come to hurt a place, whatever came of it. */
export interface Blow { at: Minute; where: PlaceId; by: PowerId; from: Fact }
export function blows(x: Stage): Blow[] {
  const seen = new Set<string>();
  // Of the two facts that a field makes, the attackers' own is the one with their act, and `of` is whose men they were.
  return x.facts('raid.done', 'field.won', 'field.lost').flatMap((f): Blow[] => {
    if (!f.act || !f.where || !isHarm(f.act) || !f.data.of || seen.has(`${f.at} ${f.where}`)) return [];
    seen.add(`${f.at} ${f.where}`);
    return [{ at: f.at, where: f.where, by: f.data.of, from: f }];
  });
}
/** Makes a thing once for each key. A world that has been lived through is looked at by many tests and changed by none. */
export function once<K, T>(make: (key: K) => T): (key: K) => T {
  const made = new Map<K, T>();
  return (key) => { if (!made.has(key)) made.set(key, make(key)); return made.get(key)!; };
}
export const seeds = (n: Int): Int[] => Array.from({ length: n }, (_, i) => i + 1);
export const count = <T>(of: readonly T[], hold: (x: T) => boolean): Int => of.filter(hold).length;
/** What a ruler makes of each way when Rivals 11, step 5 asks them: they like arms best, or they like words best. `more` speaks for everybody else. */
export const fond = (of: 'arms' | 'words', more?: Options['says']): NonNullable<Options['says']> =>
  (who, a, s) => more?.(who, a, s) ?? (a.by === who ? (isHarm(a) === (of === 'arms') ? 'as-you-would' : 'own-way') : null);
/** Whether somebody sits on the council of any ruler. */
export const isCouncil = (who: PersonId, s: Readonly<State>): boolean => Object.values(s.slices.rivals.powers).some((w) => w.council.includes(who));
/** Whoever holds a place now. */
export const holderNow = (x: Stage, at: PlaceId): PersonId | null => x.s.slices.land.places[at]?.holder ?? null;
