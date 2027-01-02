/** A ruler calls others together against somebody: whom they ask, what they offer each, who shall command. It leaves as letters, one for each. */
import type { Act, Fact, Form, Goal, Int, Minute, PersonId, PlaceId, Power, PowerId, Sentence, View } from '@holds/contracts';
import { byId, DAY, due, goal, nothing, sentence, YEAR, type C, type Out } from '../half.ts';
import { against, allies, leagues, offered, shareOf, unpaid } from './pacts.ts';
import { isYearOfTwo } from '../../usages/year-of-two.ts';
import { has, lastNamed } from './house.ts';
import { bondKnown, menOf, rated } from './threat.ts';
import { asKnown, days, knows, lately, may, NUMBERS, powerOf, row, YES } from './words.ts';

/** `say` is what the ruler has decided: `bring` about the enemy, `at` the place they want for themselves, `by` the last day, all but the enemy open. */
export function convene(c: C, me: Power, say: Sentence): Out {
  const out = nothing(c), who = me.head, { now } = c.s.slices.time;
  if (!who || !say.about?.startsWith('w:')) return out;
  const foe = say.about as PowerId, v = c.view(who), friends = allies(c, me);
  if (friends.includes(foe)) return out;
  // Among some peoples an heir calls nobody in their first year, unless they have been attacked.
  const named = has(c, me, 'year-of-two') ? lastNamed(c, me) : null;
  if (named && isYearOfTwo(named.at, now) && struck(c, who, foe, me.id, v, named.at) === 0) return out;
  // A second call against the same enemy fills up the league there is, on the terms the first ones came for.
  const old = leagues(c).find((l) => l.convener === who && l.against === foe), places = NUMBERS.asked - (old?.members.length ?? 0);
  const asked = whom(c, me, foe, v).filter((w) => !friends.includes(w.id) && !old?.members.some((m) => m.with === w.head)).slice(0, Math.max(0, places)), terms = plan(c, me, foe, say, asked, v);
  if (old) {
    Object.assign(terms, { aim: old.aim, place: old.place, by: old.until, leads: old.leads });
    for (const m of old.members) { const at = shareOf(m), of = powerOf(c, m.with)?.id; if (at && of) terms.shares.set(of, at); }
  }
  // What stands in letters that are still open is promised too.
  for (const x of offered(c, who)) { const at = x.act.about === foe && place(x.act), of = powerOf(c, x.to)?.id; if (at && of && !asked.some((w) => w.id === of)) terms.shares.set(of, at); }
  for (const x of asked) {
    const act = letter(c, me, x, foe, terms, v);
    if (act) out.acts.push(act);
  }
  if (out.acts.length > 1) out.dues.push(due('league.seen', now + 3 * DAY, { by: who, against: foe }));
  return out;
}

const place = (a: Act): PlaceId | null => (a.give.find((g) => g.that === 'gets' && g.what?.startsWith('l:'))?.what ?? null) as PlaceId | null;
interface Terms { aim: 'take' | 'guard'; place: PlaceId | null; by: Minute; leads: PersonId; shares: Map<PowerId, PlaceId>; why: Sentence['why']; cause: NonNullable<Act['cause']> }
function plan(c: C, me: Power, foe: PowerId, say: Sentence, asked: Power[], v: View): Terms {
  const { now } = c.s.slices.time, theirs = v.places.filter((p) => p.whose.value === foe).map((p) => p.id), card = c.s.slices.mind.cards[me.head!];
  const wished = [say.at, card?.want.what, card?.settlesFor.what].find((x) => theirs.includes(x as PlaceId)) as PlaceId | undefined;
  const threat = rated(c, me, v).find((t) => t.of === foe), men = (w: Power): Int => menOf(c, w.id, v, () => true);
  // Whoever brings far more men than the convener will not march under them, unless the prize lies too far from their gate. To be offered the command is also a reason to come.
  const strongest = asked.filter((w) => !wished || days(c, w.seat, wished) <= NUMBERS.reachDays).map((w) => ({ id: w.id, w, men: men(w) })).sort((a, b) => b.men - a.men || byId(a, b))[0];
  return {
    aim: wished ? 'take' : 'guard', place: wished ?? null, by: say.by ?? now + NUMBERS.lastsDays * DAY, shares: new Map(),
    leads: strongest && 2 * strongest.men > 3 * men(me) ? strongest.w.head! : me.head!,
    why: say.why, cause: threat?.rests.slice(0, 3) ?? [],
  };
}

/** Whoever has the same enemy: near to them, hurt by them, not bound to them, and nobody I am at war with myself or have given others my word against. The likeliest first. */
export function whom(c: C, me: Power, foe: PowerId, v: View): Power[] {
  const { powers } = c.s.slices.rivals, who = me.head!, head = powers[foe]?.head ?? null, since = c.s.slices.time.now - 3 * YEAR;
  if (discouraged(c, me, foe, v)) return [];
  const theirs = v.places.filter((p) => p.whose.value === foe).map((p) => p.id), rows: { w: Power; id: PowerId; sum: Int }[] = [];
  const fear = new Map(rated(c, me, v).map((t) => [t.of, t.size])), worst = fear.get(foe) ?? 0, enemies = against(c, who);
  for (const w of Object.values(powers).sort(byId)) {
    const known = v.powers.find((p) => p.id === w.id)?.head;
    if (w.id === me.id || w.id === foe || !known || w.under === foe || powers[foe]?.under === w.id || enemies.includes(w.id) || v.places.every((p) => p.whose.value !== w.id)) continue;
    // Nobody calls in somebody whom they fear as much.
    if ((head && bondKnown(c, who, known, head)) || (worst > 0 && fear.get(w.id)! >= worst)) continue;
    if (tired(c, who, known, foe)) continue;
    const beside = theirs.reduce((n, at) => Math.min(n, days(c, w.seat, at)), 999);
    if (beside > NUMBERS.askedDays) continue;
    if (struck(c, who, w.id, me.id, v, c.s.slices.time.now - YEAR) > 0) continue;
    const hurt = struck(c, who, foe, w.id, v, since);
    const sum = (beside <= 4 ? 3 : beside <= NUMBERS.reachDays ? 2 : 0) + Math.min(3, hurt) + Math.min(3, Math.floor(menOf(c, w.id, v, () => true) / 200));
    rows.push({ w, id: w.id, sum });
  }
  return rows.sort((a, b) => b.sum - a.sum || byId(a, b)).map((x) => x.w);
}

/** Whoever has called others together against somebody, and nothing came of it, does not call again until they are struck themselves. In three years it is forgotten. */
function discouraged(c: C, me: Power, foe: PowerId, v: View): boolean {
  const who = me.head!, { now } = c.s.slices.time;
  for (const f of lately(c, who, now - 3 * YEAR)) {
    const over = row(f, 'league.ended'), from = over && c.s.facts[over.league];
    if (over && from?.by === who && row(from, 'league.made')?.against === foe && knows(c, who, f)) return over.how !== 'aim-met' && over.how !== 'leader-gone' && struck(c, who, foe, me.id, v, f.at) === 0;
  }
  return false;
}
/** Whoever said no is left alone for a year, and whoever has not made up their mind gets some weeks. Nobody follows somebody again whose last league came to nothing. */
function tired(c: C, who: PersonId, to: PersonId, foe: PowerId): boolean {
  const { now } = c.s.slices.time;
  for (const f of lately(c, who, now - 2 * YEAR)) {
    const over = row(f, 'league.ended'), from = over && c.s.facts[over.league];
    if (over && over.how !== 'aim-met' && over.how !== 'leader-gone' && from?.by === who && f.who.includes(to) && knows(c, who, f)) return true;
    if (f.at < now - YEAR) continue;
    if (f.act?.by !== who || f.act.verb !== 'offer' || f.act.about !== foe || !f.act.to.includes(to)) continue;
    if (f.kind === 'answered' && knows(c, who, f)) { if (f.data.does !== 'stalls') return !YES.includes(f.data.does); }
    else if (f.kind === 'asked') return f.at > now - NUMBERS.waitsDays * DAY;
  }
  return false;
}

/** How often one power has gone against another, as somebody has heard. */
function struck(c: C, who: PersonId, by: PowerId, owner: PowerId, v: View, since: Minute): Int {
  let n = 0;
  for (const f of lately(c, owner, since)) {
    const x = f.kind === 'place.left' || f.kind === 'field.won' ? asKnown(c, who, f) : null;
    if ((x?.kind === 'place.left' && x.data.from === owner && x.data.to === by) || (x?.kind === 'field.won' && x.data.of === by && x.data.over === owner)) n++;
  }
  for (const p of v.places) if (p.whose.value === owner) for (const f of lately(c, p.id, since)) {
    const x = f.kind === 'raid.done' || f.kind === 'place.burned' ? asKnown(c, who, f) : null;
    if (x && ((x.kind === 'raid.done' && x.data.of !== null ? x.data.of : x.by && powerOf(c, x.by)?.id) === by)) n++;
  }
  return n;
}

/** What each is offered: the enemy's place nearest to them that nobody else has been promised. If there is none, or if the league is only for defence, my own men. */
function letter(c: C, me: Power, to: Power, foe: PowerId, t: Terms, v: View): Act | null {
  const who = me.head!, other = v.powers.find((p) => p.id === to.id)?.head;
  if (!other) return null;
  const f = may(v, 'offer', 'letter', other, foe, (x) => x.aims.includes(t.aim));
  if (!f) return null;
  const gives = f.goals?.give ?? [], has = (g: Goal): boolean => gives.some((x) => x.that === g.that && x.who === g.who && x.what === g.what);
  const free = t.aim === 'guard' ? [] : v.places.filter((p) => p.whose.value === foe && p.id !== t.place && ![...t.shares.values()].includes(p.id) && has(goal('gets', other, p.id)));
  const share = free.map((p) => ({ id: p.id, n: days(c, to.seat, p.id) })).filter((p) => p.n <= NUMBERS.reachDays).sort((a, b) => a.n - b.n || byId(a, b))[0];
  if (share) t.shares.set(to.id, share.id);
  const give = share ? goal('gets', other, share.id) : goal('stays', who, to.id);
  const say = sentence({
    aim: t.aim, about: t.place, by: f.parts.includes('by') ? t.by : null, why: t.why && f.goals?.why?.some((x) => x === t.why) ? t.why : null,
    means: { stock: {}, bands: [], people: f.means?.people.includes(t.leads) ? [t.leads] : [] },
  });
  return { by: who, verb: 'offer', to: [other], venue: 'letter', at: f.at, before: [], about: foe, say, give: has(give) ? [give] : [], want: [goal('stays', other, me.id)], until: null, cause: t.cause };
}

/** Whoever was asked has named a price. If I have it to give, and it is worth it, a second letter goes out with the price in it. There is no third. `left`: on so many more days it is tried again if there is no rider, or nobody to write about. */
export function haggle(c: C, me: Power, f: Extract<Fact, { kind: 'answered' }>, left: Int): Out {
  const out = nothing(c), who = me.head!, a = f.act, price = f.data.does === 'asks-for' ? f.data.asksFor : null, { now } = c.s.slices.time;
  if (!price || !a?.say || !f.by || a.by !== who || a.verb !== 'offer' || !a.about?.startsWith('w:') || (a.say.by ?? now) < now + NUMBERS.sharesDays * DAY) return out;
  const foe = a.about as PowerId, other = f.by, w = powerOf(c, other), friends = allies(c, me);
  if (!w || w.id === foe || me.id === foe || friends.includes(foe) || friends.includes(w.id) || against(c, who).includes(w.id)) return out;
  // They have been offered a price once within the year, or something newer has been written to them since.
  const open = offered(c, who), named = (x: Act): boolean => (x.cause ?? []).some((id) => c.s.facts[id]?.kind === 'answered');
  if (open.some((x) => x.to === other && x.act.about === foe) || [...lately(c, who, now - YEAR)].some((x) => x.kind === 'asked' && x.act?.by === who && x.act.verb === 'offer' && x.act.about === foe && x.act.to.includes(other) && named(x.act))) return out;
  const v = c.view(who);
  let give = a.give, sends = true;
  if (price.what?.startsWith('l:')) {
    // Another place than the one they were offered: theirs to take, as long as nobody else was promised it.
    const at = price.what as PlaceId, league = leagues(c).find((l) => l.convener === who && l.against === foe);
    const taken = [a.say.about, league?.place, ...(league?.members ?? []).map(shareOf), ...open.filter((x) => x.act.about === foe).map((x) => place(x.act))];
    if (v.places.find((p) => p.id === at)?.whose.value !== foe || taken.includes(at)) return out;
    give = give.filter((g) => g.that !== 'gets');
  }
  if (price.what === 's:silver' || price.what === 's:grain') {
    // Nobody gives away more than a third of what lies in their store, and nobody promises what cannot be sent.
    const has = c.s.slices.land.places[me.seat]?.stock[price.what === 's:silver' ? 'silver' : 'grain'] ?? 0, n = [price, ...unpaid(c, who)].reduce((sum, g) => sum + (g.what === price.what ? g.n ?? 1 : 0), 0);
    if (n * 3 > has) return out;
    sends = (may(v, 'share', 'letter', other, null) ?? may(v, 'share', 'table', other, null)) !== null;
  }
  give = [...give, price];
  const fits = (x: Form): boolean => x.aims.includes(a.say!.aim) && give.every((g) => x.goals?.give?.some((y) => y.that === g.that && y.who === g.who && y.what === g.what && (y.n ?? 0) >= (g.n ?? 0)));
  const form = sends ? may(v, 'offer', 'letter', other, foe, fits) ?? may(v, 'offer', 'table', other, foe, fits) : null;
  if (form) out.acts.push({ ...a, venue: form.venue, at: form.at, before: [], give, cause: [f.id, ...(a.cause ?? [])].slice(0, 4) });
  else if (left > 0) out.dues.push(due('league.price', now + DAY, { answer: f.id, left: left - 1 }));
  return out;
}
