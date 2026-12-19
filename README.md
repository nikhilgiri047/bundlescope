<div align="center">
  <img src="docs/banner.svg" alt="BundleScope banner" width="100%" />
</div>

<p align="center">
  <a href="https://github.com/nikhilgiri047/bundlescope/actions/workflows/ci.yml"><img src="https://github.com/nikhilgiri047/bundlescope/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="https://github.com/nikhilgiri047/bundlescope/releases"><img src="https://img.shields.io/github/v/release/nikhilgiri047/bundlescope?color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-22c55e.svg" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/runtime-Node.js%2018%2B-339933?logo=node.js&logoColor=white" alt="Node.js 18+" />
  <a href="https://github.com/nikhilgiri047/bundlescope/stargazers"><img src="https://img.shields.io/github/stars/nikhilgiri047/bundlescope?style=social" alt="GitHub stars" /></a>
</p>

<h3 align="center">See what is in your JavaScript bundle — and what shrinks if you delete a module.</h3>

<p align="center">Offline JavaScript bundle analyzer and removal-impact simulator for webpack stats and esbuild metafiles.</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> &middot;
  <a href="#key-features"><strong>Features</strong></a> &middot;
  <a href="#how-it-works"><strong>How it works</strong></a> &middot;
  <a href="https://github.com/nikhilgiri047/bundlescope/discussions"><strong>Discussions</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="BundleScope dashboard" width="100%" />
</p>

## Why BundleScope?

Webpack-bundle-analyzer, source-map-explorer, and rollup-plugin-visualizer show or compare bundle sizes. BundleScope answers the next question: what shrinks if you delete this module? It computes the exclusive dependency cascade and bytes saved before you touch the code.

| | BundleScope | Typical alternative |
| --- | :---: | :---: |
| Shows what shrinks if a module is removed | Yes, cascade + bytes | No |
| Compares two builds by module growth | Yes | Partial |
| Runs offline with zero dependencies | Yes | Plugin install required |

## Who it's for

- Front-end developers optimizing bundle size
- Engineers deciding whether a dependency is worth keeping
- Teams comparing two builds to find growth sources

## Key features

- Three input formats, one model: webpack stats.json, esbuild metafiles, and a generic JSON format
- Treemap of modules and packages sized by parsed size
- Build diff: match modules between two builds and rank growth and shrink
- Duplicate detection: find the same package shipped more than once
- Removal impact: pick a module and preview the exclusive dependency cascade and bytes saved
- Offline UI with strict CSP, light and dark themes, and keyboard shortcuts
- CLI for terminals and scripts

## Quick start

**Requirements:** Node.js 18+. Zero runtime dependencies.

```bash
npm install
npm test
npm start
```

A local server starts on port 8150 with a treemap of modules and packages.

## Usage

```bash
node src/cli.js analyze stats.json
node src/cli.js diff build-a.json build-b.json
```

## How it works

The analysis is deterministic and explainable. Core building blocks:

- Dependency graph reachability for exclusive cascade
- Shannon entropy of bundle composition
- Compression-aware size prediction

Every result is computed locally. No cloud calls, no telemetry, no hidden heuristics.

## Documentation

- [`docs/`](docs/) — architecture, API, and benchmarks (API.md, ARCHITECTURE.md, BENCHMARKS.md, DESIGN.md)
- [PRIOR_ART.md](PRIOR_ART.md) — prior art and where this project adds value
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup and pull request rules
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, run the test suite, and keep changes focused.

## License

MIT &copy; [nikhilgiri047](https://github.com/nikhilgiri047/bundlescope). See [LICENSE](LICENSE).
