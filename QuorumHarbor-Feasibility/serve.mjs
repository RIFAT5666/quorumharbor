import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/gate.mjs', ['gate.mjs', 'text/javascript; charset=utf-8']],
  ...['organizer', 'guardian', 'evaluator'].map(role => [
    `/wasm/${role}.wasm`, [`wasm/${role}.wasm`, 'application/wasm'],
  ]),
]);

export async function serve() {
  const server = createServer(async (request, response) => {
    const entry = assets.get(new URL(request.url, 'http://127.0.0.1').pathname);
    if (!entry) return response.writeHead(404).end();
    try {
      const [name, type] = entry;
      const body = await readFile(new URL(`./web/${name}`, import.meta.url));
      response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
    } catch {
      response.writeHead(500).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}
