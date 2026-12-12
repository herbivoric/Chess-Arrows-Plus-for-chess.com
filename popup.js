(() => {
  'use strict';
  const ext = globalThis.browser ?? globalThis.chrome;
  const { DEFAULTS, FONT_DEFS, colorFor, badgeCss, hexToRgb, invertColor, invertSettings } = globalThis.CAA;
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const PRESETS = ['#ff9800', '#e53935', '#ec407a', '#ab47bc', '#5c6bc0', '#29b6f6',
                   '#26a69a', '#66bb6a', '#d4e157', '#ffffff', '#9e9e9e', '#000000'];

  const GITHUB_URL = 'https://github.com/herbivoric/Chess-Arrows-Plus';

  let s = { ...DEFAULTS };
  let alt = false;

  let pending = {}, timer = 0;
  function saveSoon(obj) {
    Object.assign(pending, obj);
    if (timer) return;
    timer = setTimeout(() => {
      timer = 0;
      const p = pending;
      pending = {};
      try { ext.storage.local.set(p); } catch (e) {}
    }, 60);
  }
  function setMany(obj) {
    Object.assign(s, obj);
    saveSoon(obj);
    render();
  }
  const set = (k, v) => setMany({ [k]: v });
  function load() {
    return new Promise((resolve) => {
      const r = ext.storage.local.get(DEFAULTS, resolve);
      if (r && typeof r.then === 'function') r.then(resolve, () => resolve(DEFAULTS));
    });
  }

  const h2 = (n) => Math.round(n).toString(16).padStart(2, '0');
  function hsv2hex(h, sa, v) {
    const f = (n, k = (n + h / 60) % 6) => v - v * sa * Math.max(Math.min(k, 4 - k, 1), 0);
    return '#' + h2(f(5) * 255) + h2(f(3) * 255) + h2(f(1) * 255);
  }
  function hex2hsv(hex) {
    const [r, g, b] = hexToRgb(hex).map((x) => x / 255);
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    let h = 0;
    if (d) {
      h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return { h, s: max ? d / max : 0, v: max };
  }

  const pickers = new Map();

  function drag(el, fn) {
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      fn(e);
      const move = (ev) => fn(ev);
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
    });
  }

  function applyColor(key, hex) {
    setMany(key === 'bgColor' ? { bgColor: hex, bgUseArrow: false } : { [key]: hex });
  }

  function createPicker(key) {
    const el = document.createElement('div');
    el.className = 'picker';
    el.innerHTML = '<div class="sv"><i class="knob"></i></div>' +
      '<div class="hrow"><div class="hue"><i class="knob"></i></div><input class="hex" maxlength="7" spellcheck="false"></div>';
    const sv = $('.sv', el), hue = $('.hue', el), hex = $('.hex', el);
    let hsv = hex2hsv(s[key]);
    const emit = () => applyColor(key, hsv2hex(hsv.h, hsv.s, hsv.v));

    drag(sv, (e) => {
      const r = sv.getBoundingClientRect();
      hsv.s = clamp((e.clientX - r.left) / r.width, 0, 1);
      hsv.v = 1 - clamp((e.clientY - r.top) / r.height, 0, 1);
      emit();
    });
    drag(hue, (e) => {
      const r = hue.getBoundingClientRect();
      hsv.h = clamp((e.clientX - r.left) / r.width, 0, 1) * 360;
      emit();
    });
    hex.addEventListener('input', () => {
      let v = hex.value.trim();
      if (v[0] !== '#') v = '#' + v;
      if (/^#[0-9a-f]{6}$/i.test(v)) {
        hsv = hex2hsv(v);
        applyColor(key, v.toLowerCase());
      }
    });

    return {
      el,
      sync() {
        if (hsv2hex(hsv.h, hsv.s, hsv.v) !== String(s[key]).toLowerCase()) hsv = hex2hsv(s[key]);
        sv.style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${hsv.h},100%,50%))`;
        const k1 = $('.knob', sv), k2 = $('.knob', hue);
        k1.style.left = hsv.s * 100 + '%';
        k1.style.top = (1 - hsv.v) * 100 + '%';
        k2.style.left = (hsv.h / 360) * 100 + '%';
        k2.style.top = '50%';
        if (document.activeElement !== hex) hex.value = s[key];
      }
    };
  }

  function togglePicker(btn) {
    const key = btn.dataset.colorKey;
    let p = pickers.get(key);
    if (!p) {
      p = createPicker(key);
      pickers.set(key, p);
      btn.closest('.cblock, .row').after(p.el);
    }
    const open = !p.el.classList.contains('open');
    pickers.forEach((q) => q.el.classList.remove('open'));
    p.el.classList.toggle('open', open);
    p.sync();
  }

  $$('[data-pal]').forEach((block) => {
    const key = block.dataset.pal, pal = $('.pal', block);
    PRESETS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sw';
      b.dataset.pick = c;
      b.style.background = c;
      pal.appendChild(b);
    });
    const custom = document.createElement('button');
    custom.type = 'button';
    custom.className = 'sw custom';
    custom.dataset.colorKey = key;
    custom.title = 'custom';
    custom.textContent = '+';
    pal.appendChild(custom);
  });

  const SQ = 40;
  const NS = 'http://www.w3.org/2000/svg';
  const c = (f, r) => ({ x: (f + 0.5) * SQ, y: (r + 0.5) * SQ });
  const PREVIEW = [
    [c(1, 0), c(1, 2)],
    [c(2, 2), c(2, 0)],
    [c(3, 0), c(3, 2)],
    [c(5, 0), c(5, 2), c(6, 2)],
    [c(6, 2), c(6, 0), c(5, 0)]
  ];

  function pathInfo(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    return { pts, cum, total: cum[cum.length - 1] };
  }
  function pointAt(path, d) {
    d = clamp(d, 0, path.total);
    const { pts, cum } = path;
    for (let i = 1; i < pts.length; i++) {
      if (d <= cum[i] || i === pts.length - 1) {
        const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
        return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
      }
    }
    return pts[0];
  }

  function arrowSvg(pts, color, k) {
    const W = 0.17 * SQ * k, HW = 0.46 * SQ * k, HL = HW * 0.8;
    const last = pts[pts.length - 1], prev = pts[pts.length - 2];
    const L = Math.hypot(last.x - prev.x, last.y - prev.y);
    const ux = (last.x - prev.x) / L, uy = (last.y - prev.y) / L;
    const tip = { x: last.x - ux * 2, y: last.y - uy * 2 };
    const hl = Math.min(HL, L - 4);
    const base = { x: tip.x - ux * hl, y: tip.y - uy * hl };
    const px = -uy * HW / 2, py = ux * HW / 2;
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('opacity', '.85');
    const line = document.createElementNS(NS, 'polyline');
    line.setAttribute('points', [...pts.slice(0, -1), base].map((p) => `${p.x},${p.y}`).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', W);
    line.setAttribute('stroke-linejoin', 'miter');
    const head = document.createElementNS(NS, 'polygon');
    head.setAttribute('points', `${tip.x},${tip.y} ${base.x + px},${base.y + py} ${base.x - px},${base.y - py}`);
    head.setAttribute('fill', color);
    g.append(line, head);
    return g;
  }

  let appliedBg = '';
  function applyBoardBg(url) {
    if (!url || url === appliedBg) return;
    const img = new Image();
    img.onload = () => {
      appliedBg = url;
      $('#preview').style.background = `url("${url}") 0 0 / 320px 320px`;
      $('#pv0').style.background = `url("${url}") 0 0 / 248px 248px`;
    };
    img.src = url;
  }

  function renderPreview() {
    const on = !!s.enabled;
    const fontPx = clamp(s.size * 0.6, 10, 24);
    const recolor = on && s.recolor;
    const k = recolor ? clamp(Number(s.arrowThickness) / 100 || 1, 0.3, 3) : 1;
    const isAlt = on && alt;
    const box = $('#preview');
    const svg = $('#pvsvg');
    svg.textContent = '';
    $$('.badge', box).forEach((b) => b.remove());
    const frac = s.position === 'head' ? 'head' : s.position === 'start' ? 'start' : 'middle';

    PREVIEW.forEach((pts, i) => {
      let color = recolor ? colorFor(s, i) : (s.nativeArrow || '#ffaa00');
      svg.appendChild(arrowSvg(pts, color, k));
      if (!on) return;
      let badgeColor = color;
      if (isAlt) badgeColor = invertColor(color);
      const bs = isAlt ? invertSettings(s) : s;
      if (isAlt && recolor) {
        svg.lastChild.remove();
        svg.appendChild(arrowSvg(pts, badgeColor, k));
      }
      const path = pathInfo(pts);
      const off = Math.min(SQ * 0.35, path.total / 2);
      const d = frac === 'head' ? path.total - off : frac === 'start' ? off : path.total / 2;
      const p = pointAt(path, d);
      const badge = document.createElement('div');
      badge.className = 'badge';
      badge.textContent = String(i + 1);
      badge.style.cssText = badgeCss(bs, badgeColor, fontPx) + `left:${p.x}px;top:${p.y}px;` + (s.showNumbers ? '' : 'display:none;');
      box.appendChild(badge);
    });
    const pvColor = recolor ? s.arrowColor : (s.nativeArrow || '#ffaa00');
    $('#pv0 .badge').style.cssText = badgeCss(isAlt ? invertSettings(s) : s, isAlt ? invertColor(pvColor) : pvColor, fontPx);
    applyBoardBg(s.boardBg);
  }

  const BG_PRESETS = $$('[data-bgcol]').map((b) => b.dataset.bgcol).filter((v) => v !== 'arrow');
  const lc = (v) => String(v).toLowerCase();

  function setGated() {
    document.body.classList.toggle('off', !s.enabled);
    document.body.classList.toggle('nonum', !s.showNumbers);
    $$('.gated').forEach((el) => {
      el.inert = !s.enabled || (el.classList.contains('numgated') && !s.showNumbers);
    });
  }

  function render() {
    setGated();
    $('#arrowOpts').style.display = s.recolor ? '' : 'none';
    $('#gradOpts').style.display = s.gradient ? '' : 'none';

    $$('input[data-key]').forEach((el) => {
      const v = s[el.dataset.key];
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v;
    });
    $$('[data-out]').forEach((o) => { o.textContent = s[o.dataset.out] + (o.dataset.unit || ''); });
    $$('.seg').forEach((g) => $$('button', g).forEach((b) => b.classList.toggle('on', b.dataset.v === String(s[g.dataset.key]))));

    $$('.sw[data-color-key]:not(.custom)').forEach((b) => { b.style.background = s[b.dataset.colorKey]; });

    $$('[data-pal]').forEach((block) => {
      const key = block.dataset.pal, cur = lc(s[key]);
      const isPreset = PRESETS.includes(cur);
      $$('.sw[data-pick]', block).forEach((b) => b.classList.toggle('on', b.dataset.pick === cur));
      const cu = $('.custom', block);
      cu.classList.toggle('on', !isPreset);
      cu.style.background = isPreset ? '' : s[key];
      cu.textContent = isPreset ? '+' : '';
    });

    $$('.sw[data-bgcol]').forEach((b) => {
      const v = b.dataset.bgcol;
      b.classList.toggle('on', v === 'arrow' ? s.bgUseArrow : !s.bgUseArrow && lc(s.bgColor) === v);
    });
    const bgCustom = $('.cols .custom');
    const bgIsPreset = s.bgUseArrow || BG_PRESETS.includes(lc(s.bgColor));
    bgCustom.classList.toggle('on', !bgIsPreset);
    bgCustom.style.background = bgIsPreset ? '' : s.bgColor;
    bgCustom.textContent = bgIsPreset ? '+' : '';

    $('#textColorRow').style.display = s.autoText ? 'none' : '';
    const tp = pickers.get('textColor');
    if (tp) { if (s.autoText) tp.el.classList.remove('open'); tp.el.style.display = s.autoText ? 'none' : ''; }

    pickers.forEach((p) => p.sync());
    renderPreview();
  }

  const pv = $('#preview');
  let mx = -1, my = -1;
  function updateStuck() {
    const stuck = pv.getBoundingClientRect().top <= 0.5 && window.scrollY > 0;
    pv.classList.toggle('stuck', stuck);
    const r = pv.getBoundingClientRect();
    const inside = mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom;
    pv.classList.toggle('ghost', stuck && inside);
  }
  window.addEventListener('scroll', updateStuck, { passive: true });
  window.addEventListener('resize', updateStuck);
  document.addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; updateStuck(); });
  document.addEventListener('mouseleave', () => { mx = my = -1; updateStuck(); });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.key) return;
    set(el.dataset.key, el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value);
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const seg = b.closest('.seg');
    if (seg) return set(seg.dataset.key, b.dataset.v);
    if (b.dataset.pick) return set(b.closest('[data-pal]').dataset.pal, b.dataset.pick);
    if (b.dataset.bgcol) {
      return b.dataset.bgcol === 'arrow'
        ? set('bgUseArrow', true)
        : setMany({ bgColor: b.dataset.bgcol, bgUseArrow: false });
    }
    if (b.dataset.colorKey) togglePicker(b);
  });

  const setAlt = (v) => { if (v !== alt) { alt = v; renderPreview(); } };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Control' || e.key === 'Alt') { if (e.key === 'Alt') e.preventDefault(); setAlt(true); }
  });
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Control' || e.key === 'Alt') setAlt(e.ctrlKey || e.altKey);
  });
  window.addEventListener('blur', () => setAlt(false));

  $('#gh').href = GITHUB_URL;
  $('#reset').addEventListener('click', () => setMany({ ...DEFAULTS, boardBg: s.boardBg, nativeArrow: s.nativeArrow }));

  load().then((stored) => {
    s = { ...DEFAULTS, ...stored };
    if (!FONT_DEFS[s.font]) {
      s.font = DEFAULTS.font;
      saveSoon({ font: s.font });
    }
    render();
  });
})();
