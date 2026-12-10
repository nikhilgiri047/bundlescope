# Architecture

```
static (HTML/CSS/JS, strict CSP)
        |
        v
node:http server (src/server.js)
        |
        v
engine.js
  - normalizeSnapshot: webpack stats / esbuild metafile / generic
  - aggregatePackages, findDuplicates
  - diffSnapshots
  - removalImpact (exclusive dependency closure)
  - squarify treemap layout
  - budgetStatus
```

No dependencies. All parsing and analysis run in-process. Snapshots are never persisted.