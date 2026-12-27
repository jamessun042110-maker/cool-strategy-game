/** Families as a test needs them, and a Mind whose likes the test decides. */
import type { Kin, Make, Person, PersonId, PlaceId, PowerId } from '@holds/contracts';
import { keyOf, type Custom } from '../../src/league/customs.ts';
import { DAY } from '../play.ts';
import { headOf } from './country.ts';
import { Country, type Answers } from './play.ts';

const YEAR = 360 * DAY;
const other: Record<Kin, Kin> = { child: 'parent', parent: 'child', sibling: 'sibling', spouse: 'spouse', foster: 'foster' };
export type Likes = (from: PersonId, to: PersonId) => number;
export class Reign extends Country {
  constructor(likes: Likes = () => 0, answers: Answers = () => null, seed = 1, land?: Make<'land'>) { super(answers, seed, { contact: likes } as Partial<ReturnType<Make<'mind'>>['api']>, land); }
  power(of: PowerId) { return this.s.slices.rivals.powers[of]!; }
  /** This power goes by this custom, and nobody belongs to the ruler's house but whom the test puts there. */
  custom(of: PowerId, x: Custom): this {
    const { people } = this.s.slices.court, head = people[headOf(of.slice(2))]!;
    for (const k of head.kin) delete people[k.who];
    for (const p of Object.values(people)) p.kin = p.kin.filter((k) => people[k.who]);
    this.power(of).custom = keyOf(x);
    return this;
  }
  /** `as` is what this person is to `whom`. */
  has(whom: PersonId, id: PersonId, as: Kin, age: number, more: Partial<Person> = {}): this {
    const { people } = this.s.slices.court, of = people[whom]!, home: PlaceId = more.home ?? of.home;
    people[id] = { ...of, id, name: id, born: this.now - age * YEAR, home, kin: [{ who: whom, as: other[as] }], ...more };
    of.kin.push({ who: id, as });
    this.s.slices.time.bodies[id] = { at: home, doing: null, paused: null, then: [] };
    return this;
  }
  dies(who: PersonId): this { return this.soon({ at: this.now + 1, to: 'court', what: 'test.dies', data: who }); }
}
