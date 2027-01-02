/** The table as a page to read. It says first what a number is worth, because a number on stand-ins looks exactly like a real one. */
import type { Int } from '@holds/contracts';
import type { Job } from './jobs.ts';
import { BEYOND, verdict, worst, type Finding } from './sums.ts';

export interface Row { id: string; asks: string; owner: string; stubs: readonly string[]; missing: readonly string[]; findings: readonly Finding[] }
export interface Page {
  date: string;
  first: Int;
  worlds: Int;
  played: Int;
  minutes: number;
  /** Things to know that are no number. */
  note: readonly string[];
  rows: readonly Row[];
  crashed: readonly { job: Job; crash: string }[];
  broken: readonly { job: Job; broken: readonly string[] }[];
}

const per = (n: Int): string => (n >= BEYOND ? 'beyond measure' : `${(n / 10).toFixed(n % 10 === 0 ? 0 : 1)} %`);
const wants = ({ wants: { least, most, once } }: Finding): string =>
  once ? 'at least once' : least !== undefined && most !== undefined ? `${per(least)} to ${per(most)}` : least !== undefined ? `at least ${per(least)}` : most !== undefined ? `at most ${per(most)}` : 'no target';
const found = (f: Finding): string => (f.value === null ? 'nothing to compare' : `${per(f.value)} (${per(f.low)} to ${per(f.high)}, ${f.counted === undefined ? several(f.of, 'world') : `${f.counted} in ${several(f.of, 'world')}`})`);
const list = (all: readonly string[]): string => (all.length > 4 ? `${all.slice(0, 3).join(', ')} and ${all.length - 3} more` : all.join(', '));
const several = (n: Int, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What the row may claim. Whatever is played by stand-ins, or by nobody, has no verdict. */
export function claim(r: Row): string {
  if (r.missing.length > 0) return `not yet: nobody plays ${list(r.missing)}`;
  if (r.stubs.length > 0) return `not yet: ${list(r.stubs)} ${r.stubs.length === 1 ? 'is a stand-in' : 'are stand-ins'}`;
  const aimed = r.findings.filter(isAimed);
  return aimed.length > 0 ? worst(aimed) : 'no target, only to know';
}
/** How far a number is from its target. Below nothing: so far inside. */
const far = ({ value, wants: { least = -Infinity, most = Infinity } }: Finding): number => (value === null ? 0 : Math.max(least - value, value - most, -1000));
const isAimed = ({ wants: { least, most, once } }: Finding): boolean => least !== undefined || most !== undefined || once === true;
/** The finding behind the verdict of the row, and of several the one furthest from its target. */
export function telling(r: Row): Finding | undefined {
  const aimed = r.findings.filter(isAimed), says = worst(aimed);
  return aimed.filter((f) => verdict(f) === says).sort((a, b) => far(b) - far(a))[0] ?? r.findings[0];
}

export function asText(p: Page): string {
  const lines = [
    `# What the robots found, ${p.date}`, '',
    `${several(p.worlds, 'world')} from seed ${p.first} on, ${several(p.played, 'game')} in ${several(p.minutes, 'minute')}. Behind each number stands the range in which the truth lies in 95 of 100 such nights.`, '', ...p.note.flatMap((n) => [n, '']),
    '| Question | Found | Target | Verdict | Owner |', '|---|---|---|---|---|',
    ...p.rows.map((r) => {
      const f = telling(r);
      return `| ${r.asks} | ${f && r.missing.length === 0 ? found(f) : '-'} | ${f ? wants(f) : '-'} | ${claim(r)} | ${r.owner} |`;
    }),
    '', '## Every number', '',
  ];
  for (const r of p.rows) {
    if (r.missing.length > 0) continue;
    lines.push(`**${r.asks}** ${claim(r)}`, '', ...r.findings.map((f) => `- ${f.says}: ${found(f)}, wanted ${wants(f)}${isAimed(f) ? `, ${verdict(f)}` : ''}.`), '');
  }
  const again = (j: Job): string => `seed ${j.seed}, ${j.player}${'people' in j && j.people ? `, ${j.people}` : ''}`;
  lines.push('## What went wrong on the way', '');
  if (p.crashed.length + p.broken.length === 0) lines.push('Nothing.');
  for (const c of p.crashed.slice(0, 10)) lines.push(`- Crashed (${c.job.what}, ${again(c.job)}): ${c.crash}`);
  const rules = new Map<string, { job: Job; what: string }[]>();
  for (const b of p.broken) for (const what of b.broken) { const rule = what.split(':')[0]!; rules.set(rule, [...(rules.get(rule) ?? []), { job: b.job, what }]); }
  for (const [rule, all] of rules) lines.push(`- Not so in ${several(all.length, 'game')} that ${rule}. For example ${again(all[0]!.job)}, ${all[0]!.what.slice(rule.length + 2)}`);
  if (p.crashed.length > 10) lines.push(`- And ${p.crashed.length - 10} more crashes.`);
  return `${lines.join('\n')}\n`;
}
