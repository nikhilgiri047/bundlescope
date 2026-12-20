# bundlescope

> **Most bundle analyzers show you the size. BundleScope tells you what shrinks if you delete a module.**

Offline JavaScript bundle analyzer and removal-impact simulator for webpack stats and esbuild metafiles. Parse, compare, and optimize your bundles — all in one Node process, zero network.

**Who it's for:** front-end developers optimizing bundle size, engineers deciding whether a dependency is worth keeping, and teams comparing two builds to find growth sources.

<p align="center">
  <a href="https://github.com/nikhilgiri047/bundlescope/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/bundlescope/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/bundlescope/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/bundlescope?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2018%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+" />
  <img src="https://img.shields.io/badge/dependencies-zero-0ea5e9" alt="Zero dependencies" />
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="BundleScope dashboard: treemap of 18 modules, 481.6 KB total, duplicate waste detection, and removal impact preview" width="100%" />
</p>

### What you'll get

Run BundleScope on any webpack stats.json or esbuild metafile and receive:

- **Treemap visualization** of modules and packages sized by parsed size
- **Removal impact simulation** — pick a module and see the exclusive dependency cascade and bytes saved
- **Build diff** — match modules between two builds and rank growth and shrink
- **Duplicate detection** — find the same package shipped more than once
- **Budget check** — compare against a size limit with percentage used
- **Shannon entropy** of bundle composition for spread analysis
- **Interactive dashboard** with keyboard shortcuts and light/dark themes
- **CLI** for terminals and CI scripts

## Contents

- [Why BundleScope?](#why-bundlescope)
- [Key features](#key-features)
- [Quick start](#quick-start)
- [Example output](#example-output)
- [The removal-impact difference](#the-removal-impact-difference)
- [How it works](#how-it-works)
- [API](#api)
- [Dashboard](#dashboard)
- [Limitations](#limitations)
- [Documentation](#documentation)
- [FAQ](#faq)
- [Getting help](#getting-help)
- [Contributing](#contributing)
- [License](#license)
- [Roadmap](#roadmap)

## Why BundleScope?

Webpack-bundle-analyzer, source-map-explorer, and rollup-plugin-visualizer show or compare bundle sizes. BundleScope answers the next question: what shrinks if you delete this module? It computes the exclusive dependency cascade and bytes saved before you touch the code.

| | BundleScope | Typical alternative |
| --- | :---: | :---: |
| Shows what shrinks if a module is removed | Yes, cascade + bytes | No |
| Compares two builds by module growth | Yes | Partial |
| Finds duplicate packages | Yes | Sometimes |
| Runs offline with zero dependencies | Yes | Plugin install required |
| Shows the math (entropy, compression) | Yes | Size only |

## Key features

- Three input formats, one model: webpack stats.json, esbuild metafiles, and a generic JSON format
- Treemap of modules and packages sized by parsed size
- Build diff: match modules between two builds and rank growth and shrink
- Duplicate detection: find the same package shipped more than once
- Removal impact: pick a module and preview the exclusive dependency cascade and bytes saved
- Budget check: compare against a size limit
- Shannon entropy of bundle composition
- Offline UI with strict CSP, light and dark themes, and keyboard shortcuts
- CLI for terminals and scripts

## Quick start

**Requirements:** Node.js 18+. Zero runtime dependencies.

1. Install:

   ```bash
   npm install bundlescope
   ```

2. Start the dashboard:

   ```bash
   npm start
   ```

   A local server starts on port 8150 with a treemap of modules and packages.

3. Analyze a bundle from the CLI:

   ```bash
   npx bundlescope analyze stats.json
   npx bundlescope diff build-a.json build-b.json
   ```

## Example output

```
Total size: 481.6 KB
Modules: 18
Packages: 9
Entropy: 3.35 bits
Duplicate waste: 69.6 KB (1 duplicated package)

Treemap:
  recharts     94.1 KB  19.5%
  moment       70.4 KB  14.6%
  lodash       70.2 KB  14.6%
  lodash       69.6 KB  14.5%  (duplicate!)
  legacy-sdk   47.2 KB   9.8%
  ...
```

## The removal-impact difference

Most tools show you the total. BundleScope shows you the delta.

Pick any module in the treemap. BundleScope computes:
- **Exclusive dependencies** — modules that only this module pulls in
- **Bytes saved** — the exact size reduction if you remove it
- **Cascade** — the full chain of modules that would be removed

This is the difference between "your bundle is 481 KB" and "removing moment saves 70.4 KB."

## How it works

The analysis is deterministic and explainable. Core building blocks:

- Dependency graph reachability for exclusive cascade
- Shannon entropy of bundle composition
- Compression-aware size prediction
- Module matching by name and path for build diff

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## API

```js
import { parseInput, removalImpact, diffSnapshots, budgetStatus } from 'bundlescope';

const snapshot = parseInput(statsJson);
const impact = removalImpact(snapshot, 'moment');
console.log(impact.bytesSaved, impact.exclusiveModules);

const diff = diffSnapshots(baseSnapshot, currentSnapshot);
console.log(diff.growth, diff.shrink);

const budget = budgetStatus(snapshot, 400 * 1024);
console.log(budget.over, budget.percentUsed);
```

## Dashboard

The local dashboard (`ui/dashboard.html`) shows the treemap, metrics, removal impact, and build diff. It supports light and dark themes and keyboard shortcuts (Ctrl+Enter, D, R, T). It runs fully offline: no CDNs, no network calls.

## Limitations

- Input must be webpack stats.json, esbuild metafile, or the generic JSON format.
- Removal impact assumes the module is fully removable (no dynamic imports or runtime requires).
- Build diff matches modules by name; renamed modules may not match.
- The dashboard shows sample data; load your own bundle to see real numbers.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (API.md, ARCHITECTURE.md, BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## FAQ

**Does it run in a browser?** The dashboard is plain HTML/CSS/JS and works offline. The analyzer runs on Node.js.

**Can I use it in CI?** Yes. Use the CLI (`bundlescope analyze`, `bundlescope diff`) and check exit codes.

**Does it send data anywhere?** No. All analysis runs on your machine.

**Why not just use webpack-bundle-analyzer?** BundleScope answers a different question: what shrinks if you remove a module? webpack-bundle-analyzer shows what is big; BundleScope shows what you can delete.

## Getting help

- Open an [issue](https://github.com/nikhilgiri047/bundlescope/issues) for bugs or feature requests.
- Start a [discussion](https://github.com/nikhilgiri047/bundlescope/discussions) for questions.
- See [SECURITY.md](SECURITY.md) to report a vulnerability privately.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

```bash
npm install
npm test
```

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/bundlescope). See [LICENSE](LICENSE). This project is free to use, modify, and distribute.

## Roadmap

- [ ] Source map support for precise line-level attribution
- [ ] GitHub Action for CI bundle size checks
- [ ] VS Code extension with inline size hints
- [ ] More input formats (Rollup, Vite, Parcel)

## Star this repo

If BundleScope helps you shrink your bundle, please star the repo. It helps others discover the project.

## Star history

<p align="center">
  <a href="https://star-history.com/#nikhilgiri047/bundlescope&Date"><img src="https://api.star-history.com/svg?repos=nikhilgiri047/bundlescope&type=Date" alt="Star history chart" width="600" /></a>
</p>
