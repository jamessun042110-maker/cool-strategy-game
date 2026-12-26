/** Proving: a kept reign is played again to the same moment, and one person is asked how they take an act, for the Lab. */
import type { Act, Bearing, Decision, Fact, Int, Kernel, Manner, MindApi, PersonId, Reading, Save, Sentence, State, Venue, View } from '@holds/contracts';

/** A report holds a Save. Seed, setup and acts are enough to stand where the tester stood. */
export function replay(k: Kernel, save: Save): { view: View; same: boolean } {
  let s = k.begin(save.seed, save.setup);
  for (const act of save.acts) s = k.play(s, act).state;
  return { view: k.view(s, s.slices.court.leader), same: k.hash(s) === save.hash };
}
/** From the last midwinter, if the rules have changed since the reign began. */
export function late(k: Kernel, save: Save): Int {
  if (!save.snapshot) return 0;
  let s = save.snapshot.state;
  for (const act of save.acts.slice(save.snapshot.after)) s = k.play(s, act).state;
  return s.slices.time.now;
}

/** One situation of the Lab: something is done, they read it, their body and voice show it, and if something was asked, they answer. */
export interface Shown { read: Reading; bearing: Bearing; manner: Manner; answer: Decision | null; does: Act[] }
export function meet(mind: MindApi, s: State, who: PersonId, fact: Fact, venue: Venue): Shown {
  const read = mind.read(who, fact, s);
  const stances = s.slices.mind.stances[who] ?? [];
  s.slices.mind.stances[who] = [...stances.filter((x) => x.about !== read.stance.about), read.stance];
  s.slices.mind.inner[who] = read.inner;
  s.slices.mind.landed[who] = { fact: fact.id, step: read.step };
  const asked = fact.act;
  const answer = asked && (asked.say || asked.want.length > 0) ? mind.decide(who, asked, s) : null;
  const told: Sentence | null = asked?.say ?? null;
  const goes = answer && told && !['refuses', 'stalls', 'asks-for', 'leaves'].includes(answer.does);
  return { read, bearing: mind.bearing(who, venue, s), manner: mind.manner(who, venue, s), answer, does: goes ? mind.fill(who, told, s, answer).does : [] };
}
