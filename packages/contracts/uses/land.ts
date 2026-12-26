/** Land: a voice hears of a lost field, reckons, waits as long as she would, reckons again, and the place leaves. */
import type { Ctx, FactId, Hold, LandApi, NewFact, Outcome, PersonId, Place, PlaceId, Reason, System, Tie } from '@holds/contracts';

const YEAR = 518400;

/** Looks up the facts that name this power. Nobody walks all of them. */
export const ties: LandApi['ties'] = (who, to, s, knower = who) => {
  const heard = new Set((s.slices.court.heard[knower] ?? []).map((h) => h.fact));
  const deeds: FactId[] = [];
  for (const id of s.about[to] ?? []) {
    const f = s.facts[id];
    if (f?.kind === 'field.won' && f.data.of === to && f.at > s.slices.time.now - 3 * YEAR && heard.has(id)) deeds.push(id);
  }
  const head = s.slices.rivals.powers[to]?.head;
  if (!head || deeds.length === 0) return [];
  const name: Tie = { kind: 'name', to, carrier: head, firm: deeds.length > 1 ? 2 : 1, rests: deeds, ending: null };
  return [name];
};

const nothing = (c: Ctx<'land'>): Outcome<'land'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });

function reckon(c: Ctx<'land'>, who: PersonId, at: Place): Hold | null {
  const to = at.answersTo;
  if (!to) return null;
  const gone = at.id === 'l:two-ovens' ? [] : othersGone(c, at);
  return c.ask.mind.hold(who, to, c.ask.land.ties(who, to, c.s), c.ask.land.burdens(who, to, c.s), c.ask.land.doors(who, c.s), gone, c.s);
}
/** What Land itself adds to the sum, as a reason somebody could say aloud. */
function othersGone(c: Ctx<'land'>, at: Place): Reason[] {
  const fact = (c.s.about[at.id] ?? []).find((id) => c.s.facts[id]?.kind === 'place.left');
  return fact ? [{ kind: 'others-gone', weight: -1, fact, fn: null, line: 'because.others-gone' }] : [];
}
const placesOf = (c: Ctx<'land'>, who: PersonId): Place[] =>
  Object.values(c.mine.places).filter((p) => p.holder === who || p.voice === who);

export const land: System<'land'> = {
  owns: 'land',
  /** Land comes first in the deal, so it asks for the people it needs, and Court makes them. */
  begin(_setup, c) {
    const p: Place = {
      id: 'l:two-ovens', name: 'place.two-ovens', people: 'n:river', x: 420, y: 510, kind: 'town',
      households: 420, larder: 11340, stock: { grain: 1400, silver: 180, hands: 420 }, wall: 0, gift: null,
      holder: 'p:holder-1', voice: 'p:voice-1', answersTo: null, works: [],
    };
    c.mine.places[p.id] = p;
    return {
      ...nothing(c),
      dues: [{ at: 43200, to: 'land', what: 'month', data: null }],
      cast: [
        { id: 'p:holder-1', as: 'holder', at: p.id, people: p.people },
        { id: 'p:voice-1', as: 'voice', at: p.id, people: p.people, kinOf: { who: 'p:holder-1', as: 'sibling' } },
      ],
    };
  },
  hear(f, c) {
    if (f.kind === 'stock.drawn') {
      const { from, to, stock, n } = f.data;
      const source = c.mine.places[from], goal = to && c.mine.places[to];
      if (source) source.stock[stock] -= n;
      if (goal) goal.stock[stock] += n;
    }
    return nothing(c);
  },
  /** The news arrives. A margin below 0 does nothing yet: this person waits `after` minutes and reckons again. */
  news(who, h, c) {
    const f = c.s.facts[h.fact];
    if (f?.kind !== 'field.lost') return nothing(c);
    const dues: Outcome<'land'>['dues'] = [];
    for (const p of placesOf(c, who)) {
      const hold = reckon(c, who, p);
      if (hold && hold.margin < 0) dues.push({ at: h.at + hold.after, to: 'land', what: 'again', data: { who, at: p.id, news: f.id } });
    }
    return { ...nothing(c), dues };
  },
  due(d, c) {
    if (d.what !== 'again') return nothing(c);
    const { who, at, news } = d.data as { who: PersonId; at: PlaceId; news: FactId };
    const p = c.mine.places[at];
    const hold = p && reckon(c, who, p);
    if (!p || !hold || hold.margin >= 0 || !hold.door) return nothing(c);
    const left: NewFact<'place.left'> = {
      kind: 'place.left', at: d.at, where: p.id, by: who, who: [who], act: null, data: { from: p.answersTo, to: hold.door },
      charges: [], because: hold.because, cause: [news], seenBy: [who],
    };
    p.answersTo = hold.door;
    return { ...nothing(c), facts: [left] };
  },
  act: { share: (_a, c) => nothing(c) },
  aim: { feed: (_a, c) => nothing(c), build: (_a, c) => nothing(c) },
};
