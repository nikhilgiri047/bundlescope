import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServer } from '../src/server.js';

let server, port;
test.before(async () => {
  server = createServer();
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => { port = server.address().port; resolve(); });
  });
});
test.after(() => { server.close(); });

function req(path, opts = {}) {
  return new Promise((resolve, reject) => {
    const data = opts.body ? JSON.stringify(opts.body) : '';
    const r = http.request({ hostname: '127.0.0.1', port, path, method: opts.method || 'GET', headers: { 'Content-Type': 'application/json' } }, (res) => {
      let buf = '';
      res.on('data', c => buf += c);
      res.on('end', () => {
        let json = {};
        try { json = JSON.parse(buf); } catch {}
        resolve({ status: res.statusCode, body: json });
      });
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

test('health', async () => {
  const r = await req('/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'ok');
});

test('demo', async () => {
  const r = await req('/api/demo?format=webpack');
  assert.equal(r.status, 200);
  assert.ok(r.body.stats.modules.length > 0);
});

test('analyze', async () => {
  const r = await req('/api/analyze', { method: 'POST', body: { text: JSON.stringify({ modules: [{ path: 'a.js', size: 10 }] }) } });
  assert.equal(r.status, 200);
  assert.equal(r.body.totals.modules, 1);
});

test('removal', async () => {
  const stats = { modules: [{ path: 'a.js', size: 10, imports: ['b.js'] }, { path: 'b.js', size: 5, imports: [], importers: ['a.js'] }] };
  const r = await req('/api/removal', { method: 'POST', body: { stats, target: 'a.js' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.removedCount, 2);
});

test('budget', async () => {
  const stats = { modules: [{ path: 'a.js', size: 100 }] };
  const r = await req('/api/budget', { method: 'POST', body: { stats, budget: 80 } });
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, false);
});

test('diff', async () => {
  const base = { modules: [{ path: 'a.js', size: 10 }] };
  const cur = { modules: [{ path: 'a.js', size: 12 }] };
  const r = await req('/api/diff', { method: 'POST', body: { baseStats: base, currentStats: cur } });
  assert.equal(r.status, 200);
  assert.equal(r.body.summary.changedCount, 1);
});