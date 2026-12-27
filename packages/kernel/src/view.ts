/** Everything one person can see and do. Each system fills its own fields, and the pieces are laid together here. */
import type { Line, PersonId, State, View } from '@holds/contracts';
import { dateOf } from './calendar.ts';
import { forms, lineOf } from './forms.ts';
import type { Rules } from './rules.ts';

export function viewOf(r: Rules, s: State, who: PersonId): View {
  const { now, gear, bodies } = s.slices.time, c = r.ctxOf(s);
  const pieces: Partial<Record<string, Partial<View>>> = {};
  for (const part of r.each) pieces[part.name] = part.see(who, c);
  // The end comes first, then a battle, then a meeting. Otherwise it is the map.
  const scene = pieces.chronicle?.scene ?? pieces.war?.scene ?? pieces.affairs?.scene ?? { kind: 'map' };
  return {
    now, gear, at: bodies[who]?.at ?? s.slices.court.people[who]?.home ?? 'l:nowhere', date: dateOf(now), look: { ground: 'ox-red', scale: 0, root: 0 },
    me: pieces.court?.me ?? r.ask.court.face(who, who, 'hall', s),
    myByNames: [], table: [null, null, null, null, null, null, null], door: [], people: [], strip: [], matters: [], begun: [], places: [], roads: [], powers: [],
    bands: [], stocks: { grain: null, silver: null, hands: null }, riders: { free: 0, back: [] }, hem: [], vows: [], names: {}, standing: [], meanwhile: [],
    woken: null, captive: null, pause: null,
    ...pieces.time, ...pieces.court, ...pieces.mind, ...pieces.land, ...pieces.war, ...pieces.rivals, ...pieces.affairs, ...pieces.chronicle, ...pieces.voice,
    scene,
    can: forms(r, s, who),
  };
}

const SPOKEN: readonly string[] = ['said', 'asked', 'answered', 'order.given', 'vow.made', 'vow.kept', 'vow.broken', 'vow.released', 'judged', 'named'];
/** What was said and promised, as far as this person knows, the oldest first. */
export function ledgerOf(r: Rules, s: State, who: PersonId): Line[] {
  const lines: Line[] = [], said = new Map(s.slices.voice.said.map((x) => [x.fact, x]));
  for (const h of s.slices.court.heard[who] ?? []) {
    const f = s.facts[h.fact];
    if (!f || !SPOKEN.includes(f.kind)) continue;
    const spoken = said.get(f.id);
    if (spoken) lines.push({ who: spoken.who, text: r.ask.voice.text(spoken, s), key: spoken.key, fact: f.id, at: f.at });
    else lines.push(lineOf(r, s, `ledger.${f.kind}`, { who: f.by, fact: f.id, at: f.at }));
  }
  return lines;
}
