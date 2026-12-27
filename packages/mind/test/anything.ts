/** Anything a leader could do to somebody here: for trials that need hundreds of acts nobody has chosen. */
import type { Act, Aim, Fact, FactId, FactKind, Goal, PersonId, PlaceId, Ref, Sentence, Venue } from '@holds/contracts';
import { charge } from '../src/person/charge.ts';
import { AIM } from '../src/person/charge.ts';
import { DAY, dice, goal, say, type World, YOU } from './world.ts';

const VERBS = ['order', 'order', 'order', 'ask', 'offer', 'offer', 'promise', 'threaten', 'refuse', 'share', 'tell', 'tell', 'show', 'see', 'appoint', 'dismiss', 'seat', 'judge', 'judge', 'name', 'call'] as const;
const VENUES: readonly Venue[] = ['hall', 'hall', 'table', 'road', 'letter'];
/** One act, drawn by its number. `who` is always the one it is done to, or one of those who stand by. */
export function anyAct(w: World, who: PersonId, n: number, on: boolean, more: Partial<Act> = {}): Act {
  const d = dice(n), pick = <X>(from: readonly X[], what: string): X => d.pick(from, 'act', what), s = w.s, card = s.slices.mind.cards[who]!;
  const people = [...card.talksTo, ...card.caresFor, ...card.watches], places = Object.keys(s.slices.land.places) as PlaceId[], posts = Object.keys(s.slices.court.posts) as Ref[];
  const to = on ? who : pick(people, 'to'), verb = pick(VERBS, 'verb'), venue = pick(VENUES, 'venue'), aims = Object.keys(AIM) as Aim[];
  const refs: Ref[] = [pick(places, 'place'), pick(people, 'person'), pick(posts, 'post'), 's:silver', 's:grain'];
  const thing = (what: string): Goal => {
    const kind = d.int(0, 9, 'act', what, 'kind');
    if (kind === 0) return card.want;
    if (kind === 1) return card.settlesFor;
    if (kind === 2) return goal('gets', to, pick(['t:rest', 't:freedom', 't:seat'] as const, `${what}self`));
    return kind < 6 ? goal('gets', to, 's:silver', d.int(1, 60, what)) : kind < 8 ? goal('gets', to, 's:grain', d.int(4, 200, what)) : goal('gets', to, pick(refs, what));
  };
  const sentence = (): Sentence => say(pick(aims, 'aim'), pick(refs, 'about'), {
    by: d.chance(500, 'by') ? w.now + d.int(2, 40, 'day') * DAY : null, why: d.chance(500, 'why') ? goal('comes', 'w:hills', pick(places, 'whither')) : null,
    doNot: d.chance(300, 'not') ? { aim: pick(aims, 'ban'), about: pick(refs, 'banned') } : null, left: d.chance(250, 'open') ? ['means', 'ifThen', 'tellMe'] : [],
  });
  const before = venue === 'letter' ? [] : [...new Set([...(on ? [] : [who]), ...(d.chance(500, 'company') ? people.slice(0, 3) : [])])].filter((x) => x !== to);
  const base = w.act(verb, [to], { venue: on || venue !== 'letter' ? venue : 'hall', before: on || venue !== 'letter' ? before : [who], ...more });
  const past = (s.about[to] ?? []).at(-1) as FactId | undefined, loss = goal(pick(['loses', 'pays', 'loses', 'dies'] as const, 'loss'), to, pick(['s:silver', 's:grain', pick(refs, 'taken')] as const, 'what'));
  switch (verb) {
    case 'order': case 'call': return { ...base, say: verb === 'call' ? { ...sentence(), aim: pick(['take', 'hold'] as const, 'war') } : sentence() };
    case 'offer': return { ...base, give: [thing('give')], want: [thing('want')].map((g) => ({ ...g, who: YOU })) };
    case 'promise': return { ...base, give: [thing('give')] };
    case 'share': return { ...base, give: [goal('gets', to, pick(['s:silver', 's:grain'] as const, 'what'), d.int(2, 120, 'n'))] };
    case 'refuse': return { ...base, want: [thing('want')], say: d.chance(500, 'why') ? sentence() : null };
    case 'judge': return { ...base, about: past ?? null, want: d.chance(300, 'spared') ? [] : [loss] };
    case 'seat': return { ...base, about: `j:seat-${d.int(1, 7, 'seat')}` as Ref };
    case 'appoint': case 'dismiss': return { ...base, about: pick(posts, 'post') };
    case 'tell': return { ...base, about: past && d.chance(400, 'past') ? past : null, claims: goal(pick(['breaks', 'comes', 'gets', 'returns', 'loses'] as const, 'claim'), pick([to, 'w:hills', pick(people, 'whom')] as const, 'claimed'), pick(refs, 'about')) };
    case 'ask': case 'show': case 'name': case 'see': return { ...base, about: pick([...refs, ...(past ? [past] : [])], 'about') };
    default: return base;
  }
}
/** The same act as a fact that everybody present has seen. It is not kept, so nothing else changes. */
export function asFact(w: World, act: Act, kind: FactKind = 'said'): Fact {
  return {
    id: 'f:any', at: w.now, kind, data: null, where: act.at, by: act.by, who: act.to, act, charges: charge(act, w.s), cause: [], seenBy: act.venue === 'letter' ? act.to : [act.by, ...act.to, ...act.before],
  } as unknown as Fact;
}
