import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeSnapshot, diffSnapshots, removalImpact, budgetStatus } from './engine.js';
import { demoStats, demoEsbuild } from './demo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC = path.resolve(__dirname, '..', 'static');

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function readBody(req, max = 20_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > max) { reject(new Error('request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { resolve({ text: raw }); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  const filePath = path.join(STATIC, url);
  if (!filePath.startsWith(STATIC)) { send(res, 403, 'forbidden', 'text/plain'); return; }
  fs.readFile(filePath, (err, buf) => {
    if (err) { send(res, 404, 'not found', 'text/plain'); return; }
    const ext = path.extname(filePath).toLowerCase();
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP });
    res.end(buf);
  });
}

function parseInput(body) {
  if (body && body.stats != null) return body.stats;
  if (body && body.snapshot != null) return body.snapshot;
  if (body && body.text != null) return body.text;
  if (body && body.base != null && body.current != null) return null;
  return body;
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    const method = req.method;
    try {
      if (url === '/favicon.ico') { res.writeHead(204, { 'Content-Security-Policy': CSP }); res.end(); return; }
      if (url === '/api/health' && method === 'GET') return send(res, 200, { status: 'ok', version: '1.0.0' });
      if (url === '/api/demo' && method === 'GET') {
        const format = new URL(req.url, 'http://x').searchParams.get('format') || 'webpack';
        const stats = format === 'esbuild' ? demoEsbuild : demoStats;
        return send(res, 200, { format, stats });
      }
      if (url === '/api/analyze' && method === 'POST') {
        const b = await readBody(req);
        const snap = normalizeSnapshot(parseInput(b));
        return send(res, 200, snap);
      }
      if (url === '/api/diff' && method === 'POST') {
        const b = await readBody(req);
        const base = normalizeSnapshot(b.baseStats != null ? b.baseStats : (b.baseText != null ? b.baseText : b.base));
        const cur = normalizeSnapshot(b.currentStats != null ? b.currentStats : (b.currentText != null ? b.currentText : b.current));
        return send(res, 200, diffSnapshots(base, cur));
      }
      if (url === '/api/removal' && method === 'POST') {
        const b = await readBody(req);
        const snap = normalizeSnapshot(b.stats != null ? b.stats : (b.text != null ? b.text : b));
        return send(res, 200, removalImpact(snap, b.target));
      }
      if (url === '/api/budget' && method === 'POST') {
        const b = await readBody(req);
        const snap = normalizeSnapshot(b.stats != null ? b.stats : (b.text != null ? b.text : b));
        return send(res, 200, budgetStatus(snap, b.budget));
      }
      return serveStatic(req, res);
    } catch (e) {
      return send(res, 500, { error: e.message });
    }
  });
}

export function start(port = 8150, host = '127.0.0.1') {
  const server = createServer();
  server.listen(port, host, () => console.log(`BundleScope listening on http://${host}:${port}`));
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = parseInt(process.env.PORT || '', 10) || 8150;
  start(port);
}