/**
 * What somebody can see and press on the page now, in the order in which it is read. `survey` runs inside the page, so it uses nothing from
 * outside itself. It also writes down what a careful eye would find wrong. Testers never see that list.
 */

export interface Control {
  /** Stays with the control as long as it is on the page, and is never given away again. */
  n: number;
  kind: 'button' | 'link' | 'field' | 'choice' | 'tick' | 'file';
  name: string;
  /** The words on it, where they say something else than its name. */
  shows: string | null;
  value: string | null;
  options: string[];
  /** For example "cannot be pressed now", "open", "further down". */
  is: string[];
  /** Where it stands in the window. */
  box: [number, number, number, number];
}
/** One line as it is read. Controls stand in it where they stand on the page. */
export interface Row { heading: boolean; parts: (string | Control)[] }
export interface Region { name: string; rows: Row[] }
export type FaultKind =
  | 'same-name' | 'no-name' | 'covered' | 'cut' | 'off-page' | 'small-text' | 'code' | 'raw-key' | 'broken-text'
  | 'error' | 'missing-file' | 'dialog' | 'new-window' | 'dead-click' | 'slow' | 'empty-page' | 'unsettled';
export interface Fault { kind: FaultKind; what: string }
export interface Survey {
  regions: Region[];
  focus: { n: number | null; name: string } | null;
  settled: boolean | null;
  state: string | null;
  leaf: string | null;
  now: string | null;
  faults: Fault[];
}
/** Lives in the page, outside of its reach, and remembers which number a control has. */
export interface Numbers { of: WeakMap<Element, number>; by: Map<number, Element>; next: number }

export const numbers = (): Numbers => ({ of: new WeakMap(), by: new Map(), next: 1 });

export function survey(kept: Numbers): Survey {
  const CONTROLS = 'button, a[href], input:not([type=hidden]), textarea, select, summary, [role=button], [role=link], [role=checkbox], [role=radio], '
    + '[role=switch], [role=tab], [role=menuitem], [role=option], [role=textbox], [role=slider], [contenteditable=true]';
  const html = document.documentElement;
  const faults: Fault[] = [];
  const fault = (kind: FaultKind, what: string) => { if (faults.length < 200) faults.push({ kind, what: what.slice(0, 160) }); };
  const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

  const seen = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  /** Words for screen readers alone: a box of one dot. */
  const onlyAloud = (el: Element) => {
    const { width, height } = el.getBoundingClientRect();
    return (width <= 1 || height <= 1) && getComputedStyle(el).overflow !== 'visible' && tidy(el.textContent ?? '') !== '';
  };
  const byIds = (ids: string | null) => tidy((ids ?? '').split(/\s+/).map((id) => (id && document.getElementById(id)?.textContent) || '').join(' '));
  function words(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? '';
    if (!(node instanceof Element) || node.getAttribute('aria-hidden') === 'true') return '';
    const label = node.getAttribute('aria-label') ?? (node instanceof HTMLImageElement ? node.alt : null);
    return label ?? [...node.childNodes].map(words).join(' ');
  }
  function nameOf(el: Element): string {
    const said = byIds(el.getAttribute('aria-labelledby')) || tidy(el.getAttribute('aria-label') ?? '');
    if (said) return said;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      const label = tidy([...(el.labels ?? [])].map((l) => [...l.childNodes].filter((c) => c !== el && !c.contains(el)).map(words).join(' ')).join(' '));
      if (label) return label;
      if (el instanceof HTMLInputElement && ['submit', 'button', 'reset'].includes(el.type)) return el.value;
      return tidy(el.getAttribute('placeholder') ?? el.title);
    }
    return tidy(words(el)) || tidy(el.getAttribute('title') ?? '');
  }

  function control(el: HTMLElement): Control {
    let n = kept.of.get(el);
    if (n === undefined) { n = kept.next++; kept.of.set(el, n); }
    kept.by.set(n, el);
    const role = el.getAttribute('role');
    const type = el instanceof HTMLInputElement ? el.type : '';
    const kind: Control['kind'] = el instanceof HTMLSelectElement ? 'choice'
      : type === 'file' ? 'file'
      : type === 'checkbox' || type === 'radio' || role === 'checkbox' || role === 'radio' || role === 'switch' ? 'tick'
      : el instanceof HTMLTextAreaElement || (type && !['submit', 'button', 'reset', 'image'].includes(type)) || role === 'textbox' || el.isContentEditable ? 'field'
      : el instanceof HTMLAnchorElement || role === 'link' ? 'link' : 'button';
    const name = nameOf(el);
    const face = kind === 'button' || kind === 'link' ? tidy(el.innerText) : '';
    const is: string[] = [];
    const flag = (attribute: string, yes: string, no?: string) => {
      const v = el.getAttribute(attribute);
      if (v === 'true' || (attribute === 'aria-current' && v && v !== 'false')) is.push(yes);
      else if (v === 'false' && no) is.push(no);
    };
    if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true' || el.closest('[inert]')) is.push('cannot be pressed now');
    flag('aria-expanded', 'open', 'closed');
    if (el.tagName === 'SUMMARY') is.push((el.parentElement as HTMLDetailsElement).open ? 'open' : 'closed');
    flag('aria-pressed', 'pressed');
    flag('aria-selected', 'chosen');
    flag('aria-current', 'chosen');
    if (kind === 'tick') is.push((el instanceof HTMLInputElement ? el.checked : el.getAttribute('aria-checked') === 'true') ? 'on' : 'off');
    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.readOnly) is.push('only to read');

    const box = [...el.getClientRects()].find((r) => r.width > 1 && r.height > 1) ?? el.getBoundingClientRect();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const label = name || face || `a ${kind} without a name`;
    if (y >= innerHeight) is.push('further down');
    else if (y < 0) is.push('further up');
    else if (x < 0 || x >= innerWidth) is.push('beside the window');
    else {
      const top = document.elementFromPoint(x, y);
      const mine = top && (el.contains(top) || (el as HTMLInputElement).labels && [...(el as HTMLInputElement).labels!].some((l) => l.contains(top)));
      if (!mine) { is.push('something lies over it'); fault('covered', `"${label}" lies under ${top ? `<${top.tagName.toLowerCase()}> "${tidy(top.textContent ?? '').slice(0, 40)}"` : 'nothing that can be hit'}`); }
    }
    if (box.right > html.scrollWidth + 1 || box.left < -1) fault('off-page', `"${label}" stands outside the page`);
    if (!name) fault('no-name', `<${el.tagName.toLowerCase()}> "${face}"`);
    const value = el instanceof HTMLSelectElement ? tidy(el.selectedOptions[0]?.textContent ?? '')
      : el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : el.isContentEditable ? tidy(el.innerText) : null;
    return {
      n, kind, name: name || '(no name)', shows: face && !name.includes(face) ? face : null,
      value: kind === 'field' || kind === 'choice' ? value : null,
      options: el instanceof HTMLSelectElement ? [...el.options].map((o) => tidy(o.textContent ?? '')) : [],
      is, box: [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)],
    };
  }

  // ---------------------------------------------------------------- reading

  const LANDMARKS = 'section, form, nav, aside, main, header, footer, dialog, [role=region], [role=dialog], [role=navigation], [role=main], [role=complementary]';
  const regions: Region[] = [{ name: '', rows: [] }];
  let here = regions[0]!;
  let row: Row | null = null;
  const all: Control[] = [];
  const end = () => {
    if (row) {
      row.parts = row.parts.map((p) => (typeof p === 'string' ? p.replace(/\s+/g, ' ') : p)).filter((p) => p !== '');
      if (typeof row.parts[0] === 'string') row.parts[0] = row.parts[0].trimStart();
      const last = row.parts.at(-1);
      if (typeof last === 'string') row.parts[row.parts.length - 1] = last.trimEnd();
      if (row.parts.some((p) => p !== '')) here.rows.push(row);
    }
    row = null;
  };
  const put = (part: string | Control, heading: boolean) => {
    row ??= { heading, parts: [] };
    const last = row.parts.at(-1);
    if (typeof part === 'string' && typeof last === 'string') row.parts[row.parts.length - 1] = last + part;
    else row.parts.push(part);
  };
  function regionName(el: Element): string | null {
    if (!el.matches(LANDMARKS)) return null;
    const said = byIds(el.getAttribute('aria-labelledby')) || tidy(el.getAttribute('aria-label') ?? '');
    if (said || !el.matches('section, dialog, [role=dialog], [role=region]')) return said || null;
    return tidy(el.querySelector('h1, h2, h3, h4, [role=heading]')?.textContent ?? '') || null;
  }
  function visit(node: Node, heading: boolean): void {
    if (node.nodeType === Node.TEXT_NODE) { if (tidy(node.nodeValue ?? '') || row) put(node.nodeValue ?? '', heading); return; }
    if (!(node instanceof HTMLElement) || ['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'CANVAS'].includes(node.tagName)) return;
    if (node.tagName === 'BR') { end(); return; }
    if (node.getAttribute('aria-hidden') === 'true' || !seen(node) || onlyAloud(node)) return;
    if (node.matches(CONTROLS)) {
      const c = control(node);
      all.push(c);
      put(c, heading);
      return;
    }
    // A label says the name of its field, and the field says it again.
    if (node instanceof HTMLLabelElement && node.control && seen(node.control)) {
      if (node.contains(node.control)) visit(node.control, heading);
      return;
    }
    const inline = /^(?:inline|contents|ruby)/.test(getComputedStyle(node).display);
    const isHeading = /^H[1-6]$/.test(node.tagName) || node.getAttribute('role') === 'heading';
    const name = regionName(node);
    const before = here;
    if (!inline || isHeading) end();
    if (name) { here = { name, rows: [] }; regions.push(here); }
    for (const child of node.childNodes) visit(child, heading || isHeading);
    if (!inline || isHeading) end();
    here = before;
  }
  visit(document.body, false);
  end();

  // ---------------------------------------------------------------- what a careful eye would find

  const names = new Map<string, number>();
  for (const c of all) names.set(c.name.toLowerCase(), (names.get(c.name.toLowerCase()) ?? 0) + 1);
  for (const [name, n] of names) if (n > 1) fault('same-name', `${n} controls are called "${name}"`);

  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const looked = new Set<Element>();
  for (let t = texts.nextNode(); t; t = texts.nextNode()) {
    const el = t.parentElement;
    const text = tidy(t.nodeValue ?? '');
    if (!el || !text || ['SCRIPT', 'STYLE', 'OPTION', 'TITLE', 'NOSCRIPT'].includes(el.tagName) || !seen(el) || el.closest('[aria-hidden=true]')) continue;
    const code = text.match(/\b[A-Z]{3}-[DCNH]{4}\b/);
    if (code && html.dataset['state'] !== 'the-back') fault('code', `${code[0]} in "${text.slice(0, 60)}"`);
    const raw = text.match(/(?<![\w/])(?:[plrwnbfvajxts]:[a-z$][\w:/-]*|[a-z][a-z-]*(?:\.[a-z][\w-]*){2,})(?![\w/])/);
    if (raw) fault('raw-key', `${raw[0]} in "${text.slice(0, 60)}"`);
    const broken = text.match(/\bundefined\b|\bNaN\b|\[object \w+\]|\bnull\b|\$\{|\{\{|\ufffd/);
    if (broken) fault('broken-text', `${broken[0]} in "${text.slice(0, 60)}"`);
    if (looked.has(el) || onlyAloud(el)) continue;
    looked.add(el);
    const style = getComputedStyle(el);
    if (parseFloat(style.fontSize) < 14) fault('small-text', `${style.fontSize}: "${text.slice(0, 60)}"`);
    for (let box: HTMLElement | null = el; box && box !== document.body; box = box.parentElement) {
      const s = getComputedStyle(box);
      if (s.display === 'inline') continue;
      const clips = (o: string) => o === 'hidden' || o === 'clip';
      if ((clips(s.overflowX) && box.scrollWidth > box.clientWidth + 1) || (clips(s.overflowY) && box.scrollHeight > box.clientHeight + 1)) {
        const range = document.createRange();
        range.selectNodeContents(t);
        const [r, b] = [range.getBoundingClientRect(), box.getBoundingClientRect()];
        if (r.right > b.right + 1 || r.bottom > b.bottom + 2 || r.left < b.left - 1 || r.top < b.top - 2) { fault('cut', `"${text.slice(0, 60)}"`); break; }
      }
      if (s.overflowX === 'auto' || s.overflowX === 'scroll' || s.overflowY === 'auto' || s.overflowY === 'scroll') break;
    }
  }
  if (all.length === 0 && regions.every((r) => r.rows.length === 0)) fault('empty-page', 'nothing can be read and nothing can be pressed');

  const active = document.activeElement;
  const focused = active && active !== document.body && active !== html ? active : null;
  return {
    regions: regions.filter((r) => r.rows.length > 0),
    focus: focused && { n: kept.of.get(focused) ?? null, name: nameOf(focused) || tidy(focused.textContent ?? '').slice(0, 60) || 'something without a name' },
    settled: html.dataset['settled'] === undefined ? null : html.dataset['settled'] === 'true',
    state: html.dataset['state'] ?? null,
    leaf: html.dataset['leaf'] ?? null,
    now: html.dataset['now'] ?? null,
    faults,
  };
}
