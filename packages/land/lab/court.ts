/** A Court that does with the past what the contract asks of it. For Land's tests and its lab, until Court plays. */
import type { Make, PersonId, VowId } from '@holds/contracts';
import { stubs } from '@holds/stubs';

/** An oath has the date its words name, one between two heads is a treaty, a wedding makes kin on both sides, and a broken word is broken. */
export const court: Make<'court'> = (kit) => {
  const { api, system } = stubs.court(kit);
  return {
    api,
    system: {
      ...system,
      begin(setup, c, cast) {
        const out = system.begin(setup, c, cast);
        for (const x of cast) if (x.kinOf) (c.mine.people[x.kinOf.who]!.kin).push({ who: x.id, as: x.kinOf.as === 'child' ? 'parent' : x.kinOf.as });
        return out;
      },
      hear(f, c) {
        const out = system.hear(f, c), { people, vows } = c.mine, head = (who: PersonId): boolean => Object.values(c.s.slices.rivals.powers).some((w) => w.head === who);
        if (f.at >= 0) return out;
        if (f.kind === 'vow.made') {
          const v = vows[f.data.vow]!;
          if (typeof v.words.until === 'number') v.due = v.words.until;
          if (v.kind === 'oath' && head(v.by) && v.to.every(head)) v.kind = 'treaty';
        }
        if (f.kind === 'vow.broken') vows[f.data.vow as VowId]!.state = 'broken';
        if (f.kind === 'person.married') {
          const [a, b] = f.who as [PersonId, PersonId];
          people[a]!.kin.push({ who: b, as: 'spouse' });
          people[b]!.kin.push({ who: a, as: 'spouse' });
        }
        return out;
      },
      due(d, c) {
        if (d.what !== 'body.turn') return system.due(d, c);
        const who = d.data as PersonId, where = c.mine.people[who]!.home;
        return { mine: c.mine, facts: [{ kind: 'person.died', at: d.at, where, by: null, who: [who], act: null, data: { of: 'illness' }, charges: [], cause: [], seenBy: api.under(where, c.s) }], dues: [], acts: [] };
      },
    },
  };
};
