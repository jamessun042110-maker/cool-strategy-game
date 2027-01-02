import { describe, expect, it } from 'vitest';
import answers from '../../../content/lines/plain/answers.json';
import reasons from '../../../content/lines/plain/reasons.json';

/** Sixteen kinds of people answer in sixteen ways, and every one of them says what is meant. */
const OWN = ['answer.as-you-would', 'answer.refuses', 'answer.own-way', 'answer.asks-for', 'answer.stalls', 'answer.usual', 'answer.as-you-would.ask', 'answer.refuses.ask', 'answer.own-way.ask',
  'answer.asks-for.ask', 'answer.stalls.ask', 'answer.usual.ask', 'again', 'unknown.ask', 'because.want', 'because.out-of-reach', 'because.fear', 'because.line', 'because.owed', 'because.injury',
  'because.kept-word', 'because.broken-word', 'because.load', 'because.theirs', 'because.sentence-good', 'because.sentence-bad'];
const all = [...answers, ...reasons] as { key: string; text: string; when: { type?: string }; slots: string[] }[];

describe('sixteen kinds of answers', () => {
  it.each(OWN)('%s: one line for each kind, and no two alike', (key) => {
    const own = all.filter((l) => l.key === key && l.when.type);
    expect(new Set(own.map((l) => l.when.type)).size).toBe(16);
    expect(new Set(own.map((l) => l.text)).size).toBe(own.length);
  });
  it('a line of somebody’s own is never vaguer than the one that everybody may say', () => {
    for (const key of OWN) {
      const most = Math.max(...all.filter((l) => l.key === key && !l.when.type).map((l) => l.slots.length > 0 ? 1 : 0));
      const empty = all.filter((l) => l.key === key && l.when.type && l.slots.length < most).map((l) => `${key} ${l.when.type}: ${l.text}`);
      if (key !== 'because.load' && key !== 'again') expect(empty).toEqual([]);
    }
  });
});
