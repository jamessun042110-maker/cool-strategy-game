/** Who there is to play: the files in players/, and any of them with one more habit or under one more rule. */
import { readdirSync } from 'node:fs';
import type { Aim, PersonId } from '@holds/contracts';
import { DAY } from './campaign.ts';
import { both, plays, type Habit } from './habit.ts';
import type { Look, Never } from './look.ts';
import type { Player } from './player.ts';

/** The habits of PLAN.md, section 8, and four that Direction added after playing a year by hand. */
export const FIXED = [
  'idle', 'starts-nothing', 'waits-until-asked', 'sends-the-best', 'goes-in-person', 'briefs-in-full', 'attacks-the-weakest', 'one-kindness-early', 'keeps-every-promise',
  'one-costly-promise', 'burns-one-town', 'holds-by-garrison', 'spreads-its-ties', 'hoards-grain', 'follows-the-table', 'asks-alone', 'same-letter', 'rides-a-round',
  'tells-every-rival', 'every-free-act', 'invites-everybody', 'rides-to-the-first', 'swears-to-neighbours', 'digs-in',
] as const;
/** docs/plan/land-and-rivals.md, section 15. */
export const WAYS = ['way-conqueror', 'way-shield', 'way-gate', 'way-sharer', 'way-arbiter', 'way-hand', 'way-voice', 'way-settler', 'way-broker'] as const;

/** Nobody keeps a list: whatever lies in players/ plays. */
export async function players(): Promise<Player[]> {
  const files = readdirSync(new URL('./players/', import.meta.url)).filter((f) => f.endsWith('.ts')).sort();
  return Promise.all(files.map(async (f) => {
    const { player } = (await import(/* @vite-ignore */ new URL(`./players/${f}`, import.meta.url).href)) as { player?: Player };
    if (player?.id !== f.slice(0, -'.ts'.length)) throw new Error(`players/${f} must export a player whose id is "${f.slice(0, -'.ts'.length)}".`);
    return player;
  }));
}

const ATTACKS: readonly Aim[] = ['take', 'raid', 'burn'];
/** Fills its evenings with whoever is there, and writes to everybody, every week. */
const fills: Habit = (l) => {
  if (!l.home || l.talk) return null;
  const all: PersonId[] = [...new Set([...l.holders, ...l.neighbours, ...l.rulers])], guest = l.company[l.times('evening') % Math.max(1, l.company.length)];
  return (guest ? l.every(7, 'evening', () => l.do('see', { to: guest, venue: 'table' })) : null) ?? l.each(7, 'post', all, (p) => l.do('tell', { to: p, venue: 'letter' }) ?? l.do('promise', { to: p, venue: 'letter' }));
};
/** Every second week it sits with nobody and writes to nobody. This holds back what it does by itself as well, so it is truly half of the busy one. */
const rests: Never = (a, l) => Math.floor(l.now / (7 * DAY)) % 2 === 1 && (a.venue === 'letter' || (a.verb === 'see' && a.venue === 'table'));
/** What can stand behind a stroke. */
const UNDER: Record<string, { says: string; more?: Habit; never?: Never }> = {
  busy: { says: 'fills every evening and writes to everybody every week', more: fills },
  half: { says: 'does so only every second week', more: fills, never: rests },
  peaceful: { says: 'never attacks', never: (a) => ATTACKS.includes(a.say?.aim as Aim) },
};

/** "attentive", "attentive+asks-alone" (with one habit more), or "attentive/peaceful". */
const parts = (id: string): { base: string; more?: string; under?: string } => {
  const [base, more] = id.split('+') as [string, string?], [name, under] = base.split('/') as [string, string?];
  return { base: name, ...(more ? { more } : {}), ...(under ? { under } : {}) };
};
export function canPlay(id: string, ids: readonly string[]): boolean {
  const { base, more, under } = parts(id);
  if ((base === 'copycat' && !process.env['HOLDS_WINNER']) || (base === 'bred' && !process.env['HOLDS_BRED'])) return false;
  return ids.includes(base) && (!more || ids.includes(more)) && (!under || Object.hasOwn(UNDER, under));
}
export async function playerCalled(id: string): Promise<Player> {
  const all = await players(), { base, more, under } = parts(id), found = all.find((p) => p.id === base), extra = all.find((p) => p.id === more);
  if (!found || (extra === undefined && more) || (under && !Object.hasOwn(UNDER, under))) throw new Error(`No player is called "${id}". There are: ${all.map((p) => p.id).join(', ')}, each also with +habit, or with /${Object.keys(UNDER).join(', /')}.`);
  if (!more && !under) return found;
  const rule = under ? UNDER[under]! : null, own = found.habit;
  if (!own || (extra && !extra.habit)) throw new Error(`"${id}" cannot be put together, because one of the two is no habit.`);
  return plays(id, `${found.says}, and ${extra?.says ?? rule!.says}`, extra?.habit ? both(own, extra.habit) : (l) => own(l) ?? rule?.more?.(l) ?? null, {
    without: [...(found.without ?? []), ...(extra?.without ?? [])], never: [...(found.never ?? []), ...(extra?.never ?? []), ...(rule?.never ? [rule.never] : [])],
    ...(found.alone ? { alone: found.alone } : {}), ...(extra?.field ?? found.field ? { field: (extra?.field ?? found.field)! } : {}),
  });
}
