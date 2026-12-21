// Local preview with the same headers the live site gets from public/_headers.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const port = Number(process.env.PORT ?? 8788);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

const rules = (await readFile(join(root, '_headers'), 'utf8')).split('\n');
const headers = {};
for (const line of rules.slice(rules.indexOf('/*') + 1)) {
  if (!line.startsWith('  ')) break;
  const at = line.indexOf(':');
  headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
}

createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  const send = (status, file, body) =>
    response.writeHead(status, { ...headers, 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
  try {
    if (path === '/_headers') throw new Error('not public');
    send(200, file, await readFile(file));
  } catch {
    send(404, '.html', await readFile(join(root, '404.html')));
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
