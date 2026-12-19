// Deterministic demo snapshots for BundleScope.

const WEBPACK_MODULES = [
  ['./src/index.js', 1840],
  ['./src/polyfills.js', 920],
  ['./src/app.js', 6420],
  ['./src/router.js', 3140],
  ['./src/pages/dashboard.js', 11250],
  ['./src/pages/settings.js', 8640],
  ['./src/pages/reports.js', 15380],
  ['./src/lib/date-utils.js', 4320],
  ['./node_modules/core-js/modules/es.array.at.js', 1480],
  ['./node_modules/core-js/modules/es.promise.js', 5260],
  ['./node_modules/axios/dist/axios.js', 13600],
  ['./node_modules/moment/moment.js', 72040],
  ['./node_modules/lodash/lodash.js', 71260],
  ['./node_modules/legacy-sdk/dist/index.js', 48300],
  ['./node_modules/legacy-sdk/node_modules/lodash/lodash.js', 71890],
  ['./node_modules/recharts/lib/index.js', 96400],
  ['./node_modules/d3-shape/src/index.js', 38400],
  ['./node_modules/d3-scale/src/index.js', 22600],
];

// importer -> imported
const WEBPACK_EDGES = [
  ['./src/index.js', './src/polyfills.js'],
  ['./src/index.js', './src/app.js'],
  ['./src/polyfills.js', './node_modules/core-js/modules/es.array.at.js'],
  ['./src/polyfills.js', './node_modules/core-js/modules/es.promise.js'],
  ['./src/app.js', './src/router.js'],
  ['./src/app.js', './node_modules/axios/dist/axios.js'],
  ['./src/router.js', './src/pages/dashboard.js'],
  ['./src/router.js', './src/pages/settings.js'],
  ['./src/router.js', './src/pages/reports.js'],
  ['./src/pages/dashboard.js', './node_modules/recharts/lib/index.js'],
  ['./src/pages/dashboard.js', './node_modules/moment/moment.js'],
  ['./src/pages/dashboard.js', './src/lib/date-utils.js'],
  ['./src/pages/settings.js', './node_modules/legacy-sdk/dist/index.js'],
  ['./src/pages/reports.js', './node_modules/moment/moment.js'],
  ['./src/pages/reports.js', './node_modules/d3-shape/src/index.js'],
  ['./src/pages/reports.js', './node_modules/d3-scale/src/index.js'],
  ['./src/lib/date-utils.js', './node_modules/lodash/lodash.js'],
  ['./node_modules/legacy-sdk/dist/index.js', './node_modules/legacy-sdk/node_modules/lodash/lodash.js'],
];

function webpackStats(modules, edges) {
  const reasons = new Map(modules.map(([name]) => [name, []]));
  for (const [importer, imported] of edges) {
    if (reasons.has(imported)) reasons.get(imported).push({ moduleName: importer });
  }
  return {
    version: '5.90.0',
    name: 'acme-web',
    modules: modules.map(([name, size]) => ({ name, size, reasons: reasons.get(name) || [] })),
  };
}

export const demoStats = webpackStats(WEBPACK_MODULES, WEBPACK_EDGES);

// Same app after a release: legacy-sdk removed, reports page grew, a second
// axios copy appeared through a nested dependency.
const NEXT_MODULES = [
  ['./src/index.js', 1840],
  ['./src/polyfills.js', 920],
  ['./src/app.js', 6980],
  ['./src/router.js', 3140],
  ['./src/pages/dashboard.js', 11250],
  ['./src/pages/settings.js', 7310],
  ['./src/pages/reports.js', 18960],
  ['./src/lib/date-utils.js', 4320],
  ['./node_modules/core-js/modules/es.array.at.js', 1480],
  ['./node_modules/core-js/modules/es.promise.js', 5260],
  ['./node_modules/axios/dist/axios.js', 13600],
  ['./node_modules/moment/moment.js', 72040],
  ['./node_modules/lodash/lodash.js', 71260],
  ['./node_modules/recharts/lib/index.js', 98800],
  ['./node_modules/d3-shape/src/index.js', 38400],
  ['./node_modules/d3-scale/src/index.js', 22600],
  ['./node_modules/fetch-retry/node_modules/axios/dist/axios.js', 13950],
];

const NEXT_EDGES = [
  ['./src/index.js', './src/polyfills.js'],
  ['./src/index.js', './src/app.js'],
  ['./src/polyfills.js', './node_modules/core-js/modules/es.array.at.js'],
  ['./src/polyfills.js', './node_modules/core-js/modules/es.promise.js'],
  ['./src/app.js', './src/router.js'],
  ['./src/app.js', './node_modules/axios/dist/axios.js'],
  ['./src/app.js', './node_modules/fetch-retry/node_modules/axios/dist/axios.js'],
  ['./src/router.js', './src/pages/dashboard.js'],
  ['./src/router.js', './src/pages/settings.js'],
  ['./src/router.js', './src/pages/reports.js'],
  ['./src/pages/dashboard.js', './node_modules/recharts/lib/index.js'],
  ['./src/pages/dashboard.js', './node_modules/moment/moment.js'],
  ['./src/pages/dashboard.js', './src/lib/date-utils.js'],
  ['./src/pages/reports.js', './node_modules/moment/moment.js'],
  ['./src/pages/reports.js', './node_modules/d3-shape/src/index.js'],
  ['./src/pages/reports.js', './node_modules/d3-scale/src/index.js'],
  ['./src/lib/date-utils.js', './node_modules/lodash/lodash.js'],
];

export const nextStats = webpackStats(NEXT_MODULES, NEXT_EDGES);

export const demoEsbuild = {
  inputs: {
    'src/index.js': { bytes: 1840, imports: [] },
    'src/pages/dashboard.js': { bytes: 11250, imports: [] },
    'node_modules/moment/moment.js': { bytes: 72040, imports: [] },
    'node_modules/lodash/lodash.js': { bytes: 71260, imports: [] },
  },
  outputs: {
    'dist/app.js': {
      bytes: 224318,
      inputs: {
        'src/index.js': { bytesInOutput: 1840 },
        'src/pages/dashboard.js': { bytesInOutput: 11250 },
        'node_modules/moment/moment.js': { bytesInOutput: 72040 },
        'node_modules/lodash/lodash.js': { bytesInOutput: 71260 },
        'node_modules/recharts/lib/index.js': { bytesInOutput: 67928 },
      },
    },
  },
};
