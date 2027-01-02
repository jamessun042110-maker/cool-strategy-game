import type { Animal, Goal, Int, Kit, Stock } from '@holds/contracts';

/** Every first guess stands in tuning/land.json as `land.<name>`. A file lists the names it needs and reads them once. */
export function numbers<K extends string>(names: readonly K[], tune: Kit['tune']): Readonly<Record<K, Int>> {
  return Object.fromEntries(names.map((name) => [name, tune(`land.${name}`)])) as Record<K, Int>;
}

/** In the real country the next land is four times as far away, in days of a band. Whatever counts such days has a second number there. */
const FARTHER: ReadonlySet<string> = new Set(['forceFirmDays', 'forceThinDays', 'raidersDays', 'cameWithinDays', 'doorDays', 'newsReachDays', 'housesPerSilver', 'deedSilver'].map((x) => `land.${x}`));
export const ground = ({ tune, content }: Pick<Kit, 'tune' | 'content'>): Kit['tune'] => (content.lands?.length ? (id) => tune(FARTHER.has(id) ? id.replace('land.', 'land.steppe.') : id) : tune);

/** How much of a good counts as much as one horse, as a present, as a tribute and with traders. A rider takes two bows, sixty arrows and one suit of armour to war. */
export const AS_A_HORSE: Record<Exclude<Stock, Animal | 'hands'>, Int> = {
  iron: 40, silver: 10, grain: 40, hides: 20, bows: 2, arrows: 60, armour: 1, lances: 4, felt: 1, carts: 1, gear: 10, wool: 200, sinew: 40, horn: 20, wood: 40, charcoal: 400, salt: 40, furs: 4, cloth: 4, tents: 1,
};
/** The same as the herds say it in content/city: a cow is six sheep, and a horse seven. */
const SHEEP: Record<Animal, Int> = { sheep: 1, cattle: 6, horses: 7 };
const sheepFor = (stock: Stock, n: Int): Int => (stock === 'hands' ? 0 : stock in SHEEP ? n * SHEEP[stock as Animal] : Math.floor((n * SHEEP.horses) / AS_A_HORSE[stock as keyof typeof AS_A_HORSE]));
/** What is given away in some goals, counted in sheep. `to`: who of those who get something counts. */
export const inSheep = (give: readonly Goal[], to: (who: Goal['who']) => boolean = () => true): Int =>
  give.reduce((sum, g) => sum + (g.that === 'gets' && g.what?.startsWith('s:') && to(g.who) ? sheepFor(g.what.slice(2) as Stock, g.n ?? 0) : 0), 0);
