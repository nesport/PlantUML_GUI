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
  byId('btn-export-ddl').addEventListener('click', exportDdl);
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
    els.inColor.value = '#dbe8ff';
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

// Определяет конкретный атрибут ER-сущности под курсором (для связи «поле→поле»).
// Возвращает { nodeId, idx, field } или null, если курсор вне поля-строки.
function fieldRefAt(clientX, clientY) {
  const id = nodeIdAt(clientX, clientY);
  if (!id) return null;
  const n = findNode(id);
  if (!n || !isErShape(n)) return null;
  const w = screenToWorld(clientX, clientY);
  const rows = erRowLayout(n);
  let best = null;
  let bestD = Infinity;
  rows.forEach(function (r) {
    if (r.sep) return;
    const d = Math.abs(w.y - (n.y + r.y));
    if (d < bestD) { bestD = d; best = r; }
  });
  if (!best || bestD > 12) return null;
  return { nodeId: id, idx: best.idx, field: best.name };
}

function clearLinkTarget() {
  const list = els.layerNodes.querySelectorAll('.node.connect-target');
  for (let i = 0; i < list.length; i += 1) list[i].classList.remove('connect-target');
  const fl = els.layerNodes.querySelectorAll('.er-field.connect-field-target');
  for (let i = 0; i < fl.length; i += 1) fl[i].classList.remove('connect-field-target');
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
  let start;
  if (link.fromField) {
    // Превью от точки привязки к конкретному атрибуту источника.
    const toward = rt ? { cx: rt.cx, cy: rt.cy } : { cx: link.curX, cy: link.curY };
    const a = erFieldAnchor(from, link.fromField, toward);
    start = a || boundaryPoint(rf, { cx: end.x, cy: end.y });
  } else {
    start = boundaryPoint(rf, { cx: end.x, cy: end.y });
  }
  let endP = end;
  if (rt && link.targetField) {
    const a = erFieldAnchor(target, link.targetField, rf);
    endP = a || end;
  }
  const path = svgEl('path', {
    d: 'M ' + start.x + ' ' + start.y + ' L ' + endP.x + ' ' + endP.y,
    fill: 'none', stroke: '#4c8dff', 'stroke-width': 2,
    'stroke-dasharray': '7 5', 'marker-end': 'url(#m-arrow)'
  });
  path.style.pointerEvents = 'none';
  els.layerOverlay.appendChild(path);
}

function startLinkDrag(fromId, clientX, clientY, fromField) {
  const n = findNode(fromId);
  if (!n) return;
  clearLinkTarget();
  const w = screenToWorld(clientX, clientY);
  state.link = { from: fromId, curX: w.x, curY: w.y, target: null, fromField: fromField || '', targetField: '' };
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
  const fromField = link.fromField || '';
  const toField = link.targetField || '';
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
    toMult: '',
    fromField: fromField,
    toField: toField
  };
  state.diagram.edges.push(edge);
  renderAll();
  regenCode();
  select('edge', edge.id);
}

// ---- sequence drag-to-connect from a lifeline ----

function seqParticipantAt(wx) {
  // nearest participant by lifeline centre-x
  const parts = (state.diagram.seq && state.diagram.seq.participants) || [];
  let best = null;
  let bestD = Infinity;
  parts.forEach(function (p) {
    if (p._cx == null) return;
    const d = Math.abs(p._cx - wx);
    if (d < bestD) { bestD = d; best = p; }
  });
  return best;
}

function drawSeqLinkPreview() {
  if (!els.layerOverlay) return;
  els.layerOverlay.innerHTML = '';
  const link = state.seqLink;
  if (!link) return;
  const from = seqParticipant(link.from);
  if (!from || from._cx == null) return;
  const x1 = from._cx;
  const y = link.curY;
  const target = seqParticipantAt(link.curX);
  const endX = target && target.id !== link.from ? target._cx : link.curX;
  const path = svgEl('path', {
    d: 'M ' + x1 + ' ' + y + ' L ' + endX + ' ' + y,
    fill: 'none', stroke: '#4c8dff', 'stroke-width': 2,
    'stroke-dasharray': '7 5', 'marker-end': 'url(#m-arrow)'
  });
  path.style.pointerEvents = 'none';
  els.layerOverlay.appendChild(path);
}

function startSeqLinkDrag(id, clientX, clientY) {
  clearLinkTarget();
  const w = screenToWorld(clientX, clientY);
  state.seqLink = { from: id, curX: w.x, curY: w.y };
  updateModeBadge();
  drawSeqLinkPreview();
}

function cancelSeqLinkDrag() {
  state.seqLink = null;
  if (els.layerOverlay) els.layerOverlay.innerHTML = '';
  clearLinkTarget();
  updateModeBadge();
}

function finishSeqLinkDrag(clientX, clientY) {
  const link = state.seqLink;
  if (!link) return;
  const w = screenToWorld(clientX, clientY);
  const target = seqParticipantAt(w.x);
  const from = link.from;
  cancelSeqLinkDrag();
  if (!target || target.id === from) return;
  const seq = state.diagram.seq;
  if (!seq) return;
  pushUndo();
  const ev = {
    type: 'msg',
    id: 'm' + Date.now().toString(36),
    from: from,
    to: target.id,
    label: '',
    dashed: false,
    head: 'arrow'
  };
  seq.events.push(ev);
  renderAll();
  regenCode();
  select('seqmsg', ev.id);
  setStatus('добавлено сообщение', 'ok');
}

// ---- sequence message vertical drag (reorder) ----

function drawMsgDragPreview() {
  if (!els.layerOverlay) return;
  els.layerOverlay.innerHTML = '';
  const d = state.msgDrag;
  if (!d) return;
  const a = seqParticipant(d.from);
  const b = seqParticipant(d.to);
  if (!a || !b || a._cx == null || b._cx == null) return;
  const y = d.curY;
  const path = svgEl('path', {
    d: 'M ' + a._cx + ' ' + y + ' L ' + b._cx + ' ' + y,
    fill: 'none', stroke: '#d97706', 'stroke-width': 2,
    'stroke-dasharray': '6 4', 'stroke-linecap': 'round'
  });
  path.style.pointerEvents = 'none';
  els.layerOverlay.appendChild(path);
}

function startMsgDrag(id, clientY) {
  const ev = seqEvent(id);
  if (!ev) return;
  const w = screenToWorld(0, clientY);
  state.msgDrag = { id: id, curY: w.y, startY: ev._y, from: ev.from, to: ev.to, moved: false };
  drawMsgDragPreview();
}

function cancelMsgDrag() {
  state.msgDrag = null;
  if (els.layerOverlay) els.layerOverlay.innerHTML = '';
}

function finishMsgDrag(clientY) {
  const d = state.msgDrag;
  if (!d) return;
  const w = screenToWorld(0, clientY);
  const ev = seqEvent(d.id);
  const moved = d.moved;
  cancelMsgDrag();
  if (!moved) { select('seqmsg', d.id); return; }
  if (!ev) return;
  pushUndo();
  seqReorderMessage(ev, w.y);
  renderAll();
  regenCode();
  select('seqmsg', ev.id);
  setStatus('сообщение перемещено', 'ok');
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
    // Ручной resize ER-узла (расширение/удлинение): угловой/граничный хендл.
    const rz = ev.target.closest ? ev.target.closest('.resize-handle') : null;
    if (rz) {
      ev.preventDefault();
      ev.stopPropagation();
      const rn = findNode(id);
      if (!rn) return;
      const w = screenToWorld(ev.clientX, ev.clientY);
      select('node', id);
      state.resize = {
        id: id,
        dir: rz.getAttribute('data-dir'),
        startX: w.x,
        startY: w.y,
        baseW: rn.w,
        baseH: rn.h,
        before: snapshot(),
        moved: false
      };
      return;
    }
    // Поля ER-сущности перехватываются раньше, чем выбор/перетаскивание узла.
    const delF = ev.target.closest ? ev.target.closest('.field-del') : null;
    if (delF) {
      ev.preventDefault();
      ev.stopPropagation();
      deleteErField(delF.getAttribute('data-node'), parseInt(delF.getAttribute('data-idx'), 10));
      return;
    }
    const addF = ev.target.closest ? ev.target.closest('.field-add') : null;
    if (addF) {
      ev.preventDefault();
      ev.stopPropagation();
      addErField(addF.getAttribute('data-node'));
      return;
    }
    if (isSeq()) {
      if (state.mode === 'connect') {
        seqClickParticipant(id);
        return;
      }
      select('participant', id);
      return;
    }
    const port = ev.target.closest ? ev.target.closest('.node-port') : null;
    if (state.mode === 'connect') {
      // Клик по атрибуту ER-сущности в режиме «связь» — связь от конкретного поля.
      const erField = ev.target.closest ? ev.target.closest('.er-field') : null;
      if (erField && !port) {
        ev.preventDefault();
        ev.stopPropagation();
        const cn = findNode(id);
        const fi = parseInt(erField.getAttribute('data-idx'), 10);
        const fieldName = (cn && cn.body[fi] != null) ? erColumnName(cn.body[fi]) : '';
        startLinkDrag(id, ev.clientX, ev.clientY, fieldName);
        return;
      }
      startLinkDrag(id, ev.clientX, ev.clientY);
      return;
    }
    if (port) {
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
    const id = g.getAttribute('data-id');
    const lx = parseFloat(g.getAttribute('data-lx'));
    const ly = parseFloat(g.getAttribute('data-ly'));
    if (isSeq()) {
      const p = seqParticipant(id);
      if (!p) return;
      openInlineEditor({
        wx: lx, wy: ly, width: 180, value: p.label,
        onSubmit: function (v) { renameSeqParticipant(p, v); }
      });
      return;
    }
    const n = findNode(id);
    if (!n) return;
    // Двойной клик по атрибуту ER-сущности — редактирование поля на холсте.
    const fte = ev.target.closest ? ev.target.closest('.er-field') : null;
    if (fte) {
      const bi = parseInt(fte.getAttribute('data-idx'), 10);
      if (n.body && bi >= 0 && bi < n.body.length) {
        const m = measureNode(n);
        const rows = erRowLayout(n);
        const row = rows[bi] || null;
        openInlineEditor({
          wx: n.x + m.w / 2,
          wy: n.y + (row ? row.y : 10) - 5,
          width: Math.max(160, m.w * state.zoom + 14),
          value: String(n.body[bi]),
          onSubmit: function (v) {
            beginEdit();
            n.body[bi] = v;
            renderNodes();
            regenCode();
          }
        });
        return;
      }
    }
    const m = measureNode(n);
    openInlineEditor({
      wx: lx, wy: ly, width: Math.max(140, m.w * state.zoom + 14), value: n.label,
      onSubmit: function (v) { renameNode(n, v); }
    });
  });

  els.layerEdges.addEventListener('dblclick', function (ev) {
    if (isSeq()) {
      const g = ev.target.closest ? ev.target.closest('[data-kind="seqmsg"]') : null;
      if (!g) return;
      const e = seqEvent(g.getAttribute('data-id'));
      if (!e) return;
      const lx = parseFloat(g.getAttribute('data-lx'));
      const ly = parseFloat(g.getAttribute('data-ly'));
      openInlineEditor({
        wx: lx, wy: ly, width: 200, value: e.label || '',
        onSubmit: function (v) {
          beginEdit();
          e.label = v;
          renderSequence();
          regenCode();
        }
      });
      return;
    }
    const g = ev.target.closest ? ev.target.closest('[data-kind="edge"]') : null;
    if (!g) return;
    const e = findEdge(g.getAttribute('data-id'));
    if (!e) return;
    const lx = parseFloat(g.getAttribute('data-lx'));
    const ly = parseFloat(g.getAttribute('data-ly'));
    openInlineEditor({
      wx: lx, wy: ly, width: 200, value: e.label || '',
      onSubmit: function (v) {
        beginEdit();
        e.label = v;
        renderEdges();
        regenCode();
      }
    });
  });

  els.layerEdges.addEventListener('pointerdown', function (ev) {
    const del = ev.target.closest ? ev.target.closest('.edge-delete') : null;
    if (del) {
      ev.preventDefault();
      ev.stopPropagation();
      select(isSeq() ? 'seqmsg' : 'edge', del.getAttribute('data-edge-id'));
      deleteSelection();
      return;
    }
    if (isSeq()) {
      const lifeline = ev.target.closest ? ev.target.closest('[data-kind="lifeline"]') : null;
      if (lifeline) {
        ev.preventDefault();
        ev.stopPropagation();
        startSeqLinkDrag(lifeline.getAttribute('data-id'), ev.clientX, ev.clientY);
        return;
      }
      const target = ev.target.closest ? ev.target.closest('[data-kind="seqmsg"]') : null;
      if (!target) return;
      ev.preventDefault();
      ev.stopPropagation();
      const sid = target.getAttribute('data-id');
      select('seqmsg', sid);
      startMsgDrag(sid, ev.clientY);
      return;
    }
    const target = ev.target.closest ? ev.target.closest('[data-kind="edge"]') : null;
    if (!target) return;
    ev.preventDefault();
    ev.stopPropagation();
    select('edge', target.getAttribute('data-id'));
  });

  window.addEventListener('pointermove', function (ev) {
    if (state.seqLink) {
      const w = screenToWorld(ev.clientX, ev.clientY);
      state.seqLink.curX = w.x;
      state.seqLink.curY = w.y;
      drawSeqLinkPreview();
      return;
    }
    if (state.msgDrag) {
      const w = screenToWorld(0, ev.clientY);
      state.msgDrag.curY = w.y;
      if (Math.abs(w.y - state.msgDrag.startY) > 3) state.msgDrag.moved = true;
      drawMsgDragPreview();
      return;
    }
    if (state.link) {
      const w = screenToWorld(ev.clientX, ev.clientY);
      state.link.curX = w.x;
      state.link.curY = w.y;
      const overId = nodeIdAt(ev.clientX, ev.clientY);
      const target = overId && overId !== state.link.from ? overId : null;
      // Для связи «поле→поле» определяем конкретный атрибут-цель под курсором.
      let targetField = '';
      if (target) {
        const fr = fieldRefAt(ev.clientX, ev.clientY);
        if (fr && fr.nodeId === target) targetField = fr.field;
      }
      if (target !== state.link.target || targetField !== state.link.targetField) {
        state.link.target = target;
        state.link.targetField = targetField;
        clearLinkTarget();
        if (target) {
          const targetEl = nodeElement(target);
          if (targetEl) targetEl.classList.add('connect-target');
          if (targetField) {
            const fl = targetEl.querySelectorAll('.er-field');
            for (let i = 0; i < fl.length; i += 1) {
              if (erColumnName((findNode(target) || { body: [] }).body[parseInt(fl[i].getAttribute('data-idx'), 10)] || '') === targetField) {
                fl[i].classList.add('connect-field-target');
              }
            }
          }
        }
      }
      drawLinkPreview();
      return;
    }
    if (state.resize) {
      const rn = findNode(state.resize.id);
      if (rn) {
        const w = screenToWorld(ev.clientX, ev.clientY);
        const dx = w.x - state.resize.startX;
        const dy = w.y - state.resize.startY;
        if (Math.abs(dx) + Math.abs(dy) > 2) state.resize.moved = true;
        const dir = state.resize.dir;
        let ow = state.resize.baseW;
        let oh = state.resize.baseH;
        if (dir === 'w' || dir === 'se') ow = Math.max(120, state.resize.baseW + dx);
        if (dir === 'h' || dir === 'se') oh = Math.max(48, state.resize.baseH + dy);
        rn.ow = Math.ceil(ow);
        rn.oh = Math.ceil(oh);
        scheduleVisual(true);
      }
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
    if (state.seqLink) {
      finishSeqLinkDrag(ev.clientX, ev.clientY);
      return;
    }
    if (state.msgDrag) {
      finishMsgDrag(ev.clientY);
      return;
    }
    if (state.link) {
      finishLinkDrag(ev.clientX, ev.clientY);
      return;
    }
    if (state.resize) {
      if (state.resize.moved) {
        state.undo.push(state.resize.before);
        if (state.undo.length > 150) state.undo.shift();
        state.redo.length = 0;
        updateHistoryButtons();
        regenCode();
      }
      state.resize = null;
      renderAll();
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
    if (state.seqLink) cancelSeqLinkDrag();
    if (state.msgDrag) cancelMsgDrag();
    if (state.link) cancelLinkDrag();
    if (state.resize) state.resize = null;
  });

  window.addEventListener('blur', function () {
    if (state.seqLink) cancelSeqLinkDrag();
    if (state.msgDrag) cancelMsgDrag();
    if (state.link) cancelLinkDrag();
    if (state.resize) state.resize = null;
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
    if (isSeq()) {
      const p = seqParticipant(state.selected.id);
      if (!p) return;
      beginEdit();
      p.label = els.inLabel.value;
      renderSequence();
      updateNodeList();
      regenCode();
      return;
    }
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
    if (isSeq()) {
      const p = seqParticipant(state.selected.id);
      if (!p) return;
      renameSeqAlias(p, els.inAlias.value);
      updateInspector();
      return;
    }
    const n = findNode(state.selected.id);
    if (!n) return;
    renameAlias(n, els.inAlias.value);
    updateInspector();
  });
  els.inShape.addEventListener('change', function () {
    if (isSeq()) {
      const p = seqParticipant(state.selected.id);
      if (!p) return;
      beginEdit();
      p.shape = els.inShape.value;
      renderAll();
      regenCode();
      return;
    }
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
    if (isSeq()) {
      const p = seqParticipant(state.selected.id);
      if (!p) return;
      beginEdit();
      p.color = els.inColor.value;
      renderSequence();
      regenCode();
      return;
    }
    const n = findNode(state.selected.id);
    if (!n) return;
    beginEdit();
    n.color = els.inColor.value;
    renderNodes();
    regenCode();
  });
  els.inEdgeLabel.addEventListener('input', function () {
    if (isSeq()) {
      const e = seqEvent(state.selected.id);
      if (!e) return;
      beginEdit();
      e.label = els.inEdgeLabel.value;
      renderSequence();
      regenCode();
      return;
    }
    const e = findEdge(state.selected.id);
    if (!e) return;
    beginEdit();
    e.label = els.inEdgeLabel.value;
    renderEdges();
    regenCode();
  });
  els.inEdgeArrow.addEventListener('change', function () {
    if (isSeq()) {
      const e = seqEvent(state.selected.id);
      if (!e) return;
      const spec = PumlParser.decodeSeqArrow(els.inEdgeArrow.value);
      if (!spec) return;
      beginEdit();
      e.arrow = els.inEdgeArrow.value;
      e.dashed = spec.dashed;
      e.head = spec.head;
      renderSequence();
      regenCode();
      return;
    }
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

const PANEL_CFG = {
  left:  { min: 180, max: 520, col: '--w-left' },
  right: { min: 260, max: 680, col: '--w-right' }
};

function wirePanels() {
  const main = byId('main');
  if (!main) return;
  const rootStyle = document.documentElement.style;

  function save(key, val) {
    try { localStorage.setItem('plantuml-gui-' + key, String(val)); } catch (err) { /* ignore */ }
  }

  function setCollapsed(side, collapsed) {
    main.classList.toggle(side + '-collapsed', collapsed);
    const btn = main.querySelector('.resizer[data-side="' + side + '"] .resize-btn');
    if (btn) {
      const left = side === 'left';
      const label = left ? 'панель свойств' : 'панель кода';
      btn.textContent = collapsed ? (left ? '\u00BB' : '\u00AB') : (left ? '\u00AB' : '\u00BB');
      btn.title = (collapsed ? 'Развернуть ' : 'Скрыть ') + label;
    }
    save(side + '-collapsed', collapsed ? '1' : '0');
    requestAnimationFrame(function () {
      if (typeof window.fitView === 'function') window.fitView();
    });
  }

  document.querySelectorAll('.resizer').forEach(function (rz) {
    const side = rz.getAttribute('data-side');
    const cfg = PANEL_CFG[side];
    const btn = rz.querySelector('.resize-btn');

    if (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setCollapsed(side, !main.classList.contains(side + '-collapsed'));
      });
      btn.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    }

    rz.addEventListener('mousedown', function (e) {
      if (e.target && e.target.closest && e.target.closest('.resize-btn')) return;
      e.preventDefault();
      const mainRect = main.getBoundingClientRect();
      function onMove(ev) {
        let w = side === 'left' ? (ev.clientX - mainRect.left) : (mainRect.right - ev.clientX);
        w = Math.max(cfg.min, Math.min(cfg.max, w));
        rootStyle.setProperty(cfg.col, w + 'px');
        save(side + '-width', String(Math.round(w)));
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.classList.remove('resizing');
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      document.body.classList.add('resizing');
    });
  });

  ['left', 'right'].forEach(function (side) {
    const cfg = PANEL_CFG[side];
    try {
      const w = parseFloat(localStorage.getItem('plantuml-gui-' + side + '-width'));
      if (!isNaN(w)) rootStyle.setProperty(cfg.col, Math.max(cfg.min, Math.min(cfg.max, w)) + 'px');
      if (localStorage.getItem('plantuml-gui-' + side + '-collapsed') === '1') setCollapsed(side, true);
    } catch (err) { /* ignore */ }
  });
}

function init() {
  cacheEls();
  populateTemplates();
  wireToolbar();
  wireCanvas();
  wireInspector();
  wireKeyboard();
  wirePanels();
  updateHistoryButtons();

  try {
    const server = localStorage.getItem(SERVER_KEY);
    if (server) els.serverUrl.value = server;
  } catch (err) { /* ignore */ }
  if (!els.serverUrl.value && typeof window !== 'undefined' && window.PLANTUML_SERVER) {
    els.serverUrl.value = window.PLANTUML_SERVER;
  }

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

  // Swap primitive fallbacks for the genuine PlantUML SVG shapes once fetched.
  if (window.PumlShape && PumlShape.preloadShapes) {
    PumlShape.preloadShapes().then(function () {
      renderAll();
    });
  }
}

document.addEventListener('DOMContentLoaded', init);
