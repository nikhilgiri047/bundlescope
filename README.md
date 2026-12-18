# BundleScope

Offline JavaScript bundle analyzer and removal-impact simulator. Built for front-end developers who need to understand what's in their bundles and what shrinks if they delete a module.

![BundleScope dashboard](docs/screenshots/overview.png)

## Quick start

```bash
npm test           # 14 tests, node --test
npm run lint       # syntax check
npm start          # http://127.0.0.1:8150
```

Expected: a local server starts on port 8150 showing a treemap of modules and packages.

## Why it exists

Webpack-bundle-analyzer, source-map-explorer, and rollup-plugin-visualizer visualize or compare bundle sizes. BundleScope estimates what shrinks if you delete a module — showing the exclusive dependency cascade and bytes saved.

## Who it's for

- Front-end developers optimizing bundle size
- Engineers evaluating whether a dependency is worth keeping
- Teams comparing two builds to find growth sources
- Anyone who wants to answer "what breaks if I remove this?" before deleting code

## Key features

- Three input formats, one model: webpack `stats.json`, esbuild metafiles, and a documented generic JSON format
- Treemap of modules and packages, sized by parsed size
- Build diff: match modules between two builds and rank growth and shrink
- Duplicate detection: find the same package shipped more than once
- Removal impact: pick a module and preview the exclusive dependency cascade and bytes saved
- Offline UI: strict CSP, no CDN, light and dark themes, keyboard shortcuts, 360px layout
- CLI: run the same analysis from a terminal or a script

## Badges

![tests](https://img.shields.io/badge/tests-14%20passing-brightgreen)
![runtime deps](https://img.shields.io/badge/runtime%20deps-0-blue)
![network](https://img.shields.io/badge/network-offline-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

## Documentation

- `docs/` — API reference, architecture, benchmarks

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).


## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nikhilgiri047/bundlescope&type=Date)](https://star-history.com/#nikhilgiri047/bundlescope&Date)

## License

MIT