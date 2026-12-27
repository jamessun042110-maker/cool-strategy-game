/**
 * What somebody can see and press on the page now, in the order in which it is read. `survey` runs inside the page, so it uses nothing from
 * outside itself. It also writes down what a careful eye would find wrong. Testers never see that list.
 */

export interface Control {
  /** Stays with the control as long as it is on the page, and with the one that takes its place under the same name. */
  n: number;
  kind: 'button' | 'link' | 'field' | 'choice' | 'tick' | 'file';
  /** As it is read aloud. */
  name: string;
  /** The words that are seen on it. Null if there are none, or if they are its name. */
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
/** `within`: the names of the parts of the page around it, the outermost first. */
export interface Region { name: string; within: string[]; rows: Row[] }
export type FaultKind =
  | 'same-name' | 'no-name' | 'other-name' | 'covered' | 'cut' | 'off-page' | 'small-text' | 'code' | 'raw-key' | 'broken-text'
  | 'error' | 'missing-file' | 'dialog' | 'new-window' | 'dead-click' | 'slow' | 'empty-page' | 'unsettled' | 'stuck';
export interface Fault { kind: FaultKind; what: string }
export interface Survey {
  regions: Region[];
  focus: { n: number | null; name: string } | null;
  settled: boolean | null;
  state: string | null;
  leaf: string | null;
  now: string | null;
  /** One number for each canvas. It changes when the drawing does. */
  drawn: number[];
  faults: Fault[];
}
/** Lives in the page, outside of its reach, and remembers which number a control has and what it was called when it had it. */
export interface Numbers { of: WeakMap<Element, number>; by: Map<number, Numbered>; next: number }
/** `face`: what a hand would press, the label where the box itself is not seen. `like`: kind, place and name. */
export interface Numbered { el: WeakRef<Element>; face: WeakRef<Element>; like: string }

export const numbers = (): Numbers => ({ of: new WeakMap(), by: new Map(), next: 1 });

export function survey(kept: Numbers): Survey {
  const CONTROLS = 'button, a[href], input:not([type=hidden]), textarea, select, summary, [role=button], [role=link], [role=checkbox], [role=radio], '
    + '[role=switch], [role=tab], [role=menuitem], [role=option], [role=textbox], [role=slider], [contenteditable=true]';
  const LANDMARKS = 'section, form, nav, aside, main, header, footer, dialog, [role=region], [role=dialog], [role=navigation], [role=main], [role=complementary]';
  const html = document.documentElement;
  const faults: Fault[] = [];
  const fault = (kind: FaultKind, what: string) => { if (faults.length < 200) faults.push({ kind, what: what.slice(0, 160) }); };
  const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
  const letters = (text: string) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
  const styles = new Map<Element, CSSStyleDeclaration>();
  const style = (el: Element) => { let s = styles.get(el); if (!s) styles.set(el, s = getComputedStyle(el)); return s; };

  // ---------------------------------------------------------------- where something stands, and whether it can be seen there

  interface Box { left: number; top: number; right: number; bottom: number }
  type Way = 'here' | 'further down' | 'further up' | 'to the side' | 'never';
  const boxOf = (r: Box): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  const holdsFixed = (s: CSSStyleDeclaration) => s.transform !== 'none' || s.filter !== 'none' || s.perspective !== 'none' || /paint|layout|strict|content/.test(s.contain) || /transform|filter/.test(s.willChange);
  const rootStyle = style(html), bodyStyle = style(document.body);
  /** Without a word on <html>, <body> speaks for the whole window. Otherwise it is a box like any other. */
  const bodyIsPage = rootStyle.overflowX === 'visible' && rootStyle.overflowY === 'visible';
  /** What cuts the content of an element: itself, if it does, and everything around it that it cannot leave. */
  const cuts = new Map<Element, { el: Element; x: boolean; y: boolean }[]>();
  function cutting(el: Element, own = true): { el: Element; x: boolean; y: boolean }[] {
    const known = own ? cuts.get(el) : undefined;
    if (known) return known;
    const out: { el: Element; x: boolean; y: boolean }[] = [];
    let free: 'no' | 'absolute' | 'fixed' = 'no';
    for (let e: Element | null = el; e && e !== html && !(e === document.body && bodyIsPage); e = e.parentElement) {
      const s = style(e);
      const held: boolean = free === 'no' || (free === 'absolute' ? s.position !== 'static' || holdsFixed(s) : holdsFixed(s));
      if (held && (own || e !== el) && s.display !== 'inline' && s.display !== 'contents' && (s.overflowX !== 'visible' || s.overflowY !== 'visible')) out.push({ el: e, x: s.overflowX !== 'visible', y: s.overflowY !== 'visible' });
      if (held) free = s.position === 'fixed' ? 'fixed' : s.position === 'absolute' ? 'absolute' : 'no';
    }
    if (free === 'fixed') out.push({ el: html, x: true, y: true });
    if (own) cuts.set(el, out);
    return out;
  }
  const pageScrolls = !/hidden|clip/.test((bodyIsPage ? bodyStyle : rootStyle).overflowY);
  const pageScrollsX = !/hidden|clip/.test((bodyIsPage ? bodyStyle : rootStyle).overflowX);
  const middle = (b: Box): [number, number] => [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
  /** Is this spot in sight, and if not, which way must somebody scroll? */
  function way(spot: [number, number], frames: { el: Element; x: boolean; y: boolean }[]): Way {
    let [x, y] = spot, to: Way = 'here', fixed = false;
    const off = (w: Way) => { if (to === 'here') to = w; };
    for (const f of frames) {
      if (f.el === html) { fixed = true; break; }
      const b = f.el.getBoundingClientRect(), s = style(f.el);
      const goes = (o: string, inner: number, outer: number) => (o === 'auto' || o === 'scroll') && inner > outer + 1;
      if (f.y && (y > b.bottom || y < b.top)) {
        if (!goes(s.overflowY, f.el.scrollHeight, f.el.clientHeight)) return 'never';
        if (y < b.top && f.el.scrollTop <= 0) return 'never';
        off(y > b.bottom ? 'further down' : 'further up');
        y = (b.top + b.bottom) / 2;
      }
      if (f.x && (x > b.right || x < b.left)) {
        if (!goes(s.overflowX, f.el.scrollWidth, f.el.clientWidth)) return 'never';
        off('to the side');
        x = (b.left + b.right) / 2;
      }
    }
    if (y >= innerHeight) { if (fixed || !pageScrolls || y + scrollY > html.scrollHeight + 1) return 'never'; off('further down'); }
    else if (y < 0) { if (fixed || !pageScrolls || y + scrollY < 0) return 'never'; off('further up'); }
    if (x < 0 || x >= innerWidth) { if (fixed || !pageScrollsX || x + scrollX < 0 || x + scrollX > html.scrollWidth + 1) return 'never'; off('to the side'); }
    return to;
  }
  const flat = (el: Element | null | undefined): Element | null => el?.closest(LANDMARKS) ?? null;
  /** What hides this spot of an element from the eye, `null` if nothing does. Asked while `openToAll` is on, so that nothing is passed over. */
  function over(el: Element, [x, y]: [number, number]): Element | 'gone' | null {
    for (const top of document.elementsFromPoint(x, y)) {
      if (el.contains(top)) return null;
      if (top.contains(el)) { if (style(el).display === 'contents') return null; continue; }
      const s = style(top);
      let seen = 1;
      for (let e: Element | null = top; e; e = e.parentElement) seen *= Number(style(e).opacity);
      const colour = s.backgroundColor.match(/^rgba?\([^,]+,[^,]+,[^,)]+(?:,\s*([\d.]+))?\)$/);
      const solid = Number(colour ? colour[1] ?? 1 : /transparent|\/ 0\)/.test(s.backgroundColor) ? 0 : 1) * seen > (passes.has(top) ? 0.95 : 0.6);
      const picture = seen > 0.6 && !passes.has(top) && (s.backgroundImage !== 'none' || /^(?:IMG|CANVAS|VIDEO|IFRAME)$/.test(top.tagName));
      if (solid || picture) return top;
    }
    return 'gone';
  }
  /** Elements that let the mouse through: a veil of linen over the page covers nothing. */
  const passes = new Set<Element>();
  /** Does the part of the page around it reach into the window? A drawer that waits outside is no mistake, a leaf that is too long is one. */
  const near = (el: Element) => { const b = (flat(el) ?? document.body).getBoundingClientRect(); return b.right > 1 && b.bottom > 1 && b.left < innerWidth - 1 && b.top < innerHeight - 1; };
  const named = (el: Element) => `<${el.tagName.toLowerCase()}> "${tidy(el.textContent ?? '').slice(0, 40)}"`;

  // ---------------------------------------------------------------- words

  const NEVER = /^(?:SCRIPT|STYLE|TEMPLATE|NOSCRIPT|TITLE|HEAD)$/;
  /** Is it drawn at all? What is only `visibility: hidden` can still hold children that are seen. */
  const drawn = (el: Element) => !NEVER.test(el.tagName) && (style(el).display === 'contents' || el.checkVisibility({ opacityProperty: true }));
  const visible = (el: Element) => drawn(el) && style(el).visibility === 'visible';
  /** Words for screen readers alone: a box of one dot. */
  const onlyAloud = (el: Element) => {
    const { width, height } = el.getBoundingClientRect();
    return (width <= 1 || height <= 1) && style(el).overflow !== 'visible' && tidy(el.textContent ?? '') !== '';
  };
  /** `all`: also what is not drawn, for text that another element points at. */
  function words(node: Node, all = false, without?: string): string {
    if (node.nodeType === Node.TEXT_NODE) return all || !node.parentElement || style(node.parentElement).visibility === 'visible' ? node.nodeValue ?? '' : '';
    if (!(node instanceof Element) || NEVER.test(node.tagName) || node.getAttribute('aria-hidden') === 'true' || (!all && !drawn(node)) || (without && node.matches(without))) return '';
    const label = node.getAttribute('aria-label') ?? (node instanceof HTMLImageElement ? node.alt : null);
    if (label) return label;
    // Words in boxes of their own do not run into each other.
    const inner = [...node.childNodes].map((c) => words(c, all, without)).join('');
    return /^inline$|^contents$/.test(style(node).display) ? inner : ` ${inner} `;
  }
  const byIds = (ids: string | null) => tidy((ids ?? '').split(/\s+/).map((id) => { const el = id && document.getElementById(id); return el ? words(el, true) : ''; }).join(' '));
  const labelOf = (el: HTMLElement) => tidy([...((el as HTMLInputElement).labels ?? [])].map((l) => words(l, false, CONTROLS)).join(' '));
  function nameOf(el: Element): string {
    const said = byIds(el.getAttribute('aria-labelledby')) || tidy(el.getAttribute('aria-label') ?? '');
    if (said) return said;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      const label = labelOf(el);
      if (label) return label;
      if (el instanceof HTMLInputElement && ['submit', 'button', 'reset'].includes(el.type)) return el.value;
      return tidy(el.getAttribute('placeholder') ?? el.title);
    }
    return tidy(words(el)) || tidy(el.getAttribute('title') ?? '');
  }

  // ---------------------------------------------------------------- controls

  const all: Control[] = [];
  const fresh: { c: Control; el: Element; face: Element; like: string }[] = [];
  /** `face`: the label that is seen in place of a box that is not, as with sewn radio buttons. Null if nobody can see the control. */
  function control(el: HTMLElement, face: HTMLElement = el): Control | null {
    const role = el.getAttribute('role');
    const type = el instanceof HTMLInputElement ? el.type : '';
    const kind: Control['kind'] = el instanceof HTMLSelectElement ? 'choice'
      : type === 'file' ? 'file'
      : type === 'checkbox' || type === 'radio' || role === 'checkbox' || role === 'radio' || role === 'switch' ? 'tick'
      : el instanceof HTMLTextAreaElement || (type && !['submit', 'button', 'reset', 'image'].includes(type)) || role === 'textbox' || el.isContentEditable ? 'field'
      : el instanceof HTMLAnchorElement || role === 'link' ? 'link' : 'button';
    const name = nameOf(el);
    const shows = kind === 'button' || kind === 'link' ? tidy(el.innerText.trim().replace(/([.,:;!?]?)\s*\n\s*/g, (_, stop: string) => `${stop || ','} `)) : '';
    const is: string[] = [];
    const flag = (attribute: string, yes: string) => {
      const v = el.getAttribute(attribute);
      if (v === 'true' || (attribute === 'aria-current' && v && v !== 'false')) is.push(yes);
    };
    const off = el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true' || lame.has(el) || !!el.closest('[data-play-inert]');
    if (off) is.push('cannot be pressed now');
    // Only what stands open is said: "New reign (closed)" would read as if there were none to be had.
    if (el.getAttribute('aria-expanded') === 'true' || (el.tagName === 'SUMMARY' && (el.parentElement as HTMLDetailsElement).open)) is.push('open');
    flag('aria-pressed', 'pressed');
    flag('aria-selected', 'chosen');
    flag('aria-current', 'chosen');
    if (kind === 'tick') is.push((el instanceof HTMLInputElement ? el.checked : el.getAttribute('aria-checked') === 'true') ? 'on' : 'off');
    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.readOnly) is.push('only to read');

    const label = shows || name || `a ${kind} without a name`;
    const box = boxOf([...face.getClientRects()].find((r) => r.width > 1 && r.height > 1) ?? face.getBoundingClientRect());
    if (box.right - box.left < 1 || box.bottom - box.top < 1) return null;
    const frames = cutting(face, false), [cx, cy] = middle(box), wide = (box.right - box.left) / 3, high = (box.bottom - box.top) / 3;
    const spots: [number, number][] = [[cx, cy], [cx - wide, cy - high], [cx + wide, cy - high], [cx - wide, cy + high], [cx + wide, cy + high]];
    const ways = spots.map((s) => way(s, frames));
    const at = ways[0]!;
    if (ways.every((w) => w === 'never')) { if (near(face)) fault('off-page', `"${label}" stands where nobody can get to`); return null; }
    if (at === 'never') { is.push('mostly cut off'); fault('cut', `"${label}" is mostly cut off`); }
    else if (at !== 'here') is.push(at);
    else {
      const hidden = spots.map((s, i) => (ways[i] === 'here' ? over(face, s) : null)), top = hidden.find((h) => h !== null);
      if (top) {
        const cover = top instanceof Element ? top : null;
        // An open leaf lies over the map, and that is no mistake. Something that lies over its own neighbours is one.
        const mistake = !cover || flat(cover) === flat(face);
        if (mistake) fault('covered', `"${label}" lies under ${cover ? named(cover) : 'nothing that can be hit'}`);
        if (hidden.every(Boolean)) return null;
        if (hidden[0]) is.push('something lies over it');
      } else if (!off && !reached(face, el, cx, cy)) { is.push('something lies over it'); fault('covered', `"${label}" lies under something that is not seen`); }
    }
    if (!name) fault('no-name', `<${el.tagName.toLowerCase()}> "${shows}"`);
    // Somebody who speaks to the page says what stands there.
    else if (shows && !` ${letters(name)} `.includes(` ${letters(shows)} `)) fault('other-name', `it says "${shows}" and is called "${name}"`);
    if ([el, ...el.querySelectorAll<HTMLElement>('*')].some((e) => style(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1)) {
      is.push('cut short');
      fault('cut', `"${label}" is cut short with dots`);
    }
    const hint = tidy(el.getAttribute('placeholder') ?? '');
    const value = el instanceof HTMLSelectElement ? tidy(el.selectedOptions[0]?.textContent ?? '')
      : el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : el.isContentEditable ? tidy(el.innerText) : null;
    if (kind === 'field' && !value && hint && hint !== name) is.push(`it suggests "${hint}"`);
    const c: Control = {
      n: 0, kind, name: name || '(no name)', shows: shows && shows !== name ? shows : null,
      value: kind === 'field' || kind === 'choice' ? value : null,
      options: el instanceof HTMLSelectElement ? [...el.options].map((o) => tidy(o.textContent ?? '')) : [],
      is, box: [Math.round(box.left), Math.round(box.top), Math.round(box.right - box.left), Math.round(box.bottom - box.top)],
    };
    const like = `${kind}|${here.within.join('/')}/${here.name}|${c.name}`, n = kept.of.get(el);
    if (n === undefined) fresh.push({ c, el, face, like });
    else { c.n = n; kept.by.set(n, { el: new WeakRef(el), face: new WeakRef(face), like }); }
    all.push(c);
    return c;
  }
  /** Whether the mouse would reach it there. Asked before anything was opened to the mouse, see `real`. */
  function reached(face: Element, el: Element, x: number, y: number): boolean {
    const top = real(x, y);
    return !!top && (face.contains(top) || el.contains(top) || [...((el as HTMLInputElement).labels ?? [])].some((l) => l.contains(top)));
  }
  let real = (x: number, y: number): Element | null => document.elementFromPoint(x, y);
  /** Controls that let the mouse through. */
  const lame = new Set<Element>();

  // ---------------------------------------------------------------- reading

  const regions: Region[] = [{ name: '', within: [], rows: [] }];
  let here = regions[0]!;
  let row: Row | null = null;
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
    const heading = el.querySelector('h1, h2, h3, h4, [role=heading]');
    return (heading && tidy(words(heading))) || null;
  }
  const range = document.createRange();
  /** The words of a text that somebody can see, or can scroll to. What is cut off or covered stands as "...". */
  function seenText(node: Text, el: Element): string {
    const text = node.nodeValue ?? '';
    if (!tidy(text)) return text;
    if (style(el).visibility !== 'visible') return '';
    range.selectNodeContents(node);
    const frames = cutting(el);
    const line = (r: Box): 'yes' | 'no' | Element => {
      const w = way(middle(r), frames);
      if (w === 'never') return 'no';
      if (w !== 'here') return 'yes';
      const top = over(el, middle(r));
      return top === null ? 'yes' : top === 'gone' ? 'no' : top;
    };
    const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (rects.length === 0) return '';
    const whole = rects.every((r) => way([r.left + 1, r.top + 1], frames) !== 'never' && way([r.right - 1, r.bottom - 1], frames) !== 'never');
    const lines = rects.map(line);
    if (whole && lines.every((l) => l === 'yes')) return text;
    let out = '', gap = false, cover: Element | null = null, cut = false;
    for (const m of text.matchAll(/(\s*)(\S+)/g)) {
      range.setStart(node, m.index + m[1]!.length);
      range.setEnd(node, m.index + m[0].length);
      const [r] = range.getClientRects(), state = r ? line(r) : 'no';
      if (state === 'yes') { out += `${gap ? ' ... ' : m[1]}${m[2]}`; gap = false; continue; }
      if (state === 'no') cut = true; else cover = state;
      gap = true;
    }
    const some = out !== '';
    if (cut && (some || (near(el) && rects.some((r) => way(middle(r), frames) === 'never')))) fault('cut', `"${tidy(text).slice(0, 60)}"`);
    if (cover && (some || flat(cover) === flat(el))) fault('covered', `"${tidy(text).slice(0, 60)}" lies under ${named(cover)}`);
    return !some ? '' : out + (gap ? ' ...' : text.match(/\s*$/)![0]);
  }
  const looked = new Set<Element>();
  /** What a careful eye would find in words that are seen. */
  function check(text: string, el: Element): void {
    const code = text.match(/\b[A-Z]{3}-[DCNH]{4}\b/);
    if (code && html.dataset['state'] !== 'the-back') fault('code', `${code[0]} in "${text.slice(0, 60)}"`);
    const raw = text.match(/(?<![\w/])(?:[plrwnbfvajxts]:[a-z$][\w:/-]*|[a-z][a-z-]*(?:\.[a-z][\w-]*){2,})(?![\w/])|\([a-z][\w-]*(?:\.[\w-]+)+\)/);
    if (raw) fault('raw-key', `${raw[0]} in "${text.slice(0, 60)}"`);
    const broken = text.match(/\bundefined\b|\bNaN\b|\[object \w+\]|\bnull\b|\$\{|\{\{|\ufffd/);
    if (broken) fault('broken-text', `${broken[0]} in "${text.slice(0, 60)}"`);
    if (looked.has(el)) return;
    looked.add(el);
    if (parseFloat(style(el).fontSize) < 14) fault('small-text', `${style(el).fontSize}: "${text.slice(0, 60)}"`);
  }
  function visit(node: Node, heading: boolean): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = seenText(node as Text, node.parentElement!);
      if (tidy(text)) check(tidy(text), node.parentElement!);
      if (tidy(text) || (row && text)) put(text, heading);
      return;
    }
    if (!(node instanceof HTMLElement) || node.tagName === 'CANVAS') return;
    if (node.tagName === 'BR') { end(); return; }
    if (node.getAttribute('aria-hidden') === 'true' || !drawn(node) || onlyAloud(node)) return;
    if (node.matches(CONTROLS)) {
      if (style(node).visibility !== 'visible' || (tiny(node) && (node as HTMLInputElement).labels?.length)) return;
      const c = control(node);
      if (c) { put(c, heading); check(c.shows ?? c.name, node); }
      return;
    }
    if (node instanceof HTMLLabelElement && node.control) { labelled(node, node.control as HTMLElement, heading); return; }
    const inline = /^(?:inline|contents|ruby)/.test(style(node).display);
    const isHeading = /^H[1-6]$/.test(node.tagName) || node.getAttribute('role') === 'heading';
    const name = regionName(node);
    const before = here;
    if (!inline || isHeading) end();
    if (name) { here = { name, within: before.name ? [...before.within, before.name] : before.within, rows: [] }; regions.push(here); }
    // A closed "Why?" still has boxes for the words inside it.
    const inside = node instanceof HTMLDetailsElement && !node.open ? [...node.children].filter((c) => c.tagName === 'SUMMARY').slice(0, 1) : node.childNodes;
    for (const child of inside) visit(child, heading || isHeading);
    if (!inline || isHeading) end();
    here = before;
  }
  const tiny = (el: Element) => { const b = el.getBoundingClientRect(); return b.width <= 1 || b.height <= 1; };
  const faced = new Set<Element>();
  /** A label says the name of its field, and the field says it again. So its words are read only where they say something else. */
  function labelled(label: HTMLLabelElement, field: HTMLElement, heading: boolean): void {
    const said = tidy(words(label, false, CONTROLS));
    if (visible(field) && !tiny(field)) {
      if (said && !nameOf(field).includes(said) && visible(label)) { put(`${said} `, heading); check(said, label); }
      if (label.contains(field)) visit(field, heading);
    } else if (visible(label) && !faced.has(field)) {
      faced.add(field);
      const c = control(field, label);
      if (c) { put(c, heading); if (said && !c.name.includes(said)) put(` ${said}`, heading); check(said || c.name, label); }
    }
    for (const other of label.querySelectorAll<HTMLElement>(CONTROLS)) if (other !== field) visit(other, heading);
  }

  // Whether a click goes through is asked of the page as it is. Whether something can be seen is asked while nothing lets the mouse through.
  const hits = new Map<string, Element | null>();
  const every = [...document.body.querySelectorAll('*')];
  for (const el of every) {
    if (style(el).pointerEvents === 'none') { passes.add(el); if (el.matches(CONTROLS)) lame.add(el); }
    if (el.matches(CONTROLS)) for (const face of [el, ...((el as HTMLInputElement).labels ?? [])]) {
      const r = [...face.getClientRects()].find((x) => x.width > 1 && x.height > 1);
      if (r) { const [x, y] = middle(r); hits.set(`${x},${y}`, document.elementFromPoint(x, y)); }
    }
  }
  real = (x, y) => hits.get(`${x},${y}`) ?? null;
  const inert = every.filter((el) => el.hasAttribute('inert'));
  const sheets = [...document.adoptedStyleSheets];
  const openToAll = new CSSStyleSheet();
  openToAll.replaceSync('* { pointer-events: auto !important }');
  try {
    for (const el of inert) { el.setAttribute('data-play-inert', ''); el.removeAttribute('inert'); }
    document.adoptedStyleSheets = [...sheets, openToAll];
    visit(document.body, false);
    end();
  } finally {
    document.adoptedStyleSheets = sheets;
    for (const el of inert) { el.setAttribute('inert', ''); el.removeAttribute('data-play-inert'); }
  }

  // A page that draws a part anew makes new buttons. Whoever sees the same name in the same place finds it under the same number.
  const gone = new Map<string, number[]>();
  for (const [n, { el, like }] of kept.by) if (!el.deref()?.isConnected) gone.set(like, [...(gone.get(like) ?? []), n]);
  for (const { c, el, face, like } of fresh) {
    const free = gone.get(like), sole = fresh.filter((f) => f.like === like).length === 1;
    c.n = sole && free?.length === 1 ? free[0]! : kept.next++;
    kept.of.set(el, c.n);
    kept.by.set(c.n, { el: new WeakRef(el), face: new WeakRef(face), like });
  }

  const names = new Map<string, number>();
  for (const c of all) names.set(c.name.toLowerCase(), (names.get(c.name.toLowerCase()) ?? 0) + 1);
  for (const [name, n] of names) if (n > 1) fault('same-name', `${n} controls are called "${name}"`);
  if (all.length === 0 && regions.every((r) => r.rows.length === 0)) fault('empty-page', 'nothing can be read and nothing can be pressed');

  // ---------------------------------------------------------------- drawings and focus

  const pictures: number[] = [];
  for (const canvas of [...document.querySelectorAll('canvas')].slice(0, 80)) {
    const b = canvas.getBoundingClientRect();
    if (!canvas.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || b.width < 24 || b.height < 24 || canvas.width === 0 || canvas.height === 0) continue;
    try {
      const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true })!;
      copy.drawImage(canvas, 0, 0);
      let h = 7;
      for (const dot of new Uint32Array(copy.getImageData(0, 0, canvas.width, canvas.height).data.buffer)) h = Math.imul(h ^ dot, 0x01000193);
      pictures.push(h >>> 0);
    } catch { pictures.push(0); }
  }

  const active = document.activeElement;
  const focused = active && active !== document.body && active !== html ? active : null;
  /** The focus may stand on a whole part of the page. Then its heading says which. */
  const focusName = (el: Element) => {
    if (el.matches(CONTROLS)) { const c = all.find((x) => x.n === kept.of.get(el)); return c?.shows ?? c?.name ?? nameOf(el); }
    const heading = [...el.querySelectorAll('h1, h2, h3, h4, [role=heading]')].find(visible);
    return byIds(el.getAttribute('aria-labelledby')) || tidy(el.getAttribute('aria-label') ?? '') || (/^H[1-6]$/.test(el.tagName) || el.childElementCount === 0 ? tidy(words(el)) : heading ? tidy(words(heading)) : '');
  };
  return {
    regions: regions.filter((r) => r.rows.length > 0 || regions.some((o) => o.within.includes(r.name) && o.rows.length > 0)),
    focus: focused && { n: kept.of.get(focused) ?? null, name: focusName(focused).slice(0, 60) || 'a part of the page without a name' },
    settled: html.dataset['settled'] === undefined ? null : html.dataset['settled'] === 'true',
    state: html.dataset['state'] ?? null,
    leaf: html.dataset['leaf'] ?? null,
    now: html.dataset['now'] ?? null,
    drawn: pictures,
    faults,
  };
}
