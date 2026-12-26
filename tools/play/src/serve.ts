/** Serves the built game from a folder, and a page that holds it in a frame. */
import { createReadStream, existsSync, statSync } from 'node:fs';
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

export async function serve(folder: string, wish: number, at: string): Promise<{ server: Server; port: number }> {
  const root = path.resolve(folder);
  const server = createServer((ask, answer) => {
    const name = decodeURIComponent(new URL(ask.url ?? '/', 'http://localhost').pathname);
    if (name === '/__frame') { answer.writeHead(200, { 'content-type': KINDS['.html'] }).end(FRAME(at)); return; }
    let file = path.join(root, path.normalize(name));
    if (file !== root && !file.startsWith(root + path.sep)) { answer.writeHead(403).end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!existsSync(file)) { answer.writeHead(404).end(); return; }
    answer.writeHead(200, { 'content-type': KINDS[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(answer);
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
