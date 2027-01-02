/** What somebody could say now, to whom, and why not. */
import type { Aim, Form, Goal, Line, Minute, PersonId, PlaceId, PostId, PowerId, Ref, Venue } from '@holds/contracts';
import { alive, base, byId, type C, DAY, goal, headOf, leaderOf, now, once, ownPower, personOf, placeOf, postsOf, powerOf, present, some, weighty, YEAR } from '../look.ts';
import { knowsOf } from './see.ts';
import { believedAt, leavesAt, leavingFor, wayFor } from '../news/riders.ts';
import type { Numbers } from '../numbers.ts';
import { freePosts, postAt } from '../say/posts.ts';
import { madeBy } from '../say/vows.ts';
import { counted, isAdult, mindOf, tradeOf } from './known.ts';

const AIMS: readonly Aim[] = [
  'hold', 'open', 'guard', 'find-out', 'count', 'bring', 'feed', 'collect', 'spend', 'build', 'win-over', 'settle', 'marry', 'promise', 'govern', 'send-word', 'take', 'raid', 'burn',
  'chase', 'escort', 'cross', 'come-back', 'leave', 'wake-me', 'keep-from-me', 'decide-yourself',
];
const PARTS: Form['parts'] = ['aim', 'about', 'at', 'by', 'means', 'doNot', 'ifThen', 'tellMe', 'why'];
const NOTS: NonNullable<Form['nots']> = (['burn', 'promise', 'cross', 'take', 'chase', 'open'] as const).map((aim) => ({ aim, about: null }));
type Shape = Pick<Form, 'verb' | 'at' | 'venue'> & Partial<Form>;
const form = (f: Shape): Form => ({ to: [], about: [], aims: [], parts: [], costs: 0, full: null, seenBy: [], ...f });
/** So many undertakings can run at once. */
const BEGUN = 3;

export function forms(who: PersonId, c: C, n: Numbers): Form[] {
  const s = c.s, t = now(s), here = placeOf(who, s), leader = who === leaderOf(s), own = headOf(who, s) ?? (leader ? ownPower(s) : null);
  // Between two places a leader still has whoever rides along, and a rider.
  const talk = leader ? s.slices.affairs.meeting : null, spot: PlaceId | null = talk?.at ?? here;
  if ((!leader && !own) || spot === null || (leader && s.slices.chronicle.end)) return [];
  const room = present(base(spot), s).filter((p) => p !== who), near = talk ? talk.who.filter((p) => p !== who) : room, venue: Venue = talk?.venue ?? 'table', weight = weighty(s), mind = mindOf(who, room, c, n);
  const whose = new Map<PersonId, PowerId | null>(), isMine = (p: PersonId): boolean => { if (!whose.has(p)) whose.set(p, powerOf(p, s)); return own !== null && whose.get(p) === own.id; };
  const mine = near.filter(isMine), guests = near.filter((p) => !mine.includes(p)), rulers = guests.filter((p) => headOf(p, s)), held = near.filter((p) => s.slices.war.taken[p]?.by === own?.id);
  /** Everybody in the talk hears it, and whoever is spoken to is taken out when it is said. */
  const others = (to: readonly PersonId[]): PersonId[] => (!talk ? [] : to.length === 1 ? near.filter((p) => p !== to[0]) : near), hall = talk ? near : room.filter((p) => weight.has(p)), aloud: Venue = talk ? venue : 'hall';

  const { places } = s.slices.land, { powers } = s.slices.rivals, all = Object.values(places).sort(byId).map((p) => p.id), stock = (own && places[own.seat]?.stock) ?? { grain: 0, silver: 0, hands: 0 };
  const { facts } = mind, spots = (Object.keys(s.slices.affairs.spots) as PlaceId[]).filter((x) => x.includes('/') && base(x) === base(spot)).sort();
  /** Whoever counts for something, whoever lives here, and the grown children of those who hold a place or rule, because somebody may want to marry them. */
  const wed = once([...weight, who].flatMap((p) => (p === who || headOf(p, s) || all.some((x) => places[x]!.holder === p) ? personOf(p, s)?.kin.filter((k) => k.as === 'child' || k.as === 'sibling' || p === who).map((k) => k.who) ?? [] : [])));
  const people = (Object.keys(c.mine.people) as PersonId[]).filter((p) => p !== who && !mind.gone(p) && (weight.has(p) || base(personOf(p, s)!.home) === base(spot) || (wed.includes(p) && isAdult(p, s))));
  const states = (Object.keys(powers) as PowerId[]).sort().filter((w) => w !== own?.id), begun = leader ? Object.values(s.slices.affairs.open).filter((a) => a.kind === 'undertaking' && a.of === who).map((a) => a.id).sort() : [];
  /** What somebody has with another that is about their own power: a peace that was offered to them, or somebody above them. They can say that it is over. */
  const bound: PowerId[] = own && (own.under !== null || Object.values(c.mine.vows).some((v) => v.kind === 'treaty' && v.state === 'open' && v.words.about === own.id && (v.by === who || v.to.includes(who)))) ? [own.id] : [];
  const about: Ref[] = [...all, ...spots, ...people, ...states, 's:grain', 's:silver', 's:hands', ...begun, ...facts];
  const bands = own ? Object.values(s.slices.war.bands).filter((b) => b.of === own.id && (typeof b.at !== 'string' || base(b.at) === base(spot))).sort(byId).map((b) => b.id) : [];
  const means = { stock: { grain: stock.grain, silver: stock.silver, hands: Math.min(40, stock.hands) }, bands, people: mine };
  const why = [...facts, ...(own ? [goal('holds', own.id, own.seat)] : [])], free = own ? freePosts(own.id, s) : [], trade = tradeOf(who, spot, mind, free, s), goals = { sign: [...all.slice(0, 6).map((p) => goal('comes', who, p)), ...facts.slice(0, 3).map((f) => goal('learns', who, f))], why };

  const list: Form[] = [], add = (...found: Form[]): void => { for (const f of found) if (f.to.length > 0) list.push(f); };
  /** The leader names a reason and a day with whatever they say, if they like. Others also say things plainly, so they have both. */
  const said = (f: Shape, parts: Form['parts'] = [], reasons: NonNullable<Form['goals']>['why'] = why): Form[] => {
    const full = form({ ...f, aims: ['promise'], parts: [...parts, 'why'], goals: { ...f.goals, why: reasons } });
    return leader ? [full] : [form(f), full];
  };
  const at = (verb: Form['verb'], to: PersonId[], more: Partial<Form> = {}): Shape => ({ verb, at: spot, venue, to, seenBy: others(to), ...more });
  const loud = (verb: Form['verb'], to: PersonId[], more: Partial<Form> = {}): Shape => ({ ...at(verb, to, more), venue: aloud, seenBy: talk ? others(to) : hall });

  add(form(at('order', mine, { about, aims: [...AIMS], parts: PARTS, means, goals, nots: NOTS })));
  add(form(at('ask', near, { about: once([...about, ...mind.answers]), ...(leader ? {} : { goals: { want: asks(near) } }) })));
  add(...said(at('tell', near, { about: facts, goals: { claim: claims() } })));
  add(...said(at('promise', near, { about: facts, goals: { give: trade.gives(near) } }), ['by']));
  const offered = mind.offers(near), blames = once([...facts, ...offered]);
  if (offered.length > 0) add(form(at('promise', near, { about: offered })));
  add(form(at('name', near, { upTo: 6, about: [...facts, ...(own ? [own.id] : []), ...(unnamed() ? [who] : [])] })));
  // A plan is shown to those who sit round the table, all of them at once if one likes.
  const seated = (leader ? c.mine.seats.filter(some) : own!.council).filter((p) => near.includes(p));
  add(form(at('show', seated, { upTo: Math.max(6, seated.length), about, aims: [...AIMS], parts: PARTS, means, goals: { ...goals, give: trade.gives(guests), want: trade.wants(guests) }, nots: NOTS })));
  if (talk || !leader) {
    add(...said(at('offer', guests, { about: [...all, ...states, ...free], goals: { give: trade.gives(guests), want: trade.wants(guests) } }), ['by']));
    if (own && rulers.length > 0) add(form(at('offer', rulers, leagueWith(rulers))));
  }
  add(...said(at('refuse', near, { about: once([...blames, ...bound, ...states, ...all, ...free]) })));
  if (leader) {
    add(...said(loud('swear', near, { about: facts, goals: { give: trade.gives(near), want: trade.wants(near) } }), ['by']));
    const judged = once([...mine, ...held]).filter((p) => !headOf(p, s));
    add(...said(loud('judge', judged, { about: facts, goals: { give: restored(), want: judged.flatMap(sentences) } })));
    add(...said(at('threaten', near, { goals: { give: near.map((p) => goal('loses', p, base(personOf(p, s)!.home))) } }), ['by']));
    const wishes = hall.length > 1 ? trade.wishes() : [];
    if (wishes.length > 0) add(form({ ...loud('order', mine, { goals: { want: wishes } }), seenBy: hall, ...(begun.length >= BEGUN ? { blocked: line('blocked.three-begun', t) } : {}) }));
  }
  if (own) {
    const heirs = once([...personOf(who, s)!.kin.map((k) => k.who), ...own.council, ...(own.heir ? [own.heir] : [])]).filter((p) => alive(p, s) && near.includes(p));
    add(form({ verb: 'name', at: spot, venue: 'hall', to: heirs, about: [own.id], seenBy: hall }));
    const posts = Object.values(c.mine.posts).filter((p) => p.of === own.id).sort(byId), stay = near.filter((p) => !headOf(p, s) && (personOf(p, s)?.born ?? t) <= t - 16 * YEAR), loose = all.filter((x) => places[x]!.answersTo === own.id && places[x]!.holder === null).map((x) => postAt('governor', x));
    if (free.length > 0) add(form(at('appoint', stay, { about: free })));
    if (loose.length > 0) add(form(at('appoint', stay, { about: loose })));
    for (const p of posts) if (p.who && near.includes(p.who)) add(...said(at('dismiss', [p.who], { about: [p.id] }), [], reasonsFor(p.who)));
    if (leader && !talk && base(spot) === own.seat) add(form(at('seat', mine, { about: [1, 2, 3, 4, 5, 6, 7].map((x): PostId => `j:seat-${x}`) })));
    // From the twelfth year on a leader can hand over their own place, at home and before everybody, not in the middle of a talk.
    if (leader && !talk && base(spot) === own.seat && t >= 12 * YEAR) add(form({ ...loud('appoint', stay, { about: [postAt('warden', own.seat)] }), venue: 'hall' }));
  }
  return talk ? list : [...list, ...letters()];

  function line(key: string, when: Minute): Line { return { who: null, key, fact: null, at: when, text: c.ask.voice.text({ at: when, who: null, key, slots: {}, fact: null, because: null }, s) }; }
  /** The house asks a new leader for a name on the first night, and not again. */
  function unnamed(): boolean { return leader && t < 2 * DAY && !(s.about[who] ?? []).some((id) => { const f = s.facts[id]; return f?.kind === 'named' && f.by === who && f.act?.about === who; }); }
  /** What somebody says is so, true or not. */
  function claims(): Goal[] {
    return own ? [goal('holds', own.id, base(spot!)), goal('comes', who, base(spot!)), ...states.slice(0, 12).map((w) => goal('loses', w, powers[w]!.seat)), goal('gets', own.id, 's:grain', Math.max(1, stock.grain)), ...(leader ? [] : states.map((w) => goal('holds', who, w)))] : [];
  }
  /** What one ruler asks of another: what they could give, or a roof, if they have lost their own. */
  function asks(to: readonly PersonId[]): Goal[] { return [...trade.wants(to), ...to.flatMap((p) => { const w = headOf(p, s); return w ? [goal('stays', who, w.seat)] : []; })]; }
  /** A fine, a post taken back, going away, or death. To let somebody go free is to choose none of these. */
  function sentences(p: PersonId): Goal[] { return [goal('pays', p, 's:silver', 20), ...postsOf(p, s).filter((x) => x.of === own?.id).map((x) => goal('loses', p, x.id)), goal('is-away', p, own?.seat ?? null), goal('dies', p)]; }
  /** What can be given back to those who were wronged, by whatever one speaks of. */
  function restored(): Goal[] { return once(facts.flatMap((f) => s.facts[f]!.who)).filter((p) => p !== who && !mind.gone(p)).flatMap((p) => [goal('gets', p, 's:grain', Math.max(1, stock.grain)), goal('gets', p, 's:silver', Math.max(1, stock.silver))]); }
  /** A judgement on somebody is a reason to take their post, however long ago it was. */
  function reasonsFor(p: PersonId): NonNullable<NonNullable<Form['goals']>['why']> { return once([...why, ...(c.mine.heard[who] ?? []).map((h) => h.fact).filter((f) => s.facts[f]?.kind === 'judged' && s.facts[f]!.who.includes(p))]); }
  /** What one ruler can put to another about a third, or about the two of them: whom it is against, what it is for, who comes, what each gets, and whose treaty has to go. */
  function leagueWith(to: PersonId[]): Partial<Form> {
    const treaties = Object.values(c.mine.vows).filter((v) => v.kind === 'treaty' && v.state === 'open' && knowsOf(madeBy(v, s), who, s, n.keepHeard) && (v.by === who || v.to.includes(who) || v.heard.includes(who))), theirs = (p: PersonId): PowerId => headOf(p, s)!.id;
    return {
      about: [own!.id, ...states, ...all], aims: ['take', 'guard'], parts: ['aim', 'about', 'by', 'means', 'why'], means: { stock: {}, bands: [], people: [who, ...states.map((w) => powers[w]!.head).filter((p): p is PersonId => p !== null && p !== who)] },
      goals: {
        why, give: to.flatMap((p) => [goal('gets', p, 's:silver', Math.max(1, stock.silver)), goal('gets', p, 's:grain', Math.max(1, stock.grain)), ...all.map((x) => goal('gets', p, x)), goal('stays', who, theirs(p))]),
        want: to.flatMap((p) => [goal('stays', p, own!.id), ...treaties.filter((v) => v.by === p || v.to.includes(p)).map((v) => goal('breaks', p, v.id))]),
      },
    };
  }

  /** Letters to those who hold something, rule or serve elsewhere. Without a rider at home none can go, and where snow or tents lie on the way neither. */
  function letters(): Form[] {
    const out = Object.values(s.slices.war.bands).filter((b) => b.of === own?.id).map((b) => b.captain);
    const far = once([...all.flatMap((x) => [places[x]!.holder, places[x]!.voice]), ...states.map((w) => powers[w]!.head), ...Object.values(c.mine.posts).filter((p) => p.of === own?.id).map((p) => p.who), ...out, ...(own?.council ?? []),
      // Somebody of whose death nobody here has heard can still be written to. After a year everybody has.
      ...(Object.keys(c.mine.people) as PersonId[]).filter((p) => { const { dead } = c.mine.people[p]!; return dead !== null && dead >= 0 && t - dead < YEAR && !mind.gone(p) && counted(p, s); })])
      .filter((p): p is PersonId => p !== null && p !== who && !mind.gone(p) && !(alive(p, s) && placeOf(p, s) === here)).sort();
    const leaves = leavesAt(who, s, n), none = leaves !== null && leaves > t, ways = new Map<PlaceId, Minute | null>(), found: Form[] = [];
    /** When it would be there. Whatever is written in one minute to one place goes with one rider, also when that was the last one. */
    const arrival = (x: PlaceId): Minute | null => { if (!ways.has(x)) ways.set(x, x === here ? t : leavingFor(who, x, s) ?? (none ? null : ((w) => w && (leaves ?? t) + w.minutes)(wayFor(who, x, leaves, c)))); return ways.get(x)!; };
    const goes = new Map(far.map((p) => [p, arrival(believedAt(who, p, s))])), open = far.filter((p) => some(goes.get(p))), shut = far.filter((p) => !some(goes.get(p))), no = line(none ? 'blocked.no-rider' : 'blocked.no-way', leaves ?? t);
    for (const [to, blocked] of [[open, null], [shut, no]] as const) {
      const ours = to.filter(isMine), theirs = to.filter((p) => !ours.includes(p)), heads = theirs.filter((p) => headOf(p, s)), offers = mind.offers(to), inside = theirs.filter((p) => all.some((x) => places[x]!.holder === p || places[x]!.voice === p));
      const arrives = (some_: readonly PersonId[]): NonNullable<Form['arrives']> => Object.fromEntries(some_.map((p) => [p, { value: goes.get(p)!, saidBy: null, asOf: t, how: 'guessed' as const }]));
      const letter = (verb: Form['verb'], list_: PersonId[], more: Partial<Form> = {}): Shape => ({ verb, at: here!, venue: 'letter', to: list_, ...more, ...(blocked ? { blocked } : { arrives: arrives(list_) }) });
      const put = (...some_: Form[]): void => { for (const f of some_) if (f.to.length > 0) found.push(f); };
      put(form(letter('order', ours, { about, aims: [...AIMS], parts: PARTS, means: { ...means, bands: [], people: [] }, goals, nots: NOTS })));
      put(form(letter('ask', to, { about, ...(leader ? {} : { goals: { want: asks(to) } }) })));
      put(...said(letter('tell', to, { about: facts, goals: { claim: claims() } })));
      put(...said(letter('offer', theirs, { about: [...all, ...states], goals: { give: trade.gives(theirs), want: trade.wants(theirs) } }), ['by']));
      if (own && heads.length > 0) put(form(letter('offer', heads, leagueWith(heads))));
      // A letter at night to somebody inside: what it is worth to them that a gate stands open.
      put(form(letter('offer', inside, { about: all, aims: ['open'], parts: ['about', 'by', 'why'], goals: { why, give: trade.gives(inside) } })));
      put(...said(letter('refuse', theirs, { about: once([...facts, ...offers, ...bound, ...states, ...all]) })));
      if (offers.length > 0) put(form(letter('promise', to, { about: offers })));
      put(...said(letter('promise', to, { about: facts, goals: { give: trade.gives(to) } }), ['by']));
      put(...said(letter('threaten', theirs, { goals: { give: theirs.map((p) => goal('loses', p, base(personOf(p, s)!.home))) } }), ['by']));
      if (free.length > 0) put(form(letter('appoint', ours, { about: free })));
      for (const p of ours) for (const x of postsOf(p, s).filter((y) => y.of === own?.id).sort(byId)) put(...said(letter('dismiss', [p], { about: [x.id] }), [], reasonsFor(p)));
      if (leader) {
        put(...said(letter('judge', ours, { about: facts, goals: { give: restored(), want: ours.flatMap(sentences) } })));
        put(form(letter('name', to, { about: facts })));
      }
    }
    return found;
  }
}
