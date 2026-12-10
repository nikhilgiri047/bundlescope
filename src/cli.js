#!/usr/bin/env node
import { start } from './server.js';
const args = process.argv.slice(2);
const cmd = args[0] || 'serve';
if (cmd === 'serve') {
  const port = parseInt(args.find((a, i) => args[i - 1] === '--port') || '8150', 10);
  const host = args.find((a, i) => args[i - 1] === '--host') || '127.0.0.1';
  start(port, host);
} else {
  console.log('BundleScope CLI');
  console.log('  bundlescope serve [--port 8150] [--host 127.0.0.1]');
}