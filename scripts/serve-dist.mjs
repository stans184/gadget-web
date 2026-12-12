#!/usr/bin/env node
/**
 * Tailscale Serve 뒤에서 실행하는 로컬 전용 정적 서버.
 * 기본으로 127.0.0.1:4321 에만 바인딩되어 외부 네트워크에 직접 노출되지 않습니다.
 *
 * 환경변수:
 *   HOST      (기본 127.0.0.1)
 *   PORT      (기본 4321)
 *   SERVE_DIR (기본 ./dist-live, 없으면 ./dist)
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_DIR = fileURLToPath(new URL('..', import.meta.url));
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4321);

function resolveServeRoot() {
  if (process.env.SERVE_DIR) return resolve(process.env.SERVE_DIR);
  const live = resolve(WEB_DIR, 'dist-live');
  return existsSync(live) ? live : resolve(WEB_DIR, 'dist');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_meta': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

function cacheControl(filePath) {
  const ext = extname(filePath).toLowerCase();
  if (filePath.includes(`${sep}_astro${sep}`)) {
    return 'public, max-age=31536000, immutable';
  }
  if (ext === '.html' || ext === '.webmanifest' || ext === '.json') {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

function sendFile(res, filePath, statusCode, method) {
  const stat = statSync(filePath);
  const ext = extname(filePath).toLowerCase();
  res.writeHead(statusCode, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheControl(filePath),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

const server = createServer((req, res) => {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }

  const root = resolveServeRoot();
  if (!existsSync(root)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Build output not found. Run `npm run sync:build` first.\n');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad Request\n');
    return;
  }

  const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const candidate = resolve(root, `.${sep}${safePath}`);
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) {
    res.writeHead(403);
    res.end('Forbidden\n');
    return;
  }

  try {
    if (existsSync(candidate)) {
      const stat = statSync(candidate);
      if (stat.isFile()) {
        sendFile(res, candidate, 200, method);
        return;
      }
      if (stat.isDirectory()) {
        const indexFile = resolve(candidate, 'index.html');
        if (existsSync(indexFile)) {
          sendFile(res, indexFile, 200, method);
          return;
        }
      }
    }

    const htmlCandidate = `${candidate}.html`;
    if (existsSync(htmlCandidate) && statSync(htmlCandidate).isFile()) {
      sendFile(res, htmlCandidate, 200, method);
      return;
    }

    const notFound = resolve(root, '404.html');
    if (existsSync(notFound)) {
      sendFile(res, notFound, 404, method);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found\n');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Internal Server Error\n`);
    console.error(err);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[gadget-web] Serving ${resolveServeRoot()} on http://${HOST}:${PORT}`);
  console.log(`[gadget-web] Expose privately via Tailscale: tailscale serve --bg http://${HOST}:${PORT}`);
});
