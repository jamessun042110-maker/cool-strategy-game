/** Voice: twelve sacks were held back, and Teske answers for them. A line is chosen, recorded, and later turned into text. */
import type { Ctx, Fact, Goal, Line, Outcome, Said, State, System, VoiceApi, VoiceLine } from '@holds/contracts';

const nothing = (c: Ctx<'voice'>): Outcome<'voice'> => ({ mine: c.mine, facts: [], dues: [], acts: [] });

/** Voice hears last, so that it speaks about what the others have already settled. */
export const voice: System<'voice'> = {
  owns: 'voice',
  begin: (_setup, c) => nothing(c),
  due: (_d, c) => nothing(c),
  hear(f, c) {
    const why = f.because?.[0];
    if (!f.by || !f.act || !why) return nothing(c);
    const { venue } = f.act;
    const how = c.ask.mind.manner(f.by, venue, c.s);
    const used = new Set(c.mine.said.map((x) => x.key));
    const score = (l: VoiceLine): number =>
      (l.when.reason === why.kind ? 8 : 0) + (l.when.fn === how.fn ? 5 : 0) + (l.when.state === how.state ? 4 : 0)
      + (l.when.letter === how.letter ? 3 : 0) + (l.when.venue === venue ? 2 : 0);
    const best = c.content.lines
      .filter((l) => l.key.startsWith(why.line) && !used.has(l.key) && (l.when.venue ?? venue) === venue)
      .sort((a, b) => score(b) - score(a) || (a.key < b.key ? -1 : 1))[0];
    if (!best) return nothing(c);
    c.mine.said.push({ at: f.at, who: f.by, key: best.key, slots: slots(f, c), fact: f.id, because: why });
    return nothing(c);
  },
  see: (_who, c) => ({ meanwhile: c.mine.said.slice(-3).map((x) => render(c.ask.voice, x, c.s)) }),
};
/** The number is the one the speaker heard, even if it is wrong. */
function slots(f: Fact, c: Ctx<'voice'>): Record<string, string> {
  const heard = f.by && c.ask.court.knows(f.by, f.id, c.s)?.as;
  return heard && 'n' in heard ? { n: String(heard.n) } : {};
}

export const render = (v: VoiceApi, x: Said, s: Readonly<State>): Line => ({ who: x.who, text: v.text(x, s), key: x.key, fact: x.fact, at: x.at });

/** Names come out of the View, so a screen can call this too. */
export const phrase: VoiceApi['phrase'] = (v, part, value) => {
  if (typeof value === 'string') return (v.names as Record<string, string>)[value] ?? value;
  if (typeof value === 'number') return `${part === 'by' ? 'before ' : ''}${Math.floor((value - v.now) / 1440)} days`;
  if (value && 'that' in value) return goal(v, value);
  return '______';
};
const goal = (v: Parameters<VoiceApi['phrase']>[0], g: Goal): string =>
  [v.names[g.who], g.not ? 'not' : '', g.that, g.n ?? '', g.what ? v.names[g.what] : ''].filter(Boolean).join(' ');
