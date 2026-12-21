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
  const send = async (status, path) => {
    const body = await readFile(join(root, path));
    response.writeHead(status, { ...headers, 'Content-Type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  };
  try {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    if (path === '/_headers') throw new Error('not public');
    await send(200, path.endsWith('/') ? `${path}index.html` : path);
  } catch {
    await send(404, '404.html');
  }
}).listen(port, 'localhost', () => console.log(`http://localhost:${port}`));
