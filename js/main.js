'use strict';

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === name);
  });
  document.querySelectorAll('.tabpane').forEach(function (pane) {
    pane.classList.toggle('active', pane.id === 'tab-' + name);
  });
  if (name === 'preview') updatePreview();
}

function populateTemplates() {
  if (!els.templateSelect || !window.PumlTemplates) return;
  [
    { id: 'visual', label: 'Визуальные' },
    { id: 'code', label: 'Только код' }
  ].forEach(function (group) {
    const items = window.PumlTemplates.list.filter(function (t) { return t.group === group.id; });
    if (!items.length) return;
    const og = document.createElement('optgroup');
    og.label = group.label;
    items.forEach(function (tpl) {
      const opt = document.createElement('option');
      opt.value = tpl.id;
      opt.textContent = tpl.label;
      og.appendChild(opt);
    });
    els.templateSelect.appendChild(og);
  });
}

function wireToolbar() {
  byId('btn-new').addEventListener('click', newDiagram);
  byId('btn-example').addEventListener('click', loadExample);
  byId('btn-import').addEventListener('click', function () { els.fileInput.click(); });
  els.fileInput.addEventListener('change', function () {
    if (els.fileInput.files && els.fileInput.files[0]) importFile(els.fileInput.files[0]);
    els.fileInput.value = '';
  });
  byId('btn-export-puml').addEventListener('click', exportPuml);
  byId('btn-export-svg').addEventListener('click', exportSvg);
  byId('btn-add-node').addEventListener('click', addNode);
  byId('btn-connect').addEventListener('click', function () {
    setMode(state.mode === 'connect' ? 'select' : 'connect');
  });
  byId('btn-delete').addEventListener('click', deleteSelection);
  byId('btn-tidy').addEventListener('click', tidy);
  byId('btn-undo').addEventListener('click', undo);
  byId('btn-redo').addEventListener('click', redo);
  byId('btn-zoom-out').addEventListener('click', function () { zoomBy(0.85); });
  byId('btn-zoom-in').addEventListener('click', function () { zoomBy(1.15); });
  byId('btn-fit').addEventListener('click', fitView);
  byId('btn-apply').addEventListener('click', applyCode);
  if (els.templateSelect) {
    els.templateSelect.addEventListener('change', function () {
      const id = this.value;
      this.value = '';
      if (!id) return;
      const tpl = window.PumlTemplates && window.PumlTemplates.get(id);
      if (!tpl) return;
      els.code.value = tpl.code;
      applyCode();
      setStatus('шаблон: ' + tpl.label, 'ok');
    });
  }
  byId('btn-copy').addEventListener('click', copyCode);
  byId('btn-refresh-preview').addEventListener('click', updatePreview);
  byId('btn-del-node').addEventListener('click', deleteSelection);
  byId('btn-del-edge').addEventListener('click', deleteSelection);
  byId('btn-color-clear').addEventListener('click', function () {
    const n = findNode(state.selected.id);
    if (!n) return;
    beginEdit();
    n.color = '';
    els.inColor.value = '#1f3a5f';
    renderNodes();
    regenCode();
  });
  els.chkHints.addEventListener('change', regenCode);
  els.code.addEventListener('input', function () {
    setStatus('изменено — нажмите «Применить код»', 'dirty');
  });
  els.serverUrl.addEventListener('change', function () {
    try { localStorage.setItem(SERVER_KEY, els.serverUrl.value.trim()); } catch (err) { /* ignore */ }
    updatePreview();
  });
  els.previewImg.addEventListener('load', function () {
    els.previewError.classList.add('hidden');
    els.previewImg.classList.remove('hidden');
  });
  els.previewImg.addEventListener('error', function () {
    els.previewImg.classList.add('hidden');
    els.previewError.classList.remove('hidden');
    els.previewError.textContent = 'Не удалось получить превью с PlantUML-сервера. Проверьте адрес и доступ к сети.';
  });
  document.querySelectorAll('.tab').forEach(function (btn) {
    btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-tab')); });
  });
}

function nodeElement(id) {
  const list = els.layerNodes.querySelectorAll('.node');
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].getAttribute('data-id') === id) return list[i];
  }
  return null;
}

function nodeIdAt(clientX, clientY) {
  const el = document.elementFromPoint(clientX, clientY);
  if (!el || !el.closest) return null;
  const g = el.closest('.node');
  return g ? g.getAttribute('data-id') : null;
}

function clearLinkTarget() {
  const list = els.layerNodes.querySelectorAll('.node.connect-target');
  for (let i = 0; i < list.length; i += 1) list[i].classList.remove('connect-target');
}

function drawLinkPreview() {
  if (!els.layerOverlay) return;
  els.layerOverlay.innerHTML = '';
  const link = state.link;
  if (!link) return;
  const from = findNode(link.from);
  if (!from) return;
  const rf = rectOf(from);
  const target = link.target ? findNode(link.target) : null;
  const rt = target ? rectOf(target) : null;
  const end = rt ? boundaryPoint(rt, rf) : { x: link.curX, y: link.curY };
  const start = boundaryPoint(rf, { cx: end.x, cy: end.y });
  const path = svgEl('path', {
    d: 'M ' + start.x + ' ' + start.y + ' L ' + end.x + ' ' + end.y,
    fill: 'none', stroke: '#4c8dff', 'stroke-width': 2,
    'stroke-dasharray': '7 5', 'marker-end': 'url(#m-arrow)'
  });
  path.style.pointerEvents = 'none';
  els.layerOverlay.appendChild(path);
}

function startLinkDrag(fromId, clientX, clientY) {
  const n = findNode(fromId);
  if (!n) return;
  clearLinkTarget();
  const w = screenToWorld(clientX, clientY);
  state.link = { from: fromId, curX: w.x, curY: w.y, target: null };
  updateModeBadge();
  drawLinkPreview();
}

function cancelLinkDrag() {
  state.link = null;
  if (els.layerOverlay) els.layerOverlay.innerHTML = '';
  clearLinkTarget();
  updateModeBadge();
}

function finishLinkDrag(clientX, clientY) {
  const link = state.link;
  if (!link) return;
  const target = link.target || nodeIdAt(clientX, clientY);
  const from = link.from;
  cancelLinkDrag();
  if (!target || target === from) return;
  if (!findNode(from) || !findNode(target)) return;
  pushUndo();
  const edge = {
    id: 'e' + Date.now().toString(36),
    from: from,
    to: target,
    label: '',
    arrow: defaultArrowFor(from, target),
    fromMult: '',
    toMult: ''
  };
  state.diagram.edges.push(edge);
  renderAll();
  regenCode();
  select('edge', edge.id);
}

function wireCanvas() {
  els.canvas.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    const rect = els.canvas.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    const before = screenToWorld(ev.clientX, ev.clientY);
    const factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
    state.zoom = Math.max(0.2, Math.min(2.5, state.zoom * factor));
    state.panX = cx - before.x * state.zoom;
    state.panY = cy - before.y * state.zoom;
    applyTransform();
  }, { passive: false });

  els.canvas.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0 && ev.button !== 1) return;
    const isBg = ev.target === els.bg || ev.target === els.canvas || (ev.target.tagName && ev.target.tagName.toLowerCase() === 'svg');
    if (!isBg) return;
    state.pan = { x: ev.clientX, y: ev.clientY, baseX: state.panX, baseY: state.panY, moved: false };
  });

  els.layerNodes.addEventListener('pointerdown', function (ev) {
    const g = ev.target.closest ? ev.target.closest('.node') : null;
    if (!g) return;
    ev.preventDefault();
    ev.stopPropagation();
    const id = g.getAttribute('data-id');
    const port = ev.target.closest ? ev.target.closest('.node-port') : null;
    if (port || state.mode === 'connect') {
      startLinkDrag(id, ev.clientX, ev.clientY);
      return;
    }
    const n = findNode(id);
    if (!n) return;
    select('node', id);
    const w = screenToWorld(ev.clientX, ev.clientY);
    state.drag = { id: id, offX: w.x - n.x, offY: w.y - n.y, before: snapshot(), moved: false };
  });

  els.layerNodes.addEventListener('dblclick', function (ev) {
    const g = ev.target.closest ? ev.target.closest('.node') : null;
    if (!g) return;
    const n = findNode(g.getAttribute('data-id'));
    if (!n) return;
    const value = window.prompt('Название элемента', n.label);
    if (value != null) renameNode(n, value);
  });

  els.layerEdges.addEventListener('pointerdown', function (ev) {
    const del = ev.target.closest ? ev.target.closest('.edge-delete') : null;
    if (del) {
      ev.preventDefault();
      ev.stopPropagation();
      select('edge', del.getAttribute('data-edge-id'));
      deleteSelection();
      return;
    }
    const target = ev.target.closest ? ev.target.closest('[data-kind="edge"]') : null;
    if (!target) return;
    ev.preventDefault();
    ev.stopPropagation();
    select('edge', target.getAttribute('data-id'));
  });

  window.addEventListener('pointermove', function (ev) {
    if (state.link) {
      const w = screenToWorld(ev.clientX, ev.clientY);
      state.link.curX = w.x;
      state.link.curY = w.y;
      const overId = nodeIdAt(ev.clientX, ev.clientY);
      const target = overId && overId !== state.link.from ? overId : null;
      if (target !== state.link.target) {
        state.link.target = target;
        clearLinkTarget();
        if (target) {
          const targetEl = nodeElement(target);
          if (targetEl) targetEl.classList.add('connect-target');
        }
      }
      drawLinkPreview();
      return;
    }
    if (state.drag) {
      const n = findNode(state.drag.id);
      if (n) {
        const w = screenToWorld(ev.clientX, ev.clientY);
        n.x = Math.round(w.x - state.drag.offX);
        n.y = Math.round(w.y - state.drag.offY);
        state.drag.moved = true;
        scheduleVisual(true);
      }
      return;
    }
    if (state.pan) {
      const dx = ev.clientX - state.pan.x;
      const dy = ev.clientY - state.pan.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) state.pan.moved = true;
      state.panX = state.pan.baseX + dx;
      state.panY = state.pan.baseY + dy;
      applyTransform();
    }
  });

  window.addEventListener('pointerup', function (ev) {
    if (state.link) {
      finishLinkDrag(ev.clientX, ev.clientY);
      return;
    }
    if (state.drag) {
      if (state.drag.moved) {
        state.undo.push(state.drag.before);
        if (state.undo.length > 150) state.undo.shift();
        state.redo.length = 0;
        updateHistoryButtons();
        regenCode();
      }
      state.drag = null;
    }
    if (state.pan) {
      if (!state.pan.moved) select(null);
      state.pan = null;
    }
  });

  window.addEventListener('pointercancel', function () {
    if (state.link) cancelLinkDrag();
  });

  window.addEventListener('blur', function () {
    if (state.link) cancelLinkDrag();
  });

  window.addEventListener('resize', applyTransform);
}

function wireInspector() {
  els.inTitle.addEventListener('input', function () {
    beginEdit();
    state.diagram.title = els.inTitle.value;
    regenCode();
  });
  els.inDirection.addEventListener('change', function () {
    beginEdit();
    state.diagram.direction = els.inDirection.value;
    regenCode();
  });
  els.inLabel.addEventListener('input', function () {
    const n = findNode(state.selected.id);
    if (!n) return;
    beginEdit();
    n.label = els.inLabel.value;
    renderNodes();
    renderEdges();
    updateNodeList();
    regenCode();
  });
  els.inAlias.addEventListener('change', function () {
    const n = findNode(state.selected.id);
    if (!n) return;
    renameAlias(n, els.inAlias.value);
    updateInspector();
  });
  els.inShape.addEventListener('change', function () {
    const n = findNode(state.selected.id);
    if (!n) return;
    beginEdit();
    n.shape = els.inShape.value;
    renderAll();
    regenCode();
  });
  els.inStereo.addEventListener('input', function () {
    const n = findNode(state.selected.id);
    if (!n) return;
    beginEdit();
    n.stereotype = els.inStereo.value;
    renderNodes();
    regenCode();
  });
  els.inColor.addEventListener('input', function () {
    const n = findNode(state.selected.id);
    if (!n) return;
    beginEdit();
    n.color = els.inColor.value;
    renderNodes();
    regenCode();
  });
  els.inEdgeLabel.addEventListener('input', function () {
    const e = findEdge(state.selected.id);
    if (!e) return;
    beginEdit();
    e.label = els.inEdgeLabel.value;
    renderEdges();
    regenCode();
  });
  els.inEdgeArrow.addEventListener('change', function () {
    const e = findEdge(state.selected.id);
    if (!e) return;
    beginEdit();
    e.arrow = els.inEdgeArrow.value;
    renderEdges();
    regenCode();
  });
  document.addEventListener('focusout', function () {
    state.editPushed = false;
  });
}

function wireKeyboard() {
  document.addEventListener('keydown', function (ev) {
    const tag = String((ev.target && ev.target.tagName) || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable);
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      if (ev.shiftKey) redo(); else undo();
      return;
    }
    if (mod && ev.key.toLowerCase() === 'y') {
      ev.preventDefault();
      redo();
      return;
    }
    if (mod && ev.key === 'Enter') {
      ev.preventDefault();
      applyCode();
      return;
    }
    if (mod && ev.key.toLowerCase() === 's') {
      ev.preventDefault();
      exportPuml();
      return;
    }
    if (ev.key === 'Escape') {
      if (state.link) cancelLinkDrag();
      else if (state.mode === 'connect') setMode('select');
      else select(null);
      return;
    }
    if (!typing && (ev.key === 'Delete' || ev.key === 'Backspace')) {
      ev.preventDefault();
      deleteSelection();
    }
  });
}

function init() {
  cacheEls();
  populateTemplates();
  wireToolbar();
  wireCanvas();
  wireInspector();
  wireKeyboard();
  updateHistoryButtons();

  try {
    const server = localStorage.getItem(SERVER_KEY);
    if (server) els.serverUrl.value = server;
  } catch (err) { /* ignore */ }

  let loaded = false;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data = JSON.parse(stored);
      if (data && typeof data === 'object' && data.diagram) {
        state.codeOnly = !!data.codeOnly;
        state.diagramKind = data.kind || 'UML';
        state.rawCode = data.rawCode || '';
        state.diagram = data.diagram;
      } else {
        state.codeOnly = false;
        state.diagramKind = 'UML';
        state.rawCode = '';
        state.diagram = data;
      }
      loaded = true;
    }
  } catch (err) {
    loaded = false;
  }
  if (!loaded) {
    state.codeOnly = false;
    state.diagramKind = 'UML';
    state.rawCode = '';
    state.diagram = PumlParser.parse(EXAMPLE);
  }

  normalizeDiagram();
  if (state.codeOnly) els.code.value = state.rawCode || '';
  applyModeUI();
  renderAll();
  if (state.codeOnly) syncCodeFromState();
  else regenCode();
  if (!state.codeOnly) setMode('select');
  updateHistoryButtons();
  requestAnimationFrame(function () { fitView(); });
}

document.addEventListener('DOMContentLoaded', init);
