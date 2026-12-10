# BundleScope

Offline JavaScript bundle analyzer and impact simulator. Parse webpack stats JSON,
esbuild metafiles, or a documented generic format; explore a treemap; compare two
builds; detect duplicate packages; estimate the size saved by removing a module and
its exclusive dependencies. One Node process, zero network, zero runtime dependencies.

## World-first capability

**Removal-impact simulation from a recorded import graph.** Select any module or
package and BundleScope computes the transitive closure of dependencies that are
exclusively reachable through it, estimating the bytes saved and listing every
module that would drop out. Existing analyzers (webpack-bundle-analyzer,
source-map-explorer, rollup-plugin-visualizer) visualize or compare sizes but do not
estimate this removal cascade interactively. See `docs/PRIOR_ART.md`.

## State of the art

Bundle analysis is dominated by bundler-specific visualizers (webpack-bundle-analyzer,
rollup-plugin-visualizer) and source-map attribution (source-map-explorer); comparison
tools such as source-map-compare, webpack-bundle-diff, bundle-stats, and Rsdoctor add
diffs but remain tied to their input format. BundleScope differs by normalizing three
input formats into one model, keeping diff and removal simulation in the same
interactive workspace, and running entirely offline with no build integration.

## Run

```bash
npm install  # no dependencies; optional
npm start    # http://127.0.0.1:8150
```

Or `docker compose up`.

## Docs

`docs/DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/PRIOR_ART.md`,
`docs/BENCHMARKS.md`.