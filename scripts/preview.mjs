import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../out', import.meta.url));
const port = Number(process.argv[2] || 3000);
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};

async function getFile(path) {
  try {
    const info = await stat(path);
    return info.isFile() ? info : null;
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
    throw error;
  }
}

if (!await getFile(join(root, 'index.html'))) {
  console.error('Build CEP with npm run build before opening the preview.');
  process.exit(1);
}

createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (pathname === '/') {
    response.writeHead(307, { Location: '/vi/' }).end();
    return;
  }

  const resolved = resolve(root, '.' + pathname);
  if (resolved !== root && !resolved.startsWith(root + sep)) {
    response.writeHead(404).end();
    return;
  }

  try {
    let file = resolved;
    let info = await getFile(file);
    if (!info) {
      file = join(resolved, 'index.html');
      info = await getFile(file);
    }
    const status = info ? 200 : 404;
    if (!info) {
      file = join(root, '404.html');
      info = await getFile(file);
    }
    if (!info) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(status, {
      'Content-Type': mime[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`CEP preview at http://127.0.0.1:${port}`));
