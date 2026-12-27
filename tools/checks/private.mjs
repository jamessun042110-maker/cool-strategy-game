/**
 * Runs of eight words that also stand in a private file. The repository is public, so the lists hold only hashes of such runs.
 * They and strings.txt lie in the shared folder, never here.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { lineAt, shared } from '../lib.mjs';

export const RUN = 8;
/** Code of ours and code of theirs share import lines and styles, so code counts as copied only from this many words in a row. The longest honest one we met had 24. */
export const CODE_RUN = 40;
export const folder = () => path.join(shared, 'forbidden');

/**
 * One spelling for both sides, without moving a line end: \\u00e4 and &auml; become the letter, \\n a space, tags inside a sentence go,
 * letters with a separate accent become one letter, and a word cut at the end of a line is joined.
 */
const ESCAPE = /\\(?:u\{([0-9a-f]{1,6})\}|u([0-9a-f]{4})|x([0-9a-f]{2})|[nrt])/gi;
const NAMED = { nbsp: ' ', amp: '&', quot: '"', apos: "'", auml: 'ä', ouml: 'ö', uuml: 'ü', szlig: 'ß', eacute: 'é', egrave: 'è' };
const letter = (hex) => { const n = Number.parseInt(hex, 16); return n > 0x10ffff || n === 10 || n === 13 ? ' ' : String.fromCodePoint(n); };
export function plain(text) {
  let t = text;
  if (t.includes('\\')) t = t.replace(ESCAPE, (_, a, b, c) => (a ?? b ?? c ? letter(a ?? b ?? c) : ' '));
  if (t.includes('<')) t = t.replace(/<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\/?>/gi, (tag) => tag.replace(/[^\n]/g, '') || ' ');
  if (t.includes('&')) t = t.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(\w{2,8}));/gi, (all, n, x, name) => (n ? letter(Number(n).toString(16)) : x ? letter(x) : NAMED[name.toLowerCase()] ?? all));
  return t.normalize('NFKC').replace(/[\u00ad\u200b-\u200d]/g, '').replace(/(\p{Ll})-(\n[ \t*/#>]*)(\p{Ll}+)/gu, '$1$3$2');
}
/** Words of two letters or more, in small letters. Signs, numbers and line ends do not count, so a comment or a line break hides nothing. */
export function* wordsOf(text) {
  for (const m of text.matchAll(/\p{L}{2,}/gu)) yield { word: m[0].toLowerCase(), at: m.index, end: m.index + m[0].length };
}
/** Every run of eight words as a number of 53 bits, with the place where it begins and ends. "is with is with is with" says nothing and is left out. */
export function* runsOf(text) {
  const last = [];
  for (const w of wordsOf(text)) {
    last.push(w);
    if (last.length > RUN) last.shift();
    if (last.length === RUN && new Set(last.map((x) => x.word)).size > 4) yield { hash: hash(last.map((x) => x.word).join(' ')), at: last[0].at, end: w.end };
  }
}
function hash(text) {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x5bd1e995);
    b ^= b >>> 13;
  }
  return (a >>> 0) * 0x200000 + ((b >>> 0) >>> 11);
}

export function writeRuns(file, hashes) {
  writeFileSync(file, new Uint8Array(Float64Array.from(hashes).sort().buffer));
}
/** All lists together, or the reason why they cannot be used. */
export function readLists(dir = folder()) {
  const strings = path.join(dir, 'strings.txt');
  if (!existsSync(dir)) return { missing: `${dir} is not there` };
  const names = readdirSync(dir).filter((n) => n.endsWith('.bin') || n.endsWith('.code-runs'));
  if (names.length === 0) return { missing: `${dir} holds no list of hashes. Harbour makes them with tools/forbid.mjs` };
  if (!existsSync(strings)) return { missing: `${strings} is not there. One forbidden text per line. Harbour keeps it` };
  const runs = new Set(), code = new Set();
  for (const n of names) {
    const bytes = readFileSync(path.join(dir, n));
    if (bytes.length === 0 || bytes.length % 8 !== 0) return { missing: `${n} is empty or damaged` };
    const to = n.endsWith('.code-runs') ? code : runs;
    for (const h of new Float64Array(new Uint8Array(bytes).buffer)) to.add(h);
  }
  const texts = readFileSync(strings, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (texts.length === 0) return { missing: `${strings} is empty` };
  return { runs, code, texts, names };
}

/** The address of a page is nobody's sentence: "pmc.ncbi.nlm.nih.gov/articles/PMC" alone has seven words. The names in strings.txt are searched in addresses all the same. */
const ADDRESS = /\bhttps?:\/\/[^\s<>()[\]{}"'`|\\]+/gi;
/** The first lines of every page in the world are nobody's secret. */
const PAGE_HEAD = /^\s*<!doctype html>\s*<html[^>]*>\s*<head>(?:\s*<(?:meta|link)\b[^>]*>)*/i;

export function privateText(sources, { runs, code = new Set(), texts }) {
  const wrong = [];
  // Whatever stands between the parts of a name, a line end or a hyphen, it is still the name.
  const names = texts.map((t) => t.split(/[\s._-]+/).filter(Boolean).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s._*/#>-]{0,6}'));
  const strings = new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  for (const source of sources) {
    const { file } = source;
    // The text itself is not repeated here, because this output ends up in messages.
    for (const [text, where] of [[file, () => undefined], [source.text, (at) => lineAt(source.text, at)]])
      for (const m of text.matchAll(strings)) wrong.push({ file, line: where(m.index), says: 'a name or an address from the private list strings.txt' });
    const text = plain(source.text.replace(PAGE_HEAD, (head) => head.replace(/[^\n]/g, ' '))).replace(ADDRESS, (link) => ' '.repeat(link.length));
    // Every style sheet in the world says "display: grid; grid-template-columns: ...". In one of ours only comments and quotes can give something away.
    if (file.endsWith('.css')) {
      const quiet = text.replace(/\/\*[\s\S]*?\*\/|"[^"\n]*"|'[^'\n]*'|[^\n]/g, (part) => (part.length > 1 ? part : ' '));
      for (const { hash: h, at } of runsOf(quiet)) if (runs.has(h)) wrong.push({ file, line: lineAt(quiet, at), says: `a run of eight words from a private file, beginning at "${quiet.slice(at, at + 24).replace(/\s+/g, ' ')}"` });
      continue;
    }
    let until = -1, copied = null, line = 1, counted = 0;
    const lineOf = (at) => { for (let i = text.indexOf('\n', counted); i >= 0 && i < at; i = text.indexOf('\n', i + 1)) line++; counted = Math.max(counted, at); return line; };
    for (const { hash: h, at, end } of runsOf(text)) {
      if (runs.has(h)) {
        if (at > until) wrong.push({ file, line: lineOf(at), says: `a run of eight words from a private file, beginning at "${text.slice(at, at + 24).replace(/\s+/g, ' ')}"` });
        until = end;
      }
      if (!code.has(h)) copied = null;
      else {
        copied = copied && at <= copied.until ? { ...copied, until: end, words: copied.words + 1 } : { at, until: end, words: RUN };
        if (copied.words === CODE_RUN) wrong.push({ file, line: lineAt(text, copied.at), says: `${CODE_RUN} words in a row from a private program, beginning at "${text.slice(copied.at, copied.at + 24).replace(/\s+/g, ' ')}"` });
      }
    }
  }
  return wrong;
}
/** The engine of the SHS study is never committed, whatever stands in it. */
export const engine = (files) => files.filter((f) => /(?:^|\/)psyche[^/]*\.(?:[cm]?js|json|d\.[cm]?ts)$/i.test(f)).map((file) => ({ file, says: 'the engine and its data are never committed. If this is your own, call it something else' }));
