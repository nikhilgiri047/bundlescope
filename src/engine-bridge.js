// Single import point for the engine and demo data.
export {
  parseInput, entropyOf, normalizeSnapshot, aggregatePackages, findDuplicates,
  diffSnapshots, resolveTarget, removalImpact, budgetStatus, squarify, formatBytes,
} from './engine.js';
export { demoStats, nextStats, demoEsbuild } from './demo.js';
