/** A place whose people have one custom, with Mind's own system and just enough of a court to ask and to be answered. */
import type { Act, Decision, Due, Fact, FactOf, Goal, PersonId, Ref, Silence } from '@holds/contracts';
import { charge } from '../../src/person/charge.ts';
import { decide } from '../../src/person/decide.ts';
import { owes } from '../../src/usages/index.ts';
import { stanceOf } from '../../src/who.ts';
import { Living } from '../life.ts';
import { DAY, goal, say, YOU } from '../world.ts';

export const ANN: PersonId = 'p:ann', BO: PersonId = 'p:bo', FERRY = 'l:ferry' as const, HOUR = 60, YEAR = 360 * DAY, SILVER: Ref = 's:silver';
export class Village extends Living {
  /** What was answered of its own accord, the next morning for example. */
  answered: Decision[] = [];
  constructor(...ids: string[]) {
    super();
    this.s.slices.land.usages = ids.map((id) => ({ people: 'n:river', id }));
    Object.assign(this.kit.ask.mind, { charge: (a: Act) => charge(a, this.s) });
    this.place(FERRY, { holder: YOU, stock: { grain: 900, silver: 300, hands: 50 } });
    this.body(YOU);
    this.now = 10 * DAY + 11 * HOUR;
    const { due, hear, news } = this.sys;
    // What is on the calendar stands in the state, as in the kernel.
    const queue = (): void => { this.s.slices.time.queue = this.dues.map((x, seq) => ({ at: x.at, lane: 0, began: 0, tie: 0, seq, what: { due: x } })); };
    this.sys.due = (d: Due, c) => { queue(); if (d.to === 'court') this.answers(d.data as PersonId, d.act!); return due(d, c); };
    this.sys.hear = (f, c) => { queue(); return hear(f, c); };
    this.sys.news = (who, h, c) => { queue(); return news!(who, h, c); };
  }
  lives(id: PersonId, code = 'LSI-CNDH', more: Parameters<Living['person']>[2] = {}, life: Parameters<Living['person']>[3] = {}): PersonId { this.person(id, code, more, life); this.body(id); return id; }
  answers(who: PersonId, act: Act): Decision {
    const d = decide(this.kit, who, act, this.s);
    this.tell(this.fact('answered', { does: d.does, asksFor: d.asksFor }, { by: who, who: [act.by], act, because: d.because, cause: act.cause ?? [], seenBy: [who, act.by, ...act.before] }));
    this.answered.push(d);
    return d;
  }
  /** Somebody is asked, reads it, and answers in the same minute. */
  asks(who: PersonId, more: Partial<Act> & { verb?: Act['verb'] } = {}): Decision {
    const { verb = 'ask', ...rest } = more, f = this.does(verb, [who], rest, verb === 'order' ? 'order.given' : 'asked');
    this.tell(f);
    return this.answers(who, { ...f.act!, cause: [f.id] });
  }
  /** Something to eat, from you to them. */
  gives(who: PersonId, n = 200, more: Partial<Act> = {}): Fact { return this.tell(this.does('share', [who], { give: [goal('gets', who, 's:grain', n)], ...more }, 'shared')); }
  hurts(who: PersonId, by: PersonId = YOU, size: 1 | 2 | 3 = 2): Fact {
    return this.tell(this.fact('said', { claims: null }, { by, who: [who], act: null, charges: [{ fn: 'P', size, sign: -1, mode: 'pressed', on: [who], harm: true }], seenBy: [who, by] }));
  }
  /** Everything they have set out to do is done now: they go, and whoever is told something knows it. */
  carry(): Act[] {
    const all = this.acts.splice(0);
    for (const a of all) {
      if (a.verb === 'go') this.body(a.by, a.at);
      if (a.verb !== 'tell') continue;
      this.tell(this.does('tell', a.to, a));
      const f = a.about?.startsWith('f:') ? this.s.facts[a.about as Fact['id']] : undefined;
      if (f) for (const to of a.to) this.news(to, f, a.by, 'told');
    }
    return all;
  }
  /** Something bad has happened, and one person knows it. */
  bad(who: PersonId, size: 1 | 2 | 3 = 1, by: PersonId | null = null): Fact {
    return this.tell(this.fact('store.short', { sacks: 30 }, { by, where: FERRY, charges: [{ fn: 'S', size, sign: -1, mode: 'pressed', on: [], harm: true }], seenBy: [who] }));
  }
  /** They keep it from you. */
  keeps(who: PersonId, f: Fact, rung: Silence['rung'], because: Silence['because'] = 'fear'): void {
    (this.s.slices.mind.silences[who] ??= []).push({ fact: f.id, about: YOU, rung, because });
    if (!f.seenBy.includes(who)) this.s.slices.court.heard[who] = [...(this.s.slices.court.heard[who] ?? []), { fact: f.id, as: f.data, from: null, at: f.at, how: 'saw' }];
  }
  rungs(who: PersonId): number[] { return (this.s.slices.mind.silences[who] ?? []).map((x) => x.rung); }
  knows(who: PersonId, f: Fact): boolean { return !!this.s.slices.court.heard[who]?.some((h) => h.fact === f.id); }
  /** An evening at your table, or a watch there. */
  sits(who: PersonId, evening = true): Fact { return this.tell(this.fact('met', { evening } as never, { who: [who], act: this.act('see', [who], { venue: 'table' }), seenBy: [YOU, who] })); }
  /** Some hours go by. Whoever was asked to sit down has eaten after four. */
  hours(n: number): this { this.pass((n * HOUR + 0.01) / DAY); this.now = Math.floor(this.now); return this; }
  signs(which: string): FactOf<'sign'>[] { return this.made.filter((f): f is FactOf<'sign'> => f.kind === 'sign' && f.data.line === which); }
  wounds(who: PersonId, by: PersonId = YOU): string[] { return (this.s.slices.mind.stances[who]?.find((x) => x.about === by)?.injuries ?? []).filter((i) => !i.repairedBy).map((i) => i.fact); }
  owes(who: PersonId, by: PersonId = YOU): string[] { return owes(who, stanceOf(who, by, this.s), this.s).map((o) => o.fact); }
}
/** "Lend me your boat." It costs somebody something, and it is no order. */
export const boat: Partial<Act> = { want: [goal('gets', YOU, 'l:ferry/boat')] };
export const guard: Partial<Act> = { say: say('guard', FERRY) };
export const words = (d: Decision): string => `${d.does} ${d.because[0].line}`;
export type { Goal };
