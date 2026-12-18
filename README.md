# BundleScope

Offline JavaScript bundle analyzer and removal-impact simulator.

![tests](https://img.shields.io/badge/tests-14%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

One Node process. Zero npm dependencies. Zero network calls.

## What it does

Parse webpack stats, esbuild metafiles, or a documented generic format. Explore a treemap, diff two builds, find duplicate packages, and estimate what shrinks if you delete a module.

## Visual proof

![BundleScope dashboard](docs/screenshots/overview.png)

## Quick start

```bash
npm test           # 14 tests, node --test
npm run lint       # syntax check
npm start          # http://127.0.0.1:8150
```

## Key features

- Three input formats, one model: webpack `stats.json`, esbuild metafiles, and a documented generic JSON format
- Treemap of modules and packages, sized by parsed size
- Build diff: match modules between two builds and rank growth and shrink
- Duplicate detection: find the same package shipped more than once
- Removal impact: pick a module and preview the exclusive dependency cascade and bytes saved
- Offline UI: strict CSP, no CDN, light and dark themes, keyboard shortcuts, 360px layout
- CLI: run the same analysis from a terminal or a script

## Why it matters

## Contributing
See CONTRIBUTING.md.

Existing analyzers — webpack-bundle-analyzer, source-map-explorer, rollup-plugin-visualizer — visualize or compare bundle sizes, but do not estimate this removal cascade interactively.

## License

MIT
