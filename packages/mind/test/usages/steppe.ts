/** A camp on the steppe: the village of village.ts with the customs of 1190, which hold for everybody, and facts that are found by everything they name, as in the kernel. */
import type { Act, Fact, FactData, FactKind, PersonId, Ref } from '@holds/contracts';
import { DAY, goal, YOU } from '../world.ts';
import { Village } from './village.ts';

export const KHAN: PersonId = 'p:khan', CAMP = 'l:ferry' as const, FAR = 'l:ford' as const, FURS: Ref = 's:silver';
export const SEVEN = ['yes-is-oath', 'cup-order', 'guest', 'gift-returned', 'lay-hands', 'revenge', 'blood-price'] as const;
export class Steppe extends Village {
  constructor(...ids: string[]) {
    super();
    this.s.slices.land.usages = (ids.length > 0 ? ids : SEVEN).map((id) => ({ people: null, id }));
    this.place(FAR, { households: 400 });
  }
  override fact<K extends FactKind>(kind: K, data: K extends keyof FactData ? FactData[K] : null, more: Partial<Fact> = {}): Fact {
    const f = super.fact(kind, data, more), names = new Set<Ref>([f.by, ...f.who, f.where, f.act?.by, ...(f.act?.to ?? []), f.act?.about, f.act?.say?.about].filter((x): x is Ref => !!x));
    for (const ref of names) { const list = (this.s.about[ref] ??= []); if (!list.includes(f.id)) list.push(f.id); }
    return f;
  }
  /** They ride to your camp, and live elsewhere. */
  comes(id: PersonId, code = 'LSI-CNDH', more: Parameters<Village['lives']>[2] = {}, life: Parameters<Village['lives']>[3] = {}): PersonId {
    this.lives(id, code, { home: FAR, ...more }, life);
    this.tell(this.fact('came', { from: FAR }, { by: id, seenBy: [id, YOU] }));
    return id;
  }
  /** Somebody asks you for something. */
  pleads(who: PersonId, more: Partial<Act>): Fact { return this.tell(this.does('ask', [YOU], { by: who, ...more }, 'asked')); }
  refuses(f: Fact): Fact { return this.tell(this.does('refuse', [f.by!], { about: f.id })); }
  kills(by: PersonId, dead: PersonId, seenBy: PersonId[]): Fact {
    const f = this.fact('person.died', { of: 'violence' }, { by, who: [dead], seenBy, charges: [{ fn: 'R', size: 3, sign: -1, mode: 'pressed', on: this.s.slices.court.people[dead]!.kin.map((k) => k.who), harm: true }] });
    this.s.slices.court.people[dead]!.dead = this.now;
    return this.tell(f);
  }
  related(a: PersonId, b: PersonId, as: 'parent' | 'child' | 'sibling'): void {
    const back = { parent: 'child', child: 'parent', sibling: 'sibling' } as const, { people } = this.s.slices.court;
    people[a]!.kin = [...people[a]!.kin, { who: b, as }];
    people[b]!.kin = [...people[b]!.kin, { who: a, as: back[as] }];
  }
  feast(...to: PersonId[]): Fact { return this.tell(this.fact('met', { evening: false } as never, { who: to, act: this.act('see', to, { venue: 'table' }), seenBy: [YOU, ...to] })); }
  told(id: string): number { return this.signs(`custom.${id}.told`).length; }
  broken(id: string): string[][] { return this.signs(`custom.${id}.broken`).map((f) => [...f.charges[0]!.on].sort()); }
  later(days: number): this { this.now += days * DAY; return this; }
  offers(who: PersonId, about: Ref, n: number, what: Ref = FURS, to: PersonId = who): ReturnType<Village['asks']> { return this.asks(who, { verb: 'offer', about, give: [goal('gets', to, what, n)] }); }
}
