/**
 * Faults on main that their team has been told of. They are printed and stop nobody's work. A line goes when the fault is repaired,
 * and the day in `until` is the day on which Robots asks again.
 */
export interface Known { rule: string; has: string; team: string; until: string }
export const KNOWN: readonly Known[] = [
  { rule: 'the dead do nothing', has: 'made "unattended"', team: 'keel', until: '29 December' },
  { rule: 'everything that can be chosen has a name', has: 'in a form for "see"', team: 'keel', until: '29 December' },
];
