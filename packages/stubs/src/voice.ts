import type { Make, Phrased } from '@holds/contracts';
import { nothing } from './common.ts';

const LAST = 60;
/** Every line prints its key. People and places have their names from World, or from the stand-in that made them. */
export const voice: Make<'voice'> = () => ({
  api: {
    text: (said) => said.key,
    phrase: (v, _part, value) => word(value, v.names),
  },
  system: {
    owns: 'voice',
    begin: (_setup, c) => nothing(c),
    due: (_d, c) => nothing(c),
    hear: (_f, c) => nothing(c),
    /** What the leader has just heard becomes a line. The reason somebody gave is worth more than what happened. */
    news(who, h, c) {
      const f = c.s.facts[h.fact];
      if (who !== c.s.slices.court.leader || !f || f.kind === 'wake' || f.kind === 'told') return nothing(c);
      const because = f.because?.[0] ?? null;
      c.mine.said.push({ at: h.at, who: f.by ?? h.from, key: because?.line ?? `fact.${f.kind}`, slots: {}, fact: f.id, because });
      if (c.mine.said.length > 2 * LAST) c.mine.said.splice(0, LAST);
      return nothing(c);
    },
    see(who, c) {
      if (who !== c.s.slices.court.leader) return {};
      return { meanwhile: c.mine.said.slice(-12).map((x) => ({ who: x.who, text: c.ask.voice.text(x, c.s), key: x.key, fact: x.fact, at: x.at, ...(x.because ? { because: { who: x.who, text: x.because.line, key: x.because.line, fact: x.because.fact } } : {}) })) };
    },
  },
});

function word(x: Phrased, names: Partial<Record<string, string>>): string {
  if (x === null) return '______';
  if (typeof x === 'string') return names[x] ?? x;
  if (typeof x === 'number') return String(x);
  if ('that' in x) return [names[x.who] ?? x.who, x.not ? 'not' : '', x.that, x.n ?? '', x.what ? (names[x.what] ?? x.what) : ''].filter((y) => y !== '').join(' ');
  if ('pose' in x) return x.pose;
  if ('sign' in x) return [word(x.sign, names), x.then].join(': ');
  if ('aim' in x) return `${x.aim} ${x.about ? (names[x.about] ?? x.about) : ''}`.trim();
  return [...Object.entries(x.stock).map(([k, n]) => `${n} ${k}`), ...x.bands, ...x.people].join(', ') || '0';
}
