import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSnapshot, aggregatePackages, findDuplicates, diffSnapshots, removalImpact, squarify, budgetStatus } from '../src/engine.js';

test('normalize webpack stats', () => {
  const snap = normalizeSnapshot({
    modules: [
      { name: 'src/app.js', size: 1000, reasons: [] },
      { name: 'node_modules/foo/index.js', size: 2000, reasons: [{ module: 'src/app.js' }] }
    ],
    chunks: [{ name: 'main', size: 3000, modules: ['src/app.js'], initial: true }],
    assets: [{ name: 'main.js', size: 3000 }],
    entrypoints: { main: {} }
  });
  assert.equal(snap.format, 'webpack-stats');
  assert.equal(snap.totals.modules, 2);
  const foo = snap.modules.find(m => m.path.includes('foo'));
  assert.ok(foo.importers.includes('src/app.js'));
  const app = snap.modules.find(m => m.path === 'src/app.js');
  assert.ok(app.imports.includes('node_modules/foo/index.js'));
});

test('normalize esbuild metafile', () => {
  const snap = normalizeSnapshot({
    inputs: {
      'src/index.ts': { bytes: 100, imports: [{ path: 'src/lib.ts' }] },
      'src/lib.ts': { bytes: 200, imports: [] }
    },
    outputs: {
      'dist/app.js': { bytes: 300, inputs: { 'src/index.ts': { bytesInOutput: 100 }, 'src/lib.ts': { bytesInOutput: 200 } }, entryPoint: 'src/index.ts' }
    }
  });
  assert.equal(snap.format, 'esbuild-metafile');
  assert.equal(snap.modules.length, 2);
  assert.equal(snap.totals.size, 300);
});

test('normalize generic line format', () => {
  const snap = normalizeSnapshot('a.js 10\nb.js 20');
  assert.equal(snap.totals.modules, 2);
  assert.equal(snap.totals.size, 30);
});

test('packages and duplicates', () => {
  const snap = normalizeSnapshot({
    modules: [
      { path: 'node_modules/lodash/a.js', size: 10 },
      { path: 'node_modules/lodash/b.js', size: 20 },
      { path: 'src/app.js', size: 5 }
    ]
  });
  const pkgs = aggregatePackages(snap.modules);
  const lodash = pkgs.find(p => p.name === 'lodash');
  assert.ok(lodash);
  assert.equal(lodash.moduleCount, 2);
  assert.ok(findDuplicates(snap.packages).some(d => d.name === 'lodash'));
});

test('diff snapshots', () => {
  const base = normalizeSnapshot({ modules: [{ path: 'a.js', size: 10 }, { path: 'b.js', size: 5 }] });
  const cur = normalizeSnapshot({ modules: [{ path: 'a.js', size: 12 }, { path: 'c.js', size: 7 }] });
  const d = diffSnapshots(base, cur);
  assert.equal(d.summary.addedCount, 1);
  assert.equal(d.summary.removedCount, 1);
  assert.equal(d.summary.changedCount, 1);
  assert.equal(d.totalDelta, 4);
});

test('removal impact', () => {
  const snap = normalizeSnapshot({
    modules: [
      { path: 'app.js', size: 10, imports: ['lib.js'] },
      { path: 'lib.js', size: 5, imports: ['util.js'], importers: ['app.js'] },
      { path: 'util.js', size: 2, imports: [], importers: ['lib.js'] },
      { path: 'shared.js', size: 3, imports: [], importers: ['app.js'] }
    ]
  });
  const r = removalImpact(snap, 'app.js');
  assert.equal(r.removedCount, 4);
  assert.equal(r.savedBytes, 20);
  const r2 = removalImpact(snap, 'lib.js');
  assert.equal(r2.removedCount, 2);
  assert.equal(r2.savedBytes, 7);
});

test('squarify', () => {
  const rects = squarify([{ value: 50 }, { value: 30 }, { value: 20 }], 100, 100);
  assert.equal(rects.length, 3);
  const area = rects.reduce((a, r) => a + r.w * r.h, 0);
  assert.ok(Math.abs(area - 10000) < 1);
});

test('budget status', () => {
  const snap = normalizeSnapshot({ modules: [{ path: 'a.js', size: 100 }] });
  const b = budgetStatus(snap, 80);
  assert.equal(b.ok, false);
  assert.equal(b.overBy, 20);
});