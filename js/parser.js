(function (global) {
  'use strict';

  const DECL_WORDS = [
    'abstract\\s+class', 'abstract', 'class', 'interface', 'enum', 'annotation',
    'struct', 'exception', 'entity', 'component', 'actor', 'usecase', 'database',
    'node', 'rectangle', 'package', 'object', 'state', 'cloud', 'folder', 'frame',
    'artifact', 'card', 'file', 'queue', 'stack', 'storage', 'control', 'boundary',
    'collections', 'person', 'hexagon', 'relationship'
  ];
  const DECL_RE = new RegExp('^(' + DECL_WORDS.join('|') + ')\\s+(.+)$', 'i');
  const POS_RE = /^'\s*@pos\s+(\S+)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)(?:\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?))?/;
  const ARROW_RE = /([<|o*#+x{}]*[-.]{2,}(?:\[[^\]]*\])?[-.]*[<|>|o*#+x{}]*)/g;
  const BODY_SHAPES = new Set(['class', 'abstract class', 'interface', 'enum', 'annotation', 'struct', 'exception', 'entity', 'object', 'state', 'relationship']);
  const DIRECTIVE_RE = /^(note|legend|header|footer|title|caption|skinparam|hide|show|scale|allowmixing|together|left to right direction|top to bottom direction|!|@|end\b)/i;

  function isQuoted(s) {
    if (typeof s !== 'string') return false;
    const t = s.trim();
    return (t.length > 1 && t[0] === '"' && t[t.length - 1] === '"') || (t[0] === '[' && t[t.length - 1] === ']');
  }

  function unquote(s) {
    let t = String(s == null ? '' : s).trim();
    if (t.length > 1 && t[0] === '"' && t[t.length - 1] === '"') return t.slice(1, -1);
    if (t.length > 1 && t[0] === '[' && t[t.length - 1] === ']') return t.slice(1, -1);
    return t;
  }

  function sanitizeAlias(raw, used) {
    let a = unquote(raw).replace(/\s+/g, '_');
    a = a.replace(/[^\p{L}\p{N}_.]/gu, '_');
    a = a.replace(/_+/g, '_').replace(/^_+|_+$/g, '');
    if (!a) a = 'node';
    if (/^\d/.test(a)) a = 'n' + a;
    let candidate = a;
    let n = 2;
    while (used.has(candidate)) {
      candidate = a + '_' + n;
      n += 1;
    }
    used.add(candidate);
    return candidate;
  }

  function findAs(text) {
    let inQuote = false;
    for (let i = 0; i < text.length - 3; i += 1) {
      const c = text[i];
      if (c === '"') inQuote = !inQuote;
      if (!inQuote && text[i] === ' ' && text.slice(i, i + 4).toLowerCase() === ' as ') return i;
    }
    return -1;
  }

  function splitTokens(text) {
    const out = [];
    let i = 0;
    while (i < text.length) {
      while (i < text.length && /\s/.test(text[i])) i += 1;
      if (i >= text.length) break;
      const c = text[i];
      if (c === '"') {
        let j = text.indexOf('"', i + 1);
        if (j < 0) j = text.length - 1;
        out.push(text.slice(i, j + 1));
        i = j + 1;
      } else if (c === '[') {
        let j = text.indexOf(']', i + 1);
        if (j < 0) j = text.length - 1;
        out.push(text.slice(i, j + 1));
        i = j + 1;
      } else {
        let j = i;
        while (j < text.length && !/\s/.test(text[j])) j += 1;
        out.push(text.slice(i, j));
        i = j;
      }
    }
    return out;
  }

  function normalizeShape(word) {
    const w = String(word || '').toLowerCase().replace(/\s+/g, ' ').trim();
    return w === 'abstract' ? 'abstract class' : w;
  }

  function parseDecl(rest, used, shape) {
    let text = String(rest || '').trim();
    let hasBody = false;
    if (BODY_SHAPES.has(shape) && text.endsWith('{')) {
      hasBody = true;
      text = text.slice(0, -1).trim();
    } else if (text.endsWith('{')) {
      text = text.slice(0, -1).trim();
    }

    let stereotype = '';
    const stMatches = text.match(/<<\s*([^>]*?)\s*>>/g);
    if (stMatches && stMatches.length) {
      stereotype = unquote(stMatches[0].replace(/^<</, '').replace(/>>$/, '').trim());
      text = text.replace(/<<\s*[^>]*?\s*>>/g, ' ').trim();
    }

    let color = '';
    const cm = text.match(/(^|\s)(#[0-9A-Za-z_:;,\-]+)\s*$/);
    if (cm) {
      color = cm[2];
      text = text.slice(0, cm.index).trim();
    }

    const asIdx = findAs(text);
    let label;
    let aliasRaw;
    if (asIdx >= 0) {
      const left = text.slice(0, asIdx).trim();
      const right = text.slice(asIdx + 4).trim();
      if (isQuoted(left) && !isQuoted(right)) {
        label = unquote(left);
        aliasRaw = right;
      } else if (!isQuoted(left) && isQuoted(right)) {
        aliasRaw = left;
        label = unquote(right);
      } else {
        label = unquote(left);
        aliasRaw = unquote(right);
      }
    } else {
      label = unquote(text);
      aliasRaw = label;
    }

    label = label || aliasRaw || 'node';
    const id = sanitizeAlias(aliasRaw || label, used);
    return { label: label, id: id, stereotype: stereotype, color: color, hasBody: hasBody };
  }

  function splitLabel(text) {
    let inQuote = false;
    let inBracket = false;
    for (let i = 0; i < text.length; i += 1) {
      const c = text[i];
      if (c === '"') inQuote = !inQuote;
      else if (c === '[' && !inQuote) inBracket = true;
      else if (c === ']' && !inQuote) inBracket = false;
      else if (c === ':' && !inQuote && !inBracket) return [text.slice(0, i).trim(), text.slice(i + 1).trim()];
    }
    return [text.trim(), ''];
  }

  function parseSide(text, side) {
    const tokens = splitTokens(text);
    if (!tokens.length) return { ref: '', mult: '' };
    if (side === 'left') {
      const last = tokens[tokens.length - 1];
      const mult = tokens.length > 1 && isQuoted(last) ? unquote(last) : '';
      return { ref: tokens[0], mult: mult };
    }
    if (tokens.length > 1 && isQuoted(tokens[0])) {
      return { ref: tokens[1], mult: unquote(tokens[0]) };
    }
    return { ref: tokens[0], mult: '' };
  }

  function parseEdge(line) {
    if (/\[hidden\]/i.test(line)) return null;
    ARROW_RE.lastIndex = 0;
    const m = ARROW_RE.exec(line);
    if (!m) return null;
    const token = m[1];
    const left = line.slice(0, m.index).trim();
    const rightFull = line.slice(m.index + token.length).trim();
    if (!left || !rightFull) return null;
    const parts = splitLabel(rightFull);
    const right = parts[0];
    const label = parts[1];
    const l = parseSide(left, 'left');
    const r = parseSide(right, 'right');
    if (!l.ref || !r.ref) return null;
    return {
      fromRef: l.ref,
      toRef: r.ref,
      fromMult: l.mult,
      toMult: r.mult,
      label: label,
      arrow: token
    };
  }

  function refKey(value) {
    return unquote(String(value == null ? '' : value).trim());
  }

  function makeLookup(nodes) {
    const map = new Map();
    nodes.forEach(function (n) {
      map.set(refKey(n.id), n);
      map.set(refKey(n.label), n);
      map.set(refKey(n.label).toLowerCase(), n);
    });
    return map;
  }

  function addNode(nodes, lookup, label, shape, used) {
    const id = sanitizeAlias(label, used);
    const node = {
      id: id,
      label: label,
      shape: shape,
      stereotype: '',
      color: '',
      x: 0,
      y: 0,
      w: 0,
      h: 0,
      body: [],
      implicit: true
    };
    nodes.push(node);
    lookup.set(refKey(node.id), node);
    lookup.set(refKey(node.label), node);
    lookup.set(refKey(node.label).toLowerCase(), node);
    return node;
  }

  function resolveRef(ref, nodes, lookup, used, defaultShape) {
    const key = refKey(ref);
    if (lookup.has(key)) return lookup.get(key).id;
    if (lookup.has(key.toLowerCase())) return lookup.get(key.toLowerCase()).id;
    const bracketed = /^\[.*\]$/.test(String(ref).trim());
    const label = unquote(ref) || 'node';
    const node = addNode(nodes, lookup, label, bracketed ? 'component' : defaultShape, used);
    return node.id;
  }

  // Разбор ссылки вида `student.group_id` на узел + поле. Если целая ссылка
  // уже совпадает с существующим узлом (e.g. alias `a.b`), поле не выделяется.
  // Если после последней `.` стоит существующая entity/relationship, возвращаем
  // её id и имя атрибута. Иначе — обычное создание узла без поля.
  function resolveRefField(ref, nodes, lookup, used, defaultShape) {
    const key = refKey(ref);
    if (lookup.has(key) || lookup.has(key.toLowerCase())) {
      return { id: resolveRef(ref, nodes, lookup, used, defaultShape), field: '' };
    }
    const raw = String(ref == null ? '' : ref).trim();
    const dot = raw.lastIndexOf('.');
    if (dot > 0 && dot < raw.length - 1) {
      const base = raw.slice(0, dot).trim();
      const field = raw.slice(dot + 1).trim();
      const baseKey = refKey(base);
      const baseNode = lookup.get(baseKey) || lookup.get(baseKey.toLowerCase()) || null;
      if (baseNode && (baseNode.shape === 'entity' || baseNode.shape === 'relationship')) {
        return { id: baseNode.id, field: refKey(field) };
      }
    }
    return { id: resolveRef(ref, nodes, lookup, used, defaultShape), field: '' };
  }

  function autoLayout(nodes, edges) {
    if (!nodes.length) return;
    const indeg = new Map();
    const adj = new Map();
    nodes.forEach(function (n) {
      indeg.set(n.id, 0);
      adj.set(n.id, []);
    });
    edges.forEach(function (e) {
      if (adj.has(e.from) && indeg.has(e.to)) {
        adj.get(e.from).push(e.to);
        indeg.set(e.to, indeg.get(e.to) + 1);
      }
    });
    const depth = new Map();
    const queue = [];
    nodes.forEach(function (n) {
      if ((indeg.get(n.id) || 0) === 0) {
        depth.set(n.id, 0);
        queue.push(n.id);
      }
    });
    if (!queue.length) {
      depth.set(nodes[0].id, 0);
      queue.push(nodes[0].id);
    }
    for (let qi = 0; qi < queue.length; qi += 1) {
      const id = queue[qi];
      const targets = adj.get(id) || [];
      targets.forEach(function (nb) {
        if (!depth.has(nb)) {
          depth.set(nb, depth.get(id) + 1);
          queue.push(nb);
        }
      });
    }
    let maxDepth = 0;
    depth.forEach(function (v) {
      if (v > maxDepth) maxDepth = v;
    });
    nodes.forEach(function (n) {
      if (!depth.has(n.id)) {
        maxDepth += 1;
        depth.set(n.id, maxDepth);
      }
    });
    const columns = new Map();
    nodes.forEach(function (n) {
      const d = depth.get(n.id) || 0;
      if (!columns.has(d)) columns.set(d, []);
      columns.get(d).push(n);
    });
    const rowGap = 150;
    Array.from(columns.keys()).sort(function (a, b) { return a - b; }).forEach(function (d) {
      const col = columns.get(d);
      col.forEach(function (n, idx) {
        n.x = 70 + d * 270;
        n.y = 70 + idx * rowGap;
      });
    });
  }

  function parse(text) {
    const source = String(text == null ? '' : text);
    const lines = source.split(/\r?\n/);
    const used = new Set();
    const nodes = [];
    const edges = [];
    const extrasPre = [];
    const extrasPost = [];
    const positions = {};
    let lookup = new Map();
    let title = '';
    let direction = '';
    let defaultShape = 'class';
    let i = 0;

    while (i < lines.length) {
      const raw = lines[i];
      const t = raw.trim();
      i += 1;
      if (!t) continue;
      if (t.startsWith('@')) continue;

      if (t.startsWith("'")) {
        const pm = t.match(POS_RE);
        if (pm) {
          positions[pm[1]] = {
            x: parseFloat(pm[2]),
            y: parseFloat(pm[3]),
            w: pm[4] ? parseFloat(pm[4]) : 0,
            h: pm[5] ? parseFloat(pm[5]) : 0
          };
        }
        continue;
      }

      if (/^title\b/i.test(t)) {
        title = t.replace(/^title\s*/i, '').trim();
        continue;
      }
      if (/^(left to right direction|top to bottom direction|allowmixing)\b/i.test(t)) {
        direction = t;
        continue;
      }

      if (/^(note|legend|header|footer)\b/i.test(t) && !t.includes(':') && !/\bas\b/i.test(t) && t.indexOf('"') < 0) {
        const endRe = /^(end\s*note|endlegend|endheader|endfooter)\b/i;
        const block = [raw];
        let closed = endRe.test(t);
        while (!closed && i < lines.length) {
          block.push(lines[i]);
          closed = endRe.test(lines[i].trim());
          i += 1;
        }
        extrasPost.push.apply(extrasPost, block);
        continue;
      }

      const dm = t.match(DECL_RE);
      if (dm) {
        const shape = normalizeShape(dm[1]);
        const info = parseDecl(dm[2], used, shape);
        const node = {
          id: info.id,
          label: info.label,
          shape: shape,
          stereotype: info.stereotype,
          color: info.color,
          x: 0,
          y: 0,
          w: 0,
          h: 0,
          body: [],
          implicit: false
        };
        if (BODY_SHAPES.has(shape) && info.hasBody) {
          while (i < lines.length) {
            const bodyLine = lines[i];
            const bt = bodyLine.trim();
            i += 1;
            if (bt === '}') break;
            node.body.push(bodyLine);
          }
        }
        nodes.push(node);
        lookup.set(refKey(node.id), node);
        lookup.set(refKey(node.label), node);
        lookup.set(refKey(node.label).toLowerCase(), node);
        if (shape === 'component' || shape === 'actor' || shape === 'usecase' || shape === 'database') defaultShape = 'component';
        continue;
      }

      if (t === '}') continue;

      if (/\[hidden\]/i.test(t)) continue;

      if (DIRECTIVE_RE.test(t)) {
        if (/^(note|legend)\b/i.test(t)) extrasPost.push(raw);
        else extrasPre.push(raw);
        continue;
      }

      const edgeInfo = parseEdge(t);
      if (edgeInfo) {
        const fromRes = resolveRefField(edgeInfo.fromRef, nodes, lookup, used, defaultShape);
        const toRes = resolveRefField(edgeInfo.toRef, nodes, lookup, used, defaultShape);
        edges.push({
          id: 'e' + (edges.length + 1),
          from: fromRes.id,
          to: toRes.id,
          fromField: fromRes.field,
          toField: toRes.field,
          label: edgeInfo.label,
          arrow: edgeInfo.arrow,
          fromMult: edgeInfo.fromMult,
          toMult: edgeInfo.toMult
        });
        continue;
      }

      extrasPre.push(raw);
    }

    const componentish = ['component', 'actor', 'usecase', 'database', 'queue', 'node', 'rectangle', 'cloud', 'artifact', 'card', 'storage', 'file', 'folder', 'frame', 'package'];
    const hasComponentish = nodes.some(function (n) { return componentish.indexOf(n.shape) >= 0; });
    if (hasComponentish) {
      nodes.forEach(function (n) {
        if (n.implicit && n.shape === 'class') n.shape = 'component';
      });
    }

    const byId = new Map();
    nodes.forEach(function (n) { byId.set(n.id, n); });
    edges.forEach(function (e) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      e.er = !!(a && b && (a.shape === 'entity' || b.shape === 'entity' || a.shape === 'relationship' || b.shape === 'relationship'));
    });

    const placed = [];
    nodes.forEach(function (n) {
      const p = positions[n.id];
      if (p) {
        n.x = p.x;
        n.y = p.y;
        n.w = p.w || 0;
        n.h = p.h || 0;
        placed.push(n);
      }
    });

    if (!placed.length) {
      autoLayout(nodes, edges);
    } else {
      let maxY = 0;
      let maxX = 0;
      placed.forEach(function (n) {
        if (n.y > maxY) maxY = n.y;
        if (n.x + (n.w || 180) > maxX) maxX = n.x + (n.w || 180);
      });
      let idx = 0;
      nodes.forEach(function (n) {
        if (positions[n.id]) return;
        n.x = 60 + (idx % 4) * 250;
        n.y = maxY + 140 + Math.floor(idx / 4) * 150;
        idx += 1;
      });
    }

    return {
      title: title,
      direction: direction,
      nodes: nodes,
      edges: edges,
      extrasPre: extrasPre,
      extrasPost: extrasPost
    };
  }

  // ---------------------------------------------------------------------------
  // Sequence diagram parser
  // ---------------------------------------------------------------------------
  const SEQ_SHAPES = {
    participant: 'participant', actor: 'actor', boundary: 'boundary', control: 'control',
    entity: 'entity', database: 'database', collections: 'collections', queue: 'queue'
  };
  const SEQ_DECL_RE = /^(participant|actor|boundary|control|entity|database|collections|queue)\b(.*)$/i;
  const SEQ_CREATE_RE = /^(create|destroy)\s+(?:(participant|actor|boundary|control|entity|database|collections|queue)\s+)?(.+)$/i;
  const SEQ_ACT_RE = /^(activate|deactivate)\s+(.+)$/i;
  const SEQ_RETURN_RE = /^return\b(?:\s+(.*))?$/i;

  function seqTokenArrow(tok) {
    return /^[<>]?[-.]+(?:\[[^\]]*\])?[<>~oOxX]*$/.test(String(tok || '').trim());
  }

  function decodeSeqArrow(tok) {
    const t = String(tok || '').trim();
    let head = 'arrow';
    if (/[xX]/.test(t)) head = 'x';
    else if (/[oO]/.test(t)) head = 'circle';
    else if (!/[<>]/.test(t)) head = 'none';
    const dashCount = (t.match(/-/g) || []).length;
    const dashed = t.indexOf('.') >= 0 || dashCount >= 2;
    return { dashed: dashed, head: head };
  }

  function parseSeqMessageLine(line) {
    const parts = splitLabel(line);
    const tokens = splitTokens(parts[0]);
    let ai = -1;
    for (let k = 0; k < tokens.length; k += 1) {
      if (seqTokenArrow(tokens[k])) { ai = k; break; }
    }
    if (ai < 0) return null;
    const fromRef = tokens.slice(0, ai).join(' ');
    const toRef = tokens.slice(ai + 1).join(' ');
    if (!fromRef || !toRef) return null;
    const dec = decodeSeqArrow(tokens[ai]);
    return { fromRef: fromRef, toRef: toRef, label: parts[1], dashed: dec.dashed, head: dec.head };
  }

  function parseSeq(text) {
    const source = String(text == null ? '' : text);
    const lines = source.split(/\r?\n/);
    const participants = [];
    const events = [];
    const byKey = new Map();
    let title = '';
    let lastMsg = null;
    let order = 0;

    function findPar(key) {
      const k = refKey(key);
      return byKey.get(k) || byKey.get(k.toLowerCase());
    }

    function addPar(labelRaw, shape) {
      let label;
      let alias;
      const body = String(labelRaw == null ? '' : labelRaw).trim();
      const asIdx = findAs(body);
      if (asIdx >= 0) {
        const left = body.slice(0, asIdx).trim();
        const right = body.slice(asIdx + 4).trim();
        const rTokens = splitTokens(right);
        alias = unquote(rTokens[0] || '');
        label = unquote(left) || alias;
      } else {
        label = unquote(body);
        alias = label;
      }
      if (!alias) alias = label;
      if (!label) label = alias;
      const idRaw = alias || label;
      const existing = findPar(idRaw);
      if (existing) return existing;
      const used = new Set(participants.map(function (p) { return p.id; }));
      const id = sanitizeAlias(idRaw, used);
      const p = { id: id, label: label, shape: shape || 'participant', color: '', order: participants.length };
      participants.push(p);
      byKey.set(refKey(id), p);
      byKey.set(refKey(id).toLowerCase(), p);
      byKey.set(refKey(label), p);
      byKey.set(refKey(label).toLowerCase(), p);
      return p;
    }

    function resolve(ref, shape) {
      const ex = findPar(refKey(ref));
      if (ex) return ex;
      return addPar(String(ref).trim(), shape);
    }

    function pushEvent(ev) {
      ev.order = order;
      order += 1;
      if (!ev.id) ev.id = 'e' + (events.length + 1);
      events.push(ev);
      return ev;
    }

    for (let i = 0; i < lines.length; i += 1) {
      const t = lines[i].trim();
      if (!t) continue;
      if (t.charAt(0) === "'") continue;
      if (/^@(start|end)\w+/i.test(t)) continue;
      if (/^title\b/i.test(t)) { title = t.replace(/^title\s*/i, '').trim(); continue; }
      if (/^(autonumber|skinparam|header|footer|legend|note|hide|show|scale|allowmixing|left to right direction|top to bottom direction|!|end\w*)\b/i.test(t)) continue;

      let m = t.match(SEQ_RETURN_RE);
      if (m) {
        if (lastMsg) {
          lastMsg = pushEvent({ type: 'msg', from: lastMsg.to, to: lastMsg.from, label: m[1] || '', dashed: true, head: 'arrow' });
        }
        continue;
      }

      m = t.match(SEQ_CREATE_RE);
      if (m) {
        const target = resolve(m[4], (m[2] || 'participant').toLowerCase());
        pushEvent({ type: m[1].toLowerCase() === 'create' ? 'create' : 'destroy', target: target.id });
        continue;
      }

      m = t.match(SEQ_ACT_RE);
      if (m) {
        const p = resolve(m[2], 'participant');
        pushEvent({ type: m[1].toLowerCase(), target: p.id });
        continue;
      }

      m = t.match(SEQ_DECL_RE);
      if (m) {
        const kw = m[1].toLowerCase();
        const rest = (m[2] || '').trim();
        if (rest && !seqTokenArrow(rest.split(/\s+/)[0])) {
          addPar(rest, kw);
          continue;
        }
      }

      const msg = parseSeqMessageLine(t);
      if (msg) {
        const from = resolve(msg.fromRef, 'participant');
        const to = resolve(msg.toRef, 'participant');
        lastMsg = pushEvent({
          type: 'msg', from: from.id, to: to.id, label: msg.label,
          dashed: msg.dashed, head: msg.head
        });
        continue;
      }
      // Unknown line — ignore silently (common for optional directives).
    }

    return {
      isSeq: true,
      title: title,
      seq: { participants: participants, events: events }
    };
  }

  // ---------------------------------------------------------------------------
  // C4 diagram parser
  // ---------------------------------------------------------------------------
  // NPC: канонические C4-макросы (Person/System/Container/ContainerDb/Component)
  // и их не-ASCII/непортативные эквиваленты (Actor/Database/Queue), которые
  // парсер принимает, а генератор приводит к валидным ключевым словам.
  const C4_NODE_TYPES = {
    Person: 'person', Person_Ext: 'person', PersonExt: 'person',
    Actor: 'person', Actor_Ext: 'person', ActorExt: 'person',
    SoftwareSystem: 'rectangle', SoftwareSystem_Ext: 'rectangle', SoftwareSystemExt: 'rectangle',
    System: 'rectangle', System_Ext: 'rectangle', SystemExt: 'rectangle',
    Container: 'component', Container_Ext: 'component', ContainerExt: 'component',
    Component: 'component', Component_Ext: 'component', ComponentExt: 'component',
    ContainerDb: 'database',
    Database: 'database', Database_Ext: 'database', DatabaseExt: 'database',
    Queue: 'component', Queue_Ext: 'component', QueueExt: 'component'
  };
  const C4_BOUNDARY_TYPES = {
    Boundary: 'package', Enterprise_Boundary: 'package', System_Boundary: 'package',
    Container_Boundary: 'package', Component_Boundary: 'package'
  };
  const C4_REL_TYPES = {
    Rel: 1, Rel_U: 1, Rel_D: 1, Rel_L: 1, Rel_R: 1,
    BiRel: 1, BiRel_U: 1, BiRel_D: 1, BiRel_L: 1, BiRel_R: 1
  };

  function splitC4Args(s) {
    const out = [];
    let cur = '';
    let inQuote = false;
    for (let i = 0; i < s.length; i += 1) {
      const c = s[i];
      if (c === '"') inQuote = !inQuote;
      if (c === ',' && !inQuote) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function extractCall(text) {
    const open = text.indexOf('(');
    if (open < 0) return null;
    let depth = 0;
    let inQuote = false;
    for (let i = open; i < text.length; i += 1) {
      const c = text[i];
      if (c === '"') inQuote = !inQuote;
      else if (!inQuote) {
        if (c === '(') depth += 1;
        else if (c === ')') {
          depth -= 1;
          if (depth === 0) {
            return {
              type: text.slice(0, open).trim(),
              args: text.slice(open + 1, i),
              rest: text.slice(i + 1).trim()
            };
          }
        }
      }
    }
    return null;
  }

  function parseC4Block(ctx, lines, insideBody) {
    while (ctx.i < lines.length) {
      const raw = lines[ctx.i];
      const t = raw.trim();
      ctx.i += 1;
      if (!t) continue;
      if (t.startsWith('@')) continue;
      if (t.charAt(0) === "'") {
        const pm = t.match(POS_RE);
        if (pm) {
          ctx.positions[pm[1]] = {
            x: parseFloat(pm[2]),
            y: parseFloat(pm[3]),
            w: pm[4] ? parseFloat(pm[4]) : 0,
            h: pm[5] ? parseFloat(pm[5]) : 0
          };
        }
        continue;
      }
      if (!insideBody && /^title\b/i.test(t)) { ctx.title = t.replace(/^title\s*/i, '').trim(); continue; }
      if (/^(left to right direction|top to bottom direction|allowmixing)\b/i.test(t)) { ctx.direction = t; continue; }
      if (t === '}') { if (insideBody) return; continue; }

      const call = extractCall(t);
      if (call) {
        const type = call.type;
        if (C4_REL_TYPES[type]) {
          const args = splitC4Args(call.args);
          const fromRef = (args[0] || '').trim();
          const toRef = (args[1] || '').trim();
          const label = args.length > 2 && args[2] ? unquote(args[2]) : '';
          const bi = /^Bi/i.test(type);
          if (fromRef && toRef) {
            const fromId = resolveC4Ref(ctx, fromRef);
            const toId = resolveC4Ref(ctx, toRef);
            ctx.edges.push({
              id: 'e' + (ctx.edges.length + 1),
              from: fromId,
              to: toId,
              label: label,
              arrow: bi ? '<-->' : '-->',
              fromMult: '',
              toMult: ''
            });
          }
        } else {
          const shape = C4_NODE_TYPES[type] || C4_BOUNDARY_TYPES[type] || 'rectangle';
          const args = splitC4Args(call.args);
          const aliasRaw = (args[0] || '').trim();
          let label = aliasRaw;
          if (args.length > 1 && args[1]) label = unquote(args[1]);
          const id = sanitizeAlias(aliasRaw || label, ctx.used);
          const node = {
            id: id,
            label: label,
            shape: shape,
            c4Type: type,
            stereotype: '',
            color: '',
            x: 0,
            y: 0,
            w: 0,
            h: 0,
            body: [],
            implicit: false
          };
          ctx.nodes.push(node);
          ctx.lookup.set(refKey(id), node);
          ctx.lookup.set(refKey(label), node);
          ctx.lookup.set(refKey(label).toLowerCase(), node);
          if (call.rest === '{' || call.rest.charAt(0) === '{') {
            parseC4Block(ctx, lines, true);
          }
        }
        continue;
      }

      // Non-declaration lines — keep them so code round-trips.
      if (!insideBody) ctx.extrasPre.push(raw);
    }
  }

  function resolveC4Ref(ctx, ref) {
    const key = refKey(ref);
    if (ctx.lookup.has(key)) return ctx.lookup.get(key).id;
    if (ctx.lookup.has(key.toLowerCase())) return ctx.lookup.get(key.toLowerCase()).id;
    const label = unquote(ref) || 'node';
    const id = sanitizeAlias(label, ctx.used);
    const node = {
      id: id, label: label, shape: 'rectangle', c4Type: '',
      stereotype: '', color: '', x: 0, y: 0, w: 0, h: 0, body: [], implicit: true
    };
    ctx.nodes.push(node);
    ctx.lookup.set(refKey(id), node);
    ctx.lookup.set(refKey(label), node);
    ctx.lookup.set(refKey(label).toLowerCase(), node);
    return id;
  }

  function parseC4(text) {
    const source = String(text == null ? '' : text);
    const lines = source.split(/\r?\n/);
    const ctx = {
      i: 0, used: new Set(), nodes: [], edges: [], extrasPre: [], extrasPost: [],
      positions: {}, lookup: new Map(), title: '', direction: ''
    };
    parseC4Block(ctx, lines, false);
    const nodes = ctx.nodes;
    const edges = ctx.edges;

    const placed = [];
    nodes.forEach(function (n) {
      const p = ctx.positions[n.id];
      if (p) {
        n.x = p.x;
        n.y = p.y;
        n.w = p.w || 0;
        n.h = p.h || 0;
        placed.push(n);
      }
    });
    if (!placed.length) {
      autoLayout(nodes, edges);
    } else {
      let maxY = 0;
      let maxX = 0;
      placed.forEach(function (n) {
        if (n.y > maxY) maxY = n.y;
        if (n.x + (n.w || 180) > maxX) maxX = n.x + (n.w || 180);
      });
      let idx = 0;
      nodes.forEach(function (n) {
        if (ctx.positions[n.id]) return;
        n.x = 60 + (idx % 4) * 250;
        n.y = maxY + 140 + Math.floor(idx / 4) * 150;
        idx += 1;
      });
    }

    return {
      isC4: true,
      title: ctx.title,
      direction: ctx.direction,
      nodes: nodes,
      edges: edges,
      extrasPre: ctx.extrasPre,
      extrasPost: ctx.extrasPost
    };
  }

  // ---------------------------------------------------------------------------
  // Mindmap diagram parser
  // ---------------------------------------------------------------------------
  function parseMindmap(text) {
    const source = String(text == null ? '' : text);
    const lines = source.split(/\r?\n/);
    const used = new Set();
    const nodes = [];
    const edges = [];
    const positions = {};
    let title = '';
    const stack = [];

    lines.forEach(function (raw) {
      const t = raw.trim();
      if (!t) return;
      if (t.startsWith('@')) return;
      if (t.startsWith("'")) {
        const pm = t.match(POS_RE);
        if (pm) {
          positions[pm[1]] = {
            x: parseFloat(pm[2]),
            y: parseFloat(pm[3]),
            w: pm[4] ? parseFloat(pm[4]) : 0,
            h: pm[5] ? parseFloat(pm[5]) : 0
          };
        }
        return;
      }
      if (/^title\b/i.test(t)) {
        title = t.replace(/^title\s*/i, '').trim();
        return;
      }
      const m = t.match(/^(\*+)\s*(.*)$/);
      if (!m) return;
      const depth = m[1].length;
      const label = m[2].trim() || 'node';
      const id = sanitizeAlias(label, used);
      const node = {
        id: id,
        label: label,
        shape: 'class',
        stereotype: '',
        color: '',
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        body: [],
        implicit: true,
        mindDepth: depth
      };
      nodes.push(node);
      while (stack.length && stack[stack.length - 1].depth >= depth) stack.pop();
      if (stack.length) {
        edges.push({
          id: 'e' + (edges.length + 1),
          from: stack[stack.length - 1].id,
          to: id,
          label: '',
          arrow: '-->',
          fromMult: '',
          toMult: ''
        });
      }
      stack.push({ depth: depth, id: id });
    });

    const placed = [];
    nodes.forEach(function (n) {
      const p = positions[n.id];
      if (p) {
        n.x = p.x;
        n.y = p.y;
        n.w = p.w || 0;
        n.h = p.h || 0;
        placed.push(n);
      }
    });

    if (!placed.length) {
      const columns = new Map();
      nodes.forEach(function (n) {
        const d = n.mindDepth || 0;
        if (!columns.has(d)) columns.set(d, []);
        columns.get(d).push(n);
      });
      const rowGap = 110;
      Array.from(columns.keys()).sort(function (a, b) { return a - b; }).forEach(function (d) {
        const col = columns.get(d);
        col.forEach(function (n, idx) {
          n.x = 70 + d * 260;
          n.y = 70 + idx * rowGap;
        });
      });
    } else {
      let maxY = 0;
      let maxX = 0;
      placed.forEach(function (n) {
        if (n.y > maxY) maxY = n.y;
        if (n.x + (n.w || 180) > maxX) maxX = n.x + (n.w || 180);
      });
      let idx = 0;
      nodes.forEach(function (n) {
        if (positions[n.id]) return;
        n.x = 60 + (idx % 4) * 250;
        n.y = maxY + 140 + Math.floor(idx / 4) * 150;
        idx += 1;
      });
    }

    return {
      title: title,
      direction: '',
      nodes: nodes,
      edges: edges,
      extrasPre: [],
      extrasPost: []
    };
  }

  // ---------------------------------------------------------------------------
  // Линтер: выявляет опечатки в ключевых словах деклараций (actr → actor,
  // cmponent → component) и возвращает ошибки с позицией (строка, столбец).
  // ---------------------------------------------------------------------------
  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j += 1) prev[j] = j;
    for (let i = 1; i <= m; i += 1) {
      curr[0] = i;
      for (let j = 1; j <= n; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      const tmp = prev;
      prev = curr;
      curr = tmp;
    }
    return prev[n];
  }

  const LINT_DECL_WORDS = [
    'abstract', 'class', 'interface', 'enum', 'annotation', 'struct', 'exception',
    'entity', 'relationship', 'component', 'actor', 'usecase', 'database', 'node', 'rectangle',
    'package', 'object', 'state', 'cloud', 'folder', 'frame', 'artifact', 'card',
    'file', 'queue', 'stack', 'storage', 'control', 'boundary', 'collections',
    'person', 'hexagon'
  ];
  const LINT_DIRECTIVE_WORDS = [
    'note', 'legend', 'header', 'footer', 'title', 'caption', 'skinparam', 'hide',
    'show', 'scale', 'allowmixing', 'together', 'autonumber', 'activate', 'deactivate',
    'create', 'destroy', 'return', 'ref', 'group', 'alt', 'else', 'opt', 'loop', 'par',
    'break', 'critical', 'participant', 'over', 'start', 'stop', 'partition',
    'namespace', 'left', 'top', 'bottom', 'right'
  ];
  const LINT_DECL_RE = /^([A-Za-z_][A-Za-z0-9_]*)\s+(?:"|\[|<<|as\b)/;

  function closestDeclWord(word) {
    let best = null;
    let bestDist = Infinity;
    const wl = word.toLowerCase();
    for (let i = 0; i < LINT_DECL_WORDS.length; i += 1) {
      const cand = LINT_DECL_WORDS[i];
      if (cand.length < 3) continue;
      const dist = levenshtein(wl, cand);
      if (dist < bestDist) {
        bestDist = dist;
        best = cand;
      }
    }
    // Для коротких слов допускаем расстояние 1, для длинных — 2.
    const allow = wl.length <= 5 ? 1 : 2;
    if (bestDist <= allow) return { word: best, dist: bestDist };
    return null;
  }

  // Признак строки-связи (содержит стрелку). Такие строки не являются
  // декларациями: ведущее слово здесь — алиас, а не ключевое слово
  // (например, кардинальность `User "1" --> "many" Order`).
  const LINT_ARROW_RE = /--|\.\.|->|<-/;

  function lint(text) {
    const source = String(text == null ? '' : text);
    const lines = source.split(/\r?\n/);
    const issues = [];
    const declSet = new Set(LINT_DECL_WORDS);
    const dirSet = new Set(LINT_DIRECTIVE_WORDS);

    for (let i = 0; i < lines.length; i += 1) {
      const raw = lines[i];
      const t = raw.trim();
      if (!t) continue;
      if (t.charAt(0) === "'" || t.charAt(0) === '!' || t.charAt(0) === '@') continue;
      const dm = t.match(LINT_DECL_RE);
      if (!dm) continue;
      const word = dm[1];
      const lower = word.toLowerCase();
      if (declSet.has(lower) || dirSet.has(lower)) continue;
      // Строка связи (стрелка) — ведущее слово это алиас, пропускаем.
      if (LINT_ARROW_RE.test(t)) continue;
      const col = (raw.indexOf(word) >= 0 ? raw.indexOf(word) : 0) + 1;
      const sugg = closestDeclWord(word);
      const message = sugg
        ? "Неизвестный элемент '" + word + "'. Возможно, имелся в виду '" + sugg.word + "'."
        : "Неизвестный элемент '" + word + "'. PlantUML не знает такой конструкции.";
      issues.push({ line: i + 1, col: col, word: word, message: message });
    }
    return issues;
  }

  global.PumlParser = {
    parse: parse,
    parseSeq: parseSeq,
    parseC4: parseC4,
    parseMindmap: parseMindmap,
    sanitizeAlias: sanitizeAlias,
    lint: lint,
    unquote: unquote,
    autoLayout: autoLayout,
    decodeSeqArrow: decodeSeqArrow,
    BODY_SHAPES: BODY_SHAPES
  };
})(window);
