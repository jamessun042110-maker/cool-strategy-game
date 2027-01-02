/** A battle with the real parts, as the clock lets somebody live through it. */
import { expect, it } from 'vitest';
import { content } from '@holds/contracts/content';
import { whole } from '@holds/whole';
import { DAY, Reign, say } from './play.ts';

/** What can be done between two breaths. */
const OWN = ['stand', 'ride', 'send-rider', 'loose', 'shout', 'break-off', 'yield', 'wait'];

it('goes by one breath at a time for whoever stands in it, also if they wait for nothing in particular', () => {
  const r = new Reign(whole(content)), at = 'l:cold-kitchen' as const;
  // Nobody rides out while somebody still sits with them: the first night comes first.
  while (!r.view.can.some((x) => x.verb === 'go') && r.now < 3 * DAY) r.wait();
  const f = r.form('go', (x) => x.at === at && x.aims.includes('take'));
  r.do('go', { at, about: at, say: say({ aim: 'take', about: at, means: { stock: {}, bands: f.means!.bands, people: [] } }) }, (x) => x.aims.includes('take'));
  // Whoever is stopped on the road rides on.
  while (!r.s.slices.war.field && r.now < 20 * DAY) { const on = r.view.can.find((x) => x.again?.verb === 'go'); if (on) r.play(on.again!); else r.wait(); }
  expect(r.s.slices.war.field?.breath).toBe(0);
  expect(r.view.can.some((x) => x.verb === 'see')).toBe(true);
  const breaths = [0], minutes: number[] = [];
  while (r.s.slices.war.field?.standards.some((x) => x.who === r.s.slices.court.leader)) {
    const from = r.now;
    r.wait();
    // Until it begins, somebody can still come with something, and there is time to talk.
    if (!r.s.slices.war.field || r.s.slices.war.field.breath === 0) continue;
    breaths.push(r.s.slices.war.field.breath);
    minutes.push(r.now - from);
    expect(r.view.can.filter((x) => !OWN.includes(x.verb)).map((x) => x.verb)).toEqual([]);
  }
  expect(breaths.slice(0, 4)).toEqual([0, 1, 2, 3]);
  expect(Math.max(...minutes.slice(1))).toBeLessThanOrEqual(30);
});
