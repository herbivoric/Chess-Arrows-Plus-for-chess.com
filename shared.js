globalThis.CAA = (() => {
  const DEFAULTS = {
    enabled: true,
    showNumbers: true,
    recolor: true,
    arrowColor: '#ff9800',
    gradient: false,
    gradientEnd: '#e53935',
    gradientSteps: 8,
    position: 'middle',
    size: 22,
    weight: 700,
    font: 'sans',
    arrowThickness: 100,
    nativeArrow: '#ffaa00',
    boardBg: '',
    autoText: true,
    textColor: '#ffffff',
    bgShape: 'rounded',
    bgColor: '#000000',
    bgUseArrow: false,
    bgOpacity: 60
  };

  const FONT_DEFS = {
    sans: { family: '', file: '', stack: 'sans-serif' },
    cinzel: { family: 'CAA Cinzel', file: 'fonts/cinzel.woff2', stack: '"CAA Cinzel",Cinzel,Georgia,serif' },
    grotesk: { family: 'CAA Grotesk', file: 'fonts/grotesk.woff2', stack: '"CAA Grotesk","Space Grotesk",Verdana,sans-serif' }
  };

  const RADIUS = { none: '0', square: '0', rounded: '0.3em', circle: '999px' };

  const hexToRgb = (h) => {
    h = String(h).replace('#', '');
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    const n = parseInt(h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  const parseColor = (str) => {
    str = String(str || '').trim();
    if (str[0] === '#') return hexToRgb(str);
    const m = str.match(/[\d.]+/g);
    return m && m.length >= 3 ? [Math.round(m[0]), Math.round(m[1]), Math.round(m[2])] : [0, 0, 0];
  };

  const invertColor = (c) =>
    '#' + parseColor(c).map((v) => (255 - v).toString(16).padStart(2, '0')).join('');
  const invertSettings = (s) => ({ ...s, bgColor: invertColor(s.bgColor), textColor: invertColor(s.textColor) });

  const lerpColor = (a, b, t) => {
    const A = hexToRgb(a);
    const B = hexToRgb(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };

  const colorFor = (s, i) => {
    if (!s.gradient) return s.arrowColor;
    const steps = Math.max(2, Number(s.gradientSteps) || 2);
    return lerpColor(s.arrowColor, s.gradientEnd, Math.min(i / (steps - 1), 1));
  };

  const lumOf = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  const badgeCss = (s, arrowColor, fontPx) => {
    const shape = RADIUS[s.bgShape] !== undefined ? s.bgShape : 'rounded';
    const none = shape === 'none';
    const [r, g, b] = parseColor(s.bgUseArrow ? arrowColor : s.bgColor);
    const a = none ? 0 : Math.max(0, Math.min(100, Number(s.bgOpacity))) / 100;
    const arrow = parseColor(arrowColor);
    const back = [r, g, b].map((v, i) => v * a + arrow[i] * (1 - a));
    const color = s.autoText ? (lumOf(back) >= 0.6 ? '#111111' : '#ffffff') : s.textColor;
    const bg = none ? 'transparent' : `rgba(${r},${g},${b},${a})`;
    const halo = lumOf(parseColor(color)) >= 0.5 ? '#000' : '#fff';
    const shadow = none || a < 0.4 ? `0 0 2px ${halo},0 0 3px ${halo},0 0 4px ${halo}` : 'none';
    const family = (FONT_DEFS[s.font] || FONT_DEFS.sans).stack;
    return (
      `font:${s.weight} ${fontPx}px/1.7 ${family};color:${color};background:${bg};` +
      `border-radius:${RADIUS[shape]};text-shadow:${shadow};min-width:1.7em;height:1.7em;` +
      `padding:0 .3em;box-sizing:border-box;text-align:center;white-space:nowrap;`
    );
  };

  return { DEFAULTS, FONT_DEFS, colorFor, badgeCss, hexToRgb, parseColor, invertColor, invertSettings };
})();
