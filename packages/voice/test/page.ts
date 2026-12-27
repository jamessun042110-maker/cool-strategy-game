/**
 * What is on the page of dialogue that goes with every release (docs/taste/sheet.md). The same facts and the same people every time, so that only
 * the writing changes. Changed only together with Taste. packages/voice/lab/page.ts makes the page.
 */
import type { Act, Aim, Fact, Goal, PersonId, Ref, ReasonKind, Sentence, Venue } from '@holds/contracts';
import { DAY, NOW, act, fact } from './cast.ts';

export const FORTY: Goal = { that: 'gets', who: 'l:cold-kitchen', what: 's:grain', n: 40 };
/** You swore on bread to send Cold Kitchen forty sacks before the ice. Twenty-eight arrived. */
export const SACKS = fact('f:sacks', 'vow.broken', 'p:you', { at: NOW - 3 * DAY, where: 'l:cold-kitchen', act: act('p:you', 'swear', { to: ['p:ossimer'], give: [FORTY] }), data: { vow: 'v:oath', got: 28 } });
/** The eight of look-sound-words.md, section 9. */
export const EIGHT = ['LSI-NCDH', 'SLE-DHNC', 'SEE-CNHD', 'ILE-CDNH', 'EII-HNDC', 'LII-NHCD', 'SLI-HNCD', 'EIE-DCHN'] as const;

export const say = (aim: Aim, about: Ref, more: Partial<Sentence> = {}): Sentence =>
  ({ aim, about, at: null, by: null, means: { stock: {}, bands: [], people: [] }, doNot: null, ifThen: null, tellMe: null, why: null, left: [], ...more });
const FORD = say('hold', 'l:sarn-ford/ford', { by: NOW + 12 * DAY });
export const PAST = [
  fact('f:broken', 'vow.broken', 'p:you', { at: NOW - 40 * DAY, act: act('p:you', 'swear', { to: ['p:harl'], give: [FORTY] }), data: { vow: 'v:oath' } }),
  fact('f:gave', 'shared', 'p:you', { at: NOW - 30 * DAY, act: act('p:you', 'share', { to: ['p:harl'] }) }),
  fact('f:judged', 'judged', 'p:you', { at: NOW - 20 * DAY, who: ['p:harl'], act: act('p:you', 'judge', { to: ['p:harl'] }) }),
  fact('f:loved', 'said', 'p:luzeme', { at: NOW - 2 * DAY, act: act('p:luzeme', 'tell', { to: ['p:harl'] }) }),
];

export interface Moment { code: string; kind: Fact['kind']; data: unknown; why: [ReasonKind, `f:${string}` | null] | null; asked: Partial<Act>; venue?: Venue; brings?: boolean;
  /** What you had said, where it was done otherwise. */
  told?: Sentence }
const answers = (code: string, does: string, why: Moment['why'], asked: Partial<Act> = { say: FORD }, venue: Venue = 'hall', asksFor: Goal | null = null): Moment =>
  ({ code, kind: 'answered', data: { does, asksFor }, why, asked, venue });
/** The same request, refused by four and accepted by two. */
export const REQUEST: Moment[] = [
  answers('LSI-NCDH', 'refuses', ['broken-word', 'f:broken']), answers('SEE-CNHD', 'refuses', ['hurts-loved', 'f:loved']), answers('ILI-HNDC', 'refuses', ['fear', null]),
  answers('SLE-DHNC', 'refuses', ['injury', 'f:judged']), answers('ESE-CHDN', 'as-you-would', null), answers('SLI-NDHC', 'own-way', ['want', null]),
];
/** Four who come back from an order that they bent: how many, whom, where, and what was forbidden. The reason is the one Mind would give. */
const men = (hands: number): Partial<Sentence> => ({ means: { stock: { hands }, bands: [], people: [] } });
const bent = (code: string, told: Sentence, did: Sentence, why: ReasonKind): Moment => ({ code, kind: 'order.bent', data: { aim: did.aim }, why: [why, null], told, asked: { say: did } });
export const BENT: Moment[] = [
  bent('LSE-DNHC', say('hold', 'l:sarn-ford/ford', men(60)), say('hold', 'l:sarn-ford/ford', men(40)), 'order'),
  bent('EIE-CHDN', say('win-over', 'p:ossimer'), say('win-over', 'p:luzeme'), 'habit'),
  bent('ESI-NDCH', say('bring', 's:grain', { at: 'l:cold-kitchen' }), say('bring', 's:grain', { at: 'l:sarn-ford' }), 'manner'),
  bent('IEE-HCND', say('find-out', 'l:cold-kitchen', { doNot: { aim: 'promise', about: null } }), say('promise', 'p:ossimer'), 'want'),
];
/** One person, once in the hall and once alone. */
export const TALKS: [Venue, Moment[]][] = (['hall', 'table'] as const).map((venue) => [venue, [
  answers('EIE-NCDH', 'stalls', ['fear', null], { say: say('open', 'l:eel-weir/gate') }, venue), answers('EIE-NCDH', 'refuses', ['injury', 'f:judged'], { say: say('open', 'l:eel-weir/gate') }, venue),
  answers('EIE-NCDH', 'asks-for', ['want', null], { say: say('count', 's:grain') }, venue, { that: 'gets', who: 'p:harl', what: 's:grain', n: 6 } as Goal),
  answers('EIE-NCDH', 'as-you-would', null, { say: say('send-word', 'l:cold-kitchen') }, venue),
]]);
export const LETTER: Moment = answers('LII-NHCD', 'refuses', ['broken-word', 'f:broken'], { say: FORD, venue: 'letter' }, 'letter');
export const SIGNS = ['sign.passed-over.2', 'sign.wants-a-war.2', 'sign.short-count.3'];
/** What you say yourself: six offers. */
const you = (verb: Act['verb'], to: PersonId[], more: Partial<Act>): Act => act('p:you', verb, { to, ...more });
export const OFFERS: Act[] = [
  you('offer', ['p:harl'], { give: [{ that: 'gets', who: 'p:harl', what: 'l:sarn-ford/ford' }], want: [{ that: 'gets', who: 'p:you', what: 's:hands', n: 40 }], say: FORD }),
  you('promise', ['p:ossimer'], { give: [{ that: 'holds', who: 'l:cold-kitchen', what: 's:grain' }] }),
  you('threaten', ['p:harl'], { want: [{ that: 'moves', who: 'p:harl', what: 'l:eel-weir', not: true }], give: [{ that: 'loses', who: 'p:harl', what: 'l:sarn-ford/ford' }] }),
  you('order', ['p:hesk'], { say: say('find-out', 'l:cold-kitchen', { by: NOW + 5 * DAY, doNot: { aim: 'promise', about: null }, why: { that: 'holds', who: 'l:cold-kitchen', what: 's:grain' } }) }),
  you('judge', ['p:luzeme'], { about: 'p:harl', give: [{ that: 'pays', who: 'p:harl', what: 's:silver', n: 30 }, { that: 'stays', who: 'p:harl', what: null }] }),
  you('refuse', ['p:pettoc'], { about: 's:silver' }),
];
