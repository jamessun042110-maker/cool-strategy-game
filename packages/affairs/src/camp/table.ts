/**
 * The matters of the khan's camp (city.md, section 6): who wants what of whom, when it comes up, how long there is, and the answers one can give. World has
 * written them and Voice says them. Here stands only what the rules need: whose part it is, what an answer does, and which habit of ruling it belongs to.
 */
import type { PersonId } from '@holds/contracts';

export type Side = 'one' | 'other';
export type Part = Side | 'who';
/** Why somebody rules as they do: the old custom, whoever needs it, everybody bears a part, I pay for it, because I say so, nobody is held. */
export const HABITS = ['custom', 'need', 'share', 'mine', 'order', 'free'] as const;
export type Habit = (typeof HABITS)[number];
export interface Answer { id: string; habit: Habit | null; /** What shall be so, in short: who, what becomes of them, and with what. */ want: string[] }
export interface Plays { id: PersonId; sex?: 'f' | 'm'; /** Where somebody else is looked for who could take the part. `rival`: in the camp of the nearest other ruler. `nobody`: without this very person it is not told. */ from: 'camp' | 'rival' | 'nobody'; least?: number; most?: number; post?: string }
export interface Matter {
  id: string;
  /** One of the six reasons for which a matter reaches the khan. */
  gate: 1 | 2 | 3 | 4 | 5 | 6;
  /** Months of the year, March is the first. Empty: any. */
  months: number[];
  days: number;
  parts: Record<Part, Plays>;
  /** Who settles it if the khan says nothing. Null: nobody does, and it goes its way. */
  falls: Part | null;
  answers: Answer[];
  /** The three things that can be looked at, by the place in the camp where they are. */
  looks: [string, string, string];
}
const plays = (id: string, sex?: 'f' | 'm', more: Partial<Plays> = {}): Plays => ({ id: `p:${id}`, from: 'camp', ...(sex ? { sex } : {}), ...more });
const say = (id: string, habit: Habit | null, ...want: string[]): Answer => ({ id, habit, want });

export const MATTERS: readonly Matter[] = [
  {
    id: 'spring', gate: 1, months: [2], days: 10, falls: null, looks: ['spring', 'graves', 'water-place'],
    parts: { one: plays('arkai', 'm', { least: 45 }), other: plays('dodai', 'm', { most: 45 }), who: plays('nekun') },
    answers: [say('turns', 'share', 'one gets seat', 'other gets seat'), say('graves', 'custom', 'one gets seat', 'other stays seat'), say('dug', 'need', 'other gets seat', 'one loses seat'), say('guard', 'mine', 'other moves seat', 'one stays seat')],
  },
  {
    id: 'avarga', gate: 3, months: [7], days: 30, falls: null, looks: ['avarga', 'herders', 'waiting-carts'],
    parts: { one: plays('hugen', 'm', { post: 'steward' }), other: plays('chagan', 'm', { least: 40 }), who: plays('sokatai') },
    answers: [say('ask', 'custom', 'other is-asked -', 'one gets seat'), say('swap', 'share', 'other gets seat', 'one gets seat'), say('order', 'order', 'one gets seat', 'other loses seat'), say('fewer', 'need', 'one pays grain', 'other pays grain')],
  },
  {
    id: 'sickness', gate: 2, months: [], days: 2, falls: null, looks: ['sick-tents', 'water-place', 'waiting-carts'],
    parts: { one: plays('ebegei', 'f'), other: plays('ukuna', 'm', { least: 45 }), who: plays('sokatai') },
    answers: [say('apart', 'order', 'one stays seat', 'other moves seat'), say('ring', 'share', 'one stays seat', 'other stays seat'), say('drum', 'custom', 'other is-asked -', 'one is-asked -'), say('go-in', 'mine', 'one is-asked -', 'other stays seat')],
  },
  {
    id: 'february', gate: 2, months: [12], days: 5, falls: null, looks: ['dung-store', 'south-valley', 'old-tent'],
    parts: { one: plays('jarchi', 'm', { post: 'horse_master' }), other: plays('borokchin', 'f'), who: plays('hugen') },
    answers: [say('go', 'order', 'one moves seat', 'other moves seat'), say('stay', 'share', 'one stays seat', 'other stays seat'), say('horses', 'need', 'one moves seat', 'other stays seat'), say('wood', 'mine', 'other gets hands', 'one stays seat')],
  },
  {
    id: 'iron', gate: 1, months: [6], days: 21, falls: 'other', looks: ['smiths', 'practice', 'traders'],
    parts: { one: plays('dorbei', 'm', { post: 'works' }), other: plays('arslan', 'm', { post: 'watch_captain' }), who: plays('uruk') },
    answers: [say('arrows', 'order', 'other gets hands', 'one loses hands'), say('tools', 'need', 'one gets hands', 'other loses hands'), say('buy', 'mine', 'one gets silver', 'other gets silver'), say('collect', 'share', 'one gets hands', 'other gets hands')],
  },
  {
    id: 'winter-poor', gate: 4, months: [2], days: 30, falls: 'other', looks: ['herds', 'own-herd', 'poor-tents'],
    parts: { one: plays('kutu', 'm'), other: plays('gurin', 'm', { least: 40 }), who: plays('mother', 'f', { from: 'nobody' }) },
    answers: [say('one-in-hundred', 'share', 'one gets grain', 'other pays grain'), say('mine', 'mine', 'one gets grain', 'other stays seat'), say('loan', 'custom', 'one gets grain', 'other gets silver'), say('nobody', 'free', 'one loses grain', 'other stays seat')],
  },
  {
    id: 'blood', gate: 2, months: [], days: 28, falls: null, looks: ['horse-lines', 'guard-tent', 'mother-tent'],
    parts: { one: plays('jebke', 'm', { most: 40 }), other: plays('sali', 'm', { least: 40 }), who: plays('arslan') },
    answers: [say('price', 'custom', 'other pays silver', 'one gets silver'), say('serve', 'need', 'other pays hands', 'one gets hands'), say('life', 'order', 'other dies -', 'one gets -'), say('exile', null, 'other is-away seat', 'one stays seat')],
  },
  {
    id: 'caravan', gate: 5, months: [7, 8], days: 10, falls: 'other', looks: ['cousin-tent', 'loads', 'traders'],
    parts: { one: plays('yusuf', 'm', { from: 'nobody' }), other: plays('tagai', 'm', { most: 45 }), who: plays('maral') },
    answers: [say('all-back', 'order', 'one gets silver', 'other is-shamed -'), say('nine', 'custom', 'one gets silver', 'other pays silver'), say('pay', 'mine', 'one gets silver', 'other stays seat'), say('iron', null, 'one is-asked -', 'other is-asked -')],
  },
  {
    id: 'over', gate: 3, months: [3, 4, 5, 6, 7], days: 3, falls: null, looks: ['lake', 'horse-lines', 'children'],
    parts: { one: plays('oldakar', 'm', { from: 'rival', least: 30 }), other: plays('nekun', 'm', { least: 40 }), who: plays('mulke') },
    answers: [say('oath', 'free', 'one stays seat', 'other is-asked -'), say('split', 'order', 'one stays seat', 'one loses hands'), say('summer', 'need', 'one stays seat', 'other loses grain'), say('back', null, 'one is-away seat', 'other stays seat')],
  },
  {
    id: 'widow', gate: 4, months: [], days: 30, falls: 'other', looks: ['her-sheep', 'mother-tent', 'children'],
    parts: { one: plays('tumelun', 'f', { most: 45 }), other: plays('ortegei', 'm'), who: plays('sokatai') },
    answers: [say('keep', 'need', 'one stays seat', 'other loses grain'), say('custom', 'custom', 'one marries other', 'other gets grain'), say('half', 'share', 'one gets grain', 'other gets grain'), say('guard', 'mine', 'one stays seat', 'other is-away one')],
  },
  {
    id: 'leave', gate: 5, months: [], days: 14, falls: 'other', looks: ['his-tent', 'guard-tent', 'brother-tent'],
    parts: { one: plays('shiraka', 'm'), other: plays('arslan', 'm', { post: 'watch_captain' }), who: plays('yadir') },
    answers: [say('go', 'free', 'one is-away seat', 'one gets t:freedom'), say('fetch', 'mine', 'one stays seat', 'other pays hands'), say('winter', 'order', 'one stays seat', 'other is-asked -'), say('no', null, 'one stays seat', 'one loses t:freedom')],
  },
  {
    id: 'witch', gate: 6, months: [], days: 4, falls: 'one', looks: ['cup', 'mother-tent', 'camp-edge'],
    parts: { one: plays('ukuna', 'm', { least: 45 }), other: plays('kojin', 'f'), who: plays('checheken', 'f', { from: 'nobody' }) },
    answers: [say('guest', 'mine', 'other stays seat', 'one is-shamed -'), say('cup', null, 'one is-asked -', 'one is-shamed -'), say('away', 'order', 'other is-away seat', 'one stays seat'), say('mother', 'need', 'other is-asked -', 'one is-asked -')],
  },
];
