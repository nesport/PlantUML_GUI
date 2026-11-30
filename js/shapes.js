(function (global) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
        const SHAPES_GEOM = {actor:{w:26.0,h:58.0,prims:[["ellipse",{cx:13.0,cy:8.0,rx:8.0,ry:8.0},"fill"],["path",{d:"M 13.0 16.0 L 13.0 43.0 M 0.0 24.0 L 26.0 24.0 M 13.0 43.0 L 0.0 58.0 M 13.0 43.0 L 26.0 58.0"},"stroke"]]},artifact:{w:82.493,h:39.297,prims:[["rect",{x:0.0,y:0.0,width:82.493,height:39.297,rx:2.5},"fill"],["polygon",{points:[[65.493,5.0],[65.493,19.0],[77.493,19.0],[77.493,11.0],[71.493,5.0],[65.493,5.0]]},"fill"],["line",{x1:71.493,x2:71.493,y1:5.0,y2:11.0},"stroke"],["line",{x1:77.493,x2:71.493,y1:11.0,y2:11.0},"stroke"]]},boundary:{w:41.0,h:24.0,prims:[["path",{d:"M 0.0 0.0 L 0.0 24.0 M 0.0 12.0 L 17.0 12.0"},"stroke"],["ellipse",{cx:29.0,cy:12.0,rx:12.0,ry:12.0},"fill"]]},card:{w:72.493,h:22.297,prims:[["rect",{x:0.0,y:0.0,width:72.493,height:22.297,rx:2.5},"fill"]]},cloud:{w:86.611,h:53.173,prims:[["path",{d:"M 9.424 9.445 C 11.804 5.05 15.377 4.373 18.846 8.196 C 20.378 2.938 25.509 0.504 29.743 5.254 C 33.482 0.465 37.166 1.18 40.57 5.646 C 43.989 0.776 48.146 0.0 51.695 5.506 C 55.629 1.037 61.628 2.149 63.745 7.693 C 66.51 2.544 71.092 2.435 74.161 7.38 C 83.728 8.863 86.611 16.814 81.144 24.448 C 85.961 32.716 83.509 37.314 74.123 38.471 C 72.166 44.156 68.015 45.589 63.343 41.45 C 63.082 47.435 58.202 49.556 53.608 45.765 C 50.841 51.34 47.626 53.085 42.58 48.158 C 37.317 53.173 31.241 51.74 29.846 44.226 C 26.254 48.903 21.29 48.54 19.5 42.488 C 14.641 47.522 10.307 45.267 8.492 39.411 C 1.309 34.111 0.0 28.535 7.863 22.67 C 2.762 18.134 2.266 12.535 9.424 9.445"},"fill"]]},collections:{w:72.493,h:36.297,prims:[["rect",{x:4.0,y:4.0,width:68.493,height:32.297,rx:2.5},"fill"],["rect",{x:0.0,y:0.0,width:68.493,height:32.297,rx:2.5},"fill"]]},component:{w:92.493,h:46.297,prims:[["rect",{x:0.0,y:0.0,width:92.493,height:46.297,rx:2.5},"fill"],["rect",{x:72.493,y:5.0,width:15.0,height:10.0},"fill"],["rect",{x:70.493,y:7.0,width:4.0,height:2.0},"fill"],["rect",{x:70.493,y:11.0,width:4.0,height:2.0},"fill"]]},control:{w:24.0,h:29.0,prims:[["ellipse",{cx:12.0,cy:17.0,rx:12.0,ry:12.0},"fill"],["polygon",{points:[[8.0,5.0],[14.0,0.0],[12.0,5.0],[14.0,10.0],[8.0,5.0]]},"fill"]]},database:{w:72.493,h:45.297,prims:[["path",{d:"M 0.0 10.0 C 0.0 0.0 36.247 0.0 36.247 0.0 C 36.247 0.0 72.493 0.0 72.493 10.0 L 72.493 35.297 C 72.493 45.297 36.247 45.297 36.247 45.297 C 36.247 45.297 0.0 45.297 0.0 35.297 L 0.0 10.0"},"fill"],["path",{d:"M 0.0 10.0 C 0.0 20.0 36.247 20.0 36.247 20.0 C 36.247 20.0 72.493 20.0 72.493 10.0"},"stroke"]]},entity:{w:24.0,h:26.0,prims:[["ellipse",{cx:12.0,cy:12.0,rx:12.0,ry:12.0},"fill"],["line",{x1:0.0,x2:24.0,y1:26.0,y2:26.0},"stroke"]]},file:{w:72.493,h:36.297,prims:[["path",{d:"M 0.0 2.5 L 0.0 33.797 A 2.5 2.5 0.0 0.0 0.0 2.5 36.297 L 69.993 36.297 A 2.5 2.5 0.0 0.0 0.0 72.493 33.797 L 72.493 10.0 L 62.493 0.0 L 2.5 0.0 A 2.5 2.5 0.0 0.0 0.0 0.0 2.5"},"fill"],["path",{d:"M 62.493 0.0 L 62.493 7.5 A 2.5 2.5 0.0 0.0 0.0 64.993 10.0 L 72.493 10.0"},"fill"]]},folder:{w:82.493,h:54.297,prims:[["path",{d:"M 2.5 0.0 L 43.5 0.0 A 3.75 3.75 0.0 0.0 1.0 46.0 2.5 L 53.0 21.0 L 79.993 21.0 A 2.5 2.5 0.0 0.0 1.0 82.493 23.5 L 82.493 51.797 A 2.5 2.5 0.0 0.0 1.0 79.993 54.297 L 2.5 54.297 A 2.5 2.5 0.0 0.0 1.0 0.0 51.797 L 0.0 2.5 A 2.5 2.5 0.0 0.0 1.0 2.5 0.0"},"fill"],["line",{x1:0.0,x2:53.0,y1:21.0,y2:21.0},"stroke"]]},frame:{w:92.493,h:46.297,prims:[["rect",{x:0.0,y:0.0,width:92.493,height:46.297,rx:2.5},"fill"],["path",{d:"M 30.831 0.0 L 30.831 5.0 L 23.831 12.0 L 0.0 12.0"},"stroke"]]},hexagon:{w:104.99,h:26.3,prims:[["polygon",{points:[[104.99,13.15],[78.74,0.0],[26.25,0.0],[0.0,13.15],[26.25,26.3],[78.74,26.3],[104.99,13.15]]},"fill"]]},interface:{w:16.0,h:16.0,prims:[["ellipse",{cx:8.0,cy:8.0,rx:8.0,ry:8.0},"fill"]]},node:{w:92.493,h:46.297,prims:[["polygon",{points:[[0.0,10.0],[10.0,0.0],[92.493,0.0],[92.493,36.297],[82.493,46.297],[0.0,46.297],[0.0,10.0]]},"fill"],["line",{x1:82.493,x2:92.493,y1:10.0,y2:0.0},"stroke"],["line",{x1:0.0,x2:82.493,y1:10.0,y2:10.0},"stroke"],["line",{x1:82.493,x2:82.493,y1:10.0,y2:46.297},"stroke"]]},person:{w:72.493,h:57.841,prims:[["ellipse",{cx:36.247,cy:10.772,rx:10.772,ry:10.772},"fill"],["rect",{x:0.0,y:21.544,width:72.493,height:36.297,rx:10.772},"fill"]]},queue:{w:72.493,h:26.297,prims:[["path",{d:"M 5.0 0.0 L 67.493 0.0 C 72.493 0.0 72.493 13.148 72.493 13.148 C 72.493 13.148 72.493 26.297 67.493 26.297 L 5.0 26.297 C 0.0 26.297 0.0 13.148 0.0 13.148 C 0.0 13.148 0.0 0.0 5.0 0.0"},"fill"],["path",{d:"M 67.493 0.0 C 62.493 0.0 62.493 13.148 62.493 13.148 C 62.493 26.297 67.493 26.297 67.493 26.297"},"stroke"]]},rectangle:{w:72.493,h:36.297,prims:[["rect",{x:0.0,y:0.0,width:72.493,height:36.297,rx:2.5},"fill"]]},stack:{w:102.493,h:36.297,prims:[["rect",{x:15.0,y:0.0,width:72.493,height:36.297,rx:2.5},"fill"],["path",{d:"M 0.0 0.0 L 12.5 0.0 A 2.5 2.5 0.0 0.0 1.0 15.0 2.5 L 15.0 33.797 A 2.5 2.5 0.0 0.0 0.0 17.5 36.297 L 84.993 36.297 A 2.5 2.5 0.0 0.0 0.0 87.493 33.797 L 87.493 2.5 A 2.5 2.5 0.0 0.0 1.0 89.993 0.0 L 102.493 0.0"},"stroke"]]},storage:{w:72.493,h:36.297,prims:[["rect",{x:0.0,y:0.0,width:72.493,height:36.297,rx:35.0},"fill"]]},usecase:{w:80.236,h:29.048,prims:[["ellipse",{cx:40.118,cy:14.524,rx:40.118,ry:14.524},"fill"]]}};
  // ---- Genuine PlantUML SVG shapes -----------------------------------------
  // Downloaded once from plantuml.com into assets/shapes/<name>.svg. Each file is a
  // tiny standalone SVG whose viewBox is exactly the bounding box of the figure
  // (the inner element coordinates are NOT translated to zero). We cache the
  // parsed body of the figure (without the <text> caption, which is rendered
  // dynamically by the editor) keyed by shape name so drawShape can inline it.
  const SVG_DIR = 'assets/shapes/';
  const svgCache = {};        // shape -> { root, vb: {x,y,w,h}, ready }
  const svgPending = {};      // shape -> Promise

  function parseShapeSvg(shape, text) {
    let doc;
    try {
      doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    } catch (e) { return null; }
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() === 'parsererror') return null;
    let root = null;
    // Prefer the <g class="entity"> body if present; otherwise take the svg root children.
    const entities = svg.querySelectorAll('g[class*="entity"]');
    if (entities && entities.length) {
      root = entities[entities.length - 1];
    } else {
      root = svg;
    }
    const vbp = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const vb = { x: vbp[0] || 0, y: vbp[1] || 0, w: vbp[2] || 1, h: vbp[3] || 1 };
    return { root: root, vb: vb };
  }

  function loadShape(shape) {
    if (svgCache[shape]) return Promise.resolve(svgCache[shape]);
    if (svgPending[shape]) return svgPending[shape];
    const p = fetch(SVG_DIR + shape + '.svg')
      .then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.text();
      })
      .then(function (text) {
        const parsed = parseShapeSvg(shape, text);
        const entry = parsed && parsed.root ? { root: parsed.root, vb: parsed.vb, ready: true } : null;
        if (entry) svgCache[shape] = entry;
        return entry;
      })
      .catch(function () { return null; });
    svgPending[shape] = p;
    return p;
  }

  // Preload all shape SVGs listed in the manifest so they're ready synchronously
  // for the first render. Returns a Promise that resolves when everything has
  // settled (success or failure). Failures fall back to primitive geometry.
  function preloadShapes(expected) {
    const names = (expected && expected.length)
      ? expected
      : Object.keys(SHAPES_GEOM);
    const tasks = names.map(function (shape) { return loadShape(shape); });
    return Promise.all(tasks).then(function () {
      return Object.keys(svgCache);
    });
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    }
    return node;
  }

  // Scale the numeric coordinates of a path 'd' string by (sx, sy) on the x/y axis,
  // handling the per-command coordinate patterning (M/L -> x,y ; C -> x,y x,y x,y ;
  // A -> rx ry rot large sweep x y ; H -> x ; V -> y).
  function scalePath(d, sx, sy) {
    const re = /[a-zA-Z]|-?\d+\.?\d*/g;
    const toks = d.match(re);
    if (!toks) return d;
    let out = '';
    let cmd = null;
    let slot = 0;        // argument index consumed since the start of the current group
    let groupLen = 0;    // number of numeric args in the current group
    for (let i = 0; i < toks.length; i++) {
      const tok = toks[i];
      if (/[a-zA-Z]/.test(tok)) {
        // New command: derive its group length and reset the slot counter.
        cmd = tok;
        groupLen = groupLenFor(cmd);
        slot = 0;
        out += tok + ' ';
        continue;
      }
      const num = parseFloat(tok);
      const scaled = (cmd ? (ySlot(cmd, slot, groupLen) ? num * sy : num * sx) : (num * sx));
      // Round to 3 decimals so the value stays finite and never decays into a
      // huge integer or scientific-notation token that the SVG path grammar rejects.
      out += (Math.round(scaled * 1000) / 1000) + ' ';
      if (!cmd) continue;
      // For repeating groups (implicit command repeats), roll the slot counter.
      slot = (slot + 1) % groupLen;
    }
    return out;
  }

  function groupLenFor(cmd) {
    switch (cmd) {
      case 'M': case 'L': case 'T': case 'm': case 'l': case 't': return 2;
      case 'H': case 'h': case 'V': case 'v': return 1;
      case 'C': case 'c': case 'S': case 's': case 'Q': case 'q': return 6;
      case 'A': case 'a': return 7;
      case 'Z': case 'z': return 1;
      default: return 2;
    }
  }

  function ySlot(cmd, slot, groupLen) {
    if (cmd === 'V' || cmd === 'v') return true;
    if (cmd === 'H' || cmd === 'h') return false;
    if (cmd === 'A' || cmd === 'a') {
      // 7-arg arc: rx ry rot large sweep x y ; the y coordinate is the last (index 5 within the
      // group, 0-based), x is at index 6. Scale x by sx, y by sy.
      return (slot === 6) ? false : (slot === 5) ? true : false;
    }
    // All other commands encode x,y pairs; every odd slot (1,3,5) within a group is a y.
    return (slot % 2) === 1;
  }

  // Walk a cloned shape subtree and normalise the stroke width so that, after the
  // figure is scaled by `scale`, the rendered stroke is `target` px (and the
  // stroke stays thin/balanced rather than ballooning with the figure).
  function applyStrokeWidth(rootEl, target, shapeScale) {
    function norm(el) {
      if (el.nodeType !== 1) return;
      if (el.style && el.style.setProperty) {
        // Only force a width when the element is actually stroked. The genuine
        // figures carry their stroke in an inline `style` attribute.
        if (el.style.stroke && el.style.stroke !== 'none') {
          el.style.strokeWidth = String(target / Math.max(shapeScale, 0.0001));
        }
      }
      const kids = el.children;
      for (let i = 0; i < kids.length; i++) norm(kids[i]);
    }
    norm(rootEl);
  }

  // Recolor a cloned shape body with the editor palette: the downloaded PlantUML
  // SVGs bake in their own fill (#F1F1F1) and stroke (#181818). To honour the
  // palette (and a user-specified node colour) we override those on every
  // element that actually carries a fill / stroke.
  function recolorShape(rootEl, style) {
    if (!rootEl || !style) return rootEl;
    function apply(el) {
      if (el.nodeType !== 1) return;
      let f = el.getAttribute('fill');
      let st = el.getAttribute('stroke');
      const styleAttr = el.getAttribute('style') || '';
      if (styleAttr) {
        const ms = /stroke:([^;]+)/.exec(styleAttr);
        const mf = /fill:([^;]+)/.exec(styleAttr);
        if (ms) st = ms[1];
        if (mf) f = mf[1];
      }
      if (f != null && f !== 'none') el.setAttribute('fill', style.fill);
      if (st != null && st !== 'none') {
        if (styleAttr) {
          el.setAttribute('style', styleAttr.replace(/stroke:[^;]+/, 'stroke:' + style.stroke));
        } else {
          el.setAttribute('stroke', style.stroke);
        }
      }
      const kids = el.children;
      for (let i = 0; i < kids.length; i++) apply(kids[i]);
    }
    apply(rootEl);
    return rootEl;
  }

  // Draw a genuine PlantUML shape inside an existing SVG element `g`, scaled to fill
  // a box w x h (origin 0,0). `style` carries {fill, stroke, text}; the real shape
  // uses the fixed PlantUML palette so the fill/stroke of `style` are ignored for the
  // figure body and kept only as a fallback while the SVGs are still loading.
  function drawShape(g, shape, w, h, style, opts) {
    const strokeW = (opts && opts.strokeWidth != null && opts.strokeWidth > 0) ? opts.strokeWidth : 1.5;
    const cached = svgCache[shape];
    if (cached && cached.root) {
      const vb = cached.vb;
      const sx = w / vb.w;
      const sy = h / vb.h;
      // Map viewBox coordinates (which are not translated to zero) onto the
      // target box: translate(-x*sx, -y*sy) then scale.
      const wrap = svgEl('g', {
        transform: 'translate(' + (-vb.x * sx) + ',' + (-vb.y * sy) + ') scale(' + sx + ',' + sy + ')'
      });
      const clone = cached.root.cloneNode(true);
      // Apply the editor palette / user colour to the cloned figure body.
      recolorShape(clone, style);
      // Scale line widths with the figure so the stroke stays visually balanced.
      const scale = Math.min(sx, sy);
      const strokeW2 = strokeW / Math.max(scale, 0.0001);
      applyStrokeWidth(clone, strokeW, strokeW2);
      wrap.appendChild(clone);
      g.appendChild(wrap);
      return true;
    }

    const geom = SHAPES_GEOM[shape];
    if (!geom || !geom.prims || !geom.prims.length) {
      g.appendChild(svgEl('rect', {
        x: 0, y: 0, width: w, height: h, rx: 10, ry: 10,
        fill: style.fill, stroke: style.stroke, 'stroke-width': strokeW
      }));
      return false;
    }
    const sx = w / geom.w;
    const sy = h / geom.h;

    geom.prims.forEach(function (pr) {
      const t = pr[0], a = pr[1], mode = pr[2] || 'fill';
      let el;
      if (t === 'rect') {
        el = svgEl('rect', {
          x: a.x * sx, y: a.y * sy,
          width: Math.max(0.5, a.width * sx), height: Math.max(0.5, a.height * sy),
          rx: a.rx ? a.rx * sx : 0, ry: a.rx ? a.rx * sy : 0
        });
      } else if (t === 'ellipse') {
        el = svgEl('ellipse', { cx: a.cx * sx, cy: a.cy * sy, rx: a.rx * sx, ry: a.ry * sy });
      } else if (t === 'polygon') {
        const pts = a.points.map(function (p) {
          return (p[0] * sx).toFixed(2) + ',' + (p[1] * sy).toFixed(2);
        }).join(' ');
        el = svgEl('polygon', { points: pts });
      } else if (t === 'path') {
        el = svgEl('path', { d: scalePath(a.d, sx, sy) });
      } else if (t === 'line') {
        el = svgEl('line', {
          x1: a.x1 * sx, y1: a.y1 * sy, x2: a.x2 * sx, y2: a.y2 * sy
        });
      }
      if (!el) return;
      if (mode === 'fill') {
        el.setAttribute('fill', style.fill);
        el.setAttribute('stroke', style.stroke);
        el.setAttribute('stroke-width', strokeW);
      } else {
        el.setAttribute('fill', 'none');
        el.setAttribute('stroke', style.stroke);
        el.setAttribute('stroke-width', strokeW);
      }
      g.appendChild(el);
    });
    return true;
  }

  global.PumlShape = {
    drawShape: drawShape,
    geom: SHAPES_GEOM,
    preloadShapes: preloadShapes,
    isReady: function (shape) { return !!(svgCache[shape] && svgCache[shape].ready); }
  };
})(window);
