#!/usr/bin/env node
// BundleScope CLI: analyze, diff, removal, budget, demo, serve. Zero dependencies.
import { readFileSync } from 'node:fs';
import {
  normalizeSnapshot, diffSnapshots, removalImpact, budgetStatus, formatBytes,
  demoStats, demoEsbuild, nextStats,
} from './engine-bridge.js';

const HELP = `BundleScope — offline JavaScript bundle analyzer

Usage:
  bundlescope analyze [file] [--json]        Analyze webpack stats, esbuild metafile, or generic JSON
  bundlescope diff <base> <current> [--json] Compare two builds and rank module growth
  bundlescope removal <target> [--file f]    Preview the exclusive dependency cascade for a module or package
  bundlescope budget <bytes> [--file f]      Check bundle size against a byte budget
  bundlescope demo [--format esbuild]        Print a demo snapshot
  bundlescope serve [--port 8150]            Start the local dashboard and API

With no file, analyze, removal, and budget use the built-in demo snapshot.`;

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  const takesValue = new Set(['--port', '--file', '--format']);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      if (takesValue.has(arg)) {
        flags[key] = argv[i + 1];
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function loadSnapshot(file) {
  if (!file || file === '-') {
    if (file === '-') return readFileSync(0, 'utf8');
    return demoStats;
  }
  return readFileSync(file, 'utf8');
}

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}

function printAnalyze(snapshot) {
  console.log(`BundleScope report  (${snapshot.format} snapshot)`);
  console.log(`Total: ${formatBytes(snapshot.total)} across ${snapshot.moduleCount} modules, entropy ${snapshot.entropy} bits`);
  console.log('');
  console.log('Top modules:');
  console.log('  ' + pad('SIZE', 10) + pad('SHARE', 8) + 'MODULE');
  for (const m of snapshot.modules.slice(0, 12)) {
    const share = snapshot.total ? ((m.size / snapshot.total) * 100).toFixed(1) + '%' : '0%';
    console.log('  ' + pad(formatBytes(m.size), 10) + pad(share, 8) + m.name);
  }
  console.log('');
  console.log('Packages:');
  for (const p of snapshot.packages.slice(0, 8)) {
    console.log('  ' + pad(formatBytes(p.size), 10) + pad(p.share.toFixed(1) + '%', 8) + p.pkg + ` (${p.moduleCount} modules)`);
  }
  if (snapshot.duplicates.length) {
    console.log('');
    console.log('Duplicate packages:');
    for (const d of snapshot.duplicates) {
      console.log(`  ${d.pkg}: ${d.copies.length} copies, ${formatBytes(d.wasted)} wasted`);
      for (const c of d.copies) console.log(`    ${pad(formatBytes(c.size), 10)} ${c.root}`);
    }
  }
}

function printDiff(result) {
  console.log(`Bundle diff: ${formatBytes(result.totalBefore)} -> ${formatBytes(result.totalAfter)} (${result.delta >= 0 ? '+' : ''}${formatBytes(result.delta)})`);
  console.log(`Added: ${result.added.length} modules (${formatBytes(result.addedBytes)}), removed: ${result.removed.length} modules (${formatBytes(result.removedBytes)})`);
  console.log('');
  console.log('  ' + pad('DELTA', 12) + pad('STATUS', 10) + 'MODULE');
  for (const row of result.rows.slice(0, 15)) {
    const delta = (row.delta >= 0 ? '+' : '-') + formatBytes(Math.abs(row.delta));
    console.log('  ' + pad(delta, 12) + pad(row.status, 10) + row.name);
  }
}

function printRemoval(result) {
  console.log(`Removal impact for ${result.target}${result.kind === 'package' ? ' (package)' : ''}`);
  console.log(`Bytes saved: ${formatBytes(result.bytesSaved)} (${result.percentOfBundle}% of bundle), ${result.removedCount} modules removed`);
  console.log('');
  for (const m of result.removed) {
    console.log('  ' + pad(formatBytes(m.size), 10) + pad(m.reason, 26) + m.name);
  }
}

function printBudget(result) {
  const statusLabel = result.status.toUpperCase();
  console.log(`Budget: ${formatBytes(result.budget)}  Used: ${formatBytes(result.total)} (${result.percentUsed}%)  Status: ${statusLabel}`);
  if (result.status === 'over') console.log(`Over budget by ${formatBytes(result.overBy)}`);
  else console.log(`Headroom: ${formatBytes(result.headroom)}`);
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const command = positional[0] || 'help';
  const args = positional.slice(1);

  if (command === 'help' || flags.help || command === '--help') {
    console.log(HELP);
    return;
  }
  if (command === 'demo') {
    console.log(JSON.stringify(flags.format === 'esbuild' ? demoEsbuild : demoStats, null, 2));
    return;
  }
  if (command === 'analyze') {
    const snapshot = normalizeSnapshot(loadSnapshot(args[0]));
    if (flags.json) console.log(JSON.stringify(snapshot, null, 2));
    else printAnalyze(snapshot);
    return;
  }
  if (command === 'diff') {
    const base = normalizeSnapshot(args[0] ? loadSnapshot(args[0]) : demoStats);
    const current = normalizeSnapshot(args[1] ? loadSnapshot(args[1]) : nextStats);
    const result = diffSnapshots(base, current);
    if (flags.json) console.log(JSON.stringify(result, null, 2));
    else printDiff(result);
    return;
  }
  if (command === 'removal') {
    const target = args[0];
    if (!target) throw new Error('Usage: bundlescope removal <target> [--file stats.json]');
    const snapshot = normalizeSnapshot(loadSnapshot(flags.file || args[1]));
    const result = removalImpact(snapshot, target);
    if (flags.json) console.log(JSON.stringify(result, null, 2));
    else printRemoval(result);
    return;
  }
  if (command === 'budget') {
    const budget = Number(args[0]);
    const snapshot = normalizeSnapshot(loadSnapshot(flags.file || args[1]));
    const result = budgetStatus(snapshot, budget);
    if (flags.json) console.log(JSON.stringify(result, null, 2));
    else printBudget(result);
    return;
  }
  if (command === 'serve') {
    const { startServer } = await import('./server.js');
    const port = flags.port !== undefined ? Number(flags.port) : undefined;
    const { url } = await startServer(port);
    console.log(`BundleScope v1.0.0 listening on ${url}`);
    return;
  }
  console.error(`Unknown command: ${command}\n`);
  console.log(HELP);
  process.exitCode = 1;
}

main().catch((error) => {
  console.error('Error: ' + error.message);
  process.exitCode = 1;
});
