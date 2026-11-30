'use strict';

function regenCode() {
  if (!els.code) return;
  if (state.codeOnly) {
    setStatus('только код: ' + (state.diagramKind || ''), 'ok');
    schedulePreview();
    saveSoon();
    return;
  }
  if (isSeq()) {
    els.code.value = PumlGenerator.generateSeq(state.diagram);
  } else if (isC4()) {
    els.code.value = PumlGenerator.generateC4(state.diagram);
  } else if (isMindmap()) {
    els.code.value = PumlGenerator.generateMindmap(state.diagram);
  } else {
    els.code.value = PumlGenerator.generate(state.diagram, { layoutHints: els.chkHints.checked });
  }
  setStatus('синхронизировано', 'ok');
  schedulePreview();
  saveSoon();
}

function showLintErrors(issues) {
  const parts = issues.map(function (e) {
    return 'строка ' + e.line + ', столбец ' + e.col + ': ' + e.message;
  });
  // Очищаем холст от предыдущей диаграммы, чтобы старые узлы не просвечивали.
  if (els.layerNodes) els.layerNodes.innerHTML = '';
  if (els.layerEdges) els.layerEdges.innerHTML = '';
  if (els.layerOverlay) els.layerOverlay.innerHTML = '';
  if (state) state.selected = { type: null, id: null };
  if (typeof updateInspector === 'function') updateInspector();
  if (els.canvasEmpty) els.canvasEmpty.classList.remove('hidden');
  if (els.canvasEmptyTitle) els.canvasEmptyTitle.textContent = 'Ошибка в коде (' + issues.length + ')';
  if (els.canvasEmptyText) els.canvasEmptyText.textContent = parts.join('\n');
  if (els.typeBadge) els.typeBadge.textContent = 'Ошибка';
  setStatus('ошибка в коде: ' + issues[0].message + ' (стр. ' + issues[0].line + ', столб. ' + issues[0].col + ')', 'err');
}

function applyCode() {
  const raw = els.code.value;
  const info = detectDiagram(raw);
  // Проверка опечаток в ключевых словах деклараций (actr → actor и т.п.)
  const lintIssues = (info && !info.codeOnly) ? PumlParser.lint(raw) : [];
  if (lintIssues.length) {
    showLintErrors(lintIssues);
    return;
  }
  let codeOnly = info.codeOnly;
  let kind = info.label || info.kind || 'UML';
  let parsed = null;
  if (info.kind === 'sequence' && !info.codeOnly) {
    try {
      parsed = PumlParser.parseSeq(raw);
    } catch (err) {
      setStatus('ошибка разбора: ' + err.message, 'err');
      return;
    }
    pushUndo();
    state.selected = { type: null, id: null };
    state.codeOnly = false;
    state.rawCode = '';
    state.diagramKind = 'Sequence';
    state.diagram = parsed;
    normalizeDiagram();
    applyModeUI();
    renderAll();
    regenCode();
    fitView();
    setStatus('код применён (sequence)', 'ok');
    schedulePreview();
    return;
  }
  if (info.kind === 'c4' && !info.codeOnly) {
    try {
      parsed = PumlParser.parseC4(raw);
    } catch (err) {
      setStatus('ошибка разбора: ' + err.message, 'err');
      return;
    }
    pushUndo();
    state.selected = { type: null, id: null };
    state.codeOnly = false;
    state.rawCode = '';
    state.diagramKind = 'C4';
    state.diagram = parsed;
    normalizeDiagram();
    applyModeUI();
    renderAll();
    regenCode();
    fitView();
    setStatus('код применён (C4)', 'ok');
    schedulePreview();
    return;
  }
  if (info.kind === 'mindmap' && !info.codeOnly) {
    try {
      parsed = PumlParser.parseMindmap(raw);
    } catch (err) {
      setStatus('ошибка разбора: ' + err.message, 'err');
      return;
    }
    parsed.isMindmap = true;
    pushUndo();
    state.selected = { type: null, id: null };
    state.codeOnly = false;
    state.rawCode = '';
    state.diagramKind = 'MindMap';
    state.diagram = parsed;
    normalizeDiagram();
    applyModeUI();
    renderAll();
    regenCode();
    fitView();
    setStatus('код применён (mindmap)', 'ok');
    schedulePreview();
    return;
  }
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
  // В sequence-диаграмме «+ Узел» добавляет участника/систему.
  if (isSeq()) {
    pushUndo();
    const seq = state.diagram.seq;
    const list = Array.isArray(seq.participants) ? seq.participants : [];
    const used = new Set(list.map(function (p) { return p.id; }));
    const id = PumlParser.sanitizeAlias('node', used);
    const p = {
      id: id,
      label: 'Новый участник',
      shape: 'participant',
      color: '',
      order: list.length
    };
    seq.participants.push(p);
    renderAll();
    regenCode();
    select('participant', id);
    return;
  }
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
  if (isSeq()) {
    if (sel.type === 'participant') {
      state.diagram.seq.participants = state.diagram.seq.participants.filter(function (p) { return p.id !== sel.id; });
      state.diagram.seq.events = state.diagram.seq.events.filter(function (e) {
        return e.from !== sel.id && e.to !== sel.id && e.target !== sel.id;
      });
    } else if (sel.type === 'seqmsg') {
      state.diagram.seq.events = state.diagram.seq.events.filter(function (e) { return e.id !== sel.id; });
    }
    state.selected = { type: null, id: null };
    renderAll();
    regenCode();
    return;
  }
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

function renameSeqParticipant(p, newLabel) {
  if (!p) return;
  const value = String(newLabel || '').trim();
  if (!value || value === p.label) return;
  beginEdit();
  p.label = value;
  refreshVisual();
  regenCode();
}

function renameSeqAlias(p, newAlias) {
  if (!p) return;
  const used = new Set(state.diagram.seq.participants.filter(function (x) { return x !== p; }).map(function (x) { return x.id; }));
  const id = PumlParser.sanitizeAlias(newAlias, used);
  const old = p.id;
  if (id === old) return;
  beginEdit();
  p.id = id;
  state.diagram.seq.events.forEach(function (e) {
    if (e.from === old) e.from = id;
    if (e.to === old) e.to = id;
    if (e.target === old) e.target = id;
  });
  if (state.selected.id === old) state.selected.id = id;
  renderAll();
  regenCode();
}

function seqClickParticipant(id) {
  if (!state.seqFrom) {
    state.seqFrom = id;
    updateModeBadge();
    refreshVisual();
    return;
  }
  if (state.seqFrom === id) {
    state.seqFrom = null;
    updateModeBadge();
    refreshVisual();
    return;
  }
  const from = state.seqFrom;
  state.seqFrom = null;
  pushUndo();
  const ev = {
    type: 'msg',
    id: 'm' + Date.now().toString(36),
    from: from,
    to: id,
    label: '',
    dashed: false,
    head: 'arrow'
  };
  state.diagram.seq.events.push(ev);
  renderAll();
  regenCode();
  select('seqmsg', ev.id);
  updateModeBadge();
  setStatus('добавлено сообщение', 'ok');
}

function setMode(mode) {
  if (state.codeOnly) return;
  state.mode = mode;
  state.connectFrom = null;
  state.seqFrom = null;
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

function nowStamp() {
  const d = new Date();
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
    ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

// Формат даты-времени, безопасный для имени файла: ГГГГММДД-ЧЧММСС.
function nowStampFile() {
  const d = new Date();
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
    '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

function exportPuml() {
  regenCode();
  download(fileSlug() + '-' + nowStampFile() + '.puml', els.code.value, 'text/plain;charset=utf-8');
}

// ---------------------------------------------------------------------------
// ER: добавление/удаление атрибута прямо на холсте
// ---------------------------------------------------------------------------
function isErShape(n) {
  return !!(n && (n.shape === 'entity' || n.shape === 'relationship'));
}

function addErField(nodeId) {
  if (state.codeOnly) return;
  const n = findNode(nodeId);
  if (!n || !isErShape(n)) return;
  beginEdit();
  if (!Array.isArray(n.body)) n.body = [];
  // Отделяем ключевые поля от новых обычных `--`-разделителем, если его ещё нет.
  ensureErSeparator(n);
  n.body.push('new_field : varchar');
  renderNodes();
  regenCode();
  state.editPushed = false;
  setStatus('атрибут добавлен', 'ok');
}

// Гарантирует наличие `--`-разделителя между блоком ключевых полей и обычными
// атрибутами сущности. Разделитель вставляется в конец блока ключевых полей
// (поля с `*`/`#`-маркером или тэгами <<PK>>/<<FK>>), если его ещё нет.
function ensureErSeparator(n) {
  if (!Array.isArray(n.body)) n.body = [];
  if (n.body.some(isErSeparator)) return;
  let lastKey = -1;
  for (let i = 0; i < n.body.length; i += 1) {
    const t = String(n.body[i]).trim();
    if (!t || isErSeparator(t)) continue;
    const f = parseErFieldLine(t);
    if (f && (f.pk || f.fk)) lastKey = i;
  }
  if (lastKey >= 0) n.body.splice(lastKey + 1, 0, '--');
}

function deleteErField(nodeId, idx) {
  if (state.codeOnly) return;
  const n = findNode(nodeId);
  if (!n || !isErShape(n)) return;
  if (!Array.isArray(n.body)) return;
  const i = Number(idx);
  if (!(i >= 0 && i < n.body.length)) return;
  beginEdit();
  n.body.splice(i, 1);
  renderNodes();
  regenCode();
  state.editPushed = false;
  setStatus('атрибут удалён', 'ok');
}

// ---------------------------------------------------------------------------
// ER → PostgreSQL DDL
// ---------------------------------------------------------------------------
// Разбор строки атрибута в ER-нотации: `* id : int <<PK>>`,
// `group_id : int <<FK>>`, `name : varchar <<NN>>`, `--` (разделитель).
// Возвращает { col, type, pk, fk, nn, uni } либо null для пустой/разделителя.
function parseErFieldLine(line) {
  const t = String(line == null ? '' : line).trim();
  if (!t || isErSeparator(t)) return null;
  const pkMark = /^[\*#]\s*/.test(t);
  let body = t.replace(/^[\*#]\s*/, '').trim();
  const tags = body.match(/<<[^>]*>>/g) || [];
  let fk = false, nn = false, uni = false, pkTag = false;
  tags.forEach(function (tag) {
    const g = tag.replace(/^<</, '').replace(/>>$/, '').trim().toLowerCase();
    if (g === 'fk') fk = true;
    else if (g === 'nn' || g === 'not null' || g === 'notnull') nn = true;
    else if (g === 'uni' || g === 'unique') uni = true;
    else if (g === 'pk' || g === 'key' || g === 'id') pkTag = true;
  });
  body = body.replace(/<<[^>]*>>/g, '').trim();
  let name = body;
  let type = '';
  const ci = body.indexOf(':');
  if (ci >= 0) {
    name = body.slice(0, ci).trim();
    type = body.slice(ci + 1).trim();
  }
  name = name.replace(/^[\*#]\s*/, '').trim();
  if (name) name = PumlParser.unquote(name);
  type = type.replace(/^[\*#]\s*/, '').trim();
  if (!type) type = 'varchar';
  return { col: name, type: type, pk: pkMark || pkTag, fk: fk, nn: nn, uni: uni };
}

function erColumnsOf(n) {
  const out = [];
  if (!Array.isArray(n.body)) return out;
  n.body.forEach(function (line) {
    const f = parseErFieldLine(line);
    if (f) out.push(f);
  });
  return out;
}

function pkOf(n) {
  return erColumnsOf(n).filter(function (c) { return c.pk; }).map(function (c) { return c.col; });
}

function quoteId(id) {
  return '"' + String(id == null ? '' : id).replace(/"/g, '""') + '"';
}

function ddlSlug(s) {
  const t = String(s == null ? '' : s).trim().toLowerCase();
  return t.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'c';
}

function buildErDdl(d) {
  const L = [];
  const tables = (d.nodes || []).filter(function (n) { return isErShape(n); });
  const tableName = {};
  tables.forEach(function (n) { tableName[n.id] = quoteId(n.id || n.label || 'tbl'); });
  L.push('-- PlantUML ER → PostgreSQL DDL');
  L.push('-- Generated: ' + nowStamp());
  if (d.title) L.push('-- Source: ' + d.title);
  L.push('');

  tables.forEach(function (n) {
    const name = tableName[n.id];
    const cols = erColumnsOf(n);
    if (!cols.length) {
      L.push('-- ' + name + ': сущность без атрибутов — таблица пропущена (добавьте поля).');
      L.push('');
      return;
    }
    const colDefs = [];
    const constraints = [];
    const pkCols = cols.filter(function (c) { return c.pk; });
    const singlePkIdx = pkCols.length === 1 ? cols.findIndex(function (c) { return c.pk; }) : -1;
    cols.forEach(function (c, i) {
      let def = quoteId(c.col) + ' ' + c.type;
      const mods = [];
      if (c.nn || c.pk) mods.push('NOT NULL');
      if (c.pk && i === singlePkIdx) mods.push('PRIMARY KEY');
      if (c.uni) mods.push('UNIQUE');
      if (mods.length) def += ' ' + mods.join(' ');
      colDefs.push(def);
    });
    if (pkCols.length > 1) {
      constraints.push('PRIMARY KEY (' + pkCols.map(function (c) { return quoteId(c.col); }).join(', ') + ')');
    }
    L.push('CREATE TABLE ' + name + ' (');
    const bodyLines = colDefs.concat(constraints.map(function (c) { return '    ' + c; }));
    bodyLines.forEach(function (bl, i) {
      L.push('    ' + bl + (i < bodyLines.length - 1 ? ',' : ''));
    });
    L.push(');');
    L.push('');
  });

  // FK-ограничения строим из связей «поле→поле» (fromField/toField).
  const seen = new Set();
  (d.edges || []).forEach(function (e) {
    const a = findNode(e.from);
    const b = findNode(e.to);
    if (!a || !b) return;
    if (!isErShape(a) || !isErShape(b)) return;
    const aField = String(e.fromField || '').trim();
    const bField = String(e.toField || '').trim();
    let child, parent, childCols, parentCols;
    if (aField) {
      child = a; childCols = [aField];
      if (bField) { parent = b; parentCols = [bField]; }
      else { parent = b; parentCols = pkOf(b); }
    } else if (bField) {
      child = b; childCols = [bField];
      parent = a; parentCols = pkOf(a);
    } else {
      return; // node-to-node: колонку FK из кардинальности надёжно не вывести
    }
    if (!parentCols.length) return;
    const key = child.id + '|' + childCols.join(',') + '|' + parent.id + '|' + parentCols.join(',');
    if (seen.has(key)) return;
    seen.add(key);
    const cname = quoteId('fk_' + ddlSlug(child.id) + '_' + ddlSlug(childCols.join('_')) + '_' + ddlSlug(parent.id));
    L.push('ALTER TABLE ' + tableName[child.id] + ' ADD CONSTRAINT ' + cname +
      ' FOREIGN KEY (' + childCols.map(quoteId).join(', ') + ')' +
      ' REFERENCES ' + tableName[parent.id] + '(' + parentCols.map(quoteId).join(', ') + ');');
  });
  L.push('');
  return L.join('\n');
}

function exportDdl() {
  const d = state.diagram;
  if (!d || !Array.isArray(d.nodes)) return;
  if (state.codeOnly) {
    setStatus('DDL доступен только из визуальной ER-диаграммы', 'err');
    return;
  }
  if (!d.nodes.some(function (n) { return isErShape(n); })) {
    setStatus('в диаграмме нет ER-сущностей (entity/relationship)', 'err');
    return;
  }
  const sql = buildErDdl(d);
  download(fileSlug() + '-' + nowStampFile() + '.sql', sql, 'text/plain;charset=utf-8');
  setStatus('DDL (PostgreSQL) экспортирован', 'ok');
}

function buildExportSvg() {
  const savedSel = state.selected;
  const savedConnect = state.connectFrom;
  state.selected = { type: null, id: null };
  state.connectFrom = null;
  const seqMode = isSeq();
  if (seqMode) {
    renderSequence();
  } else {
    renderNodes();
    renderEdges();
  }
  let minX;
  let minY;
  let maxX;
  let maxY;
  if (seqMode) {
    const L = state._seqLayout;
    if (!L) {
      state.selected = savedSel;
      state.connectFrom = savedConnect;
      renderSequence();
      return null;
    }
    minX = L.left;
    minY = L.top;
    maxX = L.right;
    maxY = L.bottom;
  } else {
    const nodes = state.diagram.nodes;
    if (!nodes.length) {
      state.selected = savedSel;
      state.connectFrom = savedConnect;
      renderNodes();
      renderEdges();
      return null;
    }
    minX = Infinity;
    minY = Infinity;
    maxX = -Infinity;
    maxY = -Infinity;
    nodes.forEach(function (n) {
      measureNode(n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w);
      maxY = Math.max(maxY, n.y + n.h);
    });
  }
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
    bg.setAttribute('fill', '#ffffff');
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
  if (seqMode) {
    renderSequence();
  } else {
    renderNodes();
    renderEdges();
  }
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
      download(fileSlug() + '-' + nowStampFile() + '.svg', svg, 'image/svg+xml;charset=utf-8');
      setStatus('SVG сохранён', 'ok');
    }).catch(function () {
      setStatus('не удалось получить SVG с PlantUML-сервера', 'err');
    });
    return;
  }
  const svg = buildExportSvg();
  if (!svg) return;
  download(fileSlug() + '-' + nowStampFile() + '.svg', svg, 'image/svg+xml;charset=utf-8');
}

function previewActive() {
  const pane = byId('tab-preview');
  return !!pane && pane.classList.contains('active');
}

function previewUrl() {
  let base = els.serverUrl.value.trim();
  if (!base) base = (typeof window !== 'undefined' && window.PLANTUML_SERVER) || 'https://www.plantuml.com/plantuml';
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
