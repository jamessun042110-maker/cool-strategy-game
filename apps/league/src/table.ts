/** The table as a page to read. It says first what a number is worth, because a number on stand-ins looks exactly like a real one. */
import type { Int } from '@holds/contracts';
import type { Job } from './jobs.ts';
import { verdict, worst, type Finding } from './sums.ts';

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

const per = (n: Int): string => `${(n / 10).toFixed(n % 10 === 0 ? 0 : 1)} %`;
const wants = ({ wants: { least, most } }: Finding): string =>
  least !== undefined && most !== undefined ? `${per(least)} to ${per(most)}` : least !== undefined ? `at least ${per(least)}` : most !== undefined ? `at most ${per(most)}` : 'no target';
const found = (f: Finding): string => (f.value === null ? 'nothing counted' : `${per(f.value)} (${per(f.low)} to ${per(f.high)}, of ${f.of})`);
const list = (all: readonly string[]): string => (all.length > 4 ? `${all.slice(0, 3).join(', ')} and ${all.length - 3} more` : all.join(', '));
const several = (n: Int, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What the row may claim. Whatever is played by stand-ins, or by nobody, has no verdict. */
export function claim(r: Row): string {
  if (r.missing.length > 0) return `not yet: nobody plays ${list(r.missing)}`;
  if (r.stubs.length > 0) return `not yet: ${list(r.stubs)} ${r.stubs.length === 1 ? 'is a stand-in' : 'are stand-ins'}`;
  const aimed = r.findings.filter((f) => f.wants.least !== undefined || f.wants.most !== undefined);
  return aimed.length > 0 ? worst(aimed) : 'no target, only to know';
}
/** The findings furthest from their target first. */
const far = (f: Finding): Int => (f.value === null ? 0 : Math.max((f.wants.least ?? 0) - f.value, f.value - (f.wants.most ?? Infinity), -1000));

export function asText(p: Page): string {
  const lines = [
    `# What the robots found, ${p.date}`, '',
    `${several(p.worlds, 'world')} from seed ${p.first} on, ${several(p.played, 'game')} in ${several(p.minutes, 'minute')}. Behind each number stands the range in which the truth lies in 95 of 100 such nights.`, '', ...p.note.flatMap((n) => [n, '']),
    '| Question | Found | Target | Verdict | Owner |', '|---|---|---|---|---|',
    ...p.rows.map((r) => {
      const f = [...r.findings].sort((a, b) => far(b) - far(a))[0];
      return `| ${r.asks} | ${f && r.missing.length === 0 ? found(f) : '-'} | ${f ? wants(f) : '-'} | ${claim(r)} | ${r.owner} |`;
    }),
    '', '## Every number', '',
  ];
  for (const r of p.rows) {
    if (r.missing.length > 0) continue;
    lines.push(`**${r.asks}** ${claim(r)}`, '', ...r.findings.map((f) => `- ${f.says}: ${found(f)}, wanted ${wants(f)}${f.wants.least === undefined && f.wants.most === undefined ? '' : `, ${verdict(f)}`}.`), '');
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
