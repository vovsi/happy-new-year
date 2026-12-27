(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const FONT = "'Arial Rounded MT Bold','Nunito','Varela Round','Segoe UI','Helvetica Neue',Arial,sans-serif";
  let uid = 0;

  /**
   * Builds three stacked SVG layers that together look like glowing ice:
   *  - glow:  blurred coloured copy (the "illumination" frozen inside the ice)
   *  - ice:   gradient fill + SVG filter (warped edges, frost grain, rim, specular gloss)
   *  - shine: moving light sweep clipped to the glyphs + sparkling glints
   * `shapes(attrs)` must return the glyph markup (text/circle elements) with attrs injected.
   */
  NY.iceLayers = function (W, H, shapes, opts) {
    const p = 'ice' + ++uid;
    const fs = opts.fs;
    const font = `font-family="${FONT}" font-weight="900" font-size="${fs}" text-anchor="middle"`;
    const vb = `viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"`;
    const gy0 = opts.top, gy1 = opts.base;

    const glow = `<svg class="glow" ${vb}>${shapes(`${font} fill="#5fc4ff"`)}</svg>`;

    const ice = `<svg class="ice" ${vb}>
      <defs>
        <linearGradient id="${p}-fill" gradientUnits="userSpaceOnUse" x1="0" y1="${gy0}" x2="0" y2="${gy1}">
          <stop offset="0" stop-color="#ffffff"/>
          <stop offset=".2" stop-color="#e8f9ff"/>
          <stop offset=".46" stop-color="#93d6ff"/>
          <stop offset=".58" stop-color="#d6f3ff"/>
          <stop offset=".82" stop-color="#58b2ec"/>
          <stop offset="1" stop-color="#dff6ff"/>
        </linearGradient>
        <filter id="${p}-fx" x="-6%" y="-20%" width="112%" height="140%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="warp"/>
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="${(fs * 0.025).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="shape"/>
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="9" result="grain"/>
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.2 0 0 0 -1.85" result="grainW"/>
          <feComposite in="grainW" in2="shape" operator="in" result="grainIn"/>
          <feTurbulence type="turbulence" baseFrequency="0.012 0.05" numOctaves="3" seed="2" result="cr"/>
          <feColorMatrix in="cr" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 -9 0 1.1" result="crW"/>
          <feComposite in="crW" in2="shape" operator="in" result="cracks"/>
          <feMorphology in="shape" operator="erode" radius="${(fs * 0.02).toFixed(1)}" result="er"/>
          <feGaussianBlur in="er" stdDeviation="${(fs * 0.025).toFixed(1)}" result="erb"/>
          <feComposite in="shape" in2="erb" operator="out" result="rim"/>
          <feColorMatrix in="rim" type="matrix" values="0 0 0 0 .86  0 0 0 0 .97  0 0 0 0 1  0 0 0 .95 0" result="rimC"/>
          <feGaussianBlur in="shape" stdDeviation="${(fs * 0.018).toFixed(1)}" result="bump"/>
          <feSpecularLighting in="bump" surfaceScale="${(fs * 0.03).toFixed(1)}" specularConstant="1.15" specularExponent="22" lighting-color="#ffffff" result="spec">
            <feDistantLight azimuth="235" elevation="48"/>
          </feSpecularLighting>
          <feComposite in="spec" in2="shape" operator="in" result="specIn"/>
          <feMerge>
            <feMergeNode in="shape"/>
            <feMergeNode in="cracks"/>
            <feMergeNode in="rimC"/>
            <feMergeNode in="grainIn"/>
            <feMergeNode in="specIn"/>
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#${p}-fx)">${shapes(`${font} fill="url(#${p}-fill)" fill-opacity=".9" stroke="#f4fcff" stroke-opacity=".85" stroke-width="${(fs * 0.012).toFixed(1)}"`)}</g>
      ${opts.extra || ''}
    </svg>`;

    let glints = '';
    const gp = opts.glints || [];
    gp.forEach(([x, y], i) => {
      const dur = (3 + (i % 4) * 0.9).toFixed(1);
      const begin = ((i * 0.77) % 3.5).toFixed(2);
      const sz = fs * 0.075;
      glints += `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><path d="M0,-${sz} L${sz * 0.18},-${sz * 0.18} L${sz},0 L${sz * 0.18},${sz * 0.18} L0,${sz} L-${sz * 0.18},${sz * 0.18} L-${sz},0 L-${sz * 0.18},-${sz * 0.18}Z" fill="#fff" opacity="0">
        <animate attributeName="opacity" values="0;1;0;0" keyTimes="0;.06;.16;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>
        <animateTransform attributeName="transform" type="scale" values="0.2;1.1;0.2;0.2" keyTimes="0;.06;.16;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/>
      </path></g>`;
    });
    const shine = `<svg class="shine" ${vb}>
      <defs>
        <clipPath id="${p}-clip">${shapes(font)}</clipPath>
        <linearGradient id="${p}-sh" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${(W * 0.16).toFixed(0)}" y2="${(H * 0.35).toFixed(0)}">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/>
          <stop offset=".5" stop-color="#fff" stop-opacity=".75"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
          <animateTransform attributeName="gradientTransform" type="translate" values="${-W * 0.3} 0;${W * 1.1} 0;${W * 1.1} 0" keyTimes="0;.5;1" dur="${opts.sweep || 6}s" repeatCount="indefinite"/>
        </linearGradient>
      </defs>
      <g clip-path="url(#${p}-clip)"><rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}-sh)"/></g>
      ${glints}
    </svg>`;

    return glow + ice + shine;
  };

  /* ======================= Countdown timer ======================= */
  const FS = 210;      // digit font size (viewBox units)
  const CW = 136;      // digit cell width
  const CG = 66;       // colon cell width
  const BASE = 206;    // digit baseline
  const VH = 292;      // viewBox height

  NY.Timer = class {
    constructor(el) {
      this.el = el;
      this.key = '';
    }

    build(parts) {
      const cells = [], colons = [], labels = [];
      let x = 16;
      parts.forEach((u, ui) => {
        const start = x;
        for (let k = 0; k < u.n; k++) { cells.push(x + CW / 2); x += CW; }
        labels.push((start + x) / 2);
        if (ui < parts.length - 1) { colons.push(x + CG / 2); x += CG; }
      });
      const W = x + 16;
      const capTop = BASE - FS * 0.72;
      const shapes = attrs => {
        let s = '';
        cells.forEach(cx => { s += `<text class="dg" x="${cx}" y="${BASE}" ${attrs}>0</text>`; });
        colons.forEach(cx => {
          // circles ignore font attrs; strip text-only attrs harmlessly
          const a = attrs.replace(/font-[a-z]+="[^"]*"|text-anchor="[^"]*"/g, '');
          s += `<circle cx="${cx}" cy="${(capTop + FS * 0.2).toFixed(1)}" r="${FS * 0.068}" ${a}/>`;
          s += `<circle cx="${cx}" cy="${(BASE - FS * 0.16).toFixed(1)}" r="${FS * 0.068}" ${a}/>`;
        });
        return s;
      };
      let lbl = '';
      labels.forEach(lx => {
        lbl += `<text class="lbl" x="${lx}" y="${VH - 14}" text-anchor="middle" font-family="-apple-system,'Segoe UI',Roboto,Arial,sans-serif" font-size="30" font-weight="500" letter-spacing="6" fill="#cdeeff" style="text-transform:uppercase">—</text>`;
      });
      const extra = `<g style="filter:drop-shadow(0 0 6px rgba(120,200,255,.9))">${lbl}</g>`;
      const glints = [];
      for (let i = 0; i < Math.min(9, cells.length + 2); i++) {
        glints.push([cells[(i * 3) % cells.length] + (i % 2 ? 34 : -30), capTop + 20 + ((i * 47) % 120)]);
      }
      this.el.innerHTML = NY.iceLayers(W, VH, shapes, { fs: FS, top: capTop - 10, base: BASE + 6, extra, glints, sweep: 6 });
      this.dg = [...this.el.querySelectorAll('svg')].map(svg => [...svg.querySelectorAll('.dg')]);
      this.lbl = [...this.el.querySelectorAll('.lbl')];
      this.last = [];
    }

    // parts: [{ v: number, n: digits, label: string }]
    render(parts) {
      const key = parts.map(p => p.n).join(',');
      if (key !== this.key) { this.build(parts); this.key = key; }
      const str = parts.map(p => String(p.v).padStart(p.n, '0')).join('');
      for (let i = 0; i < str.length; i++) {
        if (this.last[i] === str[i]) continue;
        for (const layer of this.dg) layer[i].textContent = str[i];
      }
      this.last = str.split('');
      parts.forEach((p, i) => {
        if (this.lbl[i].textContent !== p.label) this.lbl[i].textContent = p.label;
      });
    }
  };

  /* ======================= Year in the sky ======================= */
  NY.buildYear = function (el, year) {
    const fs = 300, W = 980, H = 330, base = 262;
    const text = String(year);
    const shapes = attrs => `<text x="${W / 2}" y="${base}" letter-spacing="10" ${attrs}>${text}</text>`;
    const glints = [];
    for (let i = 0; i < 8; i++) glints.push([W * 0.18 + ((i * 97) % (W * 0.64)), 70 + ((i * 53) % 170)]);
    el.innerHTML = NY.iceLayers(W, H, shapes, { fs, top: base - fs * 0.74, base: base + 8, glints, sweep: 4.5 });
  };
})();
