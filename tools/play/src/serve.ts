/** Serves the built game from a folder, and a page that holds it in a frame. */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import path from 'node:path';

const KINDS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};
/** What a page inside another page gets there: scripts, and no downloads, dialogs or new windows. Storage is taken away in keeper.ts. */
const FRAME = (at: string) => `<!doctype html><html lang="en-GB"><title>A page with the game in it</title>
<style>html,body{margin:0;height:100%}iframe{border:0;display:block;width:100%;height:100%}</style>
<iframe title="The game" sandbox="allow-scripts allow-same-origin" src="/${at}"></iframe></html>`;

/**
 * A worker does not see what was taken away from the page around it, so it gets the same lines in front of its own. A file with imports would run
 * them first. It is loaded by a small one that takes storage away, and keeps the messages that arrive in the meantime.
 */
function worker(text: string, first: string, name: string): string {
  if (!/^\s*import\b(?!\s*\()/m.test(text)) return first + text;
  return `${first}const early = [], keep = (e) => { e.stopImmediatePropagation(); early.push(e); };
addEventListener('message', keep);
await import(${JSON.stringify(`${name}?itself`)});
removeEventListener('message', keep);
for (const e of early) dispatchEvent(new MessageEvent('message', { data: e.data, ports: [...e.ports] }));
`;
}

/** `first`: lines that every worker runs before its own. */
export async function serve(folder: string, wish: number, at: string, first: () => string): Promise<{ server: Server; port: number }> {
  const root = path.resolve(folder);
  const server = createServer((ask, answer) => {
    const url = new URL(ask.url ?? '/', 'http://localhost'), name = decodeURIComponent(url.pathname);
    if (name === '/__frame') { answer.writeHead(200, { 'content-type': KINDS['.html'] }).end(FRAME(at)); return; }
    let file = path.join(root, path.normalize(name));
    if (file !== root && !file.startsWith(root + path.sep)) { answer.writeHead(403).end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!existsSync(file)) { answer.writeHead(404).end(); return; }
    answer.writeHead(200, { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    const lines = ask.headers['sec-fetch-dest'] === 'worker' && url.search !== '?itself' ? first() : '';
    if (lines) answer.end(worker(readFileSync(file, 'utf8'), lines, name));
    else createReadStream(file).pipe(answer);
  });
  for (let port = wish; port < wish + 40; port++) {
    const ok = await new Promise<boolean>((done) => {
      server.once('error', () => done(false));
      server.listen(port, '127.0.0.1', () => { server.removeAllListeners('error'); done(true); });
    });
    if (ok) return { server, port };
  }
  throw new Error(`No free port between ${wish} and ${wish + 39}.`);
}
