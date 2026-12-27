/**
 * Hear people talk before the game can be played. Every speaker lives through the same days, and the real engine picks what they say.
 *   node packages/voice/lab/hear.ts LSI-NC SEE-CN-T ...            one speaker after the other
 *   node packages/voice/lab/hear.ts --by-day LSI-NC SEE-CN-T ...    one situation after the other
 * Run `node tools/content.mjs` first.
 */
import { content } from '@holds/contracts/content';
import type { Code, Fact, Goal, PersonId, Reason, ReasonKind, VoiceLine } from '@holds/contracts';
import { make } from '../src/index.ts';
import { placeOf } from '../src/lines.ts';
import { DAY, NOW, act, ctx, fact, heard, kit, world } from '../test/cast.ts';

const KIN: Record<string, string> = {
  want: 'PI', fear: 'TS', owed: 'LR', injury: 'F', 'kept-word': 'RL', 'broken-word': 'LR', 'trusted-agrees': 'RS', 'hurts-loved': 'RS', 'others-will': 'ES',
  'others-punished': 'TS', 'sentence-good': 'EFT', 'sentence-bad': 'FEL', presence: 'F', 'others-gone': 'E',
};
const PLACE: Record<string, number> = { cannot: 2, door: 2, season: 2, load: 7 };
/** The family in which somebody of this type gives such a reason: people.md, section 17, as settled with Mind. */
export function because(kind: ReasonKind, type: string, of: `f:${string}` | null = null): Reason {
  const place = (fn: string): number => placeOf(type as never, fn) ?? 9, all = [...'FSERITPL'];
  const fn = KIN[kind] ? [...KIN[kind]].sort((a, b) => place(a) - place(b))[0]! : all.find((f) => place(f) === (PLACE[kind] ?? 1))!;
  return { kind, fact: of, fn: fn as Reason['fn'], weight: 2, line: `because.${kind}.${fn}${place(fn)}` };
}

const COLD: Goal = { that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 40 } as Goal;
const oath = fact('f:oath', 'vow.made', 'p:you', { at: NOW - 60 * DAY, act: act('p:you', 'swear', { to: ['p:harl'], give: [COLD] }), data: { vow: 'v:oath' } });
const broken = fact('f:broken', 'vow.broken', 'p:you', { at: NOW - 9 * DAY, act: act('p:you', 'swear', { to: ['p:harl'], give: [COLD] }), data: { vow: 'v:oath' } });
const judged = fact('f:judged', 'judged', 'p:you', { at: NOW - 20 * DAY, who: ['p:harl'], act: act('p:you', 'judge', { to: ['p:harl'] }) });
const gave = fact('f:gave', 'shared', 'p:you', { at: NOW - 30 * DAY, act: act('p:you', 'share', { to: ['p:harl'] }) });
const other = fact('f:other', 'judged', 'p:you', { at: NOW - 12 * DAY, who: ['p:hesk'], act: act('p:you', 'judge', { to: ['p:hesk'] }) });
const loved = fact('f:loved', 'said', 'p:luzeme', { at: NOW - 2 * DAY, act: act('p:luzeme', 'tell', { to: ['p:harl'] }) });
const PAST = [oath, broken, judged, gave, other, loved];

const order = (aim: string, about: string): Fact['act'] => act('p:you', 'order', { to: ['p:harl'], say: { aim, about, at: null, by: null } as never });
const answers = (does: string, why: [ReasonKind, `f:${string}` | null] | null, asksFor: Goal | null = null, aim = 'open', about = 'l:eel-weir/gate') => (type: string): Fact =>
  fact('f:now', 'answered', 'p:harl', { act: order(aim, about), data: { does, asksFor }, because: [because(why?.[0] ?? 'habit', type, why?.[1] ?? null)] });
const news = (kind: Fact['kind'], more: object) => (): Fact => fact('f:now', kind, null, { at: NOW - 2 * DAY, ...more });

/** What happens, in the words of a neutral witness, and the fact that makes somebody speak. `from`: they bring it, and it is not about them. */
export const DAYS: [string, (type: string) => Fact, boolean?][] = [
  ['You tell them to open the gate. They will.', answers('as-you-would', null)],
  ['You tell them to count the stores. They will, as always.', answers('usual', ['habit', null], null, 'count', 'p:hesk')],
  ['You tell them to open the gate. They will, in their own way: it brings something they want.', answers('own-way', ['want', null])],
  ['You tell them to go to Cold Kitchen. They want something for it.', answers('asks-for', ['sentence-bad', 'f:judged'], { that: 'gets', who: 'p:harl', what: 's:grain', n: 6 } as Goal, 'come-back', 'l:cold-kitchen')],
  ['You ask again about the gate. Neither yes nor no.', answers('stalls', ['fear', null])],
  ['You ask for the gate. No: you broke your word to them.', answers('refuses', ['broken-word', 'f:broken'])],
  ['You ask for the gate. No: you judged against them.', answers('refuses', ['injury', 'f:judged'])],
  ['You ask for the gate. No: it would hurt Luzeme.', answers('refuses', ['hurts-loved', 'f:loved'])],
  ['You ask for the gate. No: they never do such a thing.', answers('refuses', ['line', null])],
  ['You ask for the gate. No: they saw Hesk judged for it.', answers('refuses', ['others-punished', 'f:other'])],
  ['They bring news: Cold Kitchen has gone over to Long Table.', news('place.left', { where: 'l:cold-kitchen', data: { from: 'w:you', to: 'w:long-table' } }), true],
  ['They bring news: Hesk has died.', news('person.died', { who: ['p:hesk'], where: 'l:cold-kitchen', data: { of: 'illness' } }), true],
  ['They bring news: your word to Luzeme is broken.', () => ({ ...broken, id: 'f:now', act: act('p:you', 'swear', { to: ['p:luzeme'], give: [COLD] }) }) as Fact, true],
  ['They bring news: nineteen households have starved.', news('starved', { where: 'l:cold-kitchen', data: { households: 19 } }), true],
  ['They come back. It is done.', () => fact('f:now', 'order.done', 'p:harl', { act: order('open', 'l:eel-weir/gate'), data: { aim: 'open' } })],
  ['They come back. It is done otherwise. You ask why: your order left it open.', (t) => fact('f:now', 'order.bent', 'p:harl', { act: order('open', 'l:eel-weir/gate'), data: { aim: 'open' }, because: [because('order', t)] })],
];

/** What one speaker says through all of it. Nothing is said twice, as in one reign. */
export function hear(code: string, lines: readonly VoiceLine[] = content.lines, days = DAYS): string[] {
  const type = code.slice(0, 3), s = world(...PAST), k = kit([...lines]), voice = make(k), me = s.slices.court.people['p:harl']!;
  me.code = (code.length < 11 ? code + (code.length < 6 ? 'NC' : 'DH') : code) as Code;
  for (const p of Object.values(s.slices.court.people)) if (p.id === 'p:hesk') p.kin = [];
  return days.map(([, what, brings], day) => {
    const f = what(type), id = `f:day${day}` as const, from: PersonId | null = brings ? 'p:harl' : null;
    s.facts[id] = { ...f, id } as Fact;
    if (from) s.slices.court.heard[from] = [heard(id, null, f.data)];
    voice.system.news!('p:you', heard(id, from), ctx(k, s));
    const line = voice.system.see!('p:you', ctx(k, s)).meanwhile!.filter((x) => x.fact === id).at(-1);
    return !line ? '' : line.because ? `${line.text} / Why? ${line.because.text}` : line.text;
  });
}

if (process.argv[1]?.endsWith('hear.ts')) {
  const args = process.argv.slice(2), byDay = args[0] === '--by-day', codes = byDay ? args.slice(1) : args, all = codes.map((c) => hear(c));
  if (byDay) DAYS.forEach(([what], d) => console.log(`\n${what}\n${codes.map((c, i) => `  ${c.padEnd(9)} ${all[i]![d]}`).join('\n')}`));
  else codes.forEach((c, i) => console.log(`\n${c}\n${DAYS.map(([what], d) => `  ${what}\n      ${all[i]![d]}`).join('\n')}`));
}
