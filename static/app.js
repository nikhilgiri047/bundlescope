const $ = (id) => document.getElementById(id);
const themeKey = 'bundlescope-theme';

let current = null;
let selectedPath = null;
let baseSnapshot = null;

function setStatus(msg) { $('statusLine').textContent = msg; }

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(themeKey, theme);
}
function initTheme() {
  const saved = localStorage.getItem(themeKey);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  setTheme(saved || (prefersDark ? 'dark' : 'light'));
}
initTheme();

function fmtBytes(n) {
  if (n == null) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0; let v = n;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i ? 1 : 0)} ${units[i]}`;
}

function hashColor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return `hsl(${hue} 70% 55%)`;
}

async function api(path, body) {
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(t || res.statusText);
  }
  return res.json();
}

function renderStats(snap) {
  const cards = [
    { label: 'Total size', value: fmtBytes(snap.totals.size) },
    { label: 'Modules', value: snap.totals.modules },
    { label: 'Packages', value: snap.totals.packages },
    { label: 'Gzip', value: fmtBytes(snap.totals.gzip || 0) },
    { label: 'Chunks', value: snap.totals.chunks },
    { label: 'Duplicates', value: snap.duplicates.length },
    { label: 'Largest pkg', value: snap.packages[0] ? snap.packages[0].name : '—' },
    { label: 'Format', value: snap.format }
  ];
  const grid = $('statsGrid');
  grid.innerHTML = '';
  cards.forEach((c, i) => {
    const el = document.createElement('div');
    el.className = 'stat';
    el.style.animationDelay = `${i * 40}ms`;
    el.innerHTML = `<div class="label">${c.label}</div><div class="value">${c.value}</div>`;
    grid.appendChild(el);
  });
}

function layoutTreemap(items, width, height) {
  const total = items.reduce((a, i) => a + (i.value || 0), 0);
  if (!total) return items.map(i => ({ ...i, x: 0, y: 0, w: 0, h: 0 }));
  const sorted = [...items].sort((a, b) => (b.value || 0) - (a.value || 0));
  function sum(arr) { return arr.reduce((a, i) => a + (i.value || 0), 0); }
  function rec(arr, x, y, w, h) {
    if (arr.length === 0) return [];
    if (arr.length === 1) return [{ ...arr[0], x, y, w, h }];
    const t = sum(arr);
    if (w >= h) {
      let acc = 0; let splitIdx = 0;
      for (let i = 0; i < arr.length; i++) {
        acc += arr[i].value || 0;
        if (acc >= t / 2) { splitIdx = i; break; }
      }
      const left = arr.slice(0, splitIdx + 1);
      const right = arr.slice(splitIdx + 1);
      const split = w * (sum(left) / t);
      return [...rec(left, x, y, split, h), ...rec(right, x + split, y, w - split, h)];
    }
    let acc = 0; let splitIdx = 0;
    for (let i = 0; i < arr.length; i++) {
      acc += arr[i].value || 0;
      if (acc >= t / 2) { splitIdx = i; break; }
    }
    const top = arr.slice(0, splitIdx + 1);
    const bottom = arr.slice(splitIdx + 1);
    const split = h * (sum(top) / t);
    return [...rec(top, x, y, w, split), ...rec(bottom, x, y + split, w, h - split)];
  }
  return rec(sorted, 0, 0, width, height);
}

function renderTreemap(snap) {
  const svg = $('treemap');
  const W = 900, H = 520;
  svg.innerHTML = '';
  const items = snap.modules.map(m => ({ value: m.size || 1, module: m, color: hashColor(packageName(m.path)) }));
  const rects = layoutTreemap(items, W, H);
  const ns = 'http://www.w3.org/2000/svg';
  rects.forEach((r, i) => {
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', r.x);
    rect.setAttribute('y', r.y);
    rect.setAttribute('width', Math.max(0, r.w - 1));
    rect.setAttribute('height', Math.max(0, r.h - 1));
    rect.setAttribute('fill', r.color);
    rect.setAttribute('rx', '4');
    rect.setAttribute('class', 'mod');
    rect.dataset.path = r.module.path;
    rect.style.opacity = '0';
    rect.addEventListener('mouseenter', (e) => showTooltip(e, r.module));
    rect.addEventListener('mousemove', (e) => moveTooltip(e));
    rect.addEventListener('mouseleave', hideTooltip);
    rect.addEventListener('click', () => selectModule(r.module.path));
    svg.appendChild(rect);
    requestAnimationFrame(() => { rect.style.opacity = '0.88'; });
    // label if large enough
    if (r.w > 60 && r.h > 24) {
      const text = document.createElementNS(ns, 'text');
      text.setAttribute('x', r.x + 6);
      text.setAttribute('y', r.y + 16);
      text.setAttribute('fill', '#fff');
      text.setAttribute('font-size', '11');
      text.setAttribute('font-family', 'var(--mono)');
      text.textContent = shortName(r.module.path);
      svg.appendChild(text);
    }
  });
  // legend by package
  const legend = $('legend');
  const pkgs = snap.packages.slice(0, 12);
  legend.innerHTML = pkgs.map(p => `<span><i style="background:${hashColor(p.name)}"></i>${escapeHtml(p.name)} ${fmtBytes(p.size)}</span>`).join('');
}

function packageName(p) {
  const parts = p.split('/');
  const idx = parts.indexOf('node_modules');
  if (idx >= 0 && parts.length > idx + 1) {
    if (parts[idx + 1].startsWith('@') && parts.length > idx + 2) return parts[idx + 1] + '/' + parts[idx + 2];
    return parts[idx + 1];
  }
  return parts[0] || p;
}
function shortName(p) {
  const parts = p.split('/');
  return parts[parts.length - 1];
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

let tooltipEl;
function showTooltip(e, mod) {
  tooltipEl = $('tooltip');
  tooltipEl.hidden = false;
  tooltipEl.innerHTML = `<strong>${escapeHtml(mod.path)}</strong><br>${fmtBytes(mod.size)}${mod.gzip ? ' · gzip ' + fmtBytes(mod.gzip) : ''}`;
  moveTooltip(e);
}
function moveTooltip(e) {
  const t = $('tooltip');
  const wrap = document.querySelector('.treemap-wrap').getBoundingClientRect();
  t.style.left = `${e.clientX - wrap.left + 12}px`;
  t.style.top = `${e.clientY - wrap.top + 12}px`;
}
function hideTooltip() { $('tooltip').hidden = true; }

function selectModule(path) {
  selectedPath = path;
  const mod = current.modules.find(m => m.path === path);
  if (!mod) return;
  const view = $('detailView');
  view.innerHTML = `
    <div><span class="k">Path</span><br><code>${escapeHtml(mod.path)}</code></div>
    <div><span class="k">Size</span> ${fmtBytes(mod.size)}</div>
    <div><span class="k">Gzip</span> ${fmtBytes(mod.gzip || 0)}</div>
    <div><span class="k">Package</span> ${escapeHtml(packageName(mod.path))}</div>
    <div><span class="k">Imports</span> ${mod.imports.length ? mod.imports.map(escapeHtml).join(', ') : '—'}</div>
    <div><span class="k">Importers</span> ${mod.importers.length ? mod.importers.map(escapeHtml).join(', ') : '—'}</div>
  `;
  $('removalBtn').disabled = false;
}

function renderHeavy(snap) {
  const list = $('heavyList');
  list.innerHTML = snap.modules
    .slice().sort((a,b) => b.size - a.size).slice(0, 10)
    .map(m => `<li>${escapeHtml(shortName(m.path))} <span>${fmtBytes(m.size)}</span></li>`).join('');
}

function renderDuplicates(snap) {
  const list = $('dupList');
  if (!snap.duplicates.length) { list.innerHTML = '<li>None detected</li>'; return; }
  list.innerHTML = snap.duplicates.map(d => `<li>${escapeHtml(d.name)} <span>${d.moduleCount} modules · ${fmtBytes(d.size)}</span></li>`).join('');
}

function renderAll(snap) {
  current = snap;
  selectedPath = null;
  $('detailView').textContent = 'Click a rectangle.';
  $('removalBtn').disabled = true;
  $('removalView').textContent = '';
  renderStats(snap);
  renderTreemap(snap);
  renderHeavy(snap);
  renderDuplicates(snap);
  setStatus(`Analyzed ${snap.format}: ${snap.totals.modules} modules, ${fmtBytes(snap.totals.size)}.`);
}

async function analyzeCurrent() {
  const text = $('snapshotInput').value.trim();
  if (!text) { setStatus('Paste a snapshot first.'); return; }
  try {
    const snap = await api('/api/analyze', { text });
    renderAll(snap);
  } catch (e) {
    setStatus('Analyze failed: ' + e.message);
  }
}

async function loadDemo() {
  const format = $('formatSelect').value;
  const r = await api(`/api/demo?format=${encodeURIComponent(format)}`);
  $('snapshotInput').value = JSON.stringify(r.stats, null, 2);
  setStatus('Demo loaded. Click Analyze.');
}

async function doDiff() {
  const baseText = $('baseInput').value.trim();
  if (!baseText) { setStatus('Paste base snapshot first.'); return; }
  if (!current) { setStatus('Analyze current snapshot first.'); return; }
  try {
    const r = await api('/api/diff', { baseText, currentStats: current });
    const d = r;
    $('diffSummary').innerHTML = `
      Total ${fmtBytes(d.baseTotal)} → ${fmtBytes(d.currentTotal)} (${d.totalDelta >= 0 ? '+' : ''}${fmtBytes(d.totalDelta)})<br>
      Added ${d.summary.addedCount} (${fmtBytes(d.summary.addedBytes)}) · Removed ${d.summary.removedCount} (${fmtBytes(d.summary.removedBytes)}) · Changed ${d.summary.changedCount}
    `;
  } catch (e) {
    setStatus('Diff failed: ' + e.message);
  }
}

async function doRemoval() {
  if (!current || !selectedPath) return;
  try {
    const r = await api('/api/removal', { stats: current, target: selectedPath });
    const view = $('removalView');
    view.innerHTML = `
      <div><strong>${escapeHtml(r.target)}</strong></div>
      <div>Saved ${fmtBytes(r.savedBytes)} across ${r.removedCount} modules.</div>
      <div style="color:var(--muted)">${escapeHtml(r.note)}</div>
      <ul>${r.removed.map(m => `<li>${escapeHtml(m.path)} <span>${fmtBytes(m.size)}</span></li>`).join('')}</ul>
    `;
  } catch (e) {
    setStatus('Removal estimate failed: ' + e.message);
  }
}

$('demoBtn').addEventListener('click', loadDemo);
$('analyzeBtn').addEventListener('click', analyzeCurrent);
$('diffBtn').addEventListener('click', doDiff);
$('removalBtn').addEventListener('click', doRemoval);
$('themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('helpBtn').addEventListener('click', () => $('helpDialog').showModal());
$('closeHelp').addEventListener('click', () => $('helpDialog').close());

document.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return;
  if (e.key === 'd' || e.key === 'D') loadDemo();
  else if (e.key === 'a' || e.key === 'A') analyzeCurrent();
  else if (e.key === 't' || e.key === 'T') setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  else if (e.key === 'Escape') { selectedPath = null; $('detailView').textContent = 'Click a rectangle.'; $('removalBtn').disabled = true; }
});

// budget input live check
$('budgetInput').addEventListener('change', async () => {
  if (!current) return;
  const b = Number($('budgetInput').value);
  if (!b) return;
  try {
    const r = await api('/api/budget', { stats: current, budget: b });
    setStatus(r.ok ? `Within budget by ${fmtBytes(-r.overBy)}.` : `Over budget by ${fmtBytes(r.overBy)}.`);
  } catch {}
});

setStatus('Ready. Load demo or paste a snapshot.');