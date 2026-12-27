/** A survey as text for somebody who plays by reading. No ids, no attributes, no source. */
import type { Control, Region, Row, Survey } from './survey.ts';

const WIDE = 110;
const LONG = 1500;

/** What somebody at the screen would call it. */
export const called = (c: Control): string => c.shows ?? c.name;
/** The same at the end of a sentence. */
export const full = (c: Control): string => (/[.!?…]$/.test(called(c)) ? called(c) : `${called(c)}.`);
export function said(c: Control): string {
  let text = `[${c.n}] ${called(c)}`;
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

/** One part of the page with every part inside it, or the whole page. */
export function page(s: Survey, only?: string): string {
  const wanted = only?.trim().toLowerCase();
  let regions = s.regions;
  if (wanted) {
    const under = (f: (name: string) => boolean) => s.regions.filter((r) => [...r.within, r.name].some((n) => n !== '' && f(n.toLowerCase())));
    regions = under((n) => n === wanted);
    if (regions.length === 0) regions = under((n) => n.includes(wanted));
    if (regions.length === 0) {
      const names = [...new Set(s.regions.map((r) => r.name).filter(Boolean))];
      return `Nothing here is called "${only}". ${names.length > 0 ? `There is: ${names.join(', ')}.` : 'No part of the page has a name.'}`;
    }
  }
  regions = regions.filter((r) => r.rows.length > 0);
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

// ------------------------------------------------------------------ what is different

const place = (g: Region) => [...g.within, g.name].join('/');
/** The same line, whatever number a control has, and wherever somebody has scrolled to. */
const key = (g: Region, r: Row) => `${place(g)}|${r.heading ? '#' : ''}${r.parts.map((p) => (typeof p === 'string' ? p
  : `<${[called(p), p.value ?? '', p.options.join('/'), p.is.filter((x) => !/^(?:further|to the side)/.test(x)).join()].join('|')}>`)).join('')}`;

export interface Change {
  came: Region[];
  went: Region[];
  /** Parts of the page whose lines stand in another order now. */
  order: Region[];
  /** Controls that look as before and have another number. */
  numbers: { was: number; c: Control }[];
  /** A drawing changed. Only a picture shows how. */
  drawn: boolean;
}
export function change(before: Survey, after: Survey): Change {
  const all = (s: Survey) => s.regions.flatMap((g) => g.rows.map((r) => ({ g, r, k: key(g, r) })));
  const [a, b] = [all(before), all(after)];
  type Line = (typeof a)[number];
  const pool = new Map<string, Line[]>(), came: Line[] = [], both: { was: Line; is: Line }[] = [];
  for (const x of a) pool.set(x.k, [...(pool.get(x.k) ?? []), x]);
  for (const is of b) { const was = pool.get(is.k)?.shift(); if (was) both.push({ was, is }); else came.push(is); }
  const went = new Set([...pool.values()].flat());
  const gather = (some: Line[]): Region[] => {
    const out: { from: Region; to: Region }[] = [];
    for (const { g, r } of some) {
      if (out.at(-1)?.from !== g) out.push({ from: g, to: { ...g, rows: [] } });
      out.at(-1)!.to.rows.push(r);
    }
    return out.map((o) => o.to);
  };
  const stood = new Map(a.map((x, i) => [x, i]));
  const moved = new Set<Region>();
  both.forEach(({ was, is }, i) => { const next = both[i + 1]; if (next && next.is.g === is.g && stood.get(next.was)! < stood.get(was)!) moved.add(is.g); });
  const controls = (r: Row) => r.parts.filter((p): p is Control => typeof p !== 'string');
  return {
    came: gather(came), went: gather(a.filter((x) => went.has(x))), order: [...moved],
    numbers: both.flatMap(({ was, is }) => controls(is.r).flatMap((c, i) => { const n = controls(was.r)[i]?.n; return n !== undefined && n !== c.n ? [{ was: n, c }] : []; })),
    drawn: before.drawn.join() !== after.drawn.join(),
  };
}
/** Whether somebody at the screen would have noticed anything. */
export const nothing = (c: Change): boolean => c.came.length + c.went.length + c.order.length === 0 && !c.drawn;

const MOST = 45;
export function changed(c: Change): string {
  const out: string[] = [];
  const show = (title: string, regions: Region[], most: number) => {
    if (regions.length === 0) return;
    const all = regions.flatMap((r) => [...(r.name ? [`  ${r.name.toUpperCase()}`] : []), ...lines(r.rows).map((l) => `    ${l}`)]);
    out.push(title, ...all.slice(0, most));
    if (all.length > most) out.push(`    and ${all.length - most} more lines. ./play read shows everything.`);
  };
  show('New:', c.came, MOST);
  show('Gone:', c.went, 12);
  show('In another order now:', c.order, MOST);
  if (c.drawn) out.push(out.length > 0 ? 'The drawing changed too.' : 'No words changed, but the drawing did. ./play look shows it.');
  if (out.length === 0) out.push('Nothing on the page changed.');
  if (c.numbers.length > 0) out.push(`Other numbers now: ${c.numbers.slice(0, 20).map((x) => `[${x.c.n}] ${called(x.c)} (was ${x.was})`).join('   ')}${c.numbers.length > 20 ? '   and more, ./play read shows them' : ''}`);
  return out.join('\n');
}
export function focus(s: Survey): string {
  if (!s.focus) return 'Focus: nowhere';
  return `Focus: ${s.focus.n === null ? '' : `[${s.focus.n}] `}${s.focus.name}`;
}
