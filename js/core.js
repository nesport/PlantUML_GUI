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
  'class': { fill: '#dbe8ff', stroke: '#3b74d8', text: '#16263f' },
  'abstract class': { fill: '#e0e3ff', stroke: '#5b86e6', text: '#1b2340' },
  'interface': { fill: '#d5f0fb', stroke: '#1e9bd8', text: '#0f2d3a' },
  'enum': { fill: '#dcf5ec', stroke: '#0f9d70', text: '#0e2b20' },
  'annotation': { fill: '#dcf5ec', stroke: '#0f9d70', text: '#0e2b20' },
  'struct': { fill: '#dcf5ec', stroke: '#0f9d70', text: '#0e2b20' },
  'exception': { fill: '#fbe0e0', stroke: '#d34848', text: '#4a1414' },
  'entity': { fill: '#ece0fb', stroke: '#9b5de5', text: '#2a1a3a' },
  'relationship': { fill: '#ede7f7', stroke: '#8257c9', text: '#2a1a3a' },
  'component': { fill: '#d9f4e6', stroke: '#0f9d70', text: '#0c2f22' },
  'actor': { fill: '#e4ddfc', stroke: '#7a5bd8', text: '#241c48' },
  'usecase': { fill: '#faeed0', stroke: '#c7860e', text: '#3a2a08' },
  'database': { fill: '#fbe0ee', stroke: '#d45c9a', text: '#43122b' },
  'node': { fill: '#e8ecf2', stroke: '#7b8ba1', text: '#1b2530' },
  'rectangle': { fill: '#e8ecf2', stroke: '#7b8ba1', text: '#1b2530' },
  'package': { fill: '#e8ecf2', stroke: '#7b8ba1', text: '#1b2530' },
  'object': { fill: '#dbe8ff', stroke: '#4a8ae0', text: '#16263f' },
  'state': { fill: '#eef8d1', stroke: '#84bd16', text: '#223308' },
  'cloud': { fill: '#d9f4f8', stroke: '#1fb0d0', text: '#0e2c33' },
  'queue': { fill: '#d9f3f6', stroke: '#12b0d0', text: '#0a2e35' },
  'storage': { fill: '#fbeed6', stroke: '#c7860e', text: '#3a2a08' },
  'file': { fill: '#fbeed6', stroke: '#c7860e', text: '#3a2a08' },
  'artifact': { fill: '#fbeed6', stroke: '#c7860e', text: '#3a2a08' },
  'card': { fill: '#e8ecf2', stroke: '#7b8ba1', text: '#1b2530' },
  'control': { fill: '#d9f3f6', stroke: '#12b0d0', text: '#0a2e35' },
  'boundary': { fill: '#d9f3f6', stroke: '#12b0d0', text: '#0a2e35' },
  'collections': { fill: '#d9f3f6', stroke: '#12b0d0', text: '#0a2e35' },
  'person': { fill: '#e4ddfc', stroke: '#7a5bd8', text: '#241c48' },
  'participant': { fill: '#fdf6d8', stroke: '#c8a24a', text: '#3a2e10' },
  'hexagon': { fill: '#faeed0', stroke: '#c7860e', text: '#3a2a08' },
  'folder': { fill: '#fbeed6', stroke: '#c7860e', text: '#3a2a08' },
  'frame': { fill: '#e8ecf2', stroke: '#7b8ba1', text: '#1b2530' },
  'stack': { fill: '#d9f3f6', stroke: '#12b0d0', text: '#1b2530' }
};

const state = {
  diagram: { title: '', direction: '', nodes: [], edges: [], extrasPre: [], extrasPost: [] },
  selected: { type: null, id: null },
  hover: { type: null, id: null },
  mode: 'select',
  connectFrom: null,
  zoom: 1,
  panX: 40,
  panY: 40,
  undo: [],
  redo: [],
  drag: null,
  pan: null,
  seqFrom: null,
  seqLink: null,
  msgDrag: null,
  resize: null,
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

function isSeq() {
  return state.diagramKind === 'Sequence' && !!(state.diagram.seq && state.diagram.seq.participants);
}

function isC4() {
  return !!(state.diagram && state.diagram.isC4);
}

function isMindmap() {
  return !!(state.diagram && state.diagram.isMindmap);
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
    if (tag === 'mindmap') return { kind: 'mindmap', label: 'MindMap', codeOnly: false };
    return { kind: tag, label: labels[tag] || tag.toUpperCase(), codeOnly: true };
  }
  if (/^\s*(participant|autonumber|activate|deactivate|destroy|create|return)\b/m.test(text)) {
    return { kind: 'sequence', label: 'Sequence', codeOnly: false };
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
    return { kind: 'c4', label: 'C4', codeOnly: false };
  }
  if (/\[\*\]/.test(text)) {
    return { kind: 'state', label: 'State', codeOnly: true };
  }
  if (/^\s*(entity|relationship)\b/m.test(text)) {
    return { kind: 'er', label: 'ER', codeOnly: false };
  }
  const hasDecl = /^\s*(abstract\s+class|class|interface|enum|annotation|struct|exception|entity|component|actor|usecase|database|node|rectangle|package|object|state|cloud|folder|frame|artifact|card|file|queue|stack|storage|control|boundary|collections|person|hexagon)\b/im.test(text);
  if (!hasDecl && /^[^\n:]+(?:->|-->|->>|-->>|<-|<--)[^\n:]+:/m.test(text)) {
    return { kind: 'sequence', label: 'Sequence', codeOnly: false };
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
  const addBtn = byId('btn-add-node');
  if (addBtn) {
    if (isSeq()) {
      addBtn.textContent = '+ Участник';
      addBtn.title = 'Добавить участника/систему';
    } else {
      addBtn.textContent = '+ Узел';
      addBtn.title = 'Добавить узел';
    }
  }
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

function styleFor(shape, color) {
  const base = PALETTE[String(shape || '').toLowerCase()] || PALETTE['class'];
  const fill = (color && String(color).trim()) ? String(color).trim() : '#ffffff';
  return { fill: fill, stroke: base.stroke, text: base.text };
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

function isErSeparator(b) {
  return /^[-.]{2,}$/.test(String(b).trim());
}

function measureNode(n) {
  const body = Array.isArray(n.body) ? n.body.filter(function (b) { return String(b).trim() !== ''; }) : [];
  // Count non-separator body lines for sizing.
  const dataBody = body.filter(function (b) { return !isErSeparator(b); });
  const isEr = n.shape === 'entity' || n.shape === 'relationship';
  let width = 0;
  wrapLabel(n.label, 24).forEach(function (line) {
    width = Math.max(width, textWidth(line, 13));
  });
  dataBody.forEach(function (b) {
    width = Math.max(width, textWidth(String(b).trim().replace(/^[\*#]\s*/, ''), 10.5));
  });
  let w = Math.ceil(Math.max(150, Math.min(380, width + 34)));
  const maxChars = Math.max(8, Math.floor((w - 26) / 7.4));
  const lines = wrapLabel(n.label, maxChars);
  // Actor/person place the label BELOW the genuine figure (figure keeps its
  // natural geometry on top); other shapes keep text INSIDE the figure.
  const geom = window.PumlShape && PumlShape.geom[n.shape];
  const below = (n.shape === 'actor' || n.shape === 'person');
  let h;
  if (isEr) {
    // ER entity table: name compartment on top, then attribute rows; `--`
    // lines become horizontal separators that add a little height.
    let th = 20 + lines.length * 18 + 10;
    if (n.stereotype) th += 16;
    const sepCount = body.length - dataBody.length;
    th += dataBody.length * 15 + sepCount * 9;
    h = Math.ceil(Math.max(64, th));
  } else if (below && geom) {
    const shapeH = geom.h;      // natural figure height
    let th = 10 + lines.length * 18;
    if (n.stereotype) th += 16;
    if (body.length) th += 6 + body.length * 14;
    h = shapeH + th;
  } else {
    h = 34 + lines.length * 18 + 8;
    if (n.stereotype) h += 16;
    if (body.length) h += 6 + body.length * 14;
  }
  h = Math.ceil(Math.max(58, h));
  // Ручной resize (расширение/удлинение) задаётся через override w/h в модели
  // узла (`n.ow`/`n.oh`). Он лишь увеличивает базовый авторамер, никогда не
  // уменьшая ниже рассчитанного минимума — это и есть «расширить/удлинить».
  const ow = Number(n.ow);
  const oh = Number(n.oh);
  if (ow >= 1) w = Math.max(w, Math.ceil(ow));
  if (oh >= 1) h = Math.max(h, Math.ceil(oh));
  n.w = w;
  n.h = h;
  return { w: w, h: h, lines: lines, body: body, below: below };
}

function renderNodes() {
  els.layerNodes.innerHTML = '';
  const hasShape = function (s) { return !!(window.PumlShape && PumlShape.geom[s]); };
  // В режиме «связь» скрываем мини-кнопки полей ER, чтобы они не перехватывали
  // клики при протягивании стрелок от порта/тела узла.
  const connectMode = state.mode === 'connect';
  state.diagram.nodes.forEach(function (n) {
    const m = measureNode(n);
    const style = styleFor(n.shape, n.color);
    const g = svgEl('g', {
      'class': 'node' + (isSelected('node', n.id) ? ' selected' : '') + (state.connectFrom === n.id ? ' connect-source' : '') + (state.link && state.link.target === n.id ? ' connect-target' : ''),
      'data-id': n.id,
      'data-lx': n.x + m.w / 2,
      'data-ly': n.y + m.h / 2,
      transform: 'translate(' + n.x + ',' + n.y + ')'
    });
    const sel = isSelected('node', n.id);
    const sw = sel ? 2.5 : 1.5;

    if (n.shape === 'entity' || n.shape === 'relationship') {
      // ER entity table: name compartment (header) on top, a divider line, then
      // attribute rows. A `--` body line becomes a horizontal separator between
      // the key (PK) attributes and the ordinary attributes (crow's foot / IE
      // entity notation).
      g.appendChild(svgEl('rect', {
        x: 0, y: 0, width: m.w, height: m.h, rx: 0, ry: 0,
        fill: style.fill, stroke: style.stroke, 'stroke-width': sw
      }));
      let y = 20 + m.lines.length * 18 + 10;
      m.lines.forEach(function (line, idx) {
        g.appendChild(textEl(m.w / 2, 20 + idx * 18, line, 13, style.text, 'middle', 700));
      });
      if (n.stereotype) {
        g.appendChild(textEl(m.w / 2, 20 + m.lines.length * 18 + 9, '«' + n.stereotype + '»', 10, '#5c6f8a', 'middle', 400));
        y += 16;
      }
      // header divider
      g.appendChild(svgEl('line', { x1: 0, x2: m.w, y1: y, y2: y, stroke: style.stroke, 'stroke-width': 1 }));
      y += 7;
      m.body.forEach(function (b, bi) {
        const t = String(b).trim();
        if (isErSeparator(b)) {
          g.appendChild(svgEl('line', { x1: 0, x2: m.w, y1: y, y2: y, stroke: style.stroke, 'stroke-width': 1 }));
          y += 9;
          return;
        }
        const key = /^[\*#]\s*/.test(t);
        const text = t.replace(/^[\*#]\s*/, '');
        const te = textEl(10, y, text, 10.5, key ? style.text : '#5c6f8a', 'start', key ? 700 : 400);
        te.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
        te.setAttribute('class', 'er-field');
        te.setAttribute('data-idx', bi);
        te.style.cursor = 'text';
        g.appendChild(te);
        // «−» у строки поля: доступен при выделении узла, но в режиме «связь»
        // скрыт, чтобы не перехватывать клики при протягивании стрелок.
        if (sel && !connectMode) {
          const dd = svgEl('g', { 'class': 'field-del', 'data-node': n.id, 'data-idx': bi, transform: 'translate(' + (m.w - 12) + ',' + (y - 7) + ')' });
          dd.style.pointerEvents = 'all';
          dd.style.cursor = 'pointer';
          dd.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 7, fill: '#fdeeee', stroke: '#d34848', 'stroke-width': 1 }));
          dd.appendChild(svgEl('path', { d: 'M -2.8 -2.8 L 2.8 2.8 M 2.8 -2.8 L -2.8 2.8', stroke: '#a63232', 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' }));
          g.appendChild(dd);
        }
        y += 15;
      });
      // «+» для добавления поля: аналогично скрываем в режиме «связь».
      if (sel && !connectMode) {
        const fa = svgEl('g', { 'class': 'field-add', 'data-node': n.id, transform: 'translate(' + (m.w / 2) + ',' + (m.h - 4) + ')' });
        fa.style.pointerEvents = 'all';
        fa.style.cursor = 'pointer';
        fa.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 8, fill: '#ecfdf5', stroke: '#16a34a', 'stroke-width': 1.2 }));
        fa.appendChild(svgEl('path', { d: 'M -4 0 L 4 0 M 0 -4 L 0 4', stroke: '#15803d', 'stroke-width': 1.8, 'stroke-linecap': 'round', fill: 'none' }));
        g.appendChild(fa);
        // Ручной resize (расширение/удлинение) ER-узла: правый (ширина),
        // нижний (высота) и угловой (оба) хендлы. Append последними — на верху.
        const mkResize = function (dir, tx, ty, cursor) {
          const rh = svgEl('g', { 'class': 'resize-handle', 'data-dir': dir, 'data-node': n.id, transform: 'translate(' + tx + ',' + ty + ')' });
          rh.style.pointerEvents = 'all';
          rh.style.cursor = cursor;
          rh.appendChild(svgEl('rect', { x: -4, y: -4, width: 8, height: 8, rx: 1, ry: 1, fill: '#ffffff', stroke: '#4c8dff', 'stroke-width': 1.5 }));
          g.appendChild(rh);
        };
        mkResize('w', m.w, m.h / 2, 'col-resize');
        mkResize('h', m.w / 2, m.h, 'row-resize');
        mkResize('se', m.w, m.h, 'nwse-resize');
      }
    } else if (m.below && hasShape(n.shape)) {
      // Actor / person: draw the genuine figure (natural size) on top, label below.
      const geom = PumlShape.geom[n.shape];
      const availW = m.w - 8;
      const availH = geom.h;               // figure region keeps its natural height
      const unit = Math.min(availW / geom.w, availH / geom.h);
      const fw = geom.w * unit;
      const fh = geom.h * unit;
      const shapeG = svgEl('g', { transform: 'translate(' + (m.w - fw) / 2 + ',' + 4 + ')' });
      PumlShape.drawShape(shapeG, n.shape, fw, fh, style, { strokeWidth: sw });
      g.appendChild(shapeG);
      // flexible hit/selection box
      g.appendChild(svgEl('rect', { x: 0, y: 0, width: m.w, height: m.h, fill: 'transparent', stroke: 'none' }));
      // label below the figure
      let y = fh + 16;
      m.lines.forEach(function (line, idx) {
        g.appendChild(textEl(m.w / 2, y + idx * 18, line, 13, style.text, 'middle', 600));
      });
      y += m.lines.length * 18;
      if (n.stereotype) {
        g.appendChild(textEl(m.w / 2, y + 10, '«' + n.stereotype + '»', 10, '#5c6f8a', 'middle', 400));
        y += 16;
      }
      if (m.body.length) {
        y += 4;
        m.body.forEach(function (b, idx) {
          const t = textEl(m.w / 2, y + idx * 14, String(b).trim(), 10.5, '#5c6f8a', 'middle', 400);
          t.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
          g.appendChild(t);
        });
      }
    } else if (hasShape(n.shape)) {
      // Icon shape: draw the genuine PlantUML figure filling the measured box.
      PumlShape.drawShape(g, n.shape, m.w, m.h, style, { strokeWidth: sw });
      // badge
      const badge = textEl(12, 17, String(n.shape || '').toUpperCase(), 8.5, '#7b8ba1', 'start', 700);
      badge.setAttribute('letter-spacing', '0.6');
      g.appendChild(badge);
      // center-aligned content inside the figure
      let y = 38;
      m.lines.forEach(function (line, idx) {
        g.appendChild(textEl(m.w / 2, y + idx * 18, line, 13, style.text, 'middle', 600));
      });
      y += m.lines.length * 18;
      if (n.stereotype) {
        g.appendChild(textEl(m.w / 2, y + 10, '«' + n.stereotype + '»', 10, '#5c6f8a', 'middle', 400));
        y += 16;
      }
      if (m.body.length) {
        y += 4;
        m.body.forEach(function (b, idx) {
          const t = textEl(12, y + idx * 14, String(b).trim(), 10.5, '#5c6f8a', 'start', 400);
          t.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
          g.appendChild(t);
        });
      }
    } else {
      // class-context body shape: flat rounded rectangle with badge + fields
      g.appendChild(svgEl('rect', {
        x: 0, y: 0, width: m.w, height: m.h, rx: 10, ry: 10,
        fill: style.fill, stroke: style.stroke, 'stroke-width': sw
      }));
      const badge = textEl(12, 17, String(n.shape || 'class').toUpperCase(), 8.5, '#7b8ba1', 'start', 700);
      badge.setAttribute('letter-spacing', '0.6');
      g.appendChild(badge);
      let y = 38;
      m.lines.forEach(function (line, idx) {
        g.appendChild(textEl(m.w / 2, y + idx * 18, line, 13, style.text, 'middle', 600));
      });
      y += m.lines.length * 18;
      if (n.stereotype) {
        g.appendChild(textEl(m.w / 2, y + 10, '«' + n.stereotype + '»', 10, '#5c6f8a', 'middle', 400));
        y += 16;
      }
      if (m.body.length) {
        y += 4;
        m.body.forEach(function (b, idx) {
          const t = textEl(12, y + idx * 14, String(b).trim(), 10.5, '#5c6f8a', 'start', 400);
          t.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
          g.appendChild(t);
        });
      }
    }

    const port = svgEl('circle', {
      cx: m.w + 9, cy: m.h / 2, r: 7, 'class': 'node-port', 'data-port': n.id,
      fill: '#2f6fd6', stroke: '#ffffff', 'stroke-width': 2
    });
    port.style.pointerEvents = 'all';
    g.appendChild(port);
    const plus = textEl(m.w + 9, m.h / 2 + 3.5, '+', 11, '#ffffff', 'middle', 800);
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

// Позиции строк атрибутов ER-сущности в локальных координатах узла (baseline y).
// Имя колонки из строки атрибута ER: `* id : int <<PK>>` → `id`,
// `group_id : int <<FK>>` → `group_id`, `name` → `name`.
function erColumnName(line) {
  let t = String(line == null ? '' : line).trim().replace(/^[\*#]\s*/, '');
  const ci = t.indexOf(':');
  if (ci >= 0) t = t.slice(0, ci);
  t = t.replace(/<<[^>]*>>/g, '').trim();
  if (t && window.PumlParser && PumlParser.unquote) t = PumlParser.unquote(t);
  return t;
}

function erRowLayout(n) {
  const m = measureNode(n);
  const rows = [];
  let y = 20 + m.lines.length * 18 + 10;
  if (n.stereotype) y += 16;
  y += 7; // после header-divider
  for (let i = 0; i < m.body.length; i += 1) {
    const b = m.body[i];
    if (isErSeparator(b)) {
      rows.push({ idx: i, sep: true, y: y });
      y += 9;
    } else {
      rows.push({ idx: i, sep: false, y: y, text: String(b).trim().replace(/^[\*#]\s*/, ''), name: erColumnName(b) });
      y += 15;
    }
  }
  return rows;
}

// Точка привязки связи к конкретной строке атрибута (поле→поле). Возвращает
// абсолютные координаты точки на левой/правой границе сущности на высоте поля.
function erFieldAnchor(n, field, toward) {
  const rows = erRowLayout(n);
  let found = null;
  const fkey = String(field == null ? '' : field).trim();
  rows.forEach(function (r) {
    if (found == null && !r.sep && String(r.name).trim().toLowerCase() === fkey.toLowerCase()) found = r.y;
  });
  if (found == null) return null;
  const m = measureNode(n);
  const cx = n.x + m.w / 2;
  const dx = toward.cx - cx;
  const x = dx >= 0 ? n.x + m.w : n.x;
  return { x: x, y: n.y + found };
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
    const color = selected ? '#d97706' : (info.dashed ? '#94a3b8' : '#64748b');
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
      let p1 = null;
      let p2 = null;
      if (e.fromField) p1 = erFieldAnchor(a, e.fromField, rb);
      if (e.toField) p2 = erFieldAnchor(b, e.toField, ra);
      if (!p1) p1 = boundaryPoint(ra, rb);
      if (!p2) p2 = boundaryPoint(rb, ra);
      d = 'M ' + p1.x + ' ' + p1.y + ' L ' + p2.x + ' ' + p2.y;
      labelX = (p2.x + p1.x) / 2;
      labelY = (p2.y + p1.y) / 2 - 7;
    }
    const path = svgEl('path', {
      'data-id': e.id, 'data-kind': 'edge-visible',
      d: d, fill: 'none', stroke: color, 'stroke-width': selected ? 2.6 : 1.6, 'stroke-linecap': 'round'
    });
    if (info.dashed) path.setAttribute('stroke-dasharray', '7 5');
    if (info.end) path.setAttribute('marker-end', 'url(#m-' + (info.endKind || info.kind) + ')');
    if (info.start) path.setAttribute('marker-start', 'url(#m-' + (info.startKind || info.kind) + ')');
    if (selected) path.setAttribute('filter', 'drop-shadow(0 0 4px rgba(251,191,36,0.5))');
    els.layerEdges.appendChild(path);
    const hit = svgEl('path', {
      d: d, fill: 'none', stroke: 'rgba(0,0,0,0)', 'stroke-width': 16,
      'data-id': e.id, 'data-kind': 'edge', 'data-lx': labelX, 'data-ly': labelY
    });
    hit.style.pointerEvents = 'stroke';
    hit.style.cursor = 'pointer';
    els.layerEdges.appendChild(hit);
    if (e.label) {
      const t = textEl(labelX, labelY, e.label, 11, selected ? '#b45309' : '#4a5d78', 'middle', 500);
      t.setAttribute('paint-order', 'stroke');
      t.setAttribute('stroke', '#ffffff');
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
        fill: '#fdeeee', stroke: '#d34848', 'stroke-width': 1.5
      }));
      handle.appendChild(svgEl('path', {
        d: 'M -3.6 -3.6 L 3.6 3.6 M 3.6 -3.6 L -3.6 3.6',
        stroke: '#a63232', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none'
      }));
      els.layerEdges.appendChild(handle);
    }
  });
}

// ---------------------------------------------------------------------------
// Sequence diagram rendering
// ---------------------------------------------------------------------------
function seqParticipant(id) {
  const seq = state.diagram.seq;
  if (!seq) return null;
  for (let i = 0; i < seq.participants.length; i += 1) {
    if (seq.participants[i].id === id) return seq.participants[i];
  }
  return null;
}

function seqEvent(id) {
  const seq = state.diagram.seq;
  if (!seq) return null;
  for (let i = 0; i < seq.events.length; i += 1) {
    if (seq.events[i].id === id) return seq.events[i];
  }
  return null;
}

// Reinsert a single sequence event so that its vertical position (targetY,
// world coordinate) matches the ordering of the other events. The events
// array order is authoritative; renderSequence() recomputes each _y.
function seqReorderMessage(ev, targetY) {
  const seq = state.diagram.seq;
  if (!seq) return;
  const events = seq.events;
  const idx = events.indexOf(ev);
  if (idx < 0) return;
  events.splice(idx, 1);
  let insert = 0;
  events.forEach(function (e, i) {
    const ey = e._y == null ? 0 : e._y;
    if (ey < targetY) insert = i + 1;
  });
  events.splice(insert, 0, ev);
}

function seqBox(p) {
  const geom = window.PumlShape && PumlShape.geom[p.shape];
  const lines = wrapLabel(p.label || p.id, 20);
  let labelW = 0;
  lines.forEach(function (l) { labelW = Math.max(labelW, textWidth(l, 10.5)); });
  let shW;
  let shH;
  if (geom) { shW = geom.w; shH = geom.h; }
  else { shW = 52; shH = 30; }
  const labelH = lines.length * 14 + 6;
  const w = Math.max(shW + 20, labelW + 26);
  const h = shH + labelH + 8;
  return { w: w, h: h, lines: lines, geom: geom, shW: shW, shH: shH, labelH: labelH };
}

function seqArrowInfo(ev) {
  const head = ev.head === 'x' ? 'm-cross' : (ev.head === 'circle' ? 'm-circle' : (ev.head === 'none' ? '' : 'm-arrow'));
  return { dashed: !!ev.dashed, marker: head };
}

function renderSeqHeader(g, p, box, style, sw) {
  // flexible hit / selection box
  g.appendChild(svgEl('rect', { x: 0, y: 0, width: box.w, height: box.h, fill: 'transparent', stroke: 'none' }));
  if (box.geom) {
    // draw the genuine PlantUML figure (natural aspect) at the top, label below
    const fitW = box.w - 10;
    const unit = Math.min(fitW / box.geom.w, box.shH / box.geom.h);
    const fw = box.geom.w * unit;
    const fh = box.geom.h * unit;
    const shapeG = svgEl('g', { transform: 'translate(' + (box.w - fw) / 2 + ',' + 4 + ')' });
    PumlShape.drawShape(shapeG, p.shape, fw, fh, style, { strokeWidth: sw });
    g.appendChild(shapeG);
    let y = fh + 15;
    box.lines.forEach(function (line, idx) {
      g.appendChild(textEl(box.w / 2, y + idx * 14, line, 10.5, style.text, 'middle', 600));
    });
  } else {
    // default 'participant': rounded rectangle with the label centred inside
    g.appendChild(svgEl('rect', {
      x: 0, y: 0, width: box.w, height: box.h, rx: 6, ry: 6,
      fill: style.fill, stroke: style.stroke, 'stroke-width': sw
    }));
    const cy = box.h / 2 + 4;
    const start = cy - ((box.lines.length - 1) * 14) / 2;
    box.lines.forEach(function (line, idx) {
      g.appendChild(textEl(box.w / 2, start + idx * 14, line, 10.5, style.text, 'middle', 600));
    });
  }
}

function renderSequence() {
  els.layerNodes.innerHTML = '';
  els.layerEdges.innerHTML = '';
  const seq = state.diagram.seq || {};
  const parts = Array.isArray(seq.participants) ? seq.participants : [];
  const events = Array.isArray(seq.events) ? seq.events : [];
  const colGap = 70;
  const rowStep = 42;
  const margin = 50;
  const title = state.diagram.title || '';

  parts.forEach(function (p) { p._box = seqBox(p); });

  // column positions (centre of each lifeline)
  let xCursor = margin;
  parts.forEach(function (p) {
    p._left = xCursor;
    p._cx = xCursor + p._box.w / 2;
    xCursor += p._box.w + colGap;
  });
  const contentW = xCursor - colGap - margin;
  const contentLeft = margin;
  const contentRight = margin + contentW;

  const top = 20;
  let headerTop = top;
  if (title) headerTop = top + 36;
  let maxH = 0;
  parts.forEach(function (p) { maxH = Math.max(maxH, p._box.h); });
  const headerBottom = headerTop + maxH;

  // assign each event a vertical position; open/close activation bars
  let cursor = headerBottom + 26;
  const open = {};
  const bars = [];
  events.forEach(function (ev) {
    if (ev.type === 'msg') {
      cursor += rowStep;
      ev._y = cursor;
    } else if (ev.type === 'activate') {
      ev._y = cursor;
      const seg = { target: ev.target, startY: cursor, endY: null };
      (open[ev.target] = open[ev.target] || []).push(seg);
      bars.push(seg);
    } else if (ev.type === 'deactivate') {
      ev._y = cursor;
      const stack = open[ev.target];
      if (stack && stack.length) {
        const seg = stack.pop();
        seg.endY = cursor;
      }
    } else {
      ev._y = cursor;
    }
  });
  const bottom = Math.max(headerBottom + 60, cursor + 46);
  bars.forEach(function (b) { if (b.endY == null) b.endY = bottom; });

  // title
  if (title) {
    els.layerNodes.appendChild(textEl(contentLeft + contentW / 2, top + 16, title, 15, '#334155', 'middle', 700));
  }

  // participant headers
  parts.forEach(function (p) {
    const box = p._box;
    const style = styleFor(p.shape, p.color);
    const sel = isSelected('participant', p.id);
    const sw = sel ? 2.5 : 1.5;
    const cls = 'node' + (sel ? ' selected' : '') + (state.seqFrom === p.id ? ' connect-source' : '');
    const g = svgEl('g', {
      'class': cls, 'data-id': p.id, 'data-kind': 'participant',
      'data-lx': p._left + box.w / 2,
      'data-ly': headerTop + box.h / 2,
      transform: 'translate(' + p._left + ',' + headerTop + ')'
    });
    renderSeqHeader(g, p, box, style, sw);
    els.layerNodes.appendChild(g);
  });

  // lifelines
  const lineColor = '#94a3b8';
  parts.forEach(function (p) {
    els.layerEdges.appendChild(svgEl('line', {
      x1: p._cx, y1: headerBottom, x2: p._cx, y2: bottom,
      stroke: lineColor, 'stroke-width': 1.4
    }));
    // invisible wide hit target to allow drag-to-connect from a lifeline
    const hit = svgEl('line', {
      x1: p._cx, y1: headerBottom, x2: p._cx, y2: bottom,
      stroke: 'rgba(0,0,0,0)', 'stroke-width': 12,
      'data-id': p.id, 'data-kind': 'lifeline'
    });
    hit.style.pointerEvents = 'stroke';
    hit.style.cursor = 'crosshair';
    els.layerEdges.appendChild(hit);
  });

  // activation bars
  bars.forEach(function (b) {
    const p = seqParticipant(b.target);
    if (!p) return;
    const style = styleFor(p.shape, p.color);
    const topY = b.startY;
    const botY = b.endY;
    const w = 6;
    els.layerEdges.appendChild(svgEl('rect', {
      x: p._cx - w / 2, y: topY, width: w, height: Math.max(4, botY - topY),
      fill: style.stroke === '#c8a24a' ? '#f0d78c' : style.stroke,
      stroke: style.stroke, 'stroke-width': 1
    }));
  });

  // messages
  events.forEach(function (ev) {
    if (ev.type === 'msg') {
      const a = seqParticipant(ev.from);
      const b = seqParticipant(ev.to);
      if (!a || !b) return;
      const y = ev._y;
      const info = seqArrowInfo(ev);
      const selected = isSelected('seqmsg', ev.id);
      const color = selected ? '#d97706' : (info.dashed ? '#94a3b8' : '#64748b');
      const x1 = a._cx;
      const x2 = b._cx;
      let d;
      if (x1 === x2) {
        d = 'M ' + x1 + ' ' + y + ' L ' + (x1 + 40) + ' ' + y;
      } else if (x1 < x2) {
        d = 'M ' + x1 + ' ' + y + ' L ' + x2 + ' ' + y;
      } else {
        d = 'M ' + x1 + ' ' + y + ' L ' + x2 + ' ' + y;
      }
      const path = svgEl('path', {
        'class': 'seqmsg-path', 'data-id': ev.id, 'data-kind': 'seqmsg-path',
        d: d, fill: 'none', stroke: color, 'stroke-width': selected ? 2.6 : 1.6, 'stroke-linecap': 'round'
      });
      if (info.dashed) path.setAttribute('stroke-dasharray', '7 5');
      if (info.marker) path.setAttribute('marker-end', 'url(#' + info.marker + ')');
      if (selected) path.setAttribute('filter', 'drop-shadow(0 0 4px rgba(251,191,36,0.5))');
      els.layerEdges.appendChild(path);
      // hit target
      const hit = svgEl('path', {
        d: d, fill: 'none', stroke: 'rgba(0,0,0,0)', 'stroke-width': 16,
        'data-id': ev.id, 'data-kind': 'seqmsg', 'data-lx': (x1 + x2) / 2, 'data-ly': y - 6
      });
      hit.style.pointerEvents = 'stroke';
      hit.style.cursor = 'pointer';
      els.layerEdges.appendChild(hit);
      if (ev.label) {
        const t = textEl((x1 + x2) / 2, y - 6, ev.label, 11, selected ? '#b45309' : '#4a5d78', 'middle', 500);
        t.setAttribute('class', 'seqmsg-label');
        t.setAttribute('data-id', ev.id);
        t.setAttribute('paint-order', 'stroke');
        t.setAttribute('stroke', '#ffffff');
        t.setAttribute('stroke-width', '3');
        els.layerEdges.appendChild(t);
      }
      if (selected) {
        const delY = y - (ev.label ? 20 : 22);
        const handle = svgEl('g', {
          'class': 'edge-delete', 'data-edge-id': ev.id,
          transform: 'translate(' + (x1 + x2) / 2 + ',' + delY + ')'
        });
        handle.style.pointerEvents = 'all';
        handle.style.cursor = 'pointer';
        handle.appendChild(svgEl('circle', {
          'class': 'del-bg', cx: 0, cy: 0, r: 9,
          fill: '#fdeeee', stroke: '#d34848', 'stroke-width': 1.5
        }));
        handle.appendChild(svgEl('path', {
          d: 'M -3.6 -3.6 L 3.6 3.6 M 3.6 -3.6 L -3.6 3.6',
          stroke: '#a63232', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none'
        }));
        els.layerEdges.appendChild(handle);
      }
    } else if (ev.type === 'create') {
      const p = seqParticipant(ev.target);
      if (!p) return;
      const y = ev._y;
      const g = svgEl('g', { transform: 'translate(' + p._cx + ',' + y + ')' });
      g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 5, fill: '#ffffff', stroke: '#94a3b8', 'stroke-width': 1.4 }));
      els.layerEdges.appendChild(g);
      els.layerEdges.appendChild(textEl(p._cx + 10, y - 3, 'create', 9.5, '#94a3b8', 'start', 500));
    } else if (ev.type === 'destroy') {
      const p = seqParticipant(ev.target);
      if (!p) return;
      const y = ev._y;
      const g = svgEl('g', { transform: 'translate(' + p._cx + ',' + y + ')' });
      g.appendChild(svgEl('path', { d: 'M -5 -5 L 5 5 M 5 -5 L -5 5', stroke: '#d34848', 'stroke-width': 2.2, 'stroke-linecap': 'round', fill: 'none' }));
      els.layerEdges.appendChild(g);
      els.layerEdges.appendChild(textEl(p._cx + 10, y - 3, 'destroy', 9.5, '#97a4b8', 'start', 500));
    }
  });

  els.nodeCount.textContent = String(parts.length);

  // store layout for use by fitView / export
  state._seqLayout = {
    left: contentLeft - 20,
    top: top - 20,
    right: Math.max(contentRight + 20, xCursor),
    bottom: bottom + 30,
    headerBottom: headerBottom,
    parts: parts,
    events: events
  };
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

// ---------------------------------------------------------------------------
// Inline on-canvas editing (rename nodes / edges / participants / messages)
// ---------------------------------------------------------------------------
let inlineEditor = null;

function worldToScreen(wx, wy) {
  const cRect = els.canvas.getBoundingClientRect();
  const wrap = els.canvas.parentElement || els.canvas;
  const wRect = wrap.getBoundingClientRect();
  return {
    x: (cRect.left - wRect.left) + state.panX + wx * state.zoom,
    y: (cRect.top - wRect.top) + state.panY + wy * state.zoom
  };
}

function closeInlineEditor() {
  if (inlineEditor) {
    inlineEditor.remove();
    inlineEditor = null;
  }
}

function openInlineEditor(opts) {
  closeInlineEditor();
  const wrap = els.canvas.parentElement || els.canvas;
  const pos = worldToScreen(opts.wx, opts.wy);
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'inline-editor';
  input.value = opts.value || '';
  const width = Math.max(110, opts.width || 160);
  const height = 27;
  input.style.left = (pos.x - width / 2) + 'px';
  input.style.top = (pos.y - height / 2) + 'px';
  input.style.width = width + 'px';
  wrap.appendChild(input);
  inlineEditor = input;
  input.focus();
  input.select();

  let finished = false;
  function finish(commit) {
    if (finished) return;
    finished = true;
    const v = input.value;
    closeInlineEditor();
    if (commit && opts.onSubmit) opts.onSubmit(v);
  }
  input.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
    else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', function () { finish(true); });
  input.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
}

function renderAll() {
  if (isSeq()) {
    renderSequence();
    applyTransform();
    updateInspector();
    updateNodeList();
    return;
  }
  renderNodes();
  renderEdges();
  applyTransform();
  updateInspector();
  updateNodeList();
}

function refreshVisual() {
  if (isSeq()) {
    renderSequence();
    updateInspector();
    updateNodeList();
    return;
  }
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
    if (isSeq()) {
      renderSequence();
    } else {
      renderNodes();
      renderEdges();
    }
    if (withCode) regenCode();
  });
}

function select(type, id) {
  state.selected = { type: type || null, id: id || null };
  refreshVisual();
}

// Highlight the canvas element (node / participant / relation-arrow) that a
// left-list item points at, without a full re-render.
function setListHover(type, id) {
  state.hover = type ? { type: type, id: id } : null;
  const root = els.viewport;
  let prev = root.querySelector('.list-hover');
  while (prev) {
    prev.classList.remove('list-hover');
    prev = root.querySelector('.list-hover');
  }
  if (!type || !id) return;
  let target = null;
  if (type === 'node') {
    target = root.querySelector('.node[data-id="' + id + '"]');
  } else if (type === 'participant') {
    target = root.querySelector('[data-kind="participant"][data-id="' + id + '"]');
  } else if (type === 'edge') {
    target = root.querySelector('[data-kind="edge-visible"][data-id="' + id + '"]');
  } else if (type === 'seqmsg') {
    target = root.querySelector('[data-kind="seqmsg-path"][data-id="' + id + '"]');
  }
  if (target) target.classList.add('list-hover');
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
  if (d && d.seq) {
    d.title = d.title || '';
    d.seq.participants = Array.isArray(d.seq.participants) ? d.seq.participants : [];
    d.seq.events = Array.isArray(d.seq.events) ? d.seq.events : [];
    d.seq.participants.forEach(function (p) {
      p.id = p.id || '';
      p.label = p.label || p.id;
      p.shape = p.shape || 'participant';
      p.color = p.color || '';
    });
    if (typeof d.seq.participants.length === 'number') d.seq.participants.forEach(function (p, idx) { if (p.order == null) p.order = idx; });
    return;
  }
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
    n.ow = Number(n.ow) || 0;   // ручной resize (расширение/удлинение)
    n.oh = Number(n.oh) || 0;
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
  if (isSeq()) {
    const isPar = sel.type === 'participant';
    const isMsg = sel.type === 'seqmsg';
    els.inspectorNode.classList.toggle('hidden', !isPar);
    els.inspectorEdge.classList.toggle('hidden', !isMsg);
    if (sel.type === 'participant') {
      const p = seqParticipant(sel.id);
      if (!p) return;
      els.inLabel.value = p.label || '';
      els.inAlias.value = p.id || '';
      setShapeOptions('participant');
      els.inShape.value = p.shape || 'participant';
      els.inColor.value = normalizeColor(p.color) || '#ffffff';
      return;
    }
    if (sel.type === 'seqmsg') {
      const e = seqEvent(sel.id);
      if (!e) return;
      els.inEdgeLabel.value = e.label || '';
      setSeqArrowOptions();
      els.inEdgeArrow.value = seqMsgArrowText(e);
      const a = seqParticipant(e.from);
      const b = seqParticipant(e.to);
      els.edgeFrom.textContent = a ? a.label : e.from;
      els.edgeTo.textContent = b ? b.label : e.to;
      return;
    }
    setShapeOptions('class');
    els.inTitle.value = state.diagram.title || '';
    els.inDirection.value = state.diagram.direction || '';
    return;
  }
  setShapeOptions('class');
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
    els.inColor.value = normalizeColor(n.color) || '#ffffff';
    return;
  }
  if (sel.type === 'edge') {
    const e = findEdge(sel.id);
    if (!e) return;
    els.inEdgeLabel.value = e.label || '';
    setEdgeArrowOptions();
    els.inEdgeArrow.value = e.arrow || '-->';
    const a = findNode(e.from);
    const b = findNode(e.to);
    els.edgeFrom.textContent = a ? a.label : e.from;
    els.edgeTo.textContent = b ? b.label : e.to;
  }
}

function seqMsgArrowText(ev) {
  if (ev.head === 'x') return ev.dashed ? '--x' : '-x';
  if (ev.head === 'circle') return ev.dashed ? '--o' : '-o';
  if (ev.head === 'none') return ev.dashed ? '--' : '-';
  return ev.dashed ? '-->' : '->';
}

function setShapeOptions(sel) {
  if (!els.inShape) return;
  const shapes = [
    'participant', 'actor', 'person', 'entity', 'component', 'database', 'node',
    'control', 'boundary', 'queue', 'storage', 'collections',
    'class', 'abstract class', 'interface', 'enum', 'usecase', 'rectangle',
    'package', 'object', 'state', 'cloud', 'file', 'artifact', 'card',
    'hexagon', 'folder', 'frame', 'stack'
  ];
  const cur = els.inShape.value;
  els.inShape.innerHTML = '';
  shapes.forEach(function (s) {
    const o = document.createElement('option');
    o.value = s;
    o.textContent = s;
    els.inShape.appendChild(o);
  });
  els.inShape.value = sel || (shapes.indexOf(cur) >= 0 ? cur : 'class');
}

function setSeqArrowOptions() {
  if (!els.inEdgeArrow) return;
  const opts = [
    ['->', '-> направленная'],
    ['-->', '--> пунктирная'],
    ['-x', '-x крестик'],
    ['--x', '--x пунктирный крестик'],
    ['-o', '-o кружок'],
    ['--o', '--o пунктирный кружок'],
    ['-', '- линия'],
    ['--', '-- пунктирная линия']
  ];
  els.inEdgeArrow.innerHTML = '';
  opts.forEach(function (pair) {
    const o = document.createElement('option');
    o.value = pair[0];
    o.textContent = pair[1];
    els.inEdgeArrow.appendChild(o);
  });
}

function setEdgeArrowOptions() {
  if (!els.inEdgeArrow) return;
  const opts = [
    ['-->', '--> направленная'],
    ['--', '-- линия'],
    ['<--', '<-- обратная'],
    ['..>', '..> пунктир'],
    ['..', '.. пунктирная линия'],
    ['--|>', '--|> наследование'],
    ['..|>', '..|> реализация'],
    ['*--', '*-- композиция'],
    ['o--', 'o-- агрегация'],
    ['<-->', '<--> двунаправленная']
  ];
  els.inEdgeArrow.innerHTML = '';
  opts.forEach(function (pair) {
    const o = document.createElement('option');
    o.value = pair[0];
    o.textContent = pair[1];
    els.inEdgeArrow.appendChild(o);
  });
}

function normalizeColor(value) {
  const v = String(value || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v : '';
}

function updateNodeList() {
  els.nodeList.innerHTML = '';
  if (isSeq()) {
    const seq = state.diagram.seq || {};
    const parts = Array.isArray(seq.participants) ? seq.participants : [];
    const events = Array.isArray(seq.events) ? seq.events : [];
    parts.forEach(function (p) {
      const li = document.createElement('li');
      li.className = 'node-item' + (isSelected('participant', p.id) ? ' selected' : '');
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = styleFor(p.shape).stroke;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = p.label || p.id;
      const type = document.createElement('span');
      type.className = 'type';
      type.textContent = p.shape || 'participant';
      li.appendChild(dot);
      li.appendChild(name);
      li.appendChild(type);
      li.addEventListener('click', function () { select('participant', p.id); });
      li.addEventListener('mouseenter', function () { setListHover('participant', p.id); });
      li.addEventListener('mouseleave', function () { setListHover(null, null); });
      els.nodeList.appendChild(li);
    });
    events.forEach(function (e) {
      if (e.type !== 'msg') return;
      const li = document.createElement('li');
      li.className = 'node-item' + (isSelected('seqmsg', e.id) ? ' selected' : '');
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = '#64748b';
      const a = seqParticipant(e.from);
      const b = seqParticipant(e.to);
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = (a ? a.label : e.from) + ' → ' + (b ? b.label : e.to);
      const type = document.createElement('span');
      type.className = 'type';
      type.textContent = e.label || 'msg';
      li.appendChild(dot);
      li.appendChild(name);
      li.appendChild(type);
      li.addEventListener('click', function () { select('seqmsg', e.id); });
      li.addEventListener('mouseenter', function () { setListHover('seqmsg', e.id); });
      li.addEventListener('mouseleave', function () { setListHover(null, null); });
      els.nodeList.appendChild(li);
    });
    els.nodeCount.textContent = String(parts.length);
    return;
  }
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
    li.addEventListener('mouseenter', function () { setListHover('node', n.id); });
    li.addEventListener('mouseleave', function () { setListHover(null, null); });
    els.nodeList.appendChild(li);
  });
  state.diagram.edges.forEach(function (ed) {
    const a = findNode(ed.from);
    const b = findNode(ed.to);
    const li = document.createElement('li');
    li.className = 'node-item' + (isSelected('edge', ed.id) ? ' selected' : '');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = '#64748b';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = (a ? a.label : ed.from) + ' → ' + (b ? b.label : ed.to);
    const type = document.createElement('span');
    type.className = 'type';
    type.textContent = ed.label || 'rel';
    li.appendChild(dot);
    li.appendChild(name);
    li.appendChild(type);
    li.addEventListener('click', function () { select('edge', ed.id); });
    li.addEventListener('mouseenter', function () { setListHover('edge', ed.id); });
    li.addEventListener('mouseleave', function () { setListHover(null, null); });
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
  if (isSeq()) {
    els.modeBadge.textContent = state.seqFrom
      ? 'Выберите участника-цель сообщения (Esc — отмена)'
      : 'Последовательность: выберите участника-источник, затем цель (Esc — выход)';
    return;
  }
  els.modeBadge.textContent = 'Режим связи: потяните от узла к узлу (Esc — выход)';
}

function setStatus(text, kind) {
  els.codeStatus.textContent = text;
  els.codeStatus.className = kind === 'err' ? 'status-err' : (kind === 'dirty' ? 'status-dirty' : 'muted');
  els.syncDot.classList.toggle('dirty', kind !== 'ok');
}

function fitView() {
  let minX;
  let minY;
  let maxX;
  let maxY;
  if (isSeq()) {
    const L = state._seqLayout;
    if (L) {
      minX = L.left;
      minY = L.top;
      maxX = L.right;
      maxY = L.bottom;
    } else {
      state.zoom = 1;
      state.panX = 40;
      state.panY = 40;
      applyTransform();
      return;
    }
  } else {
    const nodes = state.diagram.nodes;
    if (!nodes.length) {
      state.zoom = 1;
      state.panX = 40;
      state.panY = 40;
      applyTransform();
      return;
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
