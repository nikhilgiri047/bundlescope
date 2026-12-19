import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseInput, normalizeSnapshot, aggregatePackages, findDuplicates,
  diffSnapshots, removalImpact, budgetStatus, squarify, entropyOf, formatBytes,
  demoStats, nextStats, demoEsbuild,
} from '../src/engine-bridge.js';

test('parseInput rejects broken JSON with a clear message', () => {
  assert.throws(() => parseInput('{oops'), /Invalid JSON/);
  assert.deepEqual(parseInput('[{"name":"./a.js","size":10}]').modules.length, 1);
});

test('normalizeSnapshot reads webpack stats and builds edges', () => {
  const snap = normalizeSnapshot(demoStats);
  assert.equal(snap.format, 'webpack');
  assert.equal(snap.moduleCount, demoStats.modules.length);
  assert.ok(snap.total > 400000);
  const app = snap.modules.find((m) => m.name === './src/app.js');
  assert.deepEqual(app.dependencies.sort(), ['./node_modules/axios/dist/axios.js', './src/router.js']);
  assert.deepEqual(app.importedBy, ['./src/index.js']);
});

test('normalizeSnapshot reads esbuild metafiles', () => {
  const snap = normalizeSnapshot(demoEsbuild);
  assert.equal(snap.format, 'esbuild');
  assert.equal(snap.modules.find((m) => m.name === 'node_modules/lodash/lodash.js').size, 71260);
  assert.equal(snap.modules.find((m) => m.name === 'src/index.js').pkg, '(app)');
});

test('normalizeSnapshot reads generic module lists and rejects unknown shapes', () => {
  const snap = normalizeSnapshot({ modules: [
    { name: 'src/main.js', size: 100, dependencies: ['src/util.js'] },
    { name: 'src/util.js', size: 50 },
  ] });
  assert.equal(snap.format, 'generic');
  assert.deepEqual(snap.modules.find((m) => m.name === 'src/main.js').dependencies, ['src/util.js']);
  assert.throws(() => normalizeSnapshot({ hello: 'world' }), /Unrecognized snapshot/);
});

test('aggregatePackages ranks packages by size and share', () => {
  const snap = normalizeSnapshot(demoStats);
  const top = snap.packages[0];
  assert.ok(['recharts', 'moment', 'legacy-sdk', 'lodash'].includes(top.pkg));
  assert.equal(top.share > 0, true);
  assert.equal(snap.packages.reduce((sum, p) => sum + p.moduleCount, 0), snap.moduleCount);
  assert.equal(aggregatePackages(snap).length, snap.packages.length);
});

test('findDuplicates finds the nested lodash copy', () => {
  const snap = normalizeSnapshot(demoStats);
  assert.equal(snap.duplicates.length, 1);
  const dup = snap.duplicates[0];
  assert.equal(dup.pkg, 'lodash');
  assert.equal(dup.copies.length, 2);
  assert.equal(dup.wasted, Math.min(...dup.copies.map((c) => c.size)));
  assert.equal(findDuplicates(snap).length, 1);
});

test('diffSnapshots ranks added, removed, and grown modules', () => {
  const diff = diffSnapshots(normalizeSnapshot(demoStats), normalizeSnapshot(nextStats));
  assert.ok(diff.delta !== 0);
  assert.equal(diff.added.some((r) => r.name.includes('fetch-retry')), true);
  assert.equal(diff.removed.some((r) => r.name.includes('legacy-sdk')), true);
  assert.equal(diff.grew.some((r) => r.name === './src/pages/reports.js'), true);
  for (const row of diff.rows) assert.equal(row.after - row.before, row.delta);
  const sorted = [...diff.rows].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  assert.equal(diff.rows[0].name, sorted[0].name);
});

test('removalImpact cascades to modules that become unreachable', () => {
  const snap = normalizeSnapshot(demoStats);
  const result = removalImpact(snap, 'legacy-sdk');
  const names = result.removed.map((m) => m.name);
  assert.ok(names.includes('./node_modules/legacy-sdk/dist/index.js'));
  assert.ok(names.includes('./node_modules/legacy-sdk/node_modules/lodash/lodash.js'));
  assert.equal(result.removed.some((m) => m.reason === 'unreachable from entry'), true);
  assert.equal(result.bytesSaved, result.removed.reduce((sum, m) => sum + m.size, 0));
  assert.equal(result.remainingBytes, snap.total - result.bytesSaved);
  assert.equal(result.remainingModules, snap.moduleCount - result.removedCount);
});

test('removalImpact keeps settings page when only one of its dependencies is removed', () => {
  const snap = normalizeSnapshot(demoStats);
  const single = removalImpact(snap, './node_modules/moment/moment.js');
  assert.equal(single.selected.length, 1);
  assert.equal(single.removed.some((m) => m.name === './src/pages/dashboard.js'), false);
  assert.throws(() => removalImpact(snap, 'does-not-exist'), /No module or package matches/);
  assert.throws(() => removalImpact(snap, 'src/'), /matches/);
});

test('budgetStatus reports ok, warning, and over', () => {
  const snap = normalizeSnapshot(demoStats);
  const ok = budgetStatus(snap, snap.total * 2);
  assert.equal(ok.status, 'ok');
  assert.equal(ok.percentUsed, 50);
  const warning = budgetStatus(snap, Math.round(snap.total / 0.9));
  assert.equal(warning.status, 'warning');
  const over = budgetStatus(snap, Math.round(snap.total / 2));
  assert.equal(over.status, 'over');
  assert.equal(over.overBy > 0, true);
  assert.throws(() => budgetStatus(snap, 0), /Budget/);
});

test('squarify covers the area with sorted input', () => {
  const items = [{ name: 'a', size: 50 }, { name: 'b', size: 30 }, { name: 'c', size: 20 }];
  const layout = squarify(items, 0, 0, 100, 50);
  assert.equal(layout.length, 3);
  const area = layout.reduce((sum, r) => sum + r.w * r.h, 0);
  assert.ok(Math.abs(area - 5000) < 1e-6);
  for (const r of layout) {
    assert.ok(r.x >= -1e-9 && r.y >= -1e-9 && r.x + r.w <= 100 + 1e-6 && r.y + r.h <= 50 + 1e-6);
  }
  assert.deepEqual(squarify([], 0, 0, 10, 10), []);
});

test('entropyOf and formatBytes give stable output', () => {
  assert.equal(entropyOf([1, 1]), 1);
  assert.equal(entropyOf([10, 0]), 0);
  assert.equal(entropyOf([]), 0);
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});
