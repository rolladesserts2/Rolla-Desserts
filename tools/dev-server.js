/**
 * ROLLA DESSERTS — local development server.
 *
 * Uses Node.js built-ins only. No dependencies, no bundling, no build step.
 * It serves the repository as static files and returns 404.html for misses.
 */

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number.parseInt(process.env.PORT ?? '5173', 10);
const HOST = process.env.HOST ?? '127.0.0.1';

const MIME_TYPES = new Map([
  ['.avif', 'image/avif'],
  ['.css', 'text/css; charset=utf-8'],
  ['.gif', 'image/gif'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webmanifest', 'application/manifest+json'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

function contentType(filePath) {
  return MIME_TYPES.get(extname(filePath).toLowerCase()) ?? 'application/octet-stream';
}

function sendFile(request, response, filePath, statusCode = 200) {
  return stat(filePath).then((fileStat) => {
    if (!fileStat.isFile()) {
      return sendNotFound(request, response);
    }

    response.writeHead(statusCode, {
      'Cache-Control': 'no-store',
      'Content-Length': fileStat.size,
      'Content-Type': contentType(filePath),
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    });

    if (request.method === 'HEAD') {
      response.end();
      return undefined;
    }

    return new Promise((resolveStream, rejectStream) => {
      const stream = createReadStream(filePath);
      stream.on('error', rejectStream);
      stream.on('end', resolveStream);
      stream.pipe(response);
    });
  });
}

function sendNotFound(request, response) {
  const notFoundPath = resolve(ROOT, '404.html');
  return stat(notFoundPath)
    .then((fileStat) => {
      response.writeHead(404, {
        'Cache-Control': 'no-store',
        'Content-Length': fileStat.size,
        'Content-Type': 'text/html; charset=utf-8',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      });

      if (request.method === 'HEAD') {
        response.end();
        return undefined;
      }

      return new Promise((resolveStream, rejectStream) => {
        const stream = createReadStream(notFoundPath);
        stream.on('error', rejectStream);
        stream.on('end', resolveStream);
        stream.pipe(response);
      });
    })
    .catch(() => {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('404 — Page not found');
    });
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('405 — Method not allowed');
    return;
  }

  try {
    const requestUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    let pathname;

    try {
      pathname = decodeURIComponent(requestUrl.pathname);
    } catch {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('400 — Bad request');
      return;
    }

    const relativePath = pathname === '/' ? '/index.html' : pathname;
    let filePath = resolve(ROOT, `.${relativePath}`);

    // Reject any path that escapes the project root.
    if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${sep}`)) {
      response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('403 — Forbidden');
      return;
    }

    let fileStat;
    try {
      fileStat = await stat(filePath);
    } catch {
      await sendNotFound(request, response);
      return;
    }

    if (fileStat.isDirectory()) {
      filePath = resolve(filePath, 'index.html');
    }

    await sendFile(request, response, filePath);
    console.log(`${request.method} ${pathname} — served`);
  } catch (error) {
    console.error('Dev server error:', error);
    if (!response.headersSent) {
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    response.end('500 — Internal server error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`ROLLA DESSERTS dev server: http://${HOST}:${PORT}`);
  console.log(`Serving: ${ROOT}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
