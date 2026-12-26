/** Reads TypeScript and JavaScript as a tree, so that a comment or a piece of text is never mistaken for code. */
import { API } from 'typescript/sync';
import { SyntaxKind } from 'typescript/ast';

export { SyntaxKind };

/** Calls `see` for every node of every file: { file, node, parents (nearest first), code (its own text), line() }. */
export function walk(files, see) {
  const api = new API();
  try {
    for (const { file, text } of files) {
      const visit = (node, parents) => {
        const start = begins(text, node.pos);
        see({ file, node, parents, code: () => text.slice(start, node.end), line: () => text.slice(0, start).split('\n').length });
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
