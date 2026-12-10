export const demoStats = {
  "name": "demo-app",
  "version": "1.0.0",
  "modules": [
    { "name": "src/index.js", "size": 1200, "parsedSize": 1100, "gzipSize": 420, "reasons": [] },
    { "name": "src/App.js", "size": 4800, "parsedSize": 4500, "gzipSize": 1500, "reasons": [{ "module": "src/index.js" }] },
    { "name": "src/routes/Home.js", "size": 3200, "parsedSize": 3000, "gzipSize": 1100, "reasons": [{ "module": "src/App.js" }] },
    { "name": "src/routes/Settings.js", "size": 2100, "parsedSize": 1950, "gzipSize": 720, "reasons": [{ "module": "src/App.js" }] },
    { "name": "node_modules/react/index.js", "size": 6800, "parsedSize": 6400, "gzipSize": 2300, "reasons": [{ "module": "src/App.js" }, { "module": "src/index.js" }] },
    { "name": "node_modules/react-dom/index.js", "size": 18200, "parsedSize": 17000, "gzipSize": 6100, "reasons": [{ "module": "src/App.js" }] },
    { "name": "node_modules/react-router/index.js", "size": 5400, "parsedSize": 5100, "gzipSize": 1800, "reasons": [{ "module": "src/App.js" }] },
    { "name": "node_modules/lodash/index.js", "size": 24000, "parsedSize": 22500, "gzipSize": 8200, "reasons": [{ "module": "src/routes/Home.js" }] },
    { "name": "node_modules/lodash/debounce.js", "size": 1800, "parsedSize": 1700, "gzipSize": 640, "reasons": [{ "module": "src/routes/Home.js" }] },
    { "name": "node_modules/moment/index.js", "size": 9200, "parsedSize": 8700, "gzipSize": 3100, "reasons": [{ "module": "src/routes/Settings.js" }] },
    { "name": "node_modules/moment/locale/en.js", "size": 3100, "parsedSize": 2900, "gzipSize": 1000, "reasons": [{ "module": "src/routes/Settings.js" }] },
    { "name": "node_modules/axios/index.js", "size": 4100, "parsedSize": 3900, "gzipSize": 1400, "reasons": [{ "module": "src/routes/Settings.js" }] },
    { "name": "node_modules/dayjs/index.js", "size": 2400, "parsedSize": 2200, "gzipSize": 800, "reasons": [] },
    { "name": "node_modules/chart.js/index.js", "size": 31000, "parsedSize": 29500, "gzipSize": 10400, "reasons": [{ "module": "src/routes/Home.js" }] },
    { "name": "src/components/Button.js", "size": 900, "parsedSize": 850, "gzipSize": 320, "reasons": [{ "module": "src/App.js" }, { "module": "src/routes/Home.js" }] },
    { "name": "src/components/Card.js", "size": 1400, "parsedSize": 1300, "gzipSize": 480, "reasons": [{ "module": "src/routes/Home.js" }] },
    { "name": "src/utils/format.js", "size": 600, "parsedSize": 560, "gzipSize": 210, "reasons": [{ "module": "src/routes/Home.js" }, { "module": "src/routes/Settings.js" }] }
  ],
  "chunks": [
    { "name": "main", "size": 42000, "modules": ["src/index.js", "src/App.js", "node_modules/react/index.js", "node_modules/react-dom/index.js"], "initial": true, "entry": true },
    { "name": "home", "size": 48000, "modules": ["src/routes/Home.js", "node_modules/lodash/index.js", "node_modules/chart.js/index.js"], "initial": false },
    { "name": "settings", "size": 18000, "modules": ["src/routes/Settings.js", "node_modules/moment/index.js", "node_modules/axios/index.js"], "initial": false }
  ],
  "assets": [
    { "name": "main.js", "size": 42000 },
    { "name": "home.js", "size": 48000 },
    { "name": "settings.js", "size": 18000 }
  ],
  "entrypoints": { "main": {} }
};

export const demoEsbuild = {
  "inputs": {
    "src/index.ts": { "bytes": 1200, "imports": [{ "path": "src/App.ts" }] },
    "src/App.ts": { "bytes": 4800, "imports": [{ "path": "node_modules/react/index.js" }] },
    "node_modules/react/index.js": { "bytes": 6800, "imports": [] },
    "node_modules/chart.js/index.js": { "bytes": 31000, "imports": [] }
  },
  "outputs": {
    "dist/app.js": { "bytes": 44000, "inputs": {
      "src/index.ts": { "bytesInOutput": 1000 },
      "src/App.ts": { "bytesInOutput": 4500 },
      "node_modules/react/index.js": { "bytesInOutput": 6500 }
    }, "entryPoint": "src/index.ts" },
    "dist/charts.js": { "bytes": 31500, "inputs": {
      "node_modules/chart.js/index.js": { "bytesInOutput": 31000 }
    } }
  }
};