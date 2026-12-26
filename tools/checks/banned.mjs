/** Taste's list, docs/taste/banned.json. This file knows how to look. What to look for stands there. */
import { matches } from '../lib.mjs';

/** Every piece of text in a JSON file, with the field it stands in and its line. */
function strings(text) {
  const found = [];
  let from = 0;
  const visit = (value, field) => {
    if (typeof value === 'string') {
      const at = text.indexOf(JSON.stringify(value), from);
      if (at >= 0) from = at;
      found.push({ text: value, field, line: text.slice(0, Math.max(at, 0)).split('\n').length });
    } else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) visit(v, Array.isArray(value) ? field : k);
  };
  visit(JSON.parse(text), '');
  return found;
}
const spoken = (s) => s.field === 'text';
const wordsIn = (text) => text.split(/\s+/).filter(Boolean).length;

/** How many lines of `width` letters a caption takes. No word is cut, and a hyphen may end a line. */
export function linesOf(text, width = 18) {
  let lines = 1, used = 0;
  for (const word of text.split(' ')) for (const piece of word.split(/(?<=-)/)) {
    const gap = used > 0 && piece === word.split(/(?<=-)/)[0] ? 1 : 0;
    if (used > 0 && used + gap + piece.length > width) { lines++; used = 0; }
    used += (used > 0 ? gap : 0) + piece.length;
    if (piece.length > width) return Infinity;
  }
  return lines;
}
const COUNTS = {
  words: (s) => wordsIn(s.text),
  characters: (s) => s.text.length,
  'lines of 18 characters, words uncut, a hyphen may end a line': (s) => linesOf(s.text),
};
const SAME_START = 'share of lines that begin with the same two words';

export function banned(files, sources, list) {
  const wrong = [], look = [];
  const say = (rule, file, line, what) => (rule.result === 'fail' ? wrong : look).push({ file, line, says: `${what} (${rule.id}). ${rule.why}` });
  const covers = (rule, file) => matches(file, rule.in) && !matches(file, rule.except ?? []);
  const short = (text) => (text.length > 60 ? `${text.slice(0, 57)}...` : text);

  for (const rule of list.paths) for (const file of files) if (covers(rule, file) && new RegExp(rule.pattern, rule.flags).test(file)) say(rule, file, undefined, 'a file of this kind');

  const parsed = new Map();
  const texts = ({ file, text }) => {
    if (!parsed.has(file)) {
      let found = [];
      if (file.endsWith('.json')) try { found = strings(text); } catch { wrong.push({ file, says: 'is not JSON' }); }
      parsed.set(file, found);
    }
    return parsed.get(file);
  };

  for (const rule of list.words) {
    const any = new RegExp(`(?<![\\p{L}\\p{N}])(?:${rule.list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})s?(?![\\p{L}\\p{N}])`, 'giu');
    for (const { file, text } of sources) {
      if (!covers(rule, file)) continue;
      const name = file.match(any);
      if (name) say(rule, file, undefined, `"${name[0]}" in the name of the file`);
      for (const m of text.matchAll(any)) say(rule, file, text.slice(0, m.index).split('\n').length, `"${m[0]}"`);
    }
  }
  for (const rule of list.patterns) for (const source of sources) {
    const { file, text } = source;
    if (!covers(rule, file)) continue;
    const re = new RegExp(rule.pattern, rule.flags);
    if (rule.share !== undefined) {
      const lines = texts(source).filter(spoken);
      const hits = lines.filter((s) => re.test(s.text));
      if (hits.length > rule.share * lines.length) say(rule, file, hits[0].line, `${hits.length} of ${lines.length} lines`);
      continue;
    }
    const seen = new Set();
    const note = (line, what) => { if (!seen.has(line)) { seen.add(line); say(rule, file, line, `"${short(what)}"`); } };
    text.split('\n').forEach((l, i) => { const m = re.exec(l); if (m) note(i + 1, m[0]); });
    for (const s of texts(source)) { const m = re.exec(s.text); if (m) note(s.line, m[0]); }
  }
  for (const rule of list.counts) for (const source of sources) {
    if (!covers(rule, source.file)) continue;
    const lines = texts(source).filter(rule.id === 'place-name-length' ? (s) => s.field === 'name' : spoken);
    if (rule.of === SAME_START) {
      const starts = {};
      for (const s of lines) (starts[s.text.toLowerCase().split(/\s+/).slice(0, 2).join(' ')] ??= []).push(s);
      for (const [start, same] of Object.entries(starts)) if (same.length > 2 && same.length > rule.over * lines.length) say(rule, source.file, same[0].line, `${same.length} lines begin with "${start}"`);
    } else if (!COUNTS[rule.of]) throw new Error(`banned.json counts "${rule.of}" (${rule.id}), and tools/checks/banned.mjs cannot count that`);
    else for (const s of lines) if (COUNTS[rule.of](s) > rule.over) say(rule, source.file, s.line, `${COUNTS[rule.of](s)}, at most ${rule.over}: "${short(s.text)}"`);
  }
  return { wrong, look };
}
