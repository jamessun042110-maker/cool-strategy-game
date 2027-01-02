/** Two sides on a field, put together by hand. */
import type { Band, BandId, Field, FieldPart, Int, Part, PersonId, Sentence } from '@holds/contracts';
import type { Asks, Fight } from '../src/field/breath.ts';
import { freshMemo, nobody, sentence, type Side, SIDES } from '../src/field/shape.ts';
import { captains } from './captains.ts';

export interface Men { captain: string; code: string | null; men: Int; nerve: Int; told: Sentence['aim'] | Sentence; bank?: true; mounted?: true }
export interface Host { leader: string; at: Part; parts: Partial<Record<Part, Men>> }
export interface Ground { wet?: Part[]; width?: Partial<Record<Part, Int>> }

/** The fronts are named from the first side. */
export function meet(hosts: [Host, Host], ground: Ground = {}): { fight: Fight; asks: Asks; codes: Record<PersonId, string | null> } {
  const bands: Record<BandId, Pick<Band, 'men' | 'mounted'>> = {}, codes: Record<PersonId, string | null> = {};
  const id = (name: string): PersonId => `p:${name}`;
  const side = (s: Side): Field['parts'][0] => {
    const one = (part: Part): FieldPart => {
      const x = hosts[s].parts[part];
      if (!x) return nobody();
      const band: BandId = `b:${s}-${part}`;
      bands[band] = { men: x.men, mounted: x.mounted ?? false };
      codes[id(x.captain)] = x.code;
      return {
        bands: [band], captain: id(x.captain), told: typeof x.told === 'string' ? sentence(x.told) : x.told, nerve: x.nerve, ground: x.bank ? 150 : 125, men: x.men, state: 'line',
        memo: { ...freshMemo(), stood: hosts[s].at === part },
      };
    };
    return { left: one('left'), middle: one('middle'), right: one('right'), reserve: one('reserve') };
  };
  const small = SIDES.every((s) => !hosts[s].parts.left && !hosts[s].parts.right), names: Part[] = small ? ['middle'] : ['left', 'middle', 'right'];
  const field: Field = {
    at: 'l:ford', breath: 0, quiet: 0, sides: ['w:one', 'w:two'], parts: [side(0), side(1)], riders: [4, 4],
    fronts: names.map((n) => ({ wet: ground.wet?.includes(n) ?? false, width: ground.width?.[n] ?? null, met: 0 })),
    standards: SIDES.map((s) => ({ who: id(hosts[s].leader), part: hosts[s].at })),
  };
  return { fight: { field, leads: [id(hosts[0].leader), id(hosts[1].leader)], coming: [], heart: [], gone: [[], []], shaken: [[], []], ran: [] }, asks: { fill: captains(codes), band: (b) => bands[b] }, codes };
}
