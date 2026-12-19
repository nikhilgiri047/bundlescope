# Architecture

```
ui/dashboard.html (single file, inline CSS/JS, strict CSP)
        |
        v
node:http server (src/server.js)
  - GET  /api/health, /api/demo?format=webpack|esbuild|next
  - POST /api/analyze, /api/diff, /api/removal, /api/budget
  - serves ui/ with a strict Content-Security-Policy
        |
        v
engine.js (pure functions)
  - normalizeSnapshot: webpack stats / esbuild metafile / generic
  - aggregatePackages, findDuplicates
  - diffSnapshots
  - removalImpact (reachability from entries after removal)
  - squarify treemap layout
  - budgetStatus
        |
        v
src/cli.js  (analyze, diff, removal, budget, demo, serve)
src/advanced.js (entropy, dependency graph, tree-shaking report helpers)
src/demo.js (deterministic demo snapshots)
```

No dependencies. All parsing and analysis run in-process. Snapshots are never persisted.
The UI calls the same API the CLI uses, so results in the browser and the terminal match.
