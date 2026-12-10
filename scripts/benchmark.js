import { normalizeSnapshot, squarify } from '../src/engine.js';
import { demoStats } from '../src/demo.js';

const N = 1000;
const t0 = performance.now();
for (let i = 0; i < N; i++) {
  const snap = normalizeSnapshot(demoStats);
  squarify(snap.modules.map(m => ({ value: m.size, module: m })), 900, 520);
}
const ms = performance.now() - t0;
console.log(JSON.stringify({ iterations: N, totalMs: ms, perSnapshotMs: ms / N, modules: demoStats.modules.length }, null, 2));