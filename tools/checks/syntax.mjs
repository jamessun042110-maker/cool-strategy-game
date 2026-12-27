/** Reads TypeScript and JavaScript as a tree, so that a comment or a piece of text is never mistaken for code. */
import { API } from 'typescript/sync';
import { SyntaxKind } from 'typescript/ast';

export { SyntaxKind };
export const CODE = /\.[cm]?[jt]sx?$/;

/** Calls `see` for every node of every file: { file, node, parents (nearest first), code (its own text), before() (space and comments in front of it), line() }. */
export function walk(files, see) {
  const api = new API();
  try {
    for (const { file, text } of files) {
      const visit = (node, parents) => {
        const start = begins(text, node.pos);
        see({ file, node, parents, start, code: () => text.slice(start, node.end), before: () => text.slice(node.pos, start), line: () => text.slice(0, start).split('\n').length });
        node.forEachChild((child) => { visit(child, [node, ...parents]); return undefined; });
      };
      visit(api.createSourceFile(file, text).sourceFile, []);
    }
  } finally {
    api.close();
  }
}
/** A node begins after the space and the comments in front of it. */
function begins(text, pos) {
  const gap = /(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/y;
  gap.lastIndex = pos;
  gap.exec(text);
  return gap.lastIndex;
}

const SAID = [SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral, SyntaxKind.TemplateHead, SyntaxKind.TemplateMiddle, SyntaxKind.TemplateTail, SyntaxKind.JsxText];

/**
 * The same files seen in two other ways, with every letter in its old place so that line numbers stay right:
 * `bare` is the code without comments and without the names of private fields (#face is no colour), `said` holds only what stands in quotes or
 * between tags, and `says(from)` tells whether the text at that place stands in a string that is one word, such as 'button'.
 */
export function views(files) {
  const held = new Map(files.map((f) => [f.file, { said: [], other: [], hidden: [] }]));
  walk(files, ({ file, node, start }) => {
    const h = held.get(file);
    if (SAID.includes(node.kind)) h.said.push([node.kind === SyntaxKind.JsxText ? node.pos : start, node.end]);
    else if (node.kind === SyntaxKind.RegularExpressionLiteral) h.other.push([start, node.end]);
    else if (node.kind === SyntaxKind.PrivateIdentifier) h.hidden.push([start, node.end]);
  });
  return new Map(files.map(({ file, text }) => {
    const { said, other, hidden } = held.get(file);
    const comments = [];
    const fixed = [...said, ...other].sort((a, b) => a[0] - b[0]);
    let at = 0;
    for (const [from, to] of [...fixed, [text.length, text.length]]) {
      for (let i = at; i < from - 1; i++) {
        if (text[i] !== '/' || (text[i + 1] !== '/' && text[i + 1] !== '*')) continue;
        const end = text[i + 1] === '/' ? text.indexOf('\n', i) : text.indexOf('*/', i) + 2;
        comments.push([i, end < i + 2 ? text.length : end]);
        i = comments.at(-1)[1] - 1;
      }
      at = Math.max(at, to);
    }
    const entities = [...text.matchAll(/&#\d+;/g)].map((m) => [m.index, m.index + m[0].length]);
    return [file, { bare: without(text, [...comments, ...hidden, ...entities]), said: without(text, gaps(said, text.length)), comments, strings: said }];
  }));
}
/** Blanks out the given ranges and keeps the line ends. */
export function without(text, ranges) {
  let out = '', at = 0;
  for (const [from, to] of ranges.sort((a, b) => a[0] - b[0])) {
    if (to <= at) continue;
    out += text.slice(at, Math.max(at, from)) + text.slice(Math.max(at, from), to).replace(/[^\n]/g, ' ');
    at = to;
  }
  return out + text.slice(at);
}
function gaps(ranges, length) {
  const found = [];
  let at = 0;
  for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
    if (from > at) found.push([at, from]);
    at = Math.max(at, to);
  }
  if (at < length) found.push([at, length]);
  return found;
}
