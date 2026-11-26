(function (global) {
  'use strict';

  const DECL_WORDS = [
    'abstract\\s+class', 'abstract', 'class', 'interface', 'enum', 'annotation',
    'struct', 'exception', 'entity', 'component', 'actor', 'usecase', 'database',
    'node', 'rectangle', 'package', 'object', 'state', 'cloud', 'folder', 'frame',
    'artifact', 'card', 'file', 'queue', 'stack', 'storage', 'control', 'boundary',
    'collections', 'person', 'hexagon'
  ];
  const DECL_RE = new RegExp('^(' + DECL_WORDS.join('|') + ')\\s+(.+)$', 'i');
  const POS_RE = /^'\s*@pos\s+(\S+)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)(?:\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?))?/;
  const ARROW_RE = /([<|o*#+x{}]*[-.]{2,}(?:\[[^\]]*\])?[-.]*[<|>|o*#+x{}]*)/g;
  const BODY_SHAPES = new Set(['class', 'abstract class', 'interface', 'enum', 'annotation', 'struct', 'exception', 'entity', 'object', 'state']);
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
        const fromId = resolveRef(edgeInfo.fromRef, nodes, lookup, used, defaultShape);
        const toId = resolveRef(edgeInfo.toRef, nodes, lookup, used, defaultShape);
        edges.push({
          id: 'e' + (edges.length + 1),
          from: fromId,
          to: toId,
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
      e.er = !!(a && b && (a.shape === 'entity' || b.shape === 'entity'));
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

  global.PumlParser = {
    parse: parse,
    sanitizeAlias: sanitizeAlias,
    unquote: unquote,
    autoLayout: autoLayout,
    BODY_SHAPES: BODY_SHAPES
  };
})(window);
