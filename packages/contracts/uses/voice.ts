/** Voice: twelve sacks were held back, and Teske answers for them. A line is chosen, recorded, and later turned into text. */
import type { Aim, Ctx, Fact, Goal, Line, Outcome, Ref, Said, State, System, VoiceApi, VoiceLine } from '@holds/contracts';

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

/**
 * The words stand in content/lines/phrase. No package reads content by itself, so a screen hands them over: `const phrase = phraser(content.lines)`.
 * Names come out of the View, and a View with `me` in it makes the leader say "I".
 */
export const phraser = (lines: readonly VoiceLine[]): VoiceApi['phrase'] => {
  const words = (key: string): string => lines.find((l) => l.key === key)?.text ?? '';
  return (v, part, value) => {
    if (part === 'aim') return words(`phrase.aim.${value as Aim}`);
    if (part === 'to' || part === 'about') return v.names[value as Ref] ?? '';
    if (part === 'give' || part === 'want' || part === 'claim') return goal(v, value as Goal, words);
    return words(`phrase.${part}`);
  };
};
const goal = (v: Parameters<VoiceApi['phrase']>[0], g: Goal, words: (key: string) => string): string =>
  words(`phrase.goal.${g.that}${g.not ? '.not' : ''}`).replace('{who}', v.names[g.who] ?? '').replace('{what}', (g.what && v.names[g.what]) ?? '');
