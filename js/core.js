'use strict';

const NS = 'http://www.w3.org/2000/svg';
const STORAGE_KEY = 'plantuml-gui-diagram-v1';
const SERVER_KEY = 'plantuml-gui-server-v1';

const EXAMPLE = [
  '@startuml',
  'title РВБ Бизнес — компоненты',
  'left to right direction',
  'skinparam componentStyle rectangle',
  'actor "Представитель бизнеса" as Rep',
  'component "Личный кабинет" as LK',
  'component "Модерация" as Mod',
  'component "Сервис организаций" as Org',
  'component "Верификация" as Ver',
  'database "PostgreSQL" as DB',
  'queue "Kafka" as MQ',
  'Rep --> LK : работает',
  'LK --> Org : REST API',
  'LK --> Ver : заявка',
  'Ver --> Mod : проверка',
  'Mod --> Org : решение',
  'Org --> DB : хранит',
  'Org --> MQ : outbox',
  '@enduml'
].join('\n');

const PALETTE = {
  'class': { fill: '#16263f', stroke: '#4c8dff', text: '#dbe9ff' },
  'abstract class': { fill: '#1b2340', stroke: '#7aa2ff', text: '#e2e8ff' },
  'interface': { fill: '#152a33', stroke: '#38bdf8', text: '#dbf5ff' },
  'enum': { fill: '#1d2b2a', stroke: '#34d399', text: '#dcfff1' },
  'annotation': { fill: '#1d2b2a', stroke: '#34d399', text: '#dcfff1' },
  'struct': { fill: '#1d2b2a', stroke: '#34d399', text: '#dcfff1' },
  'exception': { fill: '#3a1c22', stroke: '#f87171', text: '#ffe4e6' },
  'entity': { fill: '#2a2233', stroke: '#c084fc', text: '#f3e8ff' },
  'component': { fill: '#123126', stroke: '#34d399', text: '#d7ffe9' },
  'actor': { fill: '#2a2350', stroke: '#a78bfa', text: '#ede9fe' },
  'usecase': { fill: '#33270f', stroke: '#fbbf24', text: '#fff7d6' },
  'database': { fill: '#341a2a', stroke: '#f472b6', text: '#ffe3f1' },
  'node': { fill: '#1b2530', stroke: '#94a3b8', text: '#e2e8f0' },
  'rectangle': { fill: '#1b2530', stroke: '#94a3b8', text: '#e2e8f0' },
  'package': { fill: '#1b2530', stroke: '#94a3b8', text: '#e2e8f0' },
  'object': { fill: '#16263f', stroke: '#60a5fa', text: '#dbeafe' },
  'state': { fill: '#1f2a1b', stroke: '#a3e635', text: '#ecfccb' },
  'cloud': { fill: '#1b2a33', stroke: '#67e8f9', text: '#cffafe' },
  'queue': { fill: '#23323a', stroke: '#22d3ee', text: '#cffafe' },
  'storage': { fill: '#2a2520', stroke: '#f59e0b', text: '#fef3c7' },
  'file': { fill: '#2a2520', stroke: '#f59e0b', text: '#fef3c7' },
  'artifact': { fill: '#2a2520', stroke: '#f59e0b', text: '#fef3c7' },
  'card': { fill: '#1b2530', stroke: '#94a3b8', text: '#e2e8f0' }
};

const state = {
  diagram: { title: '', direction: '', nodes: [], edges: [], extrasPre: [], extrasPost: [] },
  selected: { type: null, id: null },
  mode: 'select',
  connectFrom: null,
  zoom: 1,
  panX: 40,
  panY: 40,
  undo: [],
  redo: [],
  drag: null,
  pan: null,
  editPushed: false,
  previewTimer: null,
  saveTimer: null,
  renderPending: false,
  codeOnly: false,
  rawCode: '',
  diagramKind: 'UML'
};

const els = {};

function byId(id) {
  return document.getElementById(id);
}

function emptyDiagram() {
  return { title: '', direction: '', nodes: [], edges: [], extrasPre: [], extrasPost: [] };
}

function detectDiagram(raw) {
  const text = String(raw == null ? '' : raw);
  const m = text.match(/@start(\w+)/i);
  const tag = (m ? m[1] : 'uml').toLowerCase();
  const labels = {
    json: 'JSON', yaml: 'YAML', mindmap: 'MindMap', wbs: 'WBS', salt: 'Salt / UI',
    gantt: 'Gantt', ditaa: 'Ditaa', chen: 'Chen ER', nwdiag: 'Network (nwdiag)',
    bpm: 'BPM', sdl: 'SDL', regex: 'Regex', ebnf: 'EBNF', files: 'Files & Folders',
    chart: 'Chart', git: 'Git', math: 'Math', jcckit: 'JCCKit', wire: 'Wireframe',
    dot: 'Graphviz', er: 'ER', latex: 'Math'
  };
  if (tag && tag !== 'uml') {
    return { kind: tag, label: labels[tag] || tag.toUpperCase(), codeOnly: true };
  }
  if (/^\s*(participant|autonumber|activate|deactivate|destroy|create|return)\b/m.test(text)) {
    return { kind: 'sequence', label: 'Sequence', codeOnly: true };
  }
  if (/^\s*:[^;\n]+;\s*$/m.test(text) || (/^\s*start\s*$/m.test(text) && /^\s*stop\s*$/m.test(text))) {
    return { kind: 'activity', label: 'Activity', codeOnly: true };
  }
  if (/^\s*(clock|robust|concise|binary)\s+/m.test(text) || /^\s*@\d+\s*$/m.test(text)) {
    return { kind: 'timing', label: 'Timing', codeOnly: true };
  }
  if (/^\s*archimate\b/m.test(text)) {
    return { kind: 'archimate', label: 'ArchiMate', codeOnly: true };
  }
  if (/^\s*!include\s+<C4\//m.test(text)) {
    return { kind: 'c4', label: 'C4', codeOnly: true };
  }
  if (/\[\*\]/.test(text)) {
    return { kind: 'state', label: 'State', codeOnly: true };
  }
  if (/^\s*(entity|relationship)\b/m.test(text)) {
    return { kind: 'er', label: 'ER', codeOnly: false };
  }
  const hasDecl = /^\s*(abstract\s+class|class|interface|enum|annotation|struct|exception|entity|component|actor|usecase|database|node|rectangle|package|object|state|cloud|folder|frame|artifact|card|file|queue|stack|storage|control|boundary|collections|person|hexagon)\b/im.test(text);
  if (!hasDecl && /^[^\n:]+(?:->|-->|->>|-->>|<-|<--)[^\n:]+:/m.test(text)) {
    return { kind: 'sequence', label: 'Sequence', codeOnly: true };
  }
  return { kind: 'uml', label: 'UML', codeOnly: false };
}

function hasUnsupportedVisual(raw) {
  const text = String(raw == null ? '' : raw);
  if (/^\s*(package|namespace|together)\b[^\n]*\{\s*$/m.test(text)) return true;
  if (/^\s*state\s+[^\n{]+\{\s*$/m.test(text)) return true;
  if (/^\s*(component|node|rectangle|folder|frame|cloud|database|artifact|card|storage|queue|stack)\b[^\n]*\{\s*$/m.test(text)) return true;
  return false;
}

function hasRawContent(raw) {
  const lines = String(raw == null ? '' : raw).split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const t = lines[i].trim();
    if (!t) continue;
    if (t.charAt(0) === "'") continue;
    if (/^@(start|end)\w+/i.test(t)) continue;
    if (/^(skinparam|title|caption|header|footer|legend|left to right direction|top to bottom direction|hide|show|scale|allowmixing|!)/i.test(t)) continue;
    return true;
  }
  return false;
}

function applyModeUI() {
  const codeOnly = !!state.codeOnly;
  const label = state.diagramKind || 'UML';
  if (els.typeBadge) {
    els.typeBadge.textContent = label + (codeOnly ? ' · только код' : ' · визуально');
    els.typeBadge.classList.toggle('code-only', codeOnly);
  }
  ['btn-add-node', 'btn-connect', 'btn-delete', 'btn-tidy'].forEach(function (id) {
    const btn = byId(id);
    if (btn) btn.disabled = codeOnly;
  });
  if (els.canvasEmpty) els.canvasEmpty.classList.toggle('hidden', !codeOnly);
  if (codeOnly) {
    if (els.canvasEmptyTitle) els.canvasEmptyTitle.textContent = label + ' — только код';
    if (els.canvasEmptyText) els.canvasEmptyText.textContent = 'Этот тип PlantUML не раскладывается в узлы и связи на холсте. Редактируйте код справа: превью, импорт и экспорт работают без ограничений.';
  }
  updateInspector();
}

function syncCodeFromState() {
  if (state.codeOnly) {
    els.code.value = state.rawCode || '';
    setStatus('только код: ' + (state.diagramKind || ''), 'ok');
    schedulePreview();
    saveSoon();
  } else {
    regenCode();
  }
}

function cacheEls() {
  [
    'canvas', 'bg', 'viewport', 'layer-edges', 'layer-nodes', 'layer-overlay', 'zoom-label',
    'mode-badge', 'inspector-empty', 'inspector-diagram', 'inspector-node', 'inspector-edge',
    'in-title', 'in-direction', 'in-label', 'in-alias', 'in-shape', 'in-stereo', 'in-color',
    'in-edge-label', 'in-edge-arrow', 'edge-from', 'edge-to', 'node-list', 'node-count',
    'code', 'code-status', 'sync-dot', 'server-url', 'preview-img', 'preview-error',
    'chk-hints', 'file-input', 'btn-connect', 'btn-apply',
    'type-badge', 'template-select', 'inspector-codeonly', 'canvas-empty', 'canvas-empty-title', 'canvas-empty-text'
  ].forEach(function (id) {
    els[id] = byId(id);
  });
  els.layerEdges = els['layer-edges'];
  els.layerNodes = els['layer-nodes'];
  els.layerOverlay = els['layer-overlay'];
  els.zoomLabel = els['zoom-label'];
  els.modeBadge = els['mode-badge'];
  els.inspectorEmpty = els['inspector-empty'];
  els.inspectorDiagram = els['inspector-diagram'];
  els.inspectorNode = els['inspector-node'];
  els.inspectorEdge = els['inspector-edge'];
  els.inTitle = els['in-title'];
  els.inDirection = els['in-direction'];
  els.inLabel = els['in-label'];
  els.inAlias = els['in-alias'];
  els.inShape = els['in-shape'];
  els.inStereo = els['in-stereo'];
  els.inColor = els['in-color'];
  els.inEdgeLabel = els['in-edge-label'];
  els.inEdgeArrow = els['in-edge-arrow'];
  els.edgeFrom = els['edge-from'];
  els.edgeTo = els['edge-to'];
  els.nodeList = els['node-list'];
  els.nodeCount = els['node-count'];
  els.codeStatus = els['code-status'];
  els.syncDot = els['sync-dot'];
  els.serverUrl = els['server-url'];
  els.previewImg = els['preview-img'];
  els.previewError = els['preview-error'];
  els.chkHints = els['chk-hints'];
  els.fileInput = els['file-input'];
  els.btnConnect = els['btn-connect'];
  els.btnApply = els['btn-apply'];
  els.typeBadge = els['type-badge'];
  els.templateSelect = els['template-select'];
  els.inspectorCodeonly = els['inspector-codeonly'];
  els.canvasEmpty = els['canvas-empty'];
  els.canvasEmptyTitle = els['canvas-empty-title'];
  els.canvasEmptyText = els['canvas-empty-text'];
}

function svgEl(tag, attrs) {
  const node = document.createElementNS(NS, tag);
  if (attrs) {
    Object.keys(attrs).forEach(function (k) {
      node.setAttribute(k, attrs[k]);
    });
  }
  return node;
}

function textEl(x, y, value, size, fill, anchor, weight) {
  const t = svgEl('text', {
    x: x,
    y: y,
    fill: fill,
    'font-size': size,
    'text-anchor': anchor || 'start',
    'font-weight': weight || 400,
    'font-family': 'ui-sans-serif, system-ui, Segoe UI, Arial, sans-serif',
    'pointer-events': 'none'
  });
  t.textContent = value;
  return t;
}

function styleFor(shape) {
  return PALETTE[String(shape || '').toLowerCase()] || PALETTE['class'];
}

function findNode(id) {
  for (let i = 0; i < state.diagram.nodes.length; i += 1) {
    if (state.diagram.nodes[i].id === id) return state.diagram.nodes[i];
  }
  return null;
}

function defaultArrowFor(fromId, toId) {
  const a = findNode(fromId);
  const b = findNode(toId);
  if (a && b && (a.shape === 'entity' || b.shape === 'entity')) return '||--o{';
  return '-->';
}

function findEdge(id) {
  for (let i = 0; i < state.diagram.edges.length; i += 1) {
    if (state.diagram.edges[i].id === id) return state.diagram.edges[i];
  }
  return null;
}

function isSelected(type, id) {
  return state.selected.type === type && state.selected.id === id;
}

function textWidth(value, size) {
  return String(value).length * size * 0.58;
}

function wrapLabel(value, maxChars) {
  const words = String(value == null ? '' : value).split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let current = '';
  words.forEach(function (word) {
    const next = current ? current + ' ' + word : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  });
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

function measureNode(n) {
  const body = Array.isArray(n.body) ? n.body.filter(function (b) { return String(b).trim() !== ''; }) : [];
  let width = 0;
  wrapLabel(n.label, 24).forEach(function (line) {
    width = Math.max(width, textWidth(line, 13));
  });
  body.forEach(function (b) {
    width = Math.max(width, textWidth(String(b).trim(), 10.5));
  });
  const w = Math.ceil(Math.max(150, Math.min(380, width + 34)));
  const maxChars = Math.max(8, Math.floor((w - 26) / 7.4));
  const lines = wrapLabel(n.label, maxChars);
  let h = 34 + lines.length * 18 + 8;
  if (n.stereotype) h += 16;
  if (body.length) h += 6 + body.length * 14;
  h = Math.ceil(Math.max(58, h));
  n.w = w;
  n.h = h;
  return { w: w, h: h, lines: lines, body: body };
}

function renderNodes() {
  els.layerNodes.innerHTML = '';
  state.diagram.nodes.forEach(function (n) {
    const m = measureNode(n);
    const style = styleFor(n.shape);
    const g = svgEl('g', {
      'class': 'node' + (isSelected('node', n.id) ? ' selected' : '') + (state.connectFrom === n.id ? ' connect-source' : '') + (state.link && state.link.target === n.id ? ' connect-target' : ''),
      'data-id': n.id,
      transform: 'translate(' + n.x + ',' + n.y + ')'
    });
    g.appendChild(svgEl('rect', {
      x: 0, y: 0, width: m.w, height: m.h, rx: 10, ry: 10,
      fill: style.fill, stroke: style.stroke, 'stroke-width': isSelected('node', n.id) ? 2.5 : 1.5
    }));
    const badge = textEl(12, 17, String(n.shape || 'class').toUpperCase(), 8.5, '#8fa6bd', 'start', 700);
    badge.setAttribute('letter-spacing', '0.6');
    g.appendChild(badge);
    let y = 38;
    m.lines.forEach(function (line, idx) {
      g.appendChild(textEl(m.w / 2, y + idx * 18, line, 13, style.text, 'middle', 600));
    });
    y += m.lines.length * 18;
    if (n.stereotype) {
      g.appendChild(textEl(m.w / 2, y + 10, '«' + n.stereotype + '»', 10, '#9fb3c8', 'middle', 400));
      y += 16;
    }
    if (m.body.length) {
      y += 4;
      m.body.forEach(function (b, idx) {
        const t = textEl(12, y + idx * 14, String(b).trim(), 10.5, '#a9bdd2', 'start', 400);
        t.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
        g.appendChild(t);
      });
    }
    const port = svgEl('circle', {
      cx: m.w + 9, cy: m.h / 2, r: 7, 'class': 'node-port', 'data-port': n.id,
      fill: '#4c8dff', stroke: '#0b1220', 'stroke-width': 2
    });
    port.style.pointerEvents = 'all';
    g.appendChild(port);
    const plus = textEl(m.w + 9, m.h / 2 + 3.5, '+', 11, '#06182f', 'middle', 800);
    plus.setAttribute('class', 'node-port-plus');
    g.appendChild(plus);
    els.layerNodes.appendChild(g);
  });
  els.nodeCount.textContent = String(state.diagram.nodes.length);
}

function rectOf(n) {
  if (!n.w || !n.h) measureNode(n);
  return { x: n.x, y: n.y, w: n.w, h: n.h, cx: n.x + n.w / 2, cy: n.y + n.h / 2 };
}

function boundaryPoint(from, to) {
  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  if (!dx && !dy) return { x: from.cx, y: from.cy };
  const hw = from.w / 2;
  const hh = from.h / 2;
  const sx = dx ? hw / Math.abs(dx) : Infinity;
  const sy = dy ? hh / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: from.cx + dx * s, y: from.cy + dy * s };
}

function edgeHead(e) {
  const token = String(e.arrow || '-->');
  const dashed = token.indexOf('.') >= 0;
  const erMode = /[{}]/.test(token) || token.indexOf('||') >= 0;
  if (erMode) {
    const dm = token.match(/[-.]{2,}/);
    const cut = dm ? dm.index : 0;
    const startPart = dm ? token.slice(0, cut) : '';
    const endPart = dm ? token.slice(cut + dm[0].length) : '';
    const erKind = function (part) {
      if (!part) return '';
      if (/[{}]/.test(part)) return 'er-many';
      if (part.indexOf('o') >= 0) return 'er-zero';
      if (part.indexOf('|') >= 0) return 'er-one';
      return '';
    };
    return {
      start: !!startPart, end: !!endPart, kind: 'er',
      startKind: erKind(startPart), endKind: erKind(endPart), dashed: dashed
    };
  }
  if (e.er) {
    return { start: false, end: false, kind: 'er', startKind: '', endKind: '', dashed: dashed };
  }
  let start = false;
  let end = false;
  let kind = 'arrow';
  if (token.charAt(0) === '<') start = true;
  if (/^[o*#+]/.test(token)) start = true;
  if (token.charAt(token.length - 1) === '>') end = true;
  if (/[o*#+]$/.test(token)) end = true;
  if (token.indexOf('|') >= 0) kind = 'triangle';
  else if (token.indexOf('o') >= 0) kind = 'circle';
  else if (token.indexOf('*') >= 0 || token.indexOf('#') >= 0) kind = 'diamond';
  else if (token.indexOf('x') >= 0) kind = 'cross';
  if (!start && !end) end = true;
  return { start: start, end: end, kind: kind, dashed: dashed };
}

function renderEdges() {
  els.layerEdges.innerHTML = '';
  state.diagram.edges.forEach(function (e) {
    const a = findNode(e.from);
    const b = findNode(e.to);
    if (!a || !b) return;
    const info = edgeHead(e);
    const selected = isSelected('edge', e.id);
    const color = selected ? '#fbbf24' : (info.dashed ? '#7c8ea3' : '#8aa0b8');
    let d;
    let labelX;
    let labelY;
    if (a.id === b.id) {
      const ra = rectOf(a);
      d = 'M ' + (ra.x + ra.w - 10) + ' ' + (ra.y + 10) +
        ' C ' + (ra.x + ra.w + 70) + ' ' + (ra.y - 60) + ', ' +
        (ra.x + ra.w + 70) + ' ' + (ra.y + ra.h + 60) + ', ' +
        (ra.x + ra.w - 10) + ' ' + (ra.y + ra.h - 10);
      labelX = ra.x + ra.w + 62;
      labelY = ra.y + ra.h / 2;
    } else {
      const ra = rectOf(a);
      const rb = rectOf(b);
      const p1 = boundaryPoint(ra, rb);
      const p2 = boundaryPoint(rb, ra);
      d = 'M ' + p1.x + ' ' + p1.y + ' L ' + p2.x + ' ' + p2.y;
      labelX = (p1.x + p2.x) / 2;
      labelY = (p1.y + p2.y) / 2 - 7;
    }
    const path = svgEl('path', {
      d: d, fill: 'none', stroke: color, 'stroke-width': selected ? 2.6 : 1.6, 'stroke-linecap': 'round'
    });
    if (info.dashed) path.setAttribute('stroke-dasharray', '7 5');
    if (info.end) path.setAttribute('marker-end', 'url(#m-' + (info.endKind || info.kind) + ')');
    if (info.start) path.setAttribute('marker-start', 'url(#m-' + (info.startKind || info.kind) + ')');
    if (selected) path.setAttribute('filter', 'drop-shadow(0 0 4px rgba(251,191,36,0.5))');
    els.layerEdges.appendChild(path);
    const hit = svgEl('path', {
      d: d, fill: 'none', stroke: 'rgba(0,0,0,0)', 'stroke-width': 16,
      'data-id': e.id, 'data-kind': 'edge'
    });
    hit.style.pointerEvents = 'stroke';
    hit.style.cursor = 'pointer';
    els.layerEdges.appendChild(hit);
    if (e.label) {
      const t = textEl(labelX, labelY, e.label, 11, selected ? '#fde68a' : '#c7d5e5', 'middle', 500);
      t.setAttribute('paint-order', 'stroke');
      t.setAttribute('stroke', '#0f172a');
      t.setAttribute('stroke-width', '3');
      els.layerEdges.appendChild(t);
    }
    if (selected) {
      const delY = labelY - (e.label ? 20 : 0);
      const handle = svgEl('g', {
        'class': 'edge-delete', 'data-edge-id': e.id,
        transform: 'translate(' + labelX + ',' + delY + ')'
      });
      handle.style.pointerEvents = 'all';
      handle.style.cursor = 'pointer';
      handle.appendChild(svgEl('circle', {
        'class': 'del-bg', cx: 0, cy: 0, r: 9,
        fill: '#3a1720', stroke: '#f87171', 'stroke-width': 1.5
      }));
      handle.appendChild(svgEl('path', {
        d: 'M -3.6 -3.6 L 3.6 3.6 M 3.6 -3.6 L -3.6 3.6',
        stroke: '#ffd7dd', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none'
      }));
      els.layerEdges.appendChild(handle);
    }
  });
}

function applyTransform() {
  els.viewport.setAttribute('transform', 'translate(' + state.panX + ',' + state.panY + ') scale(' + state.zoom + ')');
  els.zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
}

function screenToWorld(clientX, clientY) {
  const rect = els.canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left - state.panX) / state.zoom,
    y: (clientY - rect.top - state.panY) / state.zoom
  };
}

function renderAll() {
  renderNodes();
  renderEdges();
  applyTransform();
  updateInspector();
  updateNodeList();
}

function refreshVisual() {
  renderNodes();
  renderEdges();
  updateInspector();
  updateNodeList();
}

function scheduleVisual(withCode) {
  if (state.renderPending) return;
  state.renderPending = true;
  requestAnimationFrame(function () {
    state.renderPending = false;
    renderNodes();
    renderEdges();
    if (withCode) regenCode();
  });
}

function select(type, id) {
  state.selected = { type: type || null, id: id || null };
  refreshVisual();
}

function snapshot() {
  return JSON.stringify({
    codeOnly: state.codeOnly,
    kind: state.diagramKind,
    rawCode: state.rawCode,
    diagram: state.diagram
  });
}

function restoreSnapshot(str) {
  const data = JSON.parse(str);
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
  normalizeDiagram();
  applyModeUI();
}

function pushUndo() {
  state.undo.push(snapshot());
  if (state.undo.length > 150) state.undo.shift();
  state.redo.length = 0;
  updateHistoryButtons();
}

function beginEdit() {
  if (state.editPushed) return;
  state.editPushed = true;
  pushUndo();
}

function updateHistoryButtons() {
  byId('btn-undo').disabled = state.undo.length === 0;
  byId('btn-redo').disabled = state.redo.length === 0;
}

function normalizeDiagram() {
  const d = state.diagram;
  d.nodes = Array.isArray(d.nodes) ? d.nodes : [];
  d.edges = Array.isArray(d.edges) ? d.edges : [];
  d.extrasPre = Array.isArray(d.extrasPre) ? d.extrasPre : [];
  d.extrasPost = Array.isArray(d.extrasPost) ? d.extrasPost : [];
  d.title = d.title || '';
  d.direction = d.direction || '';
  d.nodes.forEach(function (n) {
    n.body = Array.isArray(n.body) ? n.body : [];
    n.x = Number(n.x) || 0;
    n.y = Number(n.y) || 0;
    n.w = Number(n.w) || 0;
    n.h = Number(n.h) || 0;
    n.stereotype = n.stereotype || '';
    n.color = n.color || '';
  });
  d.edges.forEach(function (e, idx) {
    if (!e.id) e.id = 'e' + (idx + 1);
    e.label = e.label || '';
    e.arrow = e.arrow || '-->';
  });
}

function updateInspector() {
  if (state.codeOnly) {
    els.inspectorEmpty.classList.add('hidden');
    els.inspectorDiagram.classList.add('hidden');
    els.inspectorNode.classList.add('hidden');
    els.inspectorEdge.classList.add('hidden');
    els.inspectorCodeonly.classList.remove('hidden');
    return;
  }
  els.inspectorCodeonly.classList.add('hidden');
  const sel = state.selected;
  els.inspectorEmpty.classList.toggle('hidden', !!sel.type);
  els.inspectorDiagram.classList.toggle('hidden', !!sel.type);
  els.inspectorNode.classList.toggle('hidden', sel.type !== 'node');
  els.inspectorEdge.classList.toggle('hidden', sel.type !== 'edge');
  if (!sel.type) {
    els.inTitle.value = state.diagram.title || '';
    els.inDirection.value = state.diagram.direction || '';
    return;
  }
  if (sel.type === 'node') {
    const n = findNode(sel.id);
    if (!n) return;
    els.inLabel.value = n.label || '';
    els.inAlias.value = n.id || '';
    els.inShape.value = n.shape || 'class';
    els.inStereo.value = n.stereotype || '';
    els.inColor.value = normalizeColor(n.color) || '#1f3a5f';
    return;
  }
  if (sel.type === 'edge') {
    const e = findEdge(sel.id);
    if (!e) return;
    els.inEdgeLabel.value = e.label || '';
    els.inEdgeArrow.value = e.arrow || '-->';
    const a = findNode(e.from);
    const b = findNode(e.to);
    els.edgeFrom.textContent = a ? a.label : e.from;
    els.edgeTo.textContent = b ? b.label : e.to;
  }
}

function normalizeColor(value) {
  const v = String(value || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v : '';
}

function updateNodeList() {
  els.nodeList.innerHTML = '';
  state.diagram.nodes.forEach(function (n) {
    const li = document.createElement('li');
    li.className = 'node-item' + (isSelected('node', n.id) ? ' selected' : '');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = styleFor(n.shape).stroke;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = n.label || n.id;
    const type = document.createElement('span');
    type.className = 'type';
    type.textContent = n.shape;
    li.appendChild(dot);
    li.appendChild(name);
    li.appendChild(type);
    li.addEventListener('click', function () {
      select('node', n.id);
    });
    els.nodeList.appendChild(li);
  });
  els.nodeCount.textContent = String(state.diagram.nodes.length);
}

function updateModeBadge() {
  if (state.mode !== 'connect') {
    els.modeBadge.classList.add('hidden');
    return;
  }
  els.modeBadge.classList.remove('hidden');
  els.modeBadge.textContent = 'Режим связи: потяните от узла к узлу (Esc — выход)';
}

function setStatus(text, kind) {
  els.codeStatus.textContent = text;
  els.codeStatus.className = kind === 'err' ? 'status-err' : (kind === 'dirty' ? 'status-dirty' : 'muted');
  els.syncDot.classList.toggle('dirty', kind !== 'ok');
}

function fitView() {
  const nodes = state.diagram.nodes;
  if (!nodes.length) {
    state.zoom = 1;
    state.panX = 40;
    state.panY = 40;
    applyTransform();
    return;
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
  const rect = els.canvas.getBoundingClientRect();
  const pad = 70;
  const z = Math.min(
    (rect.width - pad * 2) / Math.max(1, maxX - minX),
    (rect.height - pad * 2) / Math.max(1, maxY - minY),
    1.5
  );
  state.zoom = Math.max(0.2, Math.min(2, z));
  state.panX = (rect.width - (maxX - minX) * state.zoom) / 2 - minX * state.zoom;
  state.panY = (rect.height - (maxY - minY) * state.zoom) / 2 - minY * state.zoom;
  applyTransform();
}

function zoomBy(factor) {
  const rect = els.canvas.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const before = screenToWorld(cx, cy);
  state.zoom = Math.max(0.2, Math.min(2.5, state.zoom * factor));
  state.panX = (cx - rect.left) - before.x * state.zoom;
  state.panY = (cy - rect.top) - before.y * state.zoom;
  applyTransform();
}

function saveSoon() {
  if (state.saveTimer) clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(saveLocal, 500);
}

function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      codeOnly: state.codeOnly,
      kind: state.diagramKind,
      rawCode: state.rawCode,
      diagram: state.diagram
    }));
  } catch (err) {
    return;
  }
}

function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function fileSlug() {
  const base = (state.diagram.title || 'diagram').trim().toLowerCase();
  const slug = base.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  return slug || 'diagram';
}

function toHex(text) {
  const bytes = new TextEncoder().encode(String(text));
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}
