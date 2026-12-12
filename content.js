(() => {
  'use strict';
  const ext = globalThis.browser ?? globalThis.chrome;
  if (!ext || window.__caaLoaded) return;
  window.__caaLoaded = true;

  const { DEFAULTS, FONT_DEFS, colorFor, badgeCss, parseColor, invertColor, invertSettings } = globalThis.CAA;
  const BOARD_SEL = 'wc-chess-board, chess-board';
  const SHAPES = 'line,polygon,polyline,path';
  const SKIP = new Set(['defs', 'style', 'title', 'marker', 'desc']);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  let settings = { ...DEFAULTS };
  let altHeld = false;
  const boards = new Map();

  function injectFonts() {
    try {
      const css = Object.values(FONT_DEFS)
        .filter((d) => d.file)
        .map((d) => `@font-face{font-family:"${d.family}";src:url("${ext.runtime.getURL(d.file)}") format("woff2");font-weight:100 900;font-display:swap}`)
        .join('');
      const st = document.createElement('style');
      st.textContent = css;
      (document.head || document.documentElement).appendChild(st);
    } catch (e) {}
  }

  function shapePoints(s) {
    const tag = s.tagName.toLowerCase();
    const pts = [];
    try {
      if (tag === 'line') {
        pts.push([s.x1.baseVal.value, s.y1.baseVal.value], [s.x2.baseVal.value, s.y2.baseVal.value]);
      } else if (tag === 'polygon' || tag === 'polyline') {
        for (const p of s.points) pts.push([p.x, p.y]);
      } else if (tag === 'path') {
        const L = s.getTotalLength();
        for (let k = 0; k <= 48; k++) {
          const p = s.getPointAtLength((L * k) / 48);
          pts.push([p.x, p.y]);
        }
      }
    } catch (e) {
      return [];
    }
    const m = s.getScreenCTM && s.getScreenCTM();
    if (!m) return [];
    return pts.map(([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(m);
      return [p.x, p.y];
    });
  }

  function getEndpoints(unit, rect) {
    const shapes = shapesOf(unit);
    if (!shapes.length) return null;

    const line = shapes.find((s) => s.tagName.toLowerCase() === 'line');
    if (line) {
      const p = shapePoints(line);
      if (p.length === 2 && Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) > 1) {
        return { tail: { x: p[0][0], y: p[0][1] }, head: { x: p[1][0], y: p[1][1] }, pts: p };
      }
    }

    const all = shapes.flatMap(shapePoints);
    if (all.length < 2) return null;

    let best = 0, A = null, B = null;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const d = Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1]);
        if (d > best) { best = d; A = all[i]; B = all[j]; }
      }
    }
    if (!A || best < 4) return null;

    const L0 = best;
    const sqw = rect.width / 8;
    const ddx = Math.abs(Math.round((B[0] - A[0]) / sqw)), ddy = Math.abs(Math.round((B[1] - A[1]) / sqw));
    const knight = (ddx === 1 && ddy === 2) || (ddx === 2 && ddy === 1);
    let T0, H0;
    if (knight) {
      const localWidth = (E) => {
        const near = all.filter((p) => Math.hypot(p[0] - E[0], p[1] - E[1]) < sqw * 0.6);
        let w = 0;
        for (const p of near) for (const q of near) w = Math.max(w, Math.hypot(p[0] - q[0], p[1] - q[1]));
        return w;
      };
      [T0, H0] = localWidth(A) > localWidth(B) + 0.5 ? [B, A] : [A, B];
    } else {
      const ax = (B[0] - A[0]) / L0, ay = (B[1] - A[1]) / L0;
      let wide = -1, wideT = 0.5;
      for (const p of all) {
        const d = Math.abs((p[0] - A[0]) * ay - (p[1] - A[1]) * ax);
        if (d > wide + 1e-6) { wide = d; wideT = ((p[0] - A[0]) * ax + (p[1] - A[1]) * ay) / L0; }
      }
      [T0, H0] = wideT > 0.5 ? [A, B] : [B, A];
    }

    const L = Math.hypot(H0[0] - T0[0], H0[1] - T0[1]);
    const ux = (H0[0] - T0[0]) / L, uy = (H0[1] - T0[1]) / L;
    const tailPts = [], headPts = [];
    for (const p of all) {
      const t = ((p[0] - T0[0]) * ux + (p[1] - T0[1]) * uy) / L;
      if (t < 0.1) tailPts.push(p);
      if (t > 0.97) headPts.push(p);
    }
    const mean = (pts, fb) =>
      pts.length
        ? { x: pts.reduce((a, p) => a + p[0], 0) / pts.length, y: pts.reduce((a, p) => a + p[1], 0) / pts.length }
        : { x: fb[0], y: fb[1] };
    return { tail: mean(tailPts, T0), head: mean(headPts, H0), pts: all };
  }

  function buildPath(ep, rect, flipped) {
    const sw = rect.width / 8, sh = rect.height / 8;
    const sq = (p) => ({
      f: clamp(Math.floor((p.x - rect.left) / sw), 0, 7),
      r: clamp(Math.floor((p.y - rect.top) / sh), 0, 7)
    });
    const t = sq(ep.tail), h = sq(ep.head);
    const centre = (q) => ({ x: (q.f + 0.5) * sw, y: (q.r + 0.5) * sh });
    const T = centre(t), H = centre(h);
    let pts = [T, H];

    const dx = Math.abs(h.f - t.f), dy = Math.abs(h.r - t.r);
    if ((dx === 1 && dy === 2) || (dx === 2 && dy === 1)) {
      const c1 = { x: H.x, y: T.y }, c2 = { x: T.x, y: H.y };
      const nearest = (c) => {
        let m = Infinity;
        for (const p of ep.pts) m = Math.min(m, Math.hypot(p[0] - rect.left - c.x, p[1] - rect.top - c.y));
        return m;
      };
      const d1 = nearest(c1), d2 = nearest(c2);
      if (Math.min(d1, d2) < sw * 0.3) pts = [T, d1 <= d2 ? c1 : c2, H];
    }

    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const nf = (q) => (flipped ? { f: 7 - q.f, r: 7 - q.r } : q);
    const a = nf(t), b = nf(h);
    return { key: `${a.f},${a.r}>${b.f},${b.r}`, pts, cum, total: cum[cum.length - 1] };
  }

  function pointAt(path, s) {
    s = clamp(s, 0, path.total);
    const { pts, cum } = path;
    for (let i = 1; i < pts.length; i++) {
      if (s <= cum[i] || i === pts.length - 1) {
        const seg = cum[i] - cum[i - 1] || 1;
        const k = (s - cum[i - 1]) / seg;
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
      }
    }
    return pts[0];
  }

  function findArrowUnits(board) {
    const out = [];
    board.querySelectorAll('svg.arrows, svg[class*="arrow"]').forEach((svg) => {
      for (const c of svg.children) if (!SKIP.has(c.tagName.toLowerCase())) out.push(c);
    });
    return out;
  }

  function shapesOf(unit) {
    return unit.matches && unit.matches(SHAPES) ? [unit] : [...unit.querySelectorAll(SHAPES)];
  }

  function paint(unit, color) {
    for (const s of shapesOf(unit)) {
      if (!s.hasAttribute('data-caa')) {
        s.setAttribute('data-caa', '1');
        for (const p of ['fill', 'stroke']) {
          s.setAttribute(`data-caa-${p}`, s.style.getPropertyValue(p));
          s.setAttribute(`data-caa-${p}-pr`, s.style.getPropertyPriority(p));
        }
      }
      const tag = s.tagName.toLowerCase();
      const strokeOnly = tag === 'line' || tag === 'polyline';
      if (!strokeOnly) s.style.setProperty('fill', color, 'important');
      const attr = s.getAttribute('stroke');
      if (strokeOnly || (attr && attr !== 'none')) s.style.setProperty('stroke', color, 'important');
    }
  }

  function unpaintShape(s) {
    if (!s.hasAttribute('data-caa')) return;
    for (const p of ['fill', 'stroke']) {
      const v = s.getAttribute(`data-caa-${p}`);
      if (v) s.style.setProperty(p, v, s.getAttribute(`data-caa-${p}-pr`) || '');
      else s.style.removeProperty(p);
      s.removeAttribute(`data-caa-${p}`);
      s.removeAttribute(`data-caa-${p}-pr`);
    }
    s.removeAttribute('data-caa');
  }

  function hideUnit(u) {
    if (!u.hasAttribute('data-caa-hid')) {
      u.setAttribute('data-caa-hid', '1');
      u.setAttribute('data-caa-vis', u.style.getPropertyValue('visibility'));
    }
    u.style.setProperty('visibility', 'hidden', 'important');
  }
  function showUnit(u) {
    if (!u.hasAttribute('data-caa-hid')) return;
    const v = u.getAttribute('data-caa-vis');
    if (v) u.style.setProperty('visibility', v);
    else u.style.removeProperty('visibility');
    u.removeAttribute('data-caa-hid');
    u.removeAttribute('data-caa-vis');
  }

  const restore = (board) => {
    board.querySelectorAll('[data-caa]').forEach(unpaintShape);
    board.querySelectorAll('[data-caa-hid]').forEach(showUnit);
  };

  function naturalColor(unit) {
    const s = shapesOf(unit)[0];
    if (!s) return '#ff9800';
    const cs = getComputedStyle(s);
    return cs.fill && cs.fill !== 'none' ? cs.fill : cs.stroke || '#ff9800';
  }

  const urlOf = (bg) => {
    const m = bg && bg.match(/url\(["']?([^"')]+)["']?\)/);
    if (!m) return '';
    try { return new URL(m[1], location.href).href; } catch (e) { return ''; }
  };

  function readBoardBg(board) {
    let u = urlOf(getComputedStyle(board).backgroundImage);
    if (u) return u;
    for (const c of board.children) {
      if (c.classList && c.classList.contains('piece')) continue;
      u = urlOf(getComputedStyle(c).backgroundImage);
      if (u && /board/i.test(u)) return u;
    }
    return '';
  }

  function syncNativeColor(str) {
    if (!/^(rgb|#)/i.test(String(str))) return;
    const hex = '#' + parseColor(str).map((v) => v.toString(16).padStart(2, '0')).join('');
    if (hex !== settings.nativeArrow) {
      settings.nativeArrow = hex;
      try { ext.storage.local.set({ nativeArrow: hex }); } catch (e) {}
    }
  }

  let themeCheckedAt = 0;
  function syncTheme(board) {
    const now = Date.now();
    if (now - themeCheckedAt < 3000) return;
    themeCheckedAt = now;
    const bg = readBoardBg(board);
    if (bg && bg !== settings.boardBg) {
      settings.boardBg = bg;
      try { ext.storage.local.set({ boardBg: bg }); } catch (e) {}
    }
  }

  const GEOM_DEFAULT = { shaft: 0.17, head: 0.46 };

  function measureNative(f, rect) {
    if (f.path.pts.length !== 2) return null;
    const sw = rect.width / 8;
    const A = f.ep.tail, B = f.ep.head;
    const L = Math.hypot(B.x - A.x, B.y - A.y);
    if (L < sw * 0.8) return null;
    const ux = (B.x - A.x) / L, uy = (B.y - A.y) / L;
    let shaft = 0, head = 0;
    for (const p of f.ep.pts) {
      const t = ((p[0] - A.x) * ux + (p[1] - A.y) * uy) / L;
      const d = Math.abs((p[0] - A.x) * uy - (p[1] - A.y) * ux);
      head = Math.max(head, d * 2);
      if (t < 0.1) shaft = Math.max(shaft, d * 2);
    }
    for (const s of shapesOf(f.el)) {
      if (s.tagName.toLowerCase() !== 'line') continue;
      const m = s.getScreenCTM();
      shaft = (parseFloat(getComputedStyle(s).strokeWidth) || 0) * (m ? Math.hypot(m.a, m.b) : 1);
    }
    shaft /= sw; head /= sw;
    if (shaft < 0.05 || shaft > 0.4 || head < shaft * 1.4 || head > 0.95) return null;
    return { shaft, head };
  }

  function nativeOpacity(unit) {
    const s = shapesOf(unit)[0];
    const a = parseFloat(getComputedStyle(unit).opacity);
    const b = s && s !== unit ? parseFloat(getComputedStyle(s).opacity) : 1;
    const o = (isNaN(a) ? 1 : a) * (isNaN(b) ? 1 : b);
    return o > 0 ? o : 1;
  }

  function drawArrow(svg, path, color, k, geom, sw, opacity) {
    const NS = 'http://www.w3.org/2000/svg';
    const W = geom.shaft * sw * k, HW = geom.head * sw * k, HL = HW * 0.8;
    const pts = path.pts;
    const last = pts[pts.length - 1], prev = pts[pts.length - 2];
    const segLen = Math.hypot(last.x - prev.x, last.y - prev.y) || 1;
    const ux = (last.x - prev.x) / segLen, uy = (last.y - prev.y) / segLen;
    const gap = sw * 0.04;
    const tip = { x: last.x - ux * gap, y: last.y - uy * gap };
    const hl = Math.max(1, Math.min(HL, segLen - gap - 1));
    const base = { x: tip.x - ux * hl, y: tip.y - uy * hl };
    const px = -uy * HW / 2, py = ux * HW / 2;

    const g = document.createElementNS(NS, 'g');
    g.setAttribute('opacity', String(opacity));
    const line = document.createElementNS(NS, 'polyline');
    line.setAttribute('points', [...pts.slice(0, -1), base].map((p) => `${p.x},${p.y}`).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', String(W));
    line.setAttribute('stroke-linejoin', 'miter');
    line.setAttribute('stroke-linecap', 'butt');
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', `${tip.x},${tip.y} ${base.x + px},${base.y + py} ${base.x - px},${base.y - py}`);
    poly.setAttribute('fill', color);
    g.append(line, poly);
    svg.appendChild(g);
  }

  const GRACE = 400;

  function isFlipped(board, rect, prev) {
    const sw = rect.width / 8, sh = rect.height / 8;
    let up = 0, down = 0, n = 0;
    for (const p of board.querySelectorAll('.piece')) {
      const q = typeof p.className === 'string' && p.className.match(/\bsquare-(\d)(\d)\b/);
      if (!q) continue;
      const r = p.getBoundingClientRect();
      if (!r.width) continue;
      const file = +q[1] - 1, rank = +q[2] - 1;
      const fx = Math.floor((r.left + r.width / 2 - rect.left) / sw);
      const ry = Math.floor((r.top + r.height / 2 - rect.top) / sh);
      if (fx === file && ry === 7 - rank) up++;
      else if (fx === 7 - file && ry === rank) down++;
      if (++n >= 8) break;
    }
    if (up > down) return false;
    if (down > up) return true;
    return prev !== undefined ? prev : board.classList.contains('flipped');
  }

  function boardSig(board) {
    const parts = [];
    board.querySelectorAll('.piece').forEach((p) => {
      const c = typeof p.className === 'string' ? p.className : '';
      const t = c.match(/\b([wb][pnbrqk])\b/), q = c.match(/\bsquare-(\d\d)\b/);
      if (t && q) parts.push(t[1] + q[1]);
    });
    return parts.sort().join(',');
  }

  function track(board, st, found) {
    const now = Date.now();
    const sig = boardSig(board);
    let entry = st.mem.get(sig);
    if (!entry) {
      entry = { order: [], inv: new Map(), missing: new Map() };
      st.mem.set(sig, entry);
      if (st.mem.size > 300) st.mem.delete(st.mem.keys().next().value);
    }
    if (st.sig !== sig) { st.sig = sig; entry.missing.clear(); }
    st.entry = entry;

    const present = new Set(found.map((f) => f.key));
    for (const f of found) {
      const k = f.key;
      if (entry.missing.has(k)) {
        entry.missing.delete(k);
        entry.order = entry.order.filter((x) => x !== k);
        entry.order.push(k);
        entry.inv.set(k, altHeld);
      } else if (!entry.order.includes(k)) {
        entry.order.push(k);
        if (!entry.inv.has(k)) entry.inv.set(k, altHeld);
      }
    }

    let wait = 0;
    const keep = [];
    for (const k of entry.order) {
      if (present.has(k)) { keep.push(k); continue; }
      if (!entry.missing.has(k)) entry.missing.set(k, now);
      const left = GRACE - (now - entry.missing.get(k));
      if (left <= 0) { entry.missing.delete(k); entry.inv.delete(k); } else { keep.push(k); wait = Math.max(wait, left); }
    }
    entry.order = keep;
    clearTimeout(st.pt);
    if (wait) st.pt = setTimeout(() => schedule(board), wait + 30);

    st.present = present;
    return entry;
  }

  function ensureOverlay(board, st) {
    if (st.overlay && st.overlay.parentNode === board) return st.overlay;
    const o = document.createElement('div');
    o.setAttribute('data-caa-overlay', '');
    o.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1000;overflow:visible;';
    if (getComputedStyle(board).position === 'static') board.style.position = 'relative';
    board.appendChild(o);
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('style', 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none;');
    o.appendChild(svg);
    st.svg = svg;
    st.overlay = o;
    st.labels = [];
    return o;
  }

  function cleanup(board, st) {
    if (st.overlay) st.overlay.remove();
    st.overlay = null;
    st.svg = null;
    st.labels = [];
    restore(board);
  }

  function scan(board) {
    const st = boards.get(board);
    if (!st) return;
    const on = settings.enabled;
    if (performance.now() < st.settleUntil) schedule(board);
    if (!on) cleanup(board, st);

    const rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    syncTheme(board);

    const flipped = isFlipped(board, rect, st.flipped);
    if (st.flipped !== undefined && flipped !== st.flipped) {
      st.settleUntil = performance.now() + 1500;
    }
    st.flipped = flipped;
    const found = [];
    for (const el of findArrowUnits(board)) {
      const ep = getEndpoints(el, rect);
      if (!ep) continue;
      const path = buildPath(ep, rect, flipped);
      found.push({ el, ep, path, key: path.key });
    }
    const seen = new Map();
    for (const f of found) {
      const n = seen.get(f.key) || 0;
      seen.set(f.key, n + 1);
      if (n) f.key += '#' + n;
    }

    const entry = track(board, st, found);
    if (!on) {
      if (found.length) syncNativeColor(naturalColor(found[0].el));
      return;
    }

    if (!found.length && !st.overlay) return;
    const overlay = ensureOverlay(board, st);
    const keys = entry.order.filter((k) => st.present.has(k));
    const n = keys.length;
    const byKey = new Map(found.map((f) => [f.key, f]));
    const fontPx = Math.max(8, (settings.size * rect.width) / 800);
    const boxH = fontPx * 1.7;

    while (st.labels.length < n) {
      const d = document.createElement('div');
      overlay.appendChild(d);
      st.labels.push(d);
    }
    while (st.labels.length > n) st.labels.pop().remove();

    const thick = settings.recolor && Number(settings.arrowThickness) !== 100;
    const k = clamp(Number(settings.arrowThickness) / 100 || 1, 0.3, 3);
    const draws = [];
    if (thick && !st.geom) {
      for (const f of found) { const g = measureNative(f, rect); if (g) { st.geom = g; break; } }
    }

    const placed = [];
    for (let i = 0; i < n; i++) {
      const f = byKey.get(keys[i]);
      if (!f) continue;

      const inv = !!entry.inv.get(keys[i]);
      let color;
      if (settings.recolor) {
        color = colorFor(settings, i);
        if (inv) color = invertColor(color);
        if (thick) {
          shapesOf(f.el).forEach(unpaintShape);
          hideUnit(f.el);
          draws.push({ path: f.path, color, opacity: nativeOpacity(f.el) });
        } else {
          showUnit(f.el);
          paint(f.el, color);
        }
      } else {
        showUnit(f.el);
        shapesOf(f.el).forEach(unpaintShape);
        if (i === 0) syncNativeColor(naturalColor(f.el));
        color = settings.bgUseArrow || settings.autoText ? naturalColor(f.el) : '#ff9800';
        if (inv) color = invertColor(color);
      }

      const { path } = f;
      const off = Math.min((rect.width / 8) * 0.35, path.total / 2);
      const s0 = settings.position === 'head' ? path.total - off : settings.position === 'start' ? off : path.total / 2;
      const digits = String(i + 1).length;
      const D = boxH * (settings.bgShape === 'none' ? 0.85 : 1.02) * (digits > 1 ? 1.25 : 1);
      const margin = Math.min(D * 0.4, path.total / 2);
      const step = D * 0.5;

      let pick = null, bestMin = -1;
      for (let k = 0; k <= 12; k++) {
        const s = k === 0 ? s0 : s0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
        const p = pointAt(path, clamp(s, margin, path.total - margin));
        let md = Infinity;
        for (const q of placed) md = Math.min(md, Math.hypot(p.x - q.x, p.y - q.y));
        if (md >= D) { pick = p; break; }
        if (md > bestMin) { bestMin = md; pick = p; }
      }
      placed.push(pick);

      const lab = st.labels[i];
      lab.textContent = String(i + 1);
      lab.style.cssText =
        'position:absolute;transform:translate(-50%,-50%);' +
        `left:${pick.x}px;top:${pick.y}px;` +
        badgeCss(inv ? invertSettings(settings) : settings, color, fontPx) +
        (settings.showNumbers ? '' : 'display:none;');
    }

    st.svg.textContent = '';
    st.svg.setAttribute('width', rect.width);
    st.svg.setAttribute('height', rect.height);
    for (const d of draws) drawArrow(st.svg, d.path, d.color, k, st.geom || GEOM_DEFAULT, rect.width / 8, d.opacity);
  }

  function schedule(board) {
    const st = boards.get(board);
    if (!st || st.raf) return;
    st.raf = requestAnimationFrame(() => {
      st.raf = 0;
      scan(board);
    });
  }

  function attach(board) {
    if (boards.has(board)) return;
    const st = { mem: new Map(), sig: null, entry: null, present: new Set(), down: null, pt: 0, tail: 0, settleUntil: 0, flipped: undefined, overlay: null, labels: [], raf: 0, mo: null, ro: null };
    st.mo = new MutationObserver((recs) => {
      if (st.overlay && recs.every((r) => st.overlay.contains(r.target))) return;
      schedule(board);
      clearTimeout(st.tail);
      st.tail = setTimeout(() => { schedule(board); st.tail = setTimeout(() => schedule(board), 350); }, 120);
    });
    st.mo.observe(board, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['d', 'points', 'x1', 'y1', 'x2', 'y2', 'class', 'transform']
    });
    st.ro = new ResizeObserver(() => schedule(board));
    st.ro.observe(board);
    boards.set(board, st);
    schedule(board);
  }

  function detach(board) {
    const st = boards.get(board);
    if (!st) return;
    st.mo.disconnect();
    st.ro.disconnect();
    clearTimeout(st.pt);
    clearTimeout(st.tail);
    if (st.overlay) st.overlay.remove();
    boards.delete(board);
  }

  function discover() {
    document.querySelectorAll(BOARD_SEL).forEach(attach);
    for (const b of [...boards.keys()]) if (!b.isConnected) detach(b);
  }

  const trackAlt = (e) => { altHeld = e.altKey || e.ctrlKey; };
  for (const t of ['mousedown', 'mousemove', 'mouseup', 'pointerdown', 'pointermove', 'pointerup']) {
    window.addEventListener(t, trackAlt, true);
  }
  window.addEventListener('keydown', (e) => { if (e.key === 'Alt' || e.key === 'Control') altHeld = true; }, true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Alt' || e.key === 'Control') altHeld = e.altKey || e.ctrlKey; }, true);
  window.addEventListener('blur', () => { altHeld = false; });
  window.addEventListener('mousedown', (e) => {
    if (e.button !== 2) return;
    boards.forEach((st) => { st.down = new Set(st.present); });
  }, true);
  window.addEventListener('mouseup', (e) => {
    if (e.button !== 2) return;
    const ctrl = !!(e.altKey || e.ctrlKey);
    setTimeout(() => {
      boards.forEach((st, b) => {
        if (!st.down) return;
        let changed = false;
        if (st.entry) {
          for (const k of st.present) {
            if (!st.down.has(k) && !!st.entry.inv.get(k) !== ctrl) { st.entry.inv.set(k, ctrl); changed = true; }
          }
        }
        st.down = null;
        if (changed) schedule(b);
      });
    }, 80);
  }, true);

  function loadSettings() {
    return new Promise((resolve) => {
      const r = ext.storage.local.get(DEFAULTS, resolve);
      if (r && typeof r.then === 'function') r.then(resolve, () => resolve(DEFAULTS));
    });
  }

  ext.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const k in changes) settings[k] = changes[k].newValue;
    boards.forEach((_, b) => schedule(b));
  });

  loadSettings().then((s) => {
    settings = { ...DEFAULTS, ...s };
    injectFonts();
    discover();
    let t = 0;
    new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(discover, 300);
    }).observe(document.documentElement, { childList: true, subtree: true });
  });
})();
