/** Chronicle: a deed is sewn once enough outsiders talk of it, the back says why, and at the end they come. */
import type { Ctx, Fact, FactId, Face, Line, Outcome, Picture, State, View } from '@holds/contracts';

const nothing = (c: Ctx<'chronicle'>): Outcome<'chronicle'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });

/** Sixty days after the deed: who outside the house has heard of it? */
export function sew(f: Fact, c: Ctx<'chronicle'>): Outcome<'chronicle'> {
  const { heard, seats, people } = c.s.slices.court;
  let outsiders = 0;
  for (const who of Object.keys(people) as (keyof typeof people)[])
    if (!seats.includes(who) && heard[who]?.some((h) => h.fact === f.id)) outsiders++;
  const vow = f.kind === 'vow.kept' || f.kind === 'vow.broken' ? 4 : 0;
  if (Math.min(outsiders, 12) + vow < 12) return nothing(c);

  const { sewer } = c.mine;
  const known = heard[sewer]?.find((h) => h.fact === f.id);
  const picture: Omit<Picture, 'caption' | 'back'> = {
    at: f.at, shows: 'short-measure', scrap: 'sack', cast: f.who, sizes: f.who.map(() => 10), places: f.where ? [f.where] : [],
    loose: known?.how !== 'saw', sewnBy: sewer, margin: 'spoon', behind: f.cause, finished: false,
  };
  c.mine.pictures.push(picture);
  return nothing(c);
}

/** Up to three true links, each with whoever knew it and the reason they had. A link somebody still hides is left out. */
export function back(p: Pick<Picture, 'behind'>, s: Readonly<State>): Line[] {
  const hidden = new Set<FactId>();
  for (const list of Object.values(s.slices.mind.silences)) for (const x of list) hidden.add(x.fact);
  const lines: Line[] = [];
  for (const id of p.behind) {
    const f = s.facts[id];
    if (!f || hidden.has(id) || lines.length === 3) continue;
    lines.push({ who: f.by, text: '', key: f.because?.[0].line ?? 'back.unknown', fact: id, at: f.at });
  }
  return lines;
}

/** Each visitor decides from what they really hold, and that is one gesture. */
export function theyCome(c: Ctx<'chronicle'>, face: (who: Face['id']) => Face): Pick<View, 'scene'> | null {
  const end = c.mine.end;
  const who = end?.visitors[end.gone];
  if (!end || !who) return null;
  const leader = c.s.slices.court.leader;
  const stance = c.s.slices.mind.stances[who]?.find((x) => x.about === leader);
  const hurt = stance?.injuries.some((i) => !i.repairedBy) ?? false;
  const how = hurt ? 'unpicked' : stance && stance.owes.length > 0 ? 'mended' : 'stood';
  return { scene: { kind: 'end', stage: end.stage, who: [face(who)], said: [], did: [{ who, how, at: null }], codes: {}, nearest: null } };
}
