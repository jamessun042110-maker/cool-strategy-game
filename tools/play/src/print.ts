/** A survey as text for somebody who plays by reading. No ids, no attributes, no source. */
import type { Control, Region, Row, Survey } from './survey.ts';

const WIDE = 110;
const LONG = 1500;

export function said(c: Control): string {
  let text = `[${c.n}] ${c.name}`;
  if (c.shows) text += ` (it says "${c.shows}")`;
  if (c.kind === 'field') text += c.value ? `: "${c.value}"` : ': empty field';
  if (c.kind === 'choice') text += `: ${c.value || 'nothing chosen'} (of ${c.options.join(' / ')})`;
  if (c.kind === 'file') text += ': takes a file';
  return c.is.length > 0 ? `${text} (${c.is.join(', ')})` : text;
}
const alone = (r: Row): Control | null => (r.parts.length === 1 && typeof r.parts[0] !== 'string' && !r.heading ? r.parts[0] ?? null : null);

/** Two controls beside each other keep a gap, and a control never sticks to a word. */
function joined(parts: Row['parts']): string {
  let text = '';
  parts.forEach((p, i) => {
    const [before, after] = [parts[i - 1], parts[i + 1]];
    if (typeof p === 'string') { if (p.trim() || typeof before === 'string' || typeof after !== 'object') text += /^\w/.test(p) && typeof before === 'object' ? ` ${p}` : p; return; }
    const beside = typeof before === 'object' || (typeof before === 'string' && !before.trim() && i > 1);
    text += (beside ? '   ' : text && !/[\s(]$/.test(text) ? ' ' : '') + said(p);
  });
  return text;
}

/** Controls that stand by themselves share a line, everything else keeps its own. */
export function lines(rows: Row[]): string[] {
  const out: string[] = [];
  let row = '';
  const end = () => { if (row) out.push(row); row = ''; };
  for (const r of rows) {
    const c = alone(r);
    if (c) {
      const text = said(c);
      if (row && row.length + text.length + 3 > WIDE) end();
      row += row ? `   ${text}` : text;
      continue;
    }
    end();
    const text = joined(r.parts);
    const short = text.length > LONG ? `${text.slice(0, LONG)} ... and ${text.length - LONG} more letters` : text;
    out.push(r.heading ? `# ${short}` : short);
  }
  end();
  return out;
}

export function page(s: Survey, only?: string): string {
  const wanted = only?.trim().toLowerCase();
  let regions = s.regions;
  if (wanted) {
    regions = regions.filter((r) => r.name.toLowerCase() === wanted);
    if (regions.length === 0) regions = s.regions.filter((r) => r.name.toLowerCase().includes(wanted));
    if (regions.length === 0) {
      const names = s.regions.map((r) => r.name).filter(Boolean);
      return `Nothing here is called "${only}". ${names.length > 0 ? `There is: ${names.join(', ')}.` : 'No part of the page has a name.'}`;
    }
  }
  if (regions.length === 0) return 'The page is empty.';
  return regions.map((r) => block(r.name, r.rows)).join('\n');
}
function block(name: string, rows: Row[]): string {
  if (!name) return lines(rows).join('\n');
  // A part of the page that is named by its own heading says it once.
  const [first] = rows;
  const twice = first?.heading && first.parts.length === 1 && first.parts[0] === name;
  return [name.toUpperCase(), ...lines(twice ? rows.slice(1) : rows).map((l) => `  ${l}`)].join('\n');
}

/** The same line, whatever number a control has. */
const key = (region: string, r: Row) => `${region}|${r.parts.map((p) => (typeof p === 'string' ? p : `<${p.name}|${p.value ?? ''}|${p.is.filter((x) => !/^(further|beside)/.test(x)).join()}>`)).join('')}`;

export interface Change { came: Region[]; went: Region[] }
export function change(before: Survey, after: Survey): Change {
  const only = (a: Survey, b: Survey): Region[] => {
    const count = new Map<string, number>();
    for (const g of b.regions) for (const r of g.rows) count.set(key(g.name, r), (count.get(key(g.name, r)) ?? 0) + 1);
    return a.regions.map((g) => ({ name: g.name, rows: g.rows.filter((r) => {
      const k = key(g.name, r), n = count.get(k) ?? 0;
      if (n > 0) count.set(k, n - 1);
      return n === 0;
    }) })).filter((g) => g.rows.length > 0);
  };
  return { came: only(after, before), went: only(before, after) };
}

const MOST = 45;
export function changed(c: Change): string {
  if (c.came.length === 0 && c.went.length === 0) return 'Nothing on the page changed.';
  const out: string[] = [];
  const show = (title: string, regions: Region[], most: number) => {
    if (regions.length === 0) return;
    const all = regions.flatMap((r) => [...(r.name ? [`  ${r.name.toUpperCase()}`] : []), ...lines(r.rows).map((l) => `    ${l}`)]);
    out.push(title, ...all.slice(0, most));
    if (all.length > most) out.push(`    and ${all.length - most} more lines. ./play read shows everything.`);
  };
  show('New:', c.came, MOST);
  show('Gone:', c.went, 12);
  return out.join('\n');
}
export function focus(s: Survey): string {
  if (!s.focus) return 'Focus: nowhere';
  return `Focus: ${s.focus.n === null ? '' : `[${s.focus.n}] `}${s.focus.name}`;
}
