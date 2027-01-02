/** Taste's list, docs/taste/banned.json. This file knows how to look. What to look for stands there. */
import { matches } from '../lib.mjs';
import { CODE, views, without } from './syntax.mjs';

/** \u2019 and ' are one sign to a reader, so they are one to the list. */
const straight = (text) => text.replace(/[\u2018\u2019\u02bc]/g, "'");

/** Every piece of text in a JSON file: { text, field, line, isKey }. It reads the file from top to bottom, so its size does not matter. */
function strings(text) {
  const found = [];
  const open = [];
  let line = 1, at = 0;
  for (const m of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]]/g)) {
    for (let i = text.indexOf('\n', at); i >= 0 && i < m.index; i = text.indexOf('\n', i + 1)) line++;
    at = m.index;
    const top = open.at(-1);
    if (m[0] === '{' || m[0] === '[') { open.push({ list: m[0] === '[', field: top?.field ?? '' }); continue; }
    if (m[0] === '}' || m[0] === ']') { open.pop(); continue; }
    const said = JSON.parse(m[0]);
    const isKey = top && !top.list && /^\s*:/.test(text.slice(m.index + m[0].length, m.index + m[0].length + 20));
    if (isKey) top.field = said;
    found.push({ text: said, field: isKey ? '' : top?.field ?? '', line, isKey: Boolean(isKey) });
  }
  return found;
}
const spoken = (s) => s.field === 'text' && !s.isKey;
const wordsIn = (text) => text.split(/\s+/).filter(Boolean).length;

/** The longest thing that can stand in a slot of a caption. {place} is measured by the limit for place names. */
const SLOTS = { place: 'XXXXXXXX XXXXXXX', n: 'TWENTY-EIGHT' };
const filled = (text) => text.replace(/\{(\w+)\}/g, (_, slot) => SLOTS[slot] ?? 'X'.repeat(10));

/** How many lines of `width` letters a caption takes. No word is cut, and a hyphen may end a line. */
export function linesOf(text, width = 18) {
  let lines = 0;
  for (const part of filled(text).split('\n')) {
    let used = 0;
    lines++;
    for (const word of part.split(' ')) for (const piece of word.split(/(?<=-)/)) {
      const gap = used > 0 && piece === word.split(/(?<=-)/)[0] ? 1 : 0;
      if (used > 0 && used + gap + piece.length > width) { lines++; used = 0; }
      used += (used > 0 ? gap : 0) + piece.length;
      if (piece.length > width) return Infinity;
    }
  }
  return lines;
}
const COUNTS = {
  words: (s) => wordsIn(s.text),
  /** The longest sentence of a line. Two short sentences are easier to follow than one long one. */
  'sentence-words': (s) => Math.max(0, ...s.text.split(/(?<=[.!?]["”']?)\s+/).map(wordsIn)),
  characters: (s) => filled(s.text).length,
  'lines of 18 characters, words uncut, a hyphen may end a line': (s) => linesOf(s.text),
};
const SAME_START = 'share of lines that begin with the same two words';
const LINES_WORTH_COUNTING = 12;

export function banned(files, all, list) {
  const sources = all.map((s) => ({ ...s, text: straight(s.text) }));
  const wrong = [], look = [];
  const say = (rule, file, line, what) => (rule.result === 'fail' ? wrong : look).push({ file, line, rule: rule.id, says: `${what} (${rule.id}). ${rule.why}` });
  const covers = (rule, file) => matches(file, rule.in) && !matches(file, rule.except ?? []);
  const short = (text) => { const one = text.replace(/\n/g, ' / '); return one.length > 60 ? `${one.slice(0, 57)}...` : one; };

  for (const rule of list.paths) for (const file of files) if (covers(rule, file) && new RegExp(rule.pattern, rule.flags).test(file)) say(rule, file, undefined, 'a file of this kind');

  const parsed = new Map();
  const texts = ({ file, text }) => {
    if (!parsed.has(file)) {
      let found = [];
      if (file.endsWith('.json') && !/(?:^|\/)tsconfig[^/]*\.json$/.test(file)) try { JSON.parse(text); found = strings(text); } catch { wrong.push({ file, says: 'is not JSON' }); }
      parsed.set(file, found);
    }
    return parsed.get(file);
  };
  const seen = views(sources.filter((s) => CODE.test(s.file)));

  for (const rule of list.words) {
    // A space in the list stands for any gap, so "crossed swords" is also found as crossed-swords.
    const any = new RegExp(`(?<![\\p{L}\\p{N}])(?:${rule.list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s_-]+')).join('|')})s?(?![\\p{L}\\p{N}])`, 'giu');
    for (const source of sources) {
      const { file, text } = source;
      if (!covers(rule, file)) continue;
      const name = file.match(any);
      if (name) say(rule, file, undefined, `"${name[0]}" in the name of the file`);
      if (file.endsWith('.json')) {
        for (const s of texts(source)) for (const m of s.text.matchAll(any)) say(rule, file, s.line, `"${short(m[0])}"`);
        continue;
      }
      // In code only what somebody could read counts: the words in quotes and between tags. On a screen, role="button" and other single words are code too.
      const view = seen.get(file);
      const said = view?.said ?? text;
      for (const m of said.matchAll(any)) {
        if (view && file.startsWith('apps/') && !/(?:^|\/)words\.tsx?$/.test(file) && isOneWord(text, view.strings, m.index)) continue;
        say(rule, file, said.slice(0, m.index).split('\n').length, `"${short(m[0])}"`);
      }
    }
  }
  const spokenIn = (rule) => sources.filter((s) => s.file.endsWith('.json') && covers(rule, s.file)).flatMap((s) => texts(s).filter(spoken).map((t) => ({ ...t, file: s.file })));
  for (const rule of list.patterns) {
    const re = new RegExp(rule.pattern, rule.flags);
    if (rule.share !== undefined) {
      // How often something happens is a question about all lines together, whatever files they are cut into.
      const lines = spokenIn(rule), hits = lines.filter((s) => re.test(s.text));
      if (lines.length >= LINES_WORTH_COUNTING && hits.length > rule.share * lines.length) say(rule, hits[0].file, hits[0].line, `${hits.length} of ${lines.length} lines, for example "${short(hits[0].text)}"`);
      continue;
    }
    for (const source of sources) {
      const { file, text } = source;
      if (!covers(rule, file)) continue;
      const noted = new Set();
      const note = (line, what) => { if (!noted.has(line)) { noted.add(line); say(rule, file, line, `"${short(what)}"`); } };
      withoutComments(file, text).split('\n').forEach((l, i) => { const m = re.exec(l); if (m) note(i + 1, m[0]); });
      for (const s of texts(source)) { const m = re.exec(s.text); if (m) note(s.line, m[0]); }
    }
  }
  for (const rule of list.counts) {
    if (rule.of === SAME_START) {
      const lines = spokenIn(rule), starts = new Map();
      for (const s of lines) { const start = s.text.toLowerCase().split(/\s+/).slice(0, 2).join(' '); starts.set(start, [...(starts.get(start) ?? []), s]); }
      for (const [start, same] of starts) if (lines.length >= LINES_WORTH_COUNTING && same.length > 2 && same.length > rule.over * lines.length) say(rule, same[0].file, same[0].line, `${same.length} of ${lines.length} lines begin with "${start}"`);
      continue;
    }
    if (!COUNTS[rule.of]) throw new Error(`banned.json counts "${rule.of}" (${rule.id}), and tools/checks/banned.mjs cannot count that`);
    for (const source of sources) {
      if (!covers(rule, source.file)) continue;
      for (const s of texts(source).filter(rule.id === 'place-name-length' ? (t) => t.field === 'name' && !t.isKey : spoken)) {
        const count = COUNTS[rule.of](s);
        if (count === Infinity) say(rule, source.file, s.line, `a word of more than 18 letters does not fit into any line: "${short(s.text)}"`);
        else if (count > rule.over) say(rule, source.file, s.line, `${count}, at most ${rule.over}${s.text.includes('{') ? ', with the longest words in the slots' : ''}: "${short(s.text)}"`);
      }
    }
  }
  return { wrong, look };

  function withoutComments(file, text) {
    if (seen.has(file)) return seen.get(file).bare;
    if (file.endsWith('.css')) return without(text, [...text.matchAll(/\/\*[\s\S]*?\*\//g)].map((m) => [m.index, m.index + m[0].length]));
    return text;
  }
}
/** Does this place stand in a string without any space, such as 'button'? */
function isOneWord(text, ranges, at) {
  const range = ranges.find(([from, to]) => from <= at && at < to);
  return range !== undefined && /^["'`]/.test(text[range[0]]) && !/\s/.test(text.slice(range[0], range[1]));
}
