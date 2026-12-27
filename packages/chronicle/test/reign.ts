/** A kernel with Chronicle in it, stand-ins for everybody else, and short words for playing it. */
import type { Act, Form, Kernel, PersonId, State, Verb, View } from '@holds/contracts';
import { content } from '@holds/contracts/content';
import { diceOf, PARTS, whole, type More } from '@holds/whole';
import { anything } from '@holds/whole/robot';

export const YOU: PersonId = 'p:you';
export const withStubs = (more: More = {}): Kernel => whole(content, PARTS, { watched: true, ...more });
/** What somebody says is wanted in words, and only Voice has them. The lines of the last page belong to Voice too, and a few stand here for them. */
const LAST = ['kept', 'broken', 'open'].map((how) => ({ key: `end.became.${how}`, text: 'It came to that.' })).concat([{ key: 'end.again.yes', text: 'If you were going anyway.' }, { key: 'end.again.no', text: 'No, you go.' }]);
export const withVoice = (more: More = {}): Kernel => whole({ ...content, lines: [...content.lines.filter((l) => !l.key.startsWith('end.')), ...LAST.map((l) => ({ ...l, when: {}, slots: [] }))] }, PARTS.filter((p) => p !== 'voice'), { watched: true, ...more });

export class Reign {
  s: State;
  constructor(readonly k: Kernel, seed = 1, s?: State) { this.s = s ?? k.begin(seed, { first: true, lastNight: [], rivals: 0 }); }
  get now(): number { return this.s.slices.time.now; }
  get view(): View { return this.k.view(this.s, YOU); }
  get over(): boolean { return this.s.slices.chronicle.end !== null; }
  play(f: Form, more: Partial<Act> = {}): void { this.s = this.k.play(this.s, { by: YOU, verb: f.verb, to: [], venue: f.venue, at: f.at, before: [], about: null, say: null, give: [], want: [], until: null, ...more }).state; }
  do(verb: Verb, more: Partial<Act> = {}): void {
    const f = this.view.can.find((x) => x.verb === verb && !x.blocked);
    if (!f) throw new Error(`No form for "${verb}".`);
    this.play(f, more);
  }
  /** Whatever can be done, chosen by lot, until the reign is over. */
  random(acts: number, seed = 7): this {
    for (let i = 0; i < acts && !this.over; i++) this.s = this.k.play(this.s, anything.choose(this.view, diceOf(seed + i))).state;
    return this;
  }
}
