(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const FONT = "'Helvetica Neue','Segoe UI',Roboto,Arial,sans-serif";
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
    const font = `font-family="${FONT}" font-weight="700" font-size="${fs}" text-anchor="middle"`;
    const vb = `viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"`;
    const px = k => (fs * k).toFixed(1);
    const gy0 = opts.top, gy1 = opts.base;

    const glow = `<svg class="glow" ${vb}>${shapes(`${font} fill="#3a7cff"`)}</svg>`;

    const ice = `<svg class="ice" ${vb}>
      <defs>
        <linearGradient id="${p}-fill" gradientUnits="userSpaceOnUse" x1="0" y1="${gy0}" x2="0" y2="${gy1}">
          <stop offset="0" stop-color="#a9cde2"/>
          <stop offset=".3" stop-color="#4c9fe0"/>
          <stop offset=".55" stop-color="#1f5fc0"/>
          <stop offset=".8" stop-color="#4a8cf0"/>
          <stop offset="1" stop-color="#9cc6dd"/>
        </linearGradient>
        <filter id="${p}-fx" x="-6%" y="-20%" width="112%" height="140%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="4" seed="4" result="warp"/>
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="${px(0.03)}" xChannelSelector="R" yChannelSelector="G" result="shape"/>

          <!-- cloudy depth and trapped air inside the ice -->
          <feTurbulence type="fractalNoise" baseFrequency="0.016 0.028" numOctaves="5" seed="21" result="fog"/>
          <feColorMatrix in="fog" type="matrix" values="0 0 0 0 .84  0 0 0 0 .93  0 0 0 0 1  2.6 0 0 0 -1.05" result="fogW"/>
          <feComposite in="fogW" in2="shape" operator="in" result="cloud"/>
          <feTurbulence type="turbulence" baseFrequency="0.011 0.034" numOctaves="3" seed="2" result="cr"/>
          <feColorMatrix in="cr" type="matrix" values="0 0 0 0 .95  0 0 0 0 .99  0 0 0 0 1  0 0 -13 0 1.05" result="crW"/>
          <feComposite in="crW" in2="shape" operator="in" result="cracks"/>

          <!-- melted, uneven surface: bevel from the blurred alpha plus noise -->
          <feGaussianBlur in="shape" stdDeviation="${px(0.028)}" result="soft"/>
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="4" seed="13" result="bumps"/>
          <feColorMatrix in="bumps" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .8 0 0 0 0" result="bumpA"/>
          <feComposite in="soft" in2="bumpA" operator="arithmetic" k1=".55" k2=".72" k3="0" k4="0" result="relief"/>
          <feSpecularLighting in="relief" surfaceScale="${px(0.075)}" specularConstant="1.25" specularExponent="34" lighting-color="#f4faff" result="s1">
            <feDistantLight azimuth="300" elevation="42"/>
          </feSpecularLighting>
          <feComposite in="s1" in2="shape" operator="in" result="specIn"/>
          <feSpecularLighting in="relief" surfaceScale="${px(0.06)}" specularConstant="1.1" specularExponent="12" lighting-color="#ff9a4a" result="s2">
            <feDistantLight azimuth="92" elevation="30"/>
          </feSpecularLighting>
          <feComposite in="s2" in2="shape" operator="in" result="warmIn"/>

          <!-- bright refracting edge -->
          <feMorphology in="shape" operator="erode" radius="${px(0.012)}" result="er"/>
          <feGaussianBlur in="er" stdDeviation="${px(0.016)}" result="erb"/>
          <feComposite in="shape" in2="erb" operator="out" result="rim"/>
          <feColorMatrix in="rim" type="matrix" values="0 0 0 0 .8  0 0 0 0 .92  0 0 0 0 1  0 0 0 .75 0" result="rimC"/>

          <!-- snow settled on the upper edges -->
          <feOffset in="shape" dy="${px(0.06)}" result="down"/>
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="6" result="lump"/>
          <feDisplacementMap in="down" in2="lump" scale="${px(0.11)}" xChannelSelector="R" yChannelSelector="G" result="downR"/>
          <feComposite in="shape" in2="downR" operator="out" result="capRaw"/>
          <feOffset in="capRaw" dy="-${px(0.012)}" result="capUp"/>
          <feGaussianBlur in="capUp" stdDeviation="${px(0.007)}" result="capB"/>
          <feColorMatrix in="capB" type="matrix" values="0 0 0 0 .93  0 0 0 0 .965  0 0 0 0 1  0 0 0 2.2 -.55" result="cap"/>
          <feMerge>
            <feMergeNode in="shape"/>
            <feMergeNode in="cloud"/>
            <feMergeNode in="cracks"/>
            <feMergeNode in="warmIn"/>
            <feMergeNode in="rimC"/>
            <feMergeNode in="specIn"/>
            <feMergeNode in="cap"/>
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#${p}-fx)">${shapes(`${font} fill="url(#${p}-fill)" fill-opacity=".82" stroke="#d5ebf7" stroke-opacity=".5" stroke-width="${(fs * 0.012).toFixed(1)}"`)}</g>
      ${opts.extra || ''}
    </svg>`;

    let glints = '';
    const gp = opts.glints || [];
    gp.forEach(([x, y], i) => {
      const dur = (3 + (i % 4) * 0.9).toFixed(1);
      const begin = ((i * 0.77) % 3.5).toFixed(2);
      const sz = fs * 0.05;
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
          <stop offset=".5" stop-color="#fff" stop-opacity=".28"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
          <animateTransform attributeName="gradientTransform" type="translate" values="${-W * 0.3} 0;${W * 1.1} 0;${W * 1.1} 0" keyTimes="0;.5;1" dur="${opts.sweep || 6}s" repeatCount="indefinite"/>
        </linearGradient>
      </defs>
      <g clip-path="url(#${p}-clip)"><rect x="0" y="0" width="${W}" height="${H}" fill="url(#${p}-sh)"/></g>
      ${glints}
    </svg>`;

    return glow + ice + (NY.still ? '' : shine); // eco mode has no moving light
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
        lbl += `<text class="lbl" x="${lx}" y="${VH - 14}" text-anchor="middle" font-family="-apple-system,'Segoe UI',Roboto,Arial,sans-serif" font-size="30" font-weight="500" letter-spacing="6" fill="#ffe9c8" style="text-transform:uppercase">—</text>`;
      });
      const extra = `<g style="filter:drop-shadow(0 1px 4px rgba(0,8,24,.9))">${lbl}</g>`;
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
