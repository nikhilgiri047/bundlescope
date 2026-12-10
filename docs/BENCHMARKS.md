# Benchmarks

Machine: Windows 11, Node.js v22.23.2, AMD/Intel-class CPU (local dev machine).

Command: `node scripts/benchmark.js`

Result: 1000 analyses of the 17-module demo snapshot, including package aggregation,
duplicate detection, and 900x520 treemap layout: **65.997 ms total**, **0.066 ms per
snapshot**. No network, no dependencies.