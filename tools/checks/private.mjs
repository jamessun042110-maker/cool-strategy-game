/**
 * Runs of eight words that also stand in a private file. The repository is public, so the lists hold only hashes of such runs.
 * They and strings.txt lie in the shared folder, never here.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { lineAt, shared } from '../lib.mjs';

export const RUN = 8;
export const folder = () => path.join(shared, 'forbidden');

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
  const names = readdirSync(dir).filter((n) => n.endsWith('.bin'));
  if (names.length === 0) return { missing: `${dir} holds no list of hashes (*.bin). Harbour makes them with tools/forbid.mjs` };
  if (!existsSync(strings)) return { missing: `${strings} is not there. One forbidden text per line. Harbour keeps it` };
  const runs = new Set();
  for (const n of names) {
    const bytes = readFileSync(path.join(dir, n));
    if (bytes.length === 0 || bytes.length % 8 !== 0) return { missing: `${n} is empty or damaged` };
    for (const h of new Float64Array(new Uint8Array(bytes).buffer)) runs.add(h);
  }
  const texts = readFileSync(strings, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (texts.length === 0) return { missing: `${strings} is empty` };
  return { runs, texts, names };
}

export function privateText(sources, { runs, texts }) {
  const wrong = [];
  const escaped = texts.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const strings = new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  for (const { file, text } of sources) {
    // The text itself is not repeated here, because this output ends up in messages.
    for (const m of `${file}\n${text}`.matchAll(strings)) wrong.push({ file, line: Math.max(1, lineAt(`${file}\n${text}`, m.index) - 1), says: 'a name or an address from the private list strings.txt' });
    let until = -1;
    for (const { hash: h, at, end } of runsOf(text)) {
      if (!runs.has(h)) continue;
      if (at > until) wrong.push({ file, line: lineAt(text, at), says: `a run of eight words from a private file, beginning at "${text.slice(at, at + 24).replace(/\s+/g, ' ')}"` });
      until = end;
    }
  }
  return wrong;
}

/** The engine of the SHS study is never committed, whatever stands in it. */
export const engine = (files) => files.filter((f) => /(?:^|\/)psyche[^/]*\.m?[jt]s$/i.test(f)).map((file) => ({ file, says: 'the engine and its data are never committed' }));
