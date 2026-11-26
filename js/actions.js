'use strict';

function regenCode() {
  if (!els.code) return;
  if (state.codeOnly) {
    setStatus('только код: ' + (state.diagramKind || ''), 'ok');
    schedulePreview();
    saveSoon();
    return;
  }
  els.code.value = PumlGenerator.generate(state.diagram, { layoutHints: els.chkHints.checked });
  setStatus('синхронизировано', 'ok');
  schedulePreview();
  saveSoon();
}

function applyCode() {
  const raw = els.code.value;
  const info = detectDiagram(raw);
  let codeOnly = info.codeOnly;
  let kind = info.label || info.kind || 'UML';
  let parsed = null;
  if (!codeOnly) {
    try {
      parsed = PumlParser.parse(raw);
    } catch (err) {
      setStatus('ошибка разбора: ' + err.message, 'err');
      return;
    }
    if (!codeOnly && hasUnsupportedVisual(raw)) {
      codeOnly = true;
      kind = 'UML';
    }
    if (!codeOnly && hasRawContent(raw) && parsed.nodes.length === 0 && parsed.edges.length === 0) {
      codeOnly = true;
      kind = info.kind === 'uml' ? 'Только код' : info.label;
    }
  }
  pushUndo();
  state.selected = { type: null, id: null };
  if (codeOnly) {
    state.codeOnly = true;
    state.diagramKind = kind;
    state.rawCode = raw;
    state.diagram = emptyDiagram();
    els.code.value = raw;
    applyModeUI();
    renderAll();
    syncCodeFromState();
    setStatus('только код: ' + kind, 'ok');
  } else {
    state.codeOnly = false;
    state.rawCode = '';
    state.diagramKind = info.kind === 'uml' ? 'UML' : (info.label || 'UML');
    state.diagram = parsed;
    normalizeDiagram();
    applyModeUI();
    renderAll();
    regenCode();
    fitView();
    setStatus('код применён', 'ok');
  }
  schedulePreview();
}

function addNode() {
  if (state.codeOnly) return;
  pushUndo();
  const used = new Set(state.diagram.nodes.map(function (n) { return n.id; }));
  const id = PumlParser.sanitizeAlias('node', used);
  const rect = els.canvas.getBoundingClientRect();
  const center = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
  let x = Math.round(center.x - 90);
  let y = Math.round(center.y - 30);
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const clash = state.diagram.nodes.some(function (n) {
      return Math.abs(n.x - x) < 170 && Math.abs(n.y - y) < 90;
    });
    if (!clash) break;
    x += 45;
    y += 35;
  }
  const node = {
    id: id,
    label: 'Новый элемент',
    shape: 'class',
    stereotype: '',
    color: '',
    x: x,
    y: y,
    w: 0,
    h: 0,
    body: []
  };
  state.diagram.nodes.push(node);
  renderAll();
  regenCode();
  select('node', id);
}

function deleteSelection() {
  if (state.codeOnly) return;
  const sel = state.selected;
  if (!sel.type) return;
  pushUndo();
  if (sel.type === 'node') {
    state.diagram.nodes = state.diagram.nodes.filter(function (n) { return n.id !== sel.id; });
    state.diagram.edges = state.diagram.edges.filter(function (e) { return e.from !== sel.id && e.to !== sel.id; });
  } else if (sel.type === 'edge') {
    state.diagram.edges = state.diagram.edges.filter(function (e) { return e.id !== sel.id; });
  }
  state.selected = { type: null, id: null };
  renderAll();
  regenCode();
}

function tidy() {
  if (state.codeOnly) return;
  pushUndo();
  PumlParser.autoLayout(state.diagram.nodes, state.diagram.edges);
  renderAll();
  regenCode();
  fitView();
}

function renameNode(node, newLabel) {
  if (!node) return;
  const value = String(newLabel || '').trim();
  if (!value || value === node.label) return;
  beginEdit();
  node.label = value;
  refreshVisual();
  regenCode();
}

function renameAlias(node, newAlias) {
  if (!node) return;
  const used = new Set(state.diagram.nodes.filter(function (x) { return x !== node; }).map(function (x) { return x.id; }));
  const id = PumlParser.sanitizeAlias(newAlias, used);
  const old = node.id;
  if (id === old) return;
  beginEdit();
  node.id = id;
  state.diagram.edges.forEach(function (e) {
    if (e.from === old) e.from = id;
    if (e.to === old) e.to = id;
  });
  if (state.selected.id === old) state.selected.id = id;
  renderAll();
  regenCode();
}

function setMode(mode) {
  if (state.codeOnly) return;
  state.mode = mode;
  state.connectFrom = null;
  state.link = null;
  if (els.layerOverlay) els.layerOverlay.innerHTML = '';
  clearLinkTarget();
  els.btnConnect.classList.toggle('active', mode === 'connect');
  els.modeBadge.classList.toggle('hidden', mode !== 'connect');
  els.canvas.classList.toggle('connect-mode', mode === 'connect');
  updateModeBadge();
  refreshVisual();
}

function handleConnectClick(id) {
  if (!state.connectFrom) {
    state.connectFrom = id;
    updateModeBadge();
    renderNodes();
    return;
  }
  if (state.connectFrom === id) {
    state.connectFrom = null;
    updateModeBadge();
    renderNodes();
    return;
  }
  pushUndo();
  const edge = {
    id: 'e' + Date.now().toString(36),
    from: state.connectFrom,
    to: id,
    label: '',
    arrow: defaultArrowFor(state.connectFrom, id),
    fromMult: '',
    toMult: ''
  };
  state.diagram.edges.push(edge);
  state.connectFrom = null;
  setMode('select');
  renderAll();
  regenCode();
  select('edge', edge.id);
}

function undo() {
  if (!state.undo.length) return;
  state.redo.push(snapshot());
  restoreSnapshot(state.undo.pop());
  state.selected = { type: null, id: null };
  renderAll();
  syncCodeFromState();
  updateHistoryButtons();
}

function redo() {
  if (!state.redo.length) return;
  state.undo.push(snapshot());
  restoreSnapshot(state.redo.pop());
  state.selected = { type: null, id: null };
  renderAll();
  syncCodeFromState();
  updateHistoryButtons();
}

function exportPuml() {
  regenCode();
  download(fileSlug() + '.puml', els.code.value, 'text/plain;charset=utf-8');
}

function buildExportSvg() {
  const savedSel = state.selected;
  const savedConnect = state.connectFrom;
  state.selected = { type: null, id: null };
  state.connectFrom = null;
  renderNodes();
  renderEdges();
  const nodes = state.diagram.nodes;
  if (!nodes.length) {
    state.selected = savedSel;
    state.connectFrom = savedConnect;
    renderNodes();
    renderEdges();
    return null;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  nodes.forEach(function (n) {
    measureNode(n);
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.w);
    maxY = Math.max(maxY, n.y + n.h);
  });
  const pad = 40;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const clone = els.canvas.cloneNode(true);
  clone.setAttribute('xmlns', NS);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('viewBox', minX + ' ' + minY + ' ' + width + ' ' + height);
  const bg = clone.querySelector('#bg');
  if (bg) {
    bg.setAttribute('fill', '#0f172a');
    bg.setAttribute('x', String(minX));
    bg.setAttribute('y', String(minY));
    bg.setAttribute('width', String(width));
    bg.setAttribute('height', String(height));
  }
  const vp = clone.querySelector('#viewport');
  if (vp) vp.setAttribute('transform', 'translate(0,0) scale(1)');
  const style = document.createElementNS(NS, 'style');
  style.textContent = 'text{font-family:ui-sans-serif,system-ui,Segoe UI,Arial,sans-serif;}';
  clone.insertBefore(style, clone.firstChild);
  const xml = new XMLSerializer().serializeToString(clone);
  state.selected = savedSel;
  state.connectFrom = savedConnect;
  renderNodes();
  renderEdges();
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + xml;
}

function exportSvg() {
  if (state.codeOnly) {
    const url = previewUrl();
    setStatus('получаю SVG с сервера…', 'ok');
    fetch(url).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.text();
    }).then(function (svg) {
      download(fileSlug() + '.svg', svg, 'image/svg+xml;charset=utf-8');
      setStatus('SVG сохранён', 'ok');
    }).catch(function () {
      setStatus('не удалось получить SVG с PlantUML-сервера', 'err');
    });
    return;
  }
  const svg = buildExportSvg();
  if (!svg) return;
  download(fileSlug() + '.svg', svg, 'image/svg+xml;charset=utf-8');
}

function previewActive() {
  const pane = byId('tab-preview');
  return !!pane && pane.classList.contains('active');
}

function previewUrl() {
  let base = els.serverUrl.value.trim() || 'https://www.plantuml.com/plantuml';
  base = base.replace(/\/+$/, '');
  if (!/\/svg$/i.test(base)) base += '/svg';
  return base + '/~h' + toHex(els.code.value);
}

function updatePreview() {
  if (!previewActive()) return;
  els.previewError.classList.add('hidden');
  els.previewImg.classList.remove('hidden');
  els.previewImg.src = previewUrl();
}

function schedulePreview() {
  if (state.previewTimer) clearTimeout(state.previewTimer);
  state.previewTimer = setTimeout(function () {
    if (previewActive()) updatePreview();
  }, 900);
}

function importFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    els.code.value = String(reader.result || '');
    applyCode();
  };
  reader.readAsText(file, 'utf-8');
}

function copyCode() {
  const text = els.code.value;
  const done = function () {
    const prev = els.codeStatus.textContent;
    setStatus('скопировано', 'ok');
    setTimeout(function () { setStatus(prev || 'синхронизировано', 'ok'); }, 1200);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
  } else {
    fallbackCopy(text);
    done();
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (err) { /* ignore */ }
  document.body.removeChild(ta);
}

function loadExample() {
  pushUndo();
  state.codeOnly = false;
  state.diagramKind = 'UML';
  state.rawCode = '';
  state.diagram = PumlParser.parse(EXAMPLE);
  normalizeDiagram();
  state.selected = { type: null, id: null };
  applyModeUI();
  renderAll();
  regenCode();
  fitView();
}

function newDiagram() {
  pushUndo();
  state.codeOnly = false;
  state.diagramKind = 'UML';
  state.rawCode = '';
  state.diagram = { title: 'Новая диаграмма', direction: '', nodes: [], edges: [], extrasPre: [], extrasPost: [] };
  const used = new Set();
  state.diagram.nodes.push({
    id: PumlParser.sanitizeAlias('Первый', used),
    label: 'Первый элемент',
    shape: 'class',
    stereotype: '',
    color: '',
    x: 200,
    y: 160,
    w: 0,
    h: 0,
    body: []
  });
  state.selected = { type: 'node', id: state.diagram.nodes[0].id };
  applyModeUI();
  renderAll();
  regenCode();
  fitView();
}
