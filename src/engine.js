// BundleScope engine: normalize snapshots, aggregate packages, find duplicates,
// diff builds, simulate module removal, lay out treemaps, and check budgets.
// Pure functions only. No dependencies. No I/O.

const NODE_MODULES = 'node_modules/';

export function parseInput(input) {
  if (input && typeof input === 'object' && !Array.isArray(input)) return input;
  if (Array.isArray(input)) return { modules: input };
  if (typeof input !== 'string') throw new Error('Expected a JSON string or an object.');
  let parsed;
  try {
    parsed = JSON.parse(input);
  } catch (error) {
    throw new Error('Invalid JSON: ' + error.message);
  }
  if (Array.isArray(parsed)) return { modules: parsed };
  if (!parsed || typeof parsed !== 'object') throw new Error('Snapshot must be a JSON object.');
  return parsed;
}

function packageOf(name) {
  const index = name.lastIndexOf(NODE_MODULES);
  if (index === -1) return { pkg: '(app)', isPackage: false, root: null };
  const rest = name.slice(index + NODE_MODULES.length);
  const parts = rest.split('/');
  const pkg = rest.startsWith('@') && parts.length > 1 ? parts[0] + '/' + parts[1] : parts[0];
  const rootEnd = index + NODE_MODULES.length + pkg.length;
  const root = name.slice(0, rootEnd);
  return { pkg, isPackage: true, root };
}

function versionFromRoot(root) {
  if (!root) return null;
  const match = root.match(/([a-z0-9._-]+)@(\d[^/]*)/i);
  return match ? match[2] : null;
}

function flattenWebpack(raw) {
  const entries = [];
  const visit = (mod) => {
    if (!mod || typeof mod !== 'object') return;
    const children = Array.isArray(mod.modules) && mod.modules.length > 0 ? mod.modules : null;
    if (children) {
      for (const child of children) visit(child);
      return;
    }
    const name = String(mod.name || mod.identifier || mod.id || '(anonymous)');
    const size = Number.isFinite(mod.size) ? mod.size : 0;
    const importers = new Set();
    if (Array.isArray(mod.reasons)) {
      for (const reason of mod.reasons) {
        const from = reason && (reason.moduleName || (reason.module && reason.module.name));
        if (from && from !== name) importers.add(String(from));
      }
    }
    entries.push({ name, size, importedBy: [...importers], dependencies: null });
  };
  for (const mod of raw.modules || []) visit(mod);
  return entries;
}

function flattenGeneric(raw) {
  const entries = [];
  for (const mod of raw.modules || []) {
    if (!mod || typeof mod !== 'object') continue;
    const name = String(mod.name || mod.id || '(anonymous)');
    const size = Number.isFinite(mod.size) ? mod.size : 0;
    const dependencies = Array.isArray(mod.dependencies) ? mod.dependencies.map(String) : [];
    const importedBy = Array.isArray(mod.importers) ? mod.importers.map(String) : [];
    entries.push({ name, size, importedBy, dependencies });
  }
  return entries;
}

function flattenEsbuild(raw) {
  const byName = new Map();
  for (const [outPath, out] of Object.entries(raw.outputs || {})) {
    const inputs = (out && out.inputs) || {};
    for (const [inputPath, info] of Object.entries(inputs)) {
      const size = Number.isFinite(info && info.bytesInOutput) ? info.bytesInOutput : 0;
      const current = byName.get(inputPath) || { name: inputPath, size: 0, chunks: [], importedBy: [], dependencies: null };
      current.size += size;
      if (!current.chunks.includes(outPath)) current.chunks.push(outPath);
      byName.set(inputPath, current);
    }
  }
  return [...byName.values()];
}

function buildEdges(modules) {
  const names = new Set(modules.map((m) => m.name));
  const importedBy = new Map();
  const dependencies = new Map();
  for (const m of modules) {
    if (!importedBy.has(m.name)) importedBy.set(m.name, new Set());
    if (!dependencies.has(m.name)) dependencies.set(m.name, new Set());
  }
  for (const m of modules) {
    for (const from of m.importedBy || []) {
      if (names.has(from) && from !== m.name) {
        importedBy.get(m.name).add(from);
        dependencies.get(from).add(m.name);
      }
    }
    for (const dep of m.dependencies || []) {
      if (names.has(dep) && dep !== m.name) {
        dependencies.get(m.name).add(dep);
        importedBy.get(dep).add(m.name);
      }
    }
  }
  return { importedBy, dependencies };
}

export function entropyOf(sizes) {
  const total = sizes.reduce((sum, s) => sum + s, 0);
  if (!total) return 0;
  let entropy = 0;
  for (const size of sizes) {
    if (size > 0) {
      const p = size / total;
      entropy -= p * Math.log2(p);
    }
  }
  return Math.round(entropy * 100) / 100;
}

export function normalizeSnapshot(input) {
  const raw = parseInput(input);
  let format;
  let entries;
  if (raw.outputs && typeof raw.outputs === 'object' && !Array.isArray(raw.outputs)) {
    format = 'esbuild';
    entries = flattenEsbuild(raw);
  } else if (Array.isArray(raw.modules)) {
    const sample = raw.modules.find((m) => m && typeof m === 'object') || {};
    format = Array.isArray(sample.reasons) ? 'webpack' : 'generic';
    entries = format === 'webpack' ? flattenWebpack(raw) : flattenGeneric(raw);
  } else {
    throw new Error('Unrecognized snapshot. Expected webpack stats, an esbuild metafile, or { modules: [...] }.');
  }

  const merged = new Map();
  for (const entry of entries) {
    const existing = merged.get(entry.name);
    if (existing) {
      existing.size += entry.size;
      existing.importedBy = [...new Set([...existing.importedBy, ...entry.importedBy])];
      if (entry.chunks) existing.chunks = [...new Set([...existing.chunks, ...entry.chunks])];
      if (entry.dependencies) existing.dependencies = [...new Set([...existing.dependencies, ...entry.dependencies])];
    } else {
      merged.set(entry.name, { ...entry, importedBy: [...entry.importedBy] });
    }
  }
  const rawModules = [...merged.values()];
  const { importedBy, dependencies } = buildEdges(rawModules);

  const modules = rawModules.map((m) => {
    const info = packageOf(m.name);
    const deps = m.dependencies && m.dependencies.length > 0 ? new Set(m.dependencies) : dependencies.get(m.name);
    return {
      name: m.name,
      size: m.size,
      pkg: info.pkg,
      isPackage: info.isPackage,
      root: info.root,
      version: versionFromRoot(info.root),
      chunks: m.chunks || [],
      dependencies: [...(deps || [])].sort(),
      importedBy: [...(importedBy.get(m.name) || [])].sort(),
    };
  }).sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));

  const total = modules.reduce((sum, m) => sum + m.size, 0);
  const snapshot = { format, total, moduleCount: modules.length, modules };
  snapshot.packages = aggregatePackages(snapshot);
  snapshot.duplicates = findDuplicates(snapshot);
  snapshot.entropy = entropyOf(modules.map((m) => m.size));
  snapshot.layout = squarify(modules, 0, 0, 1000, 560);
  return snapshot;
}

export function aggregatePackages(snapshot) {
  const groups = new Map();
  for (const m of snapshot.modules) {
    const g = groups.get(m.pkg) || { pkg: m.pkg, size: 0, moduleCount: 0, isPackage: m.isPackage };
    g.size += m.size;
    g.moduleCount += 1;
    groups.set(m.pkg, g);
  }
  const total = snapshot.total || 1;
  return [...groups.values()]
    .map((g) => ({ ...g, share: Math.round((g.size / total) * 1000) / 10 }))
    .sort((a, b) => b.size - a.size || a.pkg.localeCompare(b.pkg));
}

export function findDuplicates(snapshot) {
  const byPkg = new Map();
  for (const m of snapshot.modules) {
    if (!m.isPackage || !m.root) continue;
    const group = byPkg.get(m.pkg) || new Map();
    const copy = group.get(m.root) || { root: m.root, version: m.version || null, size: 0, modules: 0 };
    copy.size += m.size;
    copy.modules += 1;
    group.set(m.root, copy);
    byPkg.set(m.pkg, group);
  }
  const duplicates = [];
  for (const [pkg, copiesMap] of byPkg) {
    const copies = [...copiesMap.values()].sort((a, b) => b.size - a.size);
    if (copies.length < 2) continue;
    const total = copies.reduce((sum, c) => sum + c.size, 0);
    const largest = copies[0].size;
    duplicates.push({ pkg, copies, total, wasted: total - largest });
  }
  return duplicates.sort((a, b) => b.wasted - a.wasted);
}

export function diffSnapshots(baseInput, currentInput) {
  const base = baseInput && baseInput.modules && baseInput.total !== undefined && baseInput.packages ? baseInput : normalizeSnapshot(baseInput);
  const current = currentInput && currentInput.modules && currentInput.total !== undefined && currentInput.packages ? currentInput : normalizeSnapshot(currentInput);
  const before = new Map(base.modules.map((m) => [m.name, m]));
  const after = new Map(current.modules.map((m) => [m.name, m]));
  const rows = [];
  for (const name of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(name);
    const b = after.get(name);
    const sizeBefore = a ? a.size : 0;
    const sizeAfter = b ? b.size : 0;
    const delta = sizeAfter - sizeBefore;
    let status = 'same';
    if (!a) status = 'added';
    else if (!b) status = 'removed';
    else if (delta > 0) status = 'grew';
    else if (delta < 0) status = 'shrank';
    if (status === 'same') continue;
    rows.push({
      name,
      pkg: (b || a).pkg,
      before: sizeBefore,
      after: sizeAfter,
      delta,
      status,
    });
  }
  rows.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta) || x.name.localeCompare(y.name));
  const addedBytes = rows.filter((r) => r.status === 'added').reduce((s, r) => s + r.after, 0);
  const removedBytes = rows.filter((r) => r.status === 'removed').reduce((s, r) => s + r.before, 0);
  return {
    totalBefore: base.total,
    totalAfter: current.total,
    delta: current.total - base.total,
    addedBytes,
    removedBytes,
    rows,
    added: rows.filter((r) => r.status === 'added'),
    removed: rows.filter((r) => r.status === 'removed'),
    grew: rows.filter((r) => r.status === 'grew'),
    shrank: rows.filter((r) => r.status === 'shrank'),
  };
}

export function resolveTarget(snapshot, target) {
  const wanted = String(target || '').trim();
  if (!wanted) throw new Error('Removal target is required.');
  const exact = snapshot.modules.filter((m) => m.name === wanted);
  if (exact.length) return { label: wanted, seeds: exact.map((m) => m.name), kind: 'module' };
  const byPkg = snapshot.modules.filter((m) => m.isPackage && m.pkg === wanted);
  if (byPkg.length) return { label: wanted, seeds: byPkg.map((m) => m.name), kind: 'package' };
  const partial = snapshot.modules.filter((m) => m.name.includes(wanted));
  if (partial.length === 1) return { label: partial[0].name, seeds: [partial[0].name], kind: 'module' };
  if (partial.length > 1) {
    throw new Error(`Target "${wanted}" matches ${partial.length} modules. Use an exact module name or a package name.`);
  }
  throw new Error(`No module or package matches "${wanted}".`);
}

export function removalImpact(snapshotInput, target) {
  const snapshot = snapshotInput && snapshotInput.modules && snapshotInput.total !== undefined && snapshotInput.packages ? snapshotInput : normalizeSnapshot(snapshotInput);
  const resolved = resolveTarget(snapshot, target);
  const byName = new Map(snapshot.modules.map((m) => [m.name, m]));
  const removed = new Set(resolved.seeds);
  const reason = new Map(resolved.seeds.map((name) => [name, 'selected']));

  // Reachability from entry modules (modules that nothing imports), before and
  // after removing the target. Anything no longer reachable is dead code.
  const reachable = (skip) => {
    const seen = new Set();
    const stack = snapshot.modules.filter((m) => m.importedBy.length === 0 && !skip.has(m.name)).map((m) => m.name);
    while (stack.length) {
      const name = stack.pop();
      if (seen.has(name) || skip.has(name)) continue;
      seen.add(name);
      const mod = byName.get(name);
      if (!mod) continue;
      for (const dep of mod.dependencies) {
        if (!seen.has(dep) && !skip.has(dep)) stack.push(dep);
      }
    }
    return seen;
  };
  const before = reachable(new Set());
  const after = reachable(removed);
  for (const name of before) {
    if (!after.has(name) && !removed.has(name)) {
      removed.add(name);
      reason.set(name, 'unreachable from entry');
    }
  }
  const removedModules = [...removed].map((name) => byName.get(name)).filter(Boolean)
    .map((m) => ({ name: m.name, pkg: m.pkg, size: m.size, reason: reason.get(m.name) }))
    .sort((a, b) => (a.reason === 'selected' ? -1 : 0) - (b.reason === 'selected' ? -1 : 0) || b.size - a.size);
  const bytesSaved = removedModules.reduce((sum, m) => sum + m.size, 0);
  return {
    target: resolved.label,
    kind: resolved.kind,
    selected: resolved.seeds,
    removed: removedModules,
    removedCount: removedModules.length,
    bytesSaved,
    percentOfBundle: snapshot.total ? Math.round((bytesSaved / snapshot.total) * 1000) / 10 : 0,
    remainingBytes: snapshot.total - bytesSaved,
    remainingModules: snapshot.moduleCount - removedModules.length,
  };
}

export function budgetStatus(snapshotInput, budget) {
  const snapshot = snapshotInput && snapshotInput.modules && snapshotInput.total !== undefined && snapshotInput.packages ? snapshotInput : normalizeSnapshot(snapshotInput);
  const limit = Number(budget);
  if (!Number.isFinite(limit) || limit <= 0) throw new Error('Budget must be a positive number of bytes.');
  const percentUsed = Math.round((snapshot.total / limit) * 1000) / 10;
  let status = 'ok';
  if (percentUsed > 100) status = 'over';
  else if (percentUsed > 80) status = 'warning';
  return {
    budget: limit,
    total: snapshot.total,
    headroom: limit - snapshot.total,
    overBy: Math.max(0, snapshot.total - limit),
    percentUsed,
    status,
  };
}

// Squarified treemap layout (Bruls, Huizing, van Wijk).
export function squarify(items, x, y, width, height) {
  const entries = (items || []).filter((it) => it && it.size > 0);
  const total = entries.reduce((sum, it) => sum + it.size, 0);
  if (!total || width <= 0 || height <= 0) return [];
  const scale = (width * height) / total;
  const data = entries
    .map((it) => ({ name: it.name, size: it.size, area: it.size * scale }))
    .sort((a, b) => b.area - a.area);
  const out = [];
  let rect = { x, y, w: width, h: height };

  const worst = (row, side) => {
    const sum = row.reduce((s, r) => s + r.area, 0);
    const max = Math.max(...row.map((r) => r.area));
    const min = Math.min(...row.map((r) => r.area));
    if (sum <= 0 || side <= 0) return Infinity;
    return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
  };

  const placeRow = (row) => {
    const rowArea = row.reduce((s, r) => s + r.area, 0);
    if (rect.w >= rect.h) {
      const sliceWidth = rowArea / rect.h;
      let cursor = rect.y;
      for (const item of row) {
        const itemHeight = sliceWidth > 0 ? item.area / sliceWidth : 0;
        out.push({ name: item.name, size: item.size, x: rect.x, y: cursor, w: sliceWidth, h: itemHeight });
        cursor += itemHeight;
      }
      rect = { x: rect.x + sliceWidth, y: rect.y, w: Math.max(0, rect.w - sliceWidth), h: rect.h };
    } else {
      const sliceHeight = rowArea / rect.w;
      let cursor = rect.x;
      for (const item of row) {
        const itemWidth = sliceHeight > 0 ? item.area / sliceHeight : 0;
        out.push({ name: item.name, size: item.size, x: cursor, y: rect.y, w: itemWidth, h: sliceHeight });
        cursor += itemWidth;
      }
      rect = { x: rect.x, y: rect.y + sliceHeight, w: rect.w, h: Math.max(0, rect.h - sliceHeight) };
    }
  };

  let row = [];
  let index = 0;
  while (index < data.length) {
    const item = data[index];
    const side = Math.min(rect.w, rect.h);
    if (row.length === 0 || worst([...row, item], side) <= worst(row, side)) {
      row.push(item);
      index += 1;
    } else {
      placeRow(row);
      row = [];
    }
  }
  if (row.length) placeRow(row);
  return out;
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (Math.abs(value) >= 1024 * 1024) return (value / (1024 * 1024)).toFixed(2) + ' MB';
  if (Math.abs(value) >= 1024) return (value / 1024).toFixed(1) + ' KB';
  return value + ' B';
}
