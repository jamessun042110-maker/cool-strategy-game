/** Whom a ruler has reason to fear. Everything is reckoned from what this ruler sees and has heard, so a false report makes a false enemy. */
import type { FactId, Fn, Int, PersonId, PlaceId, Power, PowerId, View } from '@holds/contracts';
import { base, byId, YEAR, type C } from '../half.ts';
import { leagues, pacts } from './pacts.ts';
import { days, knows, lately, NUMBERS } from './words.ts';

export interface Threat {
  of: PowerId;
  /** What they could do to me, what they did to people like me, whether their word is good, and who would stand with them. 0 to 3 each. */
  parts: [Int, Int, Int, Int];
  size: Int;
  /** What the largest part rests on, the newest first. */
  rests: FactId[];
}
/** Which of the four somebody hears loudest, by the function they write letters in. */
const HEARS: Record<Fn, 0 | 1 | 2 | 3> = { F: 0, P: 0, S: 1, T: 1, L: 2, R: 2, E: 3, I: 3 };

/** Every power this ruler knows of, the most frightening first. */
export function rated(c: C, me: Power, v: View): Threat[] {
  if (!me.head) return [];
  const mine = v.places.filter((p) => p.whose.value === me.id).map((p) => p.id), near = nearTo(c, mine.length > 0 ? mine : [me.seat], v), ours = menOf(c, me.id, v, () => true);
  const loud = HEARS[c.ask.mind.manner(me.head, 'letter', c.s).fn], who = me.head;
  return v.powers.filter((w) => w.id !== me.id && w.head).map((w): Threat => {
    const theirs = menOf(c, w.id, v, (at) => near.has(base(at)));
    const could = theirs >= 2 * ours ? 3 : theirs >= ours ? 2 : 2 * theirs >= ours ? 1 : 0;
    const [did, deeds] = unseated(c, me, w.id, v, near), [broke, lies] = wordOf(c, who, w.head!), [stand, bonds] = behind(c, who, me.id, w.id);
    const parts: Threat['parts'] = [theirs === 0 ? 0 : could, did, broke, stand];
    return { of: w.id, parts, size: parts.reduce((n, x, i) => n + (i === loud ? 2 * x : x), 0), rests: [...deeds, ...lies, ...bonds] };
  }).sort((a, b) => b.size - a.size || (a.of < b.of ? -1 : 1));
}
/** Those a ruler would call a league against. */
export const threats = (c: C, me: Power, v: View): Threat[] => rated(c, me, v).filter((t) => t.size >= NUMBERS.threat);

/** Every place from which men could be here in time. */
function nearTo(c: C, mine: PlaceId[], v: View): Set<PlaceId> {
  return new Set(v.places.filter((p) => mine.some((m) => m === p.id || days(c, p.id, m) <= NUMBERS.reachDays)).map((p) => p.id));
}
/** Bands as far as this ruler has heard of them, and a third of the houses in every place that answers. */
export function menOf(c: C, of: PowerId, v: View, counts: (at: PlaceId) => boolean): Int {
  let men = 0;
  for (const b of v.bands) if (b.whose === of && counts(b.at.value)) men += b.men.value;
  for (const p of v.places) if (p.whose.value === of && counts(p.id)) men += Math.floor((p.households?.value ?? 200) / NUMBERS.levy);
  return men;
}

/** Rulers who had a seat until this one took it, and what this one took from me. It counts one more if that was close by. */
function unseated(c: C, me: Power, of: PowerId, v: View, near: Set<PlaceId>): [Int, FactId[]] {
  const { now } = c.s.slices.time, since = now - NUMBERS.unseatedYears * YEAR, found: FactId[] = [];
  let n = 0, close = false;
  for (const w of Object.values(c.s.slices.rivals.powers).sort(byId)) {
    if (w.id === of || w.id === me.id) continue;
    const seat = v.places.find((p) => p.id === w.seat);
    if (seat?.whose.value !== of || v.places.some((p) => p.whose.value === w.id)) continue;
    const taken = [...lately(c, w.seat, since)].find((f) => f.kind === 'place.joined' && f.data.to === of && knows(c, me.head!, f));
    if (!taken) continue;
    n++;
    close ||= near.has(w.seat);
    found.push(taken.id);
  }
  for (const f of lately(c, me.id, since)) if (f.kind === 'place.left' && f.data.from === me.id && f.data.to === of && knows(c, me.head!, f)) { n++; found.push(f.id); }
  return [Math.min(3, n + (close ? 1 : 0)), found];
}
/** Words broken less words kept, as far as they have become known. */
function wordOf(c: C, who: PersonId, head: PersonId): [Int, FactId[]] {
  const found: FactId[] = [];
  let n = 0;
  for (const f of lately(c, head, c.s.slices.time.now - 3 * YEAR)) {
    if (f.by !== head || (f.kind !== 'vow.broken' && f.kind !== 'vow.kept') || !knows(c, who, f)) continue;
    n += f.kind === 'vow.broken' ? 1 : -1;
    if (f.kind === 'vow.broken') found.push(f.id);
  }
  return [Math.max(0, Math.min(3, n)), found];
}
/** Who sits in a league with them, has made peace with them or stands under them. */
function behind(c: C, who: PersonId, me: PowerId, of: PowerId): [Int, FactId[]] {
  const { powers } = c.s.slices.rivals, head = powers[of]?.head ?? null, found: FactId[] = [], with_ = new Set<PersonId>();
  for (const id in powers) { const w = powers[id as PowerId]!; if (w.under === of && w.head && w.id !== me) with_.add(w.head); }
  for (const l of leagues(c)) {
    const all = [l.convener, ...l.members.map((m) => m.with)], fact = l.made ? c.s.facts[l.made] : undefined;
    if (!head || !all.includes(head) || !fact || !knows(c, who, fact)) continue;
    all.forEach((x) => with_.add(x));
    found.push(fact.id);
  }
  with_.delete(head ?? 'p:');
  with_.delete(who);
  return [Math.min(3, with_.size), found];
}
/** Who has made a treaty with whom, as far as somebody has heard. */
export function bondKnown(c: C, who: PersonId, a: PersonId, b: PersonId): boolean {
  return pacts(c).some((p) => {
    if (!((p.by === a && p.with === b) || (p.by === b && p.with === a))) return false;
    if (who === a || who === b) return true;
    return [...lately(c, p.by, c.s.slices.time.now - 3 * YEAR)].some((f) => f.kind === 'vow.made' && f.data.vow === p.vow && knows(c, who, f));
  });
}
