// BundleScope HTTP server: zero dependencies, strict CSP, local only.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeSnapshot, diffSnapshots, removalImpact, budgetStatus, demoStats, demoEsbuild, nextStats,
} from './engine-bridge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.resolve(__dirname, '..', 'ui');
const VERSION = '1.0.0';
const MAX_BODY = 10 * 1024 * 1024;

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('Request body is too large (limit 10 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text.trim()) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch (error) {
        reject(new Error('Request body is not valid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

function pickInput(body, prefix = '') {
  const statsKey = prefix ? prefix + 'Stats' : 'stats';
  const textKey = prefix ? prefix + 'Text' : 'text';
  if (body[statsKey] !== undefined) return body[statsKey];
  if (body[textKey] !== undefined) return body[textKey];
  if (!prefix && body.stats === undefined && body.text === undefined) return body;
  throw new Error(`Provide "${textKey}" or "${statsKey}".`);
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const route = url.pathname;

    if (req.method === 'GET' && route === '/api/health') {
      return sendJson(res, 200, { status: 'ok', version: VERSION });
    }
    if (req.method === 'GET' && route === '/api/demo') {
      const requested = url.searchParams.get('format');
      const format = requested === 'esbuild' || requested === 'next' ? requested : 'webpack';
      const stats = format === 'esbuild' ? demoEsbuild : format === 'next' ? nextStats : demoStats;
      return sendJson(res, 200, { format: format === 'next' ? 'webpack' : format, stats });
    }
    if (req.method === 'POST' && route === '/api/analyze') {
      try {
        const body = await readBody(req);
        return sendJson(res, 200, normalizeSnapshot(pickInput(body)));
      } catch (error) {
        return sendJson(res, 400, { error: error.message });
      }
    }
    if (req.method === 'POST' && route === '/api/diff') {
      try {
        const body = await readBody(req);
        const base = normalizeSnapshot(pickInput(body, 'base'));
        const current = normalizeSnapshot(pickInput(body, 'current'));
        return sendJson(res, 200, diffSnapshots(base, current));
      } catch (error) {
        return sendJson(res, 400, { error: error.message });
      }
    }
    if (req.method === 'POST' && route === '/api/removal') {
      try {
        const body = await readBody(req);
        return sendJson(res, 200, removalImpact(normalizeSnapshot(pickInput(body)), body.target));
      } catch (error) {
        return sendJson(res, 400, { error: error.message });
      }
    }
    if (req.method === 'POST' && route === '/api/budget') {
      try {
        const body = await readBody(req);
        return sendJson(res, 200, budgetStatus(normalizeSnapshot(pickInput(body)), body.budget));
      } catch (error) {
        return sendJson(res, 400, { error: error.message });
      }
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'Method not allowed.' });
    }

    const relative = route === '/' ? 'dashboard.html' : decodeURIComponent(route).replace(/^\/+/, '');
    const target = path.resolve(UI_DIR, relative);
    if (!target.startsWith(UI_DIR + path.sep) && target !== UI_DIR) {
      return sendJson(res, 403, { error: 'Forbidden.' });
    }
    try {
      const file = await readFile(target);
      const headers = {
        'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream',
        'Content-Length': file.length,
        'Content-Security-Policy': CSP,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': 'no-cache',
      };
      res.writeHead(200, headers);
      return res.end(req.method === 'HEAD' ? undefined : file);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
  });
}

export function startServer(port = Number(process.env.BUNDLESCOPE_PORT || process.env.PORT) || 8150, host = '127.0.0.1') {
  const server = createServer();
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      resolve({ server, port: address.port, url: `http://${host}:${address.port}` });
    });
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const portFlag = process.argv.indexOf('--port');
  const port = portFlag > -1 ? Number(process.argv[portFlag + 1]) : undefined;
  startServer(port).then(({ url }) => {
    console.log(`BundleScope v${VERSION} listening on ${url}`);
    console.log('Zero runtime dependencies. All analysis runs in this process.');
  }).catch((error) => {
    console.error('Failed to start:', error.message);
    process.exit(1);
  });
}
