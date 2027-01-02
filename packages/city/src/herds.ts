import type { Int } from '@holds/contracts';
import { between, div, tell, up } from './numbers.ts';
import type { Animal, Camp, City, CityContent, Herd, Month, Quarter, Rung, Why, Winter } from './types.ts';

/*
 * Herds, milk and meat. A tent eats thirty days of food a month. Milk comes from May to October, meat is killed in November and keeps in the frost.
 * Hunger is a ladder: what others give by custom, thin soup, the ewes that should have lambed. Leaving is something else. It is about having too few
 * animals, it is said aloud a month before, and whoever leaves takes animals along.
 */
export const ANIMALS: readonly Animal[] = ['sheep', 'cattle', 'horses'];
/** Of 100 winters, and of 100 animals how many die in it. */
const WINTERS: readonly (readonly [Winter, Int, Int])[] = [['mild', 22, 4], ['usual', 50, 7], ['hard', 20, 15], ['killing', 8, 32]];
/** When they die, of 100: worn out in the spring storms as often as in the cold. December is month 10. */
const DIE: Partial<Record<Int, Int>> = { 10: 14, 11: 20, 12: 24, 1: 26, 2: 16 };
/** What thin animals lose and fat ones do not, in tenths. By how they went into the winter. */
const THIN = [18, 14, 10, 7];
/** Of 100 pairs of hands, how many the herds need in each month. Lambs, foals, milk and felt fill the summer. In January and February there is time. */
export const HERDING = [0, 68, 80, 80, 77, 81, 80, 74, 62, 61, 54, 48, 50];
/** Of 100 pieces of herd work, how many get done. Who is with the army is missing in summer, and hardly in winter. */
const done = (q: Quarter, m: Month): Int => { const all = Math.max(1, q.tents * 2), here = all - Math.min(all, m.away(q).riders); return between(div(here * 10_000, all * HERDING[m.month]!), 30, 100); };
/** So many animals, counted in sheep, one family can herd well. The khan's herds are kept by others. */
const MANY = 380;
/** Torn felt lets the cold in. Without carts nobody reaches the far grass. Of 100. */
const reached = (camp: Camp, tents: Int): Int => between(50 + div((camp.store.carts ?? 0) * 50, Math.max(1, tents)), 50, 100);

/** A herd counted in sheep, by what it eats. */
export const worth = (h: Herd, c: CityContent): Int => ANIMALS.reduce((n, k) => n + h[k] * c.herds[k].worth, 0);
export const quartersOf = (at: string, s: City): Quarter[] => Object.values(s.quarters).filter((q) => q.at === at).sort((a, b) => (a.id < b.id ? -1 : 1));
/** What stands on somebody else's grass until spring, counted in sheep. */
export const guestsOf = (camp: Camp): Int => (camp.guests ?? []).reduce((n, g) => n + g.worth, 0);
export const totalOf = (all: Quarter[], c: CityContent): Int => all.reduce((n, q) => n + worth(q.herd, c), 0);

/** What can still be killed this year without touching the animals that bear. */
const spare = (q: Quarter, k: Animal, c: CityContent): Int => Math.max(0, div((q.herd[k] + q.killed[k]) * c.herds[k].spare, 100) - q.killed[k]);
/** Herders keep a mix. They kill first what they have too much of beside the others. */
const byMix = (h: Herd, c: CityContent): Animal[] => [...ANIMALS].sort((a, b) => h[b] * c.herds[a].mix - h[a] * c.herds[b].mix || (a < b ? -1 : 1));
/** Returns the days of food it gives. */
function kill(camp: Camp, q: Quarter, k: Animal, n: Int, c: CityContent): Int {
  const b = c.herds[k], dead = between(n, 0, q.herd[k]); q.herd[k] -= dead; q.killed[k] += dead; skin(camp, k, dead, c);
  return dead * b.meat;
}
function skin(camp: Camp, k: Animal, dead: Int, c: CityContent): void {
  const b = c.herds[k], add = (g: 'hides' | 'sinew' | 'horn', of: Int): void => { camp.store[g] = (camp.store[g] ?? 0) + div(dead * of, 100); };
  add('hides', b.hide); add('sinew', b.sinew); add('horn', b.horn);
}
export function move(from: Quarter, to: Quarter, part: Herd): Herd { const went = { sheep: 0, cattle: 0, horses: 0 }; for (const k of ANIMALS) { went[k] = between(part[k], 0, from.herd[k]); from.herd[k] -= went[k]; to.herd[k] += went[k]; } return went; }

/** Young ones, wool, milk and the cooking pot, for one quarter. */
function live(camp: Camp, q: Quarter, over: Int, m: Month): void {
  // A family can look after so many animals. Whoever has more loses lambs, and leaves mares unmilked.
  const c = m.content, away = m.away(q), men = 100 - between(div(away.riders * 50, Math.max(1, q.tents)), 0, 50), load = div(worth(q.herd, c), Math.max(1, q.tents)), work = div(done(q, m) * MANY, Math.max(MANY, q.kind === 'house' ? 0 : load));
  if (m.month === 1) q.killed = { sheep: 0, cattle: 0, horses: 0 };
  for (const k of ANIMALS) {
    const b = c.herds[k];
    if (b.born === m.month) q.herd[k] += div(div(q.herd[k] * b.bear, 100) * Math.max(0, b.raise - Math.max(0, 2 - camp.fat) * 12 - (camp.winter === 'killing' ? 20 : 0) - div(over, 3)) * work, 10_000);
    // Men milk the mares, and half of them find somebody who does it while they are with the army.
    if (b.milkMonths.includes(m.month)) q.food += div(div(div(q.herd[k] * b.milked, 100) * b.milk * (camp.fat >= 2 ? 10 : 8), b.milkMonths.length * 10) * (k === 'horses' ? men : work), 100);
  }
  if (m.month === 4) camp.store.wool = (camp.store.wool ?? 0) + q.herd.sheep;
  // Marmots, fish, roots and deer. Whoever has arrows brings more home.
  const hunt = div(q.tents * (camp.store.arrows ?? 0), Math.max(1, div(q.tents * 35, 1) * 10));
  // Full pots while there is milk, leaner ones from November to April, and thin soup where there is hunger.
  q.food += Math.min(hunt, q.tents) + q.tents * (q.rung >= 2 ? 5 : 3) - q.tents * (q.rung >= 2 ? 23 : m.month >= 3 && m.month <= 8 ? 30 : 27) + away.riders * 5;
}

/** October. Rain or none, and too many mouths on one grass, decide how the animals go into the winter. */
function autumn(camp: Camp, all: Quarter[], m: Month): void {
  const c = m.content, { rain, why } = m.weather(camp), much = totalOf(all, c) - camp.grass;
  // More animals than winter grass: some families ask for a neighbour's, and go there in November with their herds.
  if (much > 0) {
    const g = m.pasture(camp, much); let to: Why = [];
    if (g.who || g.worth > 0) to = tell(m, { what: g.worth > 0 ? 'grass-given' : 'grass-refused', who: g.who, about: camp.at, n: div(g.worth, 300), ...(g.at ? { word: g.at } : {}) }, g.why);
    if (g.at && g.worth > 0) camp.guests = [{ at: g.at, worth: g.worth, why: to }];
  }
  const over = much > guestsOf(camp);
  camp.fat = between((rain < 22 ? 1 : rain < 75 ? 2 : 3) - (over ? 1 : 0), 0, 3); delete camp.why.fat;
  if (camp.fat < 2) { const f = tell(m, { what: over ? 'grass-full' : 'dry', who: null, about: camp.at }, over ? [] : why); if (f.length > 0) camp.why.fat = f; }
  for (const q of all) q.food -= div(Math.max(0, q.food), 6); // spoilt, or eaten by guests
  crowded(camp, all, m);
  for (const q of all) if (few(q, c) > 0) { q.leaving = tell(m, { what: 'leaving', who: q.speaker, about: q.id, n: few(q, c) }, q.why, camp.why.winter, camp.why.fat); }
}
/** With fewer animals than this, counted in sheep, a tent of the camp cannot live in the long run, however well they share. */
const ENOUGH = 210;
/** April and October. If the herds are too small for all of them, whole families ride to kin in other camps, and take animals along. That keeps the rest alive. */
function crowded(camp: Camp, all: Quarter[], m: Month): void {
  const c = m.content, tents = all.reduce((n, q) => n + q.tents, 0), lack = ENOUGH - div(totalOf(all, c), Math.max(1, tents)); if (lack <= 0) return;
  for (const q of all) { const n = q.kind === 'house' || q.tents < 6 ? 0 : div(q.tents * Math.min(60, lack) + 399, 400); if (n > 0) go(camp, q, [], n, m); }
}
/** Tents of a quarter that have too few animals to go on alone. */
function few(q: Quarter, c: CityContent): Int { const least = c.quarters[q.kind]?.least ?? 100, lack = q.tents * least - worth(q.herd, c); return lack > 0 && q.tents > 8 ? Math.min(div(q.tents, 8) + 1, up(lack, least)) : 0; }

/** November. Each quarter kills what will carry it to the milk, as far as it has animals to spare, and those who said so go. */
function slaughter(camp: Camp, all: Quarter[], m: Month): void {
  const c = m.content;
  for (const q of all) {
    if (q.leaving) { const n = few(q, c); if (n > 0) go(camp, q, all, n, m); delete q.leaving; }
    let need = q.tents * 27 * ((c.quarters[q.kind]?.share ?? 0) > 0 ? 2 : 5) - q.food;
    for (const k of byMix(q.herd, c)) { if (need <= 0) break; const meat = kill(camp, q, k, Math.min(spare(q, k, c), up(need, c.herds[k].meat)), c); q.food += meat; need -= meat; }
  }
  // Nobody takes more animals into the winter than the grass can carry. Who has most lends to those who have few, sells, and gives feasts.
  let much = totalOf(all, c) - camp.grass - guestsOf(camp);
  for (const q of [...all].sort((a, b) => worth(b.herd, c) * a.tents - worth(a.herd, c) * b.tents || (a.id < b.id ? -1 : 1))) {
    if (much <= 0 || worth(q.herd, c) < q.tents * 190) break;
    for (const k of byMix(q.herd, c)) { const n = between(div(much, c.herds[k].worth), 0, div(q.herd[k], 7)); q.herd[k] -= n; much -= n * c.herds[k].worth; }
  }
  const { cold, why } = m.weather(camp); let roll = cold;
  for (const [name, share] of WINTERS) { if (roll < share) { camp.winter = name; break; } roll -= share; }
  delete camp.why.winter; camp.away = false;
  if (camp.winter === 'mild' || camp.winter === 'usual') return;
  // The first thing a herder does in a bad winter: part of the family drives the animals to other grass. It is somebody's land.
  const other = m.elsewhere(camp); camp.away = other.allows;
  camp.why.winter = tell(m, { what: other.allows ? 'grass-found' : 'grass-refused', who: other.who, about: camp.at, word: camp.winter }, other.why, why);
}

/** December to April. Thin animals die first, and those on the poor grass. Whatever dies is eaten. */
function winter(camp: Camp, all: Quarter[], over: Int, m: Month): void {
  const takes = WINTERS.find(([n]) => n === camp.winter)![2] * (camp.away ? 65 : 100) + div(over, 2) * 100, part = DIE[m.month]!, c = m.content;
  for (const q of all) for (const k of ANIMALS) {
    const b = c.herds[k], dead = div(q.herd[k] * takes * b.loses * THIN[camp.fat]! * part * (q.good ? 85 : 112), 10_000_000_000);
    q.herd[k] -= dead; camp.dead += dead * b.worth; q.food += div(dead * b.meat, m.month >= 10 ? 3 : 6); skin(camp, k, div(dead, 3), c);
  }
  if (m.month !== 2) return;
  const had = totalOf(all, c) + camp.dead, lost = div(camp.dead * 100, Math.max(1, had)); camp.dead = 0;
  if (lost >= 14) camp.why.winter = tell(m, { what: 'winter', who: null, about: camp.at, word: camp.winter, n: lost }, camp.why.winter, camp.why.fat);
}

/** Who has no food left: first the own animals one can spare, then those who feed them by custom, then thin soup, then the ewes. */
function pots(camp: Camp, all: Quarter[], m: Month): void {
  const c = m.content, bad = camp.why.winter !== undefined && (camp.winter === 'killing' || camp.fat < 2);
  for (const q of all) {
    const before = q.rung, own = (): void => { for (const k of byMix(q.herd, c)) if (q.food < 0) q.food += kill(camp, q, k, Math.min(spare(q, k, c), up(-q.food, c.herds[k].meat)), c); }; let rung: Rung = 0, kept: Quarter | null = null;
    // Whoever works for others is fed by them first. Everybody else begins with their own animals.
    const paid = (c.quarters[q.kind]?.share ?? 0) > 0; if (!paid) own();
    if (q.food < 0) for (const kind of c.quarters[q.kind]?.fedBy ?? []) {
      const g = all.find((x) => x.kind === kind); if (!g || q.food >= 0) continue;
      rung = 1;
      // They give while they have enough for themselves. After a bad winter everybody counts twice.
      const keep = g.tents * (bad ? 45 : 10), sheep = Math.max(0, spare(g, 'sheep', c) - (bad ? g.tents * 8 : 0)), meat = c.herds.sheep.meat;
      if (g.food + sheep * meat <= keep) { if (worth(g.herd, c) > g.tents * 130) kept ??= g; continue; }
      if (g.food - keep < -q.food) g.food += kill(camp, g, 'sheep', Math.min(sheep, up(-q.food - Math.max(0, g.food - keep), meat)), c);
      const give = Math.min(-q.food, Math.max(0, g.food - keep)); g.food -= give; q.food += give;
    }
    if (paid) own();
    if (q.food < 0) { rung = 2; q.food += Math.min(-q.food, q.tents * (before >= 2 ? 2 : 8)); }
    // Animals that should have borne young. Nobody starves who still has some, but next year there are fewer.
    for (const k of byMix(q.herd, c)) { const n = Math.min(div(q.herd[k], 4), up(-q.food, c.herds[k].meat)); if (q.food < 0 && n > 0) { rung = 3; q.food += kill(camp, q, k, n, c); } }
    if (q.food < -q.tents * 3) { rung = 4; go(camp, q, all, Math.max(1, Math.min(div(q.tents, 10), up(-q.food, 60))), m); }
    q.food = Math.max(0, q.food);
    if (kept && rung >= 2 && before < 2) q.why = tell(m, { what: 'kept-back', who: kept.speaker, about: kept.id }, camp.why.winter, camp.why.fat);
    if (rung >= 2 && rung > before) q.why = tell(m, { what: 'hungry', who: q.speaker, about: q.id, n: rung }, ...(q.why.length > 0 ? [q.why] : [camp.why.winter, camp.why.fat]));
    if (rung !== before) q.since = m.at;
    if (rung < 2) q.why = [];
    q.rung = rung;
  }
}

/** Families go to whoever in the camp has many animals, to herd them, and if nobody has, out of it. They take most of their share along. */
function go(camp: Camp, q: Quarter, all: Quarter[], n: Int, m: Month): void {
  const c = m.content, to = all.filter((x) => x !== q && x.kind !== 'house' && worth(x.herd, c) > x.tents * 165).sort((a, b) => worth(b.herd, c) * a.tents - worth(a.herd, c) * b.tents || (a.id < b.id ? -1 : 1))[0];
  const tents = Math.min(n, q.tents), had = Math.max(1, q.tents), bare = Math.min(q.bare, div(q.bare * tents, had));
  q.tents -= tents; q.bare -= bare;
  const took: Herd = { sheep: 0, cattle: 0, horses: 0 };
  for (const k of ANIMALS) { took[k] = div(q.herd[k] * tents * 6, had * 10); q.herd[k] -= took[k]; if (to) to.herd[k] += took[k]; }
  // With nobody to go to they stay, and then there is nothing to tell.
  if (to) { to.tents += tents; to.bare += bare; } else if (!m.goes(camp, q, tents, bare, took)) return;
  tell(m, { what: to ? 'moved' : 'left', who: q.speaker, about: q.id, n: tents, ...(to ? { word: to.kind } : {}) }, ...(q.leaving ? [q.leaving] : q.why.length > 0 ? [q.why] : [camp.why.winter]));
}

/** July. Children grow up and marry, and if there is grass to spare, kin of theirs come with their own animals. Who has many lends to who has few. */
function summer(camp: Camp, all: Quarter[], m: Month): void {
  const c = m.content, total = totalOf(all, c), tents = all.reduce((n, q) => n + q.tents, 0);
  for (const q of all) { const born = div(q.tents * 10 + m.dice.int(0, 999, 'born', q.id), 1000); q.tents += born; q.bare += born; }
  const each = div(total, Math.max(1, tents)), room = 90 - div(total * 100, camp.grass), come = each > ENOUGH + 15 && room > 0 ? div(tents * Math.min(20, each - ENOUGH - 15, room * 2), 300) : 0, q = all.find((x) => x.kind === 'newcomers');
  const kin = q && come >= 3 ? m.comes(camp, come) : null;
  if (q && kin && kin.tents > 0) { q.tents += kin.tents; q.bare += kin.tents; for (const k of ANIMALS) q.herd[k] += kin.herd[k]; camp.why.came = tell(m, { what: 'came', who: q.speaker, about: q.id, n: kin.tents }, kin.why); }
  // What the camp needs, it raises: a smith's widow takes in a boy, the guard takes younger sons. And the khan's herd gets its custom due.
  const old = all.find((x) => x.kind === 'circle'), house = all.find((x) => x.kind === 'house');
  for (const x of all) {
    const k = c.quarters[x.kind]!, lack = div(tents * (k.share ?? 0), 100) - x.tents;
    if (old && lack > 2 && old.tents > tents / 4) { const n = Math.min(lack, 1 + div(tents, 120)); old.tents -= n; x.tents += n; for (const a of ANIMALS) { const y = div(old.herd[a] * n, old.tents * 3); old.herd[a] -= y; x.herd[a] += y; } if (n > 3) tell(m, { what: 'joined', who: x.speaker, about: x.id, n }); }
    if (house && k.due) move(x, house, { sheep: div(x.herd.sheep * k.due, 100), cattle: div(x.herd.cattle * k.due, 100), horses: div(x.herd.horses * k.due, 100) });
  }
  // By custom nobody lets a large herd stand beside people who have none. It is lent to them: they have the milk, and the owner has it herded.
  for (const rich of all) for (const poor of all) {
    const c2 = c.quarters[poor.kind]!, has = worth(rich.herd, c), much = rich.kind === 'house' ? 500 : 210, want = Math.max(c2.least, rich.kind === 'house' ? 120 : 0) * poor.tents - worth(poor.herd, c);
    if (rich === poor || poor.kind === 'house' || has <= rich.tents * much || want < poor.tents * 5 || (poor.lent && poor.lent.by !== rich.id) || poor.tents < 5) continue;
    const went = move(rich, poor, { sheep: Math.min(div(rich.herd.sheep, 8), div(want * 6, 10)), cattle: Math.min(div(rich.herd.cattle, 8), div(want * 3, 60)), horses: 0 }), old2 = poor.lent;
    poor.lent = { by: rich.id, sheep: went.sheep + (old2?.sheep ?? 0), cattle: went.cattle + (old2?.cattle ?? 0), horses: 0, since: m.at, why: tell(m, { what: 'lent', who: rich.speaker, about: poor.id, n: went.sheep }, poor.why) };
  }
}

/** September. Nobody wants to live on sheep alone: part of what a quarter has too much of is exchanged for what it lacks, worth for worth. */
function swap(q: Quarter, c: CityContent): void {
  const [most, , least] = byMix(q.herd, c) as [Animal, Animal, Animal], a = c.herds[most], b = c.herds[least], mixed = ANIMALS.reduce((n, k) => n + c.herds[k].mix * c.herds[k].worth, 0), all = worth(q.herd, c);
  const over = q.herd[most] * a.worth - div(all * a.mix * a.worth, mixed), lack = div(all * b.mix * b.worth, mixed) - q.herd[least] * b.worth, sheep = div(Math.min(over, lack), 4);
  if (sheep <= 0) return;
  q.herd[most] -= div(sheep, a.worth); q.herd[least] += div(sheep, b.worth);
}

/** September. Iron and a little millet, for horses and hides. How much they bring is never the same. */
function market(camp: Camp, all: Quarter[], m: Month): void {
  const t = m.caravan(camp), tents = all.reduce((n, q) => n + q.tents, 0), iron = t.comes ? div(tents * m.dice.int(18, 44, 'iron', camp.at), 10) : 0, price = div(iron, 40);
  camp.store.iron = (camp.store.iron ?? 0) + iron; delete camp.why.iron;
  const seller = [...all].sort((a, b) => b.herd.horses - a.herd.horses || (a.id < b.id ? -1 : 1))[0];
  if (seller) seller.herd.horses -= Math.min(seller.herd.horses, price);
  if (t.comes) for (const q of all) q.food += q.tents * 5;
  const f = tell(m, { what: t.comes ? 'traders' : 'no-traders', who: t.who, about: camp.at, n: iron }, t.why);
  if (iron < tents * 3) camp.why.iron = f;
}

export function herds(camp: Camp, s: City, m: Month): void {
  if (m.month === 3) delete camp.guests;
  const all = quartersOf(camp.at, s), tents = all.reduce((n, q) => n + q.tents, 0), over = Math.max(0, div((totalOf(all, m.content) - guestsOf(camp)) * 100, Math.max(1, div(camp.grass * reached(camp, tents), 100))) - 100);
  const workshops = Object.values(s.crafts).some((t) => t.at === camp.at);
  for (const q of all) live(camp, q, over, m);
  if (m.month === 2) crowded(camp, all, m);
  if (m.month === 5) summer(camp, all, m);
  if (m.month === 7 && workshops) for (const q of all) swap(q, m.content);
  if (m.month === 7 && workshops) market(camp, all, m);
  if (m.month === 8) autumn(camp, all, m);
  if (m.month === 9) slaughter(camp, all, m);
  if (DIE[m.month]) winter(camp, all, over, m);
  pots(camp, all, m);
}
