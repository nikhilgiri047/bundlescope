# Prior Art and Gap Analysis: BundleScope

BundleScope sits next to established tools in this space. This page describes what common
alternatives cover and where BundleScope adds value.

## Capability comparison

| Capability | BundleScope | Typical alternative |
| --- | :---: | :---: |
| Shows what shrinks if a module is removed | Yes, cascade + bytes | No |
| Compares two builds by module growth | Yes | Partial |
| Runs offline with zero dependencies | Yes | Plugin install required |

## The gap this project closes

Webpack-bundle-analyzer, source-map-explorer, and rollup-plugin-visualizer show or compare bundle sizes. BundleScope answers the next question: what shrinks if you delete this module? It computes the exclusive dependency cascade and bytes saved before you touch the code.

## What is intentionally out of scope

- No hosted service, user accounts, or cloud sync.
- No telemetry: all analysis runs locally on your machine.
- Input formats and languages are limited to those listed in the README.

## Status

This gap analysis is reviewed with each release. Comments and corrections are welcome in
[Discussions](https://github.com/nikhilgiri047/bundlescope/discussions).
