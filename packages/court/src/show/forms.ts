/** What somebody could say now, to whom, and why not. */
import type { Aim, FactId, Form, Goal, Minute, PersonId, PlaceId, PostId, PowerId, Ref, Venue } from '@holds/contracts';
import { alive, base, byId, type C, goal, headOf, holdsPlace, leaderOf, now, once, ownPower, personOf, placeOf, powerOf, present, some, weighty, YEAR } from '../look.ts';
import { believedAt, leavesAt } from '../news/riders.ts';
import type { Numbers } from '../numbers.ts';
import { freePosts, postAt } from '../say/posts.ts';

const AIMS: readonly Aim[] = [
  'hold', 'open', 'guard', 'find-out', 'count', 'bring', 'feed', 'collect', 'spend', 'build', 'win-over', 'settle', 'marry', 'promise', 'govern', 'send-word', 'take', 'raid', 'burn',
  'chase', 'escort', 'cross', 'come-back', 'leave', 'wake-me', 'keep-from-me', 'decide-yourself',
];
const PARTS: Form['parts'] = ['aim', 'about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];
const form = (f: Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>): Form => ({ to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], ...f });
const NOTS: NonNullable<Form['nots']> = (['burn', 'promise', 'cross', 'take', 'chase', 'open'] as const).map((aim) => ({ aim, about: null }));
/** What somebody could bring up: the last things they have heard of. */
const SPOKEN = 12;

export function forms(who: PersonId, c: C, n: Numbers): Form[] {
  const s = c.s, t = now(s), here = placeOf(who, s), leader = who === leaderOf(s), own = headOf(who, s) ?? (leader ? ownPower(s) : null);
  // Between two places a leader still has whoever rides along, and a rider.
  const talk = leader ? s.slices.affairs.meeting : null, spot: PlaceId | null = talk?.at ?? here;
  if ((!leader && !own) || spot === null || (leader && s.slices.chronicle.end)) return [];
  const room = present(base(spot), s).filter((p) => p !== who), near = talk ? talk.who.filter((p) => p !== who) : room, venue: Venue = talk?.venue ?? 'table';
  const weight = weighty(s), whose = new Map<PersonId, PowerId | null>(), isMine = (p: PersonId): boolean => { if (!whose.has(p)) whose.set(p, powerOf(p, s)); return own !== null && whose.get(p) === own.id; }, mine = near.filter(isMine), guests = near.filter((p) => !mine.includes(p));
  const others = (to: readonly PersonId[]): PersonId[] => (talk ? talk.who.filter((p) => !to.includes(p) && p !== who) : []), hall = talk ? near : room.filter((p) => weight.has(p));

  const { places } = s.slices.land, { powers } = s.slices.rivals, all = Object.values(places).sort(byId), stock = (own && places[own.seat]?.stock) ?? { grain: 0, silver: 0, hands: 0 };
  const facts = once((c.mine.heard[who] ?? []).slice(-3 * SPOKEN).reverse().map((h) => h.fact)).slice(0, SPOKEN);
  const spots = (Object.keys(s.slices.affairs.spots) as PlaceId[]).filter((x) => x.includes('/') && base(x) === base(spot)).sort();
  const people = (Object.keys(c.mine.people) as PersonId[]).filter((p) => p !== who && alive(p, s) && (weight.has(p) || base(personOf(p, s)!.home) === base(spot)));
  const states = (Object.keys(powers) as PowerId[]).sort().filter((w) => w !== own?.id), about: Ref[] = [...all.map((p) => p.id), ...spots, ...people, ...states, 's:grain', 's:silver', 's:hands', ...facts];
  const bands = own ? Object.values(s.slices.war.bands).filter((b) => b.of === own.id && (typeof b.at !== 'string' || base(b.at) === base(spot))).sort(byId).map((b) => b.id) : [];
  const means = { stock: { grain: stock.grain, silver: stock.silver, hands: Math.min(40, stock.hands) }, bands, people: mine };
  const goals = { sign: [...all.slice(0, 6).map((p) => goal('comes', who, p.id)), ...facts.slice(0, 3).map((f) => goal('learns', who, f))], why: [...facts, ...(own ? [goal('holds', own.id, own.seat)] : [])] };

  const mineOnly = own ? all.filter((p) => p.answersTo === own.id).map((p) => p.id) : [], single = (p: PersonId): boolean => (personOf(p, s)?.born ?? t) <= t - 18 * YEAR && !personOf(p, s)!.kin.some((k) => k.as === 'spouse' && alive(k.who, s));
  /** Everything one could give or be asked for: goods, a place, an evening, one's own hand or a child's. */
  const kin = personOf(who, s)!.kin.filter((k) => k.as !== 'spouse' && alive(k.who, s)).map((k) => k.who), hands = [who, ...kin].filter(single), wards = kin.filter((p) => (personOf(p, s)?.born ?? 0) > t - 16 * YEAR);
  const gives = (to: readonly PersonId[]): Goal[] => [
    ...to.flatMap((p) => [
      goal('gets', p, 's:grain', Math.max(1, stock.grain)), goal('gets', p, 's:silver', Math.max(1, stock.silver)), ...mineOnly.filter((x) => x !== own!.seat).map((x) => goal('gets', p, x)),
      ...freeOf().map((x) => goal('holds', p, x)), ...(single(p) ? hands.map((x) => goal('marries', x, p)) : []), ...wards.map((x) => goal('stays', x, p)),
    ]),
    ...all.map((p) => goal('comes', who, p.id)), ...(own ? [goal('holds', own.id, base(spot)), goal('stays', who, own.seat)] : []),
  ];
  const wants = (to: readonly PersonId[]): Goal[] => to.flatMap((p) => {
    const held = holdsPlace(p, s), theirs = headOf(p, s), roof = personOf(p, s)!.kin.map((k) => k.who).filter((x) => alive(x, s));
    return [
      goal('stays', p, null), ...(own ? [goal('stays', p, own.id), ...(held && held !== own.seat ? [goal('stays', held, own.id), goal('gets', own.id, held)] : [])] : []), ...(own ? [goal('comes', p, own.seat)] : []),
      goal('gets', who, 's:grain', theirs || held ? places[theirs?.seat ?? held!]?.stock.grain ?? 1 : 1), goal('gets', who, 's:silver', theirs || held ? places[theirs?.seat ?? held!]?.stock.silver ?? 1 : 1),
      ...(single(p) ? hands.map((x) => goal('marries', p, x)) : []), ...roof.filter(single).flatMap((x) => hands.map((y) => goal('marries', x, y))),
      ...roof.filter((x) => (personOf(x, s)?.born ?? 0) > t - 16 * YEAR).map((x) => goal('stays', x, who)),
    ];
  }).filter((g) => g.n !== 0);
  function freeOf(): PostId[] { return own ? freePosts(own.id, s) : []; }

  const list: Form[] = [], add = (f: Form): void => { if (f.to.length > 0) list.push(f); };
  add(form({ verb: 'order', at: spot, venue, to: mine, about, aims: [...AIMS], parts: PARTS, means, goals, nots: NOTS, seenBy: others(mine) }));
  add(form({ verb: 'ask', at: spot, venue, to: near, about, seenBy: others(near) }));
  add(form({ verb: 'tell', at: spot, venue, to: near, about: facts, goals: { claim: claims() }, seenBy: others(near) }));
  add(form({ verb: 'promise', at: spot, venue, to: near, about: facts, aims: ['promise'], parts: ['by'], goals: { give: gives(near) }, seenBy: others(near) }));
  const offered = offersFrom(near);
  if (offered.length > 0) add(form({ verb: 'promise', at: spot, venue, to: near, about: offered, seenBy: others(near) }));
  add(form({ verb: 'name', at: spot, venue, to: near, upTo: 6, about: [...facts, ...(own ? [own.id] : [])], seenBy: others(near) }));
  add(form({ verb: 'show', at: spot, venue, to: mine, upTo: 6, about: [...all.map((p) => p.id), ...spots, ...states], aims: [...AIMS], parts: ['aim', 'about', 'by', 'means', 'why'], means, goals, seenBy: others(mine) }));
  if (talk || !leader) add(form({ verb: 'offer', at: spot, venue, to: guests, about: [...all.map((p) => p.id), ...states, ...freeOf()], goals: { give: gives(guests), want: wants(guests) }, seenBy: others(guests) }));
  const guestsWhoRule = guests.filter((p) => headOf(p, s));
  if (own && guestsWhoRule.length > 0 && (talk || !leader)) add(form({ verb: 'offer', at: spot, venue, to: guestsWhoRule, ...leagueWith(guestsWhoRule), seenBy: others(guestsWhoRule) }));
  if (talk || !leader) add(form({ verb: 'refuse', at: spot, venue, to: near, about: once([...facts, ...offered, ...states, ...all.map((p) => p.id)]), seenBy: others(near) }));
  if (leader) {
    add(form({ verb: 'swear', at: spot, venue: talk ? venue : 'hall', to: near, seenBy: talk ? others(near) : hall, about: facts, aims: ['promise'], parts: ['by'], goals: { give: gives(near), want: wants(near) } }));
    add(form({ verb: 'judge', at: spot, venue: talk ? venue : 'hall', to: mine, seenBy: talk ? others(mine) : hall, about: facts, goals: { want: mine.flatMap((p) => [goal('loses', p, 's:silver', 2), goal('is-away', p, own?.seat ?? null)]) } }));
    if (talk) add(form({ verb: 'threaten', at: spot, venue, to: near, aims: ['promise'], parts: ['by'], goals: { give: near.map((p) => goal('loses', p, base(personOf(p, s)!.home))) }, seenBy: others(near) }));
  }
  if (own) {
    const heirs = once([...personOf(who, s)!.kin.map((k) => k.who), ...own.council, ...(own.heir ? [own.heir] : [])]).filter((p) => alive(p, s) && room.includes(p) && (!talk || talk.who.includes(p)));
    add(form({ verb: 'name', at: spot, venue: 'hall', to: heirs, about: [own.id], seenBy: hall }));
    const posts = Object.values(c.mine.posts).filter((p) => p.of === own.id).sort(byId), empty = posts.filter((p) => p.who === null).map((p) => p.id), stay = near.filter((p) => !headOf(p, s) && (personOf(p, s)?.born ?? t) <= t - 16 * YEAR);
    if (empty.length > 0) add(form({ verb: 'appoint', at: spot, venue, to: stay, about: empty, seenBy: others(stay) }));
    const loose = mineOnly.filter((x) => places[x]!.holder === null).map((x) => postAt('governor', x));
    if (loose.length > 0) add(form({ verb: 'appoint', at: spot, venue, to: stay, about: loose, seenBy: others(stay) }));
    for (const p of posts) if (p.who && near.includes(p.who)) add(form({ verb: 'dismiss', at: spot, venue, to: [p.who], about: [p.id], seenBy: others([p.who]) }));
    if (!talk && base(spot) === own.seat) add(form({ verb: 'seat', at: spot, venue, to: mine, about: [1, 2, 3, 4, 5, 6, 7].map((x): PostId => `j:seat-${x}`) }));
    // From the twelfth year on a leader can hand over their own place.
    if (leader && t >= 12 * YEAR) add(form({ verb: 'appoint', at: spot, venue: 'hall', to: stay, about: [postAt('warden', own.seat)], seenBy: hall }));
  }
  return talk ? list : [...list, ...letters()];

  /** What somebody says is so, true or not. */
  function claims(): Goal[] {
    return own ? [goal('holds', own.id, base(spot!)), goal('comes', who, base(spot!)), ...states.slice(0, 12).map((w) => goal('loses', w, powers[w]!.seat)), goal('gets', own.id, 's:grain', Math.max(1, stock.grain))] : [];
  }
  /** Letters to those who hold something, rule or serve elsewhere. Without a rider at home none can go, and it says who is still out. */
  function letters(): Form[] {
    const far = once([...all.flatMap((p) => [p.holder, p.voice]), ...states.map((w) => powers[w]!.head), ...Object.values(c.mine.posts).filter((p) => p.of === own?.id).map((p) => p.who), ...bandsOut(), ...(own?.council ?? [])])
      .filter((p): p is PersonId => p !== null && p !== who && alive(p, s) && placeOf(p, s) !== here).sort();
    const ours = far.filter(isMine), theirs = far.filter((p) => !ours.includes(p)), rulers = theirs.filter((p) => headOf(p, s)), at = here!, leaves = leavesAt(who, s, n);
    const shut = leaves !== null && leaves > t ? { blocked: { who: null, key: 'blocked.no-rider', fact: null, at: leaves, text: c.ask.voice.text({ at: leaves, who: null, key: 'blocked.no-rider', slots: {}, fact: null, because: null }, s) } } : {};
    const ways = new Map<PersonId, Minute | null>();
    for (const p of far) ways.set(p, c.ask.land.travel(at, believedAt(who, p, s), leaves === null ? 'foot' : 'rider', t, s)?.minutes ?? null);
    const arrives = (list: readonly PersonId[]): NonNullable<Form['arrives']> =>
      Object.fromEntries(list.flatMap((p) => { const way = ways.get(p); return some(way) ? [[p, { value: t + way, saidBy: null, asOf: t, how: 'guessed' as const }]] : []; }));
    const letter = (verb: Form['verb'], to: PersonId[], more: Partial<Form>): Form[] => (to.length > 0 ? [form({ verb, at, venue: 'letter', to, arrives: arrives(to), ...more, ...shut })] : []);
    const empty = freeOf();
    const league = own && rulers.length > 0 ? letter('offer', rulers, leagueWith(rulers)) : [], offers = offersFrom(theirs);
    return [
      ...letter('order', ours, { about, aims: [...AIMS], parts: PARTS, means: { ...means, bands: [], people: [] }, goals, nots: NOTS }),
      ...letter('ask', far, { about }), ...letter('tell', far, { about: facts, goals: { claim: claims() } }),
      ...letter('offer', theirs, { about: [...all.map((p) => p.id), ...states], goals: { give: gives(theirs), want: wants(theirs) } }), ...league, ...letter('refuse', theirs, { about: [...facts, ...states, ...all.map((p) => p.id)] }),
      ...(offers.length > 0 ? letter('promise', theirs, { about: offers }) : []),
      ...letter('promise', far, { about: facts, aims: ['promise'], parts: ['by'], goals: { give: gives(far) } }),
      ...letter('threaten', theirs, { aims: ['promise'], parts: ['by'], goals: { give: theirs.map((p) => goal('loses', p, base(personOf(p, s)!.home))) } }),
      ...(empty.length > 0 ? letter('appoint', ours, { about: empty }) : []),
      ...ours.flatMap((p) => Object.values(c.mine.posts).filter((x) => x.of === own?.id && x.who === p).sort(byId).flatMap((x) => letter('dismiss', [p], { about: [x.id] }))),
    ];
  }
  /** What one ruler can put to another about a third, or about the two of them: whom it is against, what it is for, who comes, what each gets, and whose treaty has to go. */
  function leagueWith(rulers: PersonId[]): Partial<Form> {
    const treaties = Object.values(c.mine.vows).filter((v) => v.kind === 'treaty' && v.state === 'open' && madeKnown(v.by, v.to)), theirs = (p: PersonId): PowerId => headOf(p, s)!.id;
    return {
      about: [own!.id, ...states, ...all.map((p) => p.id)], aims: ['take', 'guard'], parts: ['aim', 'about', 'by', 'means', 'why'], means: { stock: {}, bands: [], people: [who, ...rulers] },
      goals: {
        why: goals.why, give: rulers.flatMap((p) => [...all.map((x) => goal('gets', p, x.id)), goal('stays', who, theirs(p))]),
        want: rulers.flatMap((p) => [goal('stays', p, own!.id), ...treaties.filter((v) => v.by === p || v.to.includes(p)).map((v) => goal('breaks', p, v.id))]),
      },
    };
  }
  /** What these people have offered and asked for. A promise about it says yes. */
  function offersFrom(list: readonly PersonId[]): FactId[] {
    return (c.mine.heard[who] ?? []).flatMap((h) => { const f = s.facts[h.fact]; return f?.kind === 'asked' && f.by && list.includes(f.by) && f.who.includes(who) && t - f.at < YEAR ? [f.id] : []; });
  }
  function bandsOut(): PersonId[] { return Object.values(s.slices.war.bands).filter((b) => b.of === own?.id).map((b) => b.captain); }
  function madeKnown(by: PersonId, to: PersonId[]): boolean { return by === who || to.includes(who) || (c.mine.heard[who] ?? []).some((h) => { const f = s.facts[h.fact]; return f?.kind === 'vow.made' && f.by === by; }); }
}
