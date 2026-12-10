import crypto from 'node:crypto';

const SIZE_FIELDS = ['size', 'parsedSize', 'gzipSize', 'bytes', 'bytesInOutput', 'renderedLength', 'statSize'];

function asArray(x) { return Array.isArray(x) ? x : []; }
function str(x) { return x == null ? '' : String(x); }
function num(x) { const n = Number(x); return Number.isFinite(n) ? n : 0; }
function firstString(obj, keys) {
  for (const k of keys) if (obj && obj[k] != null && String(obj[k]).trim()) return String(obj[k]);
  return '';
}

function normalizePath(p) {
  return str(p).replace(/\\\\/g, '/').trim();
}

function packageNameFromPath(p) {
  const parts = normalizePath(p).split('/');
  const nm = parts.indexOf('node_modules');
  if (nm >= 0 && parts.length > nm + 1) {
    const scopeOrName = parts[nm + 1];
    if (scopeOrName.startsWith('@') && parts.length > nm + 2) return `${scopeOrName}/${parts[nm + 2]}`;
    return scopeOrName;
  }
  // fallback: first meaningful segment
  return parts.find(x => x && x !== '.' && x !== '..') || p;
}

function versionFromPath(p) {
  const m = normalizePath(p).match(/node_modules\/(?:@[^/]+\/[^/]+|[^/]+)\/package\.json$/);
  // not available usually; try node_modules/pkg@version patterns
  const v = normalizePath(p).match(/\/(\d+\.\d+\.\d+(?:[-+].*)?)\//);
  return v ? v[1] : null;
}

export function normalizeSnapshot(input) {
  let obj = input;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return { format: 'empty', modules: [], chunks: [], assets: [], entrypoints: [], totals: { size: 0, gzip: 0, modules: 0 } };
    try { obj = JSON.parse(trimmed); } catch {
      // maybe multiple lines of "path size"
      const mods = trimmed.split(/\n+/).map(line => {
        const m = line.trim().match(/^(.+?)\s+(\d+)\s*$/);
        if (!m) return null;
        return { path: m[1], size: Number(m[2]) };
      }).filter(Boolean);
      if (mods.length) obj = { modules: mods };
      else throw new Error('input is not valid JSON or "path size" lines');
    }
  }
  if (!obj || typeof obj !== 'object') throw new Error('snapshot must be an object');

  // esbuild metafile
  if (obj.inputs && obj.outputs) {
    return normalizeEsbuild(obj);
  }
  // rollup-plugin-visualizer-ish
  if (obj.nodeMetas || obj.nodeParts) {
    return normalizeRollup(obj);
  }
  // webpack stats or generic
  if (Array.isArray(obj.modules) || obj.chunks || obj.assets || obj.entrypoints) {
    // could be webpack stats
    if (obj.modules && obj.modules.length && (obj.modules[0].name || obj.modules[0].identifier || obj.modules[0].id != null)) {
      // if also has reasons/chunks, treat webpack
      if (obj.chunks || obj.modules.some(m => m.reasons || m.chunks || m.parsedSize != null)) {
        return normalizeWebpack(obj);
      }
    }
    return normalizeGeneric(obj);
  }
  // object modules map
  if (obj.modules && typeof obj.modules === 'object' && !Array.isArray(obj.modules)) {
    const mods = Object.entries(obj.modules).map(([p, v]) => ({ path: p, ...(typeof v === 'number' ? { size: v } : v) }));
    return normalizeGeneric({ modules: mods, chunks: obj.chunks, assets: obj.assets });
  }
  // fallback: maybe top-level array
  if (Array.isArray(obj)) {
    return normalizeGeneric({ modules: obj });
  }
  throw new Error('unrecognized snapshot format');
}

function normalizeWebpack(stats) {
  const modules = [];
  const moduleById = new Map();
  for (const m of asArray(stats.modules)) {
    const path = normalizePath(m.name || m.identifier || m.moduleName || m.id || `module-${modules.length}`);
    const size = num(m.size || m.parsedSize || 0);
    const gzip = m.gzipSize != null ? num(m.gzipSize) : null;
    const rec = { path, size, gzip, imports: [], importers: [], chunks: asArray(m.chunks), id: m.id, raw: m };
    modules.push(rec);
    moduleById.set(m.id, rec);
    moduleById.set(path, rec);
  }
  // build import graph from reasons
  const pathSet = new Set(modules.map(m => m.path));
  for (const m of asArray(stats.modules)) {
    const target = modules.find(x => x.path === normalizePath(m.name || m.identifier || m.id));
    if (!target) continue;
    for (const r of asArray(m.reasons)) {
      const srcRaw = r.module || r.moduleName || r.userRequest || r.id;
      // reasons refer to importing module; map by id/name
      let src = null;
      if (r.moduleId != null && moduleById.has(r.moduleId)) src = moduleById.get(r.moduleId);
      else if (srcRaw != null && moduleById.has(srcRaw)) src = moduleById.get(srcRaw);
      else {
        const cand = modules.find(x => x.path === normalizePath(srcRaw) || x.id === srcRaw);
        if (cand) src = cand;
      }
      if (src && src.path !== target.path) {
        if (!src.imports.includes(target.path)) src.imports.push(target.path);
        if (!target.importers.includes(src.path)) target.importers.push(src.path);
      }
    }
    // issuer fallback
    if (m.issuer || m.issuerName || m.issuerPath) {
      const issuerPath = normalizePath(m.issuerPath || m.issuerName || m.issuer);
      const src = modules.find(x => x.path === issuerPath);
      if (src && src.path !== target.path && !src.imports.includes(target.path)) {
        src.imports.push(target.path);
        if (!target.importers.includes(src.path)) target.importers.push(src.path);
      }
    }
  }
  // chunks
  const chunks = asArray(stats.chunks).map(c => ({
    name: str(c.name || c.id),
    size: num(c.size),
    modules: asArray(c.modules).map(x => normalizePath(typeof x === 'string' ? x : (x.name || x.identifier || x.id))),
    entry: !!c.entry || !!c.initial,
    initial: !!c.initial
  }));
  const assets = asArray(stats.assets).map(a => ({ name: str(a.name), size: num(a.size) }));
  const entrypoints = Object.keys(stats.entrypoints || {});
  const totalSize = num(stats.size) || modules.reduce((a, m) => a + m.size, 0) || asArray(stats.assets).reduce((a, x) => a + num(x.size), 0);
  return finalize({ format: 'webpack-stats', modules, chunks, assets, entrypoints, totalSize, raw: stats });
}

function normalizeEsbuild(meta) {
  const modules = [];
  const modMap = new Map();
  // aggregate bytesInOutput per input
  const inputSizes = new Map();
  const inputImports = new Map();
  for (const [inputPath, info] of Object.entries(meta.inputs || {})) {
    const p = normalizePath(inputPath);
    inputSizes.set(p, num(info.bytes));
    inputImports.set(p, asArray(info.imports).map(i => normalizePath(i.path)));
  }
  // output attribution
  const outputBytesByInput = new Map();
  for (const [outPath, info] of Object.entries(meta.outputs || {})) {
    for (const [inputPath, det] of Object.entries(info.inputs || {})) {
      const p = normalizePath(inputPath);
      outputBytesByInput.set(p, (outputBytesByInput.get(p) || 0) + num(det.bytesInOutput));
    }
  }
  for (const [p, bytes] of inputSizes.entries()) {
    const size = outputBytesByInput.has(p) ? outputBytesByInput.get(p) : bytes;
    const rec = { path: p, size, gzip: null, imports: inputImports.get(p) || [], importers: [], chunks: [], id: p, raw: meta.inputs[p] };
    modules.push(rec);
    modMap.set(p, rec);
  }
  // build importers
  for (const m of modules) {
    for (const dep of m.imports) {
      const d = modules.find(x => x.path === dep);
      if (d && !d.importers.includes(m.path)) d.importers.push(m.path);
    }
  }
  const chunks = Object.entries(meta.outputs || {}).map(([outPath, info]) => ({
    name: normalizePath(outPath),
    size: num(info.bytes),
    modules: Object.keys(info.inputs || {}).map(normalizePath),
    entry: !!info.entryPoint,
    initial: !!info.entryPoint
  }));
  const assets = chunks.map(c => ({ name: c.name, size: c.size }));
  const entrypoints = Object.entries(meta.outputs || {}).filter(([, i]) => i.entryPoint).map(([p]) => normalizePath(p));
  const totalSize = chunks.reduce((a, c) => a + c.size, 0) || modules.reduce((a, m) => a + m.size, 0);
  return finalize({ format: 'esbuild-metafile', modules, chunks, assets, entrypoints, totalSize, raw: meta });
}

function normalizeRollup(stats) {
  // best-effort: nodeMetas is map path -> {renderedLength}
  const modules = [];
  if (stats.nodeMetas && typeof stats.nodeMetas === 'object') {
    for (const [p, meta] of Object.entries(stats.nodeMetas)) {
      modules.push({ path: normalizePath(p), size: num(meta.renderedLength || meta.originalLength || 0), gzip: null, imports: [], importers: [], chunks: [], id: p, raw: meta });
    }
  }
  // nodeParts may include imports
  if (stats.nodeParts && Array.isArray(stats.nodeParts)) {
    for (const part of stats.nodeParts) {
      const p = normalizePath(part.id || part.name);
      const m = modules.find(x => x.path === p);
      if (m) {
        for (const imp of asArray(part.imports)) {
          const dep = normalizePath(imp);
          if (!m.imports.includes(dep)) m.imports.push(dep);
        }
      }
    }
  }
  // build importers
  for (const m of modules) {
    for (const dep of m.imports) {
      const d = modules.find(x => x.path === dep);
      if (d && !d.importers.includes(m.path)) d.importers.push(m.path);
    }
  }
  const totalSize = modules.reduce((a, m) => a + m.size, 0);
  return finalize({ format: 'rollup-visualizer', modules, chunks: [], assets: [], entrypoints: [], totalSize, raw: stats });
}

function normalizeGeneric(obj) {
  const mods = asArray(obj.modules || obj.files || obj.items);
  const modules = mods.map((m, idx) => {
    const path = normalizePath(firstString(m, ['path', 'name', 'file', 'id', 'module', 'source']) || `module-${idx}`);
    const size = num(m.size ?? m.bytes ?? m.parsedSize ?? m.renderedLength ?? m.statSize ?? m.value ?? 0);
    const gzip = m.gzipSize != null || m.gzip != null ? num(m.gzipSize ?? m.gzip) : null;
    const imports = asArray(m.imports || m.deps || m.dependencies).map(x => normalizePath(typeof x === 'string' ? x : (x.path || x.name || x.target || x.to)));
    const importers = asArray(m.importers || m.reasons).map(x => normalizePath(typeof x === 'string' ? x : (x.path || x.name || x.source || x.from)));
    return { path, size, gzip, imports, importers, chunks: asArray(m.chunks).map(String), id: m.id ?? path, raw: m };
  });
  // build importers if missing
  const byPath = new Map(modules.map(m => [m.path, m]));
  for (const m of modules) {
    for (const dep of m.imports) {
      const d = byPath.get(dep);
      if (d && !d.importers.includes(m.path)) d.importers.push(m.path);
    }
  }
  const chunks = asArray(obj.chunks).map(c => ({ name: str(c.name || c.id), size: num(c.size), modules: asArray(c.modules).map(x => normalizePath(typeof x === 'string' ? x : (x.path || x.name))), entry: !!c.entry, initial: !!c.initial }));
  const assets = asArray(obj.assets).map(a => ({ name: str(a.name || a.path), size: num(a.size || a.bytes) }));
  const entrypoints = asArray(obj.entrypoints).map(String);
  const totalSize = num(obj.totalSize || obj.size) || (chunks.length ? chunks.reduce((a, c) => a + c.size, 0) : modules.reduce((a, m) => a + m.size, 0)) || assets.reduce((a, x) => a + x.size, 0);
  // dependencies array support
  if (Array.isArray(obj.dependencies)) {
    const byP = new Map(modules.map(m => [m.path, m]));
    for (const d of obj.dependencies) {
      const from = normalizePath(d.from || d.source || d.importer);
      const to = normalizePath(d.to || d.target || d.dependency);
      const m = byP.get(from);
      if (m && !m.imports.includes(to)) m.imports.push(to);
      const t = byP.get(to);
      if (t && !t.importers.includes(from)) t.importers.push(from);
    }
  }
  return finalize({ format: 'generic', modules, chunks, assets, entrypoints, totalSize, raw: obj });
}

function finalize(snap) {
  // ensure unique module paths
  const seen = new Map();
  const modules = [];
  for (const m of snap.modules) {
    if (seen.has(m.path)) {
      const prev = seen.get(m.path);
      prev.size += m.size;
      if (m.gzip != null) prev.gzip = (prev.gzip || 0) + m.gzip;
      for (const i of m.imports) if (!prev.imports.includes(i)) prev.imports.push(i);
      for (const i of m.importers) if (!prev.importers.includes(i)) prev.importers.push(i);
    } else {
      seen.set(m.path, m);
      modules.push(m);
    }
  }
  snap.modules = modules;
  // package aggregation
  const packages = aggregatePackages(modules);
  const duplicates = findDuplicates(packages);
  // totals
  const totalModuleSize = modules.reduce((a, m) => a + m.size, 0);
  const totalGzip = modules.reduce((a, m) => a + (m.gzip || 0), 0);
  snap.packages = packages;
  snap.duplicates = duplicates;
  snap.totals = {
    size: snap.totalSize || totalModuleSize,
    moduleSize: totalModuleSize,
    gzip: totalGzip || null,
    modules: modules.length,
    packages: packages.length,
    chunks: snap.chunks.length,
    assets: snap.assets.length
  };
  // graph stats
  snap.hasGraph = modules.some(m => m.imports.length || m.importers.length);
  return snap;
}

export function aggregatePackages(modules) {
  const map = new Map();
  for (const m of modules) {
    const name = packageNameFromPath(m.path);
    const key = name;
    if (!map.has(key)) map.set(key, { name, size: 0, moduleCount: 0, modules: [], paths: [], version: versionFromPath(m.path) });
    const p = map.get(key);
    p.size += m.size;
    p.moduleCount++;
    p.modules.push(m.path);
    p.paths.push(m.path);
  }
  return [...map.values()].sort((a, b) => b.size - a.size);
}

export function findDuplicates(packages) {
  // package with multiple distinct paths or moduleCount > 1 and not app code? keep all
  return packages.filter(p => p.moduleCount > 1).map(p => ({ ...p, duplicateModules: p.moduleCount }));
}

export function removalImpact(snapshot, targetPath) {
  const target = normalizePath(targetPath);
  const modules = snapshot.modules;
  const byPath = new Map(modules.map(m => [m.path, m]));
  if (!byPath.has(target)) return { target, removed: [], savedBytes: 0, note: 'target not found' };
  // forward deps map
  const deps = new Map(modules.map(m => [m.path, new Set(m.imports.filter(x => byPath.has(x)))]));
  // importer map
  const importers = new Map(modules.map(m => [m.path, new Set(m.importers.filter(x => byPath.has(x)))]));
  // if no importers recorded, derive from deps
  for (const m of modules) {
    for (const dep of deps.get(m.path)) {
      if (!importers.get(dep)) importers.set(dep, new Set());
      importers.get(dep).add(m.path);
    }
  }
  const removed = new Set([target]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const m of modules) {
      if (removed.has(m.path)) continue;
      const imps = importers.get(m.path) || new Set();
      // remove dependency if all importers removed (or it has no importers but is only reachable from target?) 
      if (imps.size > 0 && [...imps].every(x => removed.has(x))) {
        removed.add(m.path);
        changed = true;
      }
    }
  }
  // don't remove entry roots that had no importers unless target
  const removedList = modules.filter(m => removed.has(m.path));
  const savedBytes = removedList.reduce((a, m) => a + m.size, 0);
  const kept = modules.filter(m => !removed.has(m.path) && (importers.get(m.path) || new Set()).size === 0);
  return {
    target,
    removed: removedList.map(m => ({ path: m.path, size: m.size, package: packageNameFromPath(m.path) })),
    savedBytes,
    removedCount: removedList.length,
    note: snapshot.hasGraph ? 'Estimated using recorded import graph; modules with other importers are retained.' : 'No import graph recorded; only the selected module is counted.',
    graphAvailable: snapshot.hasGraph
  };
}

export function diffSnapshots(base, current) {
  const baseMap = new Map(base.modules.map(m => [m.path, m]));
  const curMap = new Map(current.modules.map(m => [m.path, m]));
  const added = [];
  const removed = [];
  const changed = [];
  for (const [p, m] of curMap) {
    const b = baseMap.get(p);
    if (!b) added.push({ path: p, size: m.size, package: packageNameFromPath(p) });
    else if (b.size !== m.size) changed.push({ path: p, before: b.size, after: m.size, delta: m.size - b.size, package: packageNameFromPath(p) });
  }
  for (const [p, m] of baseMap) {
    if (!curMap.has(p)) removed.push({ path: p, size: m.size, package: packageNameFromPath(p) });
  }
  added.sort((a, b) => b.size - a.size);
  removed.sort((a, b) => b.size - a.size);
  changed.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const totalDelta = current.totals.size - base.totals.size;
  // causal attribution: for each added module, list importers that are added/changed
  for (const a of added) {
    const m = curMap.get(a.path);
    const importers = (m.importers || []).filter(x => curMap.has(x) && (!baseMap.has(x) || baseMap.get(x).size !== curMap.get(x).size));
    a.causedBy = importers.slice(0, 5);
  }
  return {
    baseTotal: base.totals.size,
    currentTotal: current.totals.size,
    totalDelta,
    added,
    removed,
    changed,
    summary: {
      addedCount: added.length,
      removedCount: removed.length,
      changedCount: changed.length,
      addedBytes: added.reduce((a, x) => a + x.size, 0),
      removedBytes: removed.reduce((a, x) => a + x.size, 0)
    }
  };
}

export function squarify(items, width, height) {
  const total = items.reduce((a, i) => a + Math.max(0, i.value || 0), 0);
  if (!total || width <= 0 || height <= 0 || !items.length) {
    return items.map(i => ({ ...i, x: 0, y: 0, w: 0, h: 0 }));
  }
  const sorted = [...items].sort((a, b) => (b.value || 0) - (a.value || 0));
  function sum(arr) { return arr.reduce((a, i) => a + (i.value || 0), 0); }
  function rec(arr, x, y, w, h) {
    if (!arr.length) return [];
    if (arr.length === 1) return [{ ...arr[0], x, y, w, h }];
    const t = sum(arr);
    if (w >= h) {
      let acc = 0; let idx = 0;
      for (let i = 0; i < arr.length; i++) {
        acc += arr[i].value || 0;
        if (acc >= t / 2) { idx = i; break; }
      }
      const left = arr.slice(0, idx + 1);
      const right = arr.slice(idx + 1);
      const split = w * (sum(left) / t);
      return [...rec(left, x, y, split, h), ...rec(right, x + split, y, w - split, h)];
    }
    let acc = 0; let idx = 0;
    for (let i = 0; i < arr.length; i++) {
      acc += arr[i].value || 0;
      if (acc >= t / 2) { idx = i; break; }
    }
    const top = arr.slice(0, idx + 1);
    const bottom = arr.slice(idx + 1);
    const split = h * (sum(top) / t);
    return [...rec(top, x, y, w, split), ...rec(bottom, x, y + split, w, h - split)];
  }
  return rec(sorted, 0, 0, width, height);
}


export function budgetStatus(snapshot, budgetBytes) {
  const b = num(budgetBytes);
  if (!b) return { budget: null, overBy: 0, ok: true };
  const overBy = snapshot.totals.size - b;
  return { budget: b, overBy, ok: overBy <= 0, ratio: snapshot.totals.size / b };
}

export { packageNameFromPath as packageName };
export const demoSnapshot = null;