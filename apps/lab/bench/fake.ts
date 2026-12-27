/** A made-up mind, so that the page can be looked at before the real one is there. What it says means nothing. */
import type { Aim, Bearing, Decision, Fn, Letter, MindApi, Reads, Reason } from '@holds/contracts';
import { DAY, RESTED, dice, kit, layers, stanceOf } from '../src/stage.ts';
import type { Mind } from '../src/stage.ts';

const FNS: Fn[] = ['F', 'S', 'E', 'R', 'I', 'T', 'P', 'L'];
export const fake: Mind = { api: {} as MindApi, system: {} as Mind['system'], kit: kit({}, () => fake.api) };
const from = (kind: Reason['kind'], key: string): Reason => {
  const d = dice(7), fn = d.pick(FNS, key, 'fn');
  return { kind, weight: d.int(-3, 3, key, 'weight'), fact: null, fn, line: `because.${kind}.${fn}${d.int(1, 8, key, 'place')}` };
};
const real: Partial<MindApi> = {
  charge: (a) => [{ fn: 'F', size: 2, sign: 1, mode: 'asked', on: a.to }, { fn: 'E', size: 1, sign: -1, mode: 'gave', on: [], harm: true }],
  read(who, fact, s) {
    const code = s.slices.court.people[who]!.code!, key = `${code}${fact.act?.verb ?? fact.kind}`, d = dice(3);
    const inner = s.slices.mind.inner[who] ?? RESTED, step = d.int(-1, 1, key, 'step') as -1 | 0 | 1;
    const stance = structuredClone(stanceOf(s, who, fact.by ?? undefined));
    if (step < 0) stance.injuries.push({ fact: fact.id, repairedBy: null });
    stance.sentence = { line: `sentence.F1.${step < 0 ? 'bad' : 'good'}`, from: [fact.id] };
    const as: Reads[] = step < 0 ? ['insult', 'wrong', 'warning', 'ownership'] : step > 0 ? ['kindness', 'price', 'debt'] : ['nothing', 'sign-of-you'];
    return { who, fact: fact.id, as: d.pick(as, key), stance, step, inner: { ...inner, load: Math.max(0, Math.min(10, inner.load + d.int(-2, 3, key, 'load'))) }, because: [from('manner', key), from('habit', `${key}2`)] };
  },
  decide(who, asked, s) {
    const code = s.slices.court.people[who]!.code!, key = `${code}${asked.verb}${asked.venue}`, d = dice(5);
    const does = d.pick<Decision['does']>(['as-you-would', 'own-way', 'usual', 'asks-for', 'stalls', 'refuses', 'says-yes-does-little'], key);
    return { by: who, about: asked, does, asksFor: does === 'asks-for' ? s.slices.mind.cards[who]!.settlesFor : null, hides: null, because: [from('want', key), from('injury', `${key}3`), from('order', `${key}4`)] };
  },
  fill(who, told, s) {
    const code = s.slices.court.people[who]!.code!, d = dice(9);
    const say = {
      ...told, by: told.by ?? s.slices.time.now + d.int(0, 9, code) * DAY, left: [], tellMe: told.tellMe ?? d.pick(['when-done', 'when-changed', 'on-the-day'] as const, code),
      doNot: told.doNot ?? (d.chance(500, code) ? { aim: d.pick<Aim>(['burn', 'raid', 'chase'], code), about: null } : null), means: { ...told.means, stock: { hands: d.int(20, 60, code) } },
    };
    return { does: [{ by: who, verb: 'go', to: [], venue: 'road', at: told.at ?? 'l:ford', before: [], about: told.about, say, give: [], want: [], until: null }], because: [from('habit', code)] };
  },
  bearing(who, venue, s) {
    const code = s.slices.court.people[who]!.code!, d = dice(11);
    const pose = d.pick<Bearing['pose']>(['still', 'leaning-in', 'eyes-shut', 'jaw-set', 'amused', 'nodding-fast', 'looking-down'], code, venue);
    return { pose, at: null, tired: s.slices.mind.inner[who]!.load >= 7 ? 2 : 0, hands: null };
  },
  manner(who, venue, s) {
    const { letters, strained } = layers(s.slices.court.people[who]!.code!), bare = s.slices.mind.inner[who]!.load >= 7;
    const letter: Letter | null = bare || venue === 'letter' ? null : letters[venue === 'hall' ? 0 : 1];
    const [low, high, directness, asks] = letter === 'D' ? [5, 16, 3, 1] : letter === 'C' ? [8, 28, 1, 3] : letter === 'N' ? [3, 18, 2, 2] : letter === 'H' ? [8, 22, 1, 6] : [1, 8, 3, 0];
    return { fn: 'F', letter, pull: strained, state: bare ? 'bare' : 'steady', speaks: { words: [low!, high!], directness: directness!, asks: asks!, reachesFor: ['F', 'R'], never: 'L' } };
  },
  fit: (who, post) => { const d = dice(13), k = who.code!; return { loadPerSeason: d.int(-3, 4, k, post.id), neglects: d.pick(FNS, k, post.id), frets: d.pick(FNS, k, 'f'), gap: layers(k).letters[3], says: d.int(-2, 2, k, post.id, 's') }; },
  contact: (a, b, s) => dice(17).int(-8, 8, s.slices.court.people[a]!.code!, s.slices.court.people[b]!.code!, String(s.slices.mind.pairs['p:one|p:two']!.since)),
  pace: () => 80,
};
Object.assign(fake.api, real);
