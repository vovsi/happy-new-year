(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const f1 = v => v.toFixed(1);

  /* ======================= Christmas tree (SVG) ======================= */
  NY.buildTree = function (container) {
    const R = NY.mulberry32(2027);
    const rnd = (a, b) => a + (b - a) * R();
    const cx = 200;
    const tiers = [
      { t: 52, b: 150, w: 58 },
      { t: 100, b: 232, w: 94 },
      { t: 162, b: 320, w: 132 },
      { t: 236, b: 418, w: 168 },
      { t: 320, b: 526, w: 204 },
    ];
    const halfAt = (T, y) => T.w * Math.pow(Math.max(0, (y - T.t) / (T.b - T.t)), 0.95);

    const LIGHTS = ['#ff4040', '#ffd54a', '#46b8ff', '#5dff7a', '#ff5fe0', '#fff3d6'];
    const BAUBLES = {
      red: ['#ff8a8a', '#d21f2b', '#5a0710'],
      gold: ['#fff1a8', '#e2b023', '#6b4a05'],
      blue: ['#9cc8ff', '#2a6fdb', '#0b2160'],
      silver: ['#ffffff', '#c6d2e0', '#5b6878'],
      purple: ['#e0b0ff', '#8e3ad6', '#2e0b52'],
    };

    let defs = `
      <linearGradient id="tr-needle" x1="0" x2="1">
        <stop offset="0" stop-color="#0b4226"/><stop offset=".42" stop-color="#1e7a42"/>
        <stop offset=".62" stop-color="#166036"/><stop offset="1" stop-color="#072a17"/>
      </linearGradient>
      <linearGradient id="tr-shade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity="0"/>
        <stop offset="1" stop-color="#011409" stop-opacity=".6"/>
      </linearGradient>
      <radialGradient id="tr-moon" cx=".2" cy=".2" r=".9">
        <stop offset="0" stop-color="#a8d8ff" stop-opacity=".22"/><stop offset="1" stop-color="#a8d8ff" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="tr-snow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#bcd6f5"/>
      </linearGradient>
      <linearGradient id="tr-trunk" x1="0" x2="1">
        <stop offset="0" stop-color="#3b2212"/><stop offset=".5" stop-color="#6b4022"/><stop offset="1" stop-color="#2a170b"/>
      </linearGradient>
      <radialGradient id="tr-star-glow">
        <stop offset="0" stop-color="#fff8d0" stop-opacity="1"/><stop offset=".25" stop-color="#ffd760" stop-opacity=".55"/>
        <stop offset="1" stop-color="#ffb020" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="tr-star" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd34d"/><stop offset="1" stop-color="#d48a0b"/>
      </linearGradient>
      <linearGradient id="tr-ray" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff6c8" stop-opacity="0"/><stop offset=".5" stop-color="#fff6c8" stop-opacity=".55"/>
        <stop offset="1" stop-color="#fff6c8" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="tr-mound" cx=".5" cy=".3" r=".7">
        <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b8cdec"/>
      </radialGradient>
      <radialGradient id="tr-contact">
        <stop offset="0" stop-color="#1c2f5c" stop-opacity=".6"/><stop offset="1" stop-color="#1c2f5c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="tr-gloss" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".35"/>
      </linearGradient>
      <linearGradient id="tr-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#e5b32c"/><stop offset="1" stop-color="#8a5a08"/>
      </linearGradient>
      <radialGradient id="tr-fur" cx=".4" cy=".3" r=".75">
        <stop offset="0" stop-color="#d9a066"/><stop offset=".6" stop-color="#a86b36"/><stop offset="1" stop-color="#6b3e1a"/>
      </radialGradient>
      <pattern id="tr-p-dots" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1.7" fill="#fff" opacity=".75"/><circle cx="9" cy="9" r="1.7" fill="#fff" opacity=".75"/>
      </pattern>
      <pattern id="tr-p-stripes" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="3.5" height="9" fill="#fff" opacity=".5"/>
      </pattern>
      <pattern id="tr-p-flakes" width="15" height="15" patternUnits="userSpaceOnUse">
        <path d="M7.5,3 v9 M3.6,5.2 l7.8,4.6 M3.6,9.8 l7.8,-4.6" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".8"/>
        <circle cx="0.8" cy="0.8" r=".8" fill="#fff" opacity=".7"/>
      </pattern>
      <pattern id="tr-p-plaid" width="14" height="14" patternUnits="userSpaceOnUse">
        <path d="M0,4 h14 M4,0 v14" stroke="#000" stroke-width="4" opacity=".2"/><path d="M0,10 h14 M10,0 v14" stroke="#fff" stroke-width="1" opacity=".55"/>
      </pattern>
      <pattern id="tr-p-stars" width="16" height="16" patternUnits="userSpaceOnUse">
        <path d="M8,3 l1.4,3.3 3.6,.3 -2.7,2.4 .8,3.5 -3.1,-1.9 -3.1,1.9 .8,-3.5 -2.7,-2.4 3.6,-.3z" fill="#ffe08a" opacity=".85"/>
      </pattern>`;
    LIGHTS.forEach((c, i) => {
      defs += `<radialGradient id="tr-l${i}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".35" stop-color="${c}" stop-opacity=".45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
    });
    for (const [k, [hi, mid, lo]] of Object.entries(BAUBLES)) {
      defs += `<radialGradient id="tr-b-${k}" cx=".35" cy=".32" r=".75"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient>`;
    }

    let body = '';

    // Star glow + rays (behind the tree)
    const sy = 34;
    let rays = '';
    for (let i = 0; i < 12; i++) {
      const len = i % 2 ? 70 : 110;
      rays += `<rect x="${cx - 1.5}" y="${sy - len}" width="3" height="${len * 2}" fill="url(#tr-ray)" transform="rotate(${i * 15} ${cx} ${sy})"/>`;
    }
    const back = `<g class="star-rays">${rays}</g><circle class="star-glow" cx="${cx}" cy="${sy}" r="70" fill="url(#tr-star-glow)"/>`;

    // Trunk with bark
    body += `<rect x="${cx - 16}" y="505" width="32" height="66" rx="4" fill="url(#tr-trunk)"/>`;
    let bark = '';
    for (let i = 0; i < 16; i++) bark += `M${f1(cx + rnd(-13, 13))},${f1(rnd(526, 552))} q${f1(rnd(-2, 2))},6 0,${f1(rnd(8, 14))} `;
    body += `<path d="${bark}" stroke="#1e0f06" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".7"/>`;

    // One fir bough: a stem with needles swept towards the tip
    const bough = (x, y, ang, len, out) => {
      const dx = Math.sin(ang), dy = Math.cos(ang);
      out.stem += `M${f1(x)},${f1(y)} l${f1(dx * len)},${f1(dy * len)} `;
      const pairs = Math.round(len / 2.6);
      for (let i = 0; i <= pairs; i++) {
        const t = i / pairs, px = x + dx * len * t, py = y + dy * len * t;
        const nl = len * (0.42 - 0.2 * t) * rnd(0.85, 1.15);
        for (const side of [-1, 1]) {
          const a = ang + side * rnd(0.5, 0.75);
          const seg = `M${f1(px)},${f1(py)} l${f1(Math.sin(a) * nl)},${f1(Math.cos(a) * nl)} `;
          out[t > 0.55 && R() < 0.6 ? 'tip' : 'mid'] += seg;
        }
      }
    };

    // Tiers, bottom first so the upper ones overlap
    const tierMarkup = [];
    const strands = [];
    let prevD = '';
    tiers.forEach((T, ti) => {
      const h = T.b - T.t;
      const n = Math.round(h / 13);
      let d = `M${cx},${T.t - 8}`;
      for (let k = 1; k <= n; k++) {
        const f = k / n, y = T.t + h * f, xe = cx - T.w * Math.pow(f, 0.95);
        d += ` L${f1(xe + rnd(5, 10))},${f1(y - rnd(4, 8))} L${f1(xe - rnd(4, 9))},${f1(y + rnd(0, 4))}`;
      }
      const m = Math.max(3, Math.round((T.w * 2) / 34));
      const scallops = [];
      let x0 = cx - T.w;
      for (let j = 0; j < m; j++) {
        const x1 = cx - T.w + (2 * T.w * (j + 1)) / m;
        const cy = T.b + rnd(12, 20);
        const y1 = T.b + rnd(-3, 3);
        scallops.push([x0, x1, cy, y1]);
        d += ` Q${f1((x0 + x1) / 2)},${f1(cy)} ${f1(x1)},${f1(y1)}`;
        x0 = x1;
      }
      for (let k = n; k >= 1; k--) {
        const f = k / n, y = T.t + h * f, xe = cx + T.w * Math.pow(f, 0.95);
        d += ` L${f1(xe + rnd(4, 9))},${f1(y + rnd(0, 4))} L${f1(xe - rnd(5, 10))},${f1(y - rnd(4, 8))}`;
      }
      d += 'Z';

      let s = `<path d="${d}" fill="url(#tr-needle)"/>`;

      // Overlapping rows of boughs, lower rows first
      const rows = 3 + Math.floor(ti / 2);
      let snow = '';
      for (let r = rows - 1; r >= 0; r--) {
        const f = 0.2 + (0.66 * r) / (rows - 1);
        const y = T.t + h * f, half = halfAt(T, y) * 0.93;
        const cnt = Math.max(3, Math.round((half * 2) / 15));
        const out = { stem: '', mid: '', tip: '' };
        for (let i = 0; i < cnt; i++) {
          const u = cnt > 1 ? (i / (cnt - 1)) * 2 - 1 : 0;
          const x = cx + u * half + rnd(-3, 3), by = y + rnd(-6, 5);
          const ang = u * 0.95 + rnd(-0.14, 0.14), len = rnd(17, 24) * (0.8 + ti * 0.07);
          bough(x, by, ang, len, out);
          if (Math.abs(u) > 0.3 && R() < 0.4) {
            snow += `M${f1(x)},${f1(by)} q${f1(Math.sin(ang) * len * 0.3 + 1)},${f1(Math.cos(ang) * len * 0.2)} ${f1(Math.sin(ang) * len * 0.6)},${f1(Math.cos(ang) * len * 0.6)} `;
          }
        }
        s += `<g fill="none" stroke-linecap="round">
          <path d="${out.mid}" stroke="#03190d" stroke-width="2.6" opacity=".55" transform="translate(1,3)"/>
          <path d="${out.stem}" stroke="#3a2a14" stroke-width="1.6"/>
          <path d="${out.mid}" stroke="#1c7340" stroke-width="1.5"/>
          <path d="${out.tip}" stroke="#4fb371" stroke-width="1.4"/>
        </g>`;
      }
      s += `<path d="${d}" fill="url(#tr-shade)" opacity=".7"/><path d="${d}" fill="url(#tr-moon)"/>`;
      s += `<g fill="none" stroke-linecap="round" opacity=".9">
          <path d="${snow}" stroke="#8fb0da" stroke-width="3.4" transform="translate(.5,1)"/>
          <path d="${snow}" stroke="#f6fbff" stroke-width="2.6"/>
      </g>`;

      // Shadow cast by the tier above
      if (prevD) {
        defs += `<clipPath id="tr-c${ti}"><path d="${d}"/></clipPath>`;
        s += `<g clip-path="url(#tr-c${ti})" fill="#011208" opacity=".3"><path d="${prevD}" transform="translate(2,8)"/><path d="${prevD}" transform="translate(3,15)"/></g>`;
      }
      prevD = d;

      // Icicles under the snowy edge
      for (const [, b, , y1] of scallops.slice(0, -1)) {
        const n2 = 1 + Math.floor(R() * 3);
        for (let i = 0; i < n2; i++) {
          const ix = b + (i - (n2 - 1) / 2) * 5, il = rnd(7, 15);
          s += `<path d="M${f1(ix - 1.7)},${f1(y1)} L${f1(ix + 1.7)},${f1(y1)} L${f1(ix)},${f1(y1 + il)}Z" fill="#d9efff" opacity=".8"/>`;
        }
      }

      // Snow on the drooping branch edges
      for (const [a, b, cy, y1] of scallops) {
        const w = rnd(5, 8);
        const sp = `M${f1(a + 3)},${f1(T.b - 3)} Q${f1((a + b) / 2)},${f1(cy - 6)} ${f1(b - 3)},${f1(y1 - 3)}`;
        s += `<path d="${sp}" stroke="url(#tr-snow)" stroke-width="${f1(w)}" stroke-linecap="round" fill="none" opacity=".95"/>`;
        s += `<path d="${sp}" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" transform="translate(0,-${f1(w / 2.5)})"/>`;
      }
      for (let k = 2; k <= n; k += 2) {
        const f = k / n, y = T.t + h * f;
        const xl = cx - T.w * Math.pow(f, 0.95) - 2, xr = cx + T.w * Math.pow(f, 0.95) + 2;
        s += `<ellipse cx="${f1(xl)}" cy="${f1(y - 2)}" rx="${f1(rnd(4, 7))}" ry="2.4" fill="#eef6ff" transform="rotate(${f1(rnd(15, 30))} ${f1(xl)} ${f1(y)})"/>`;
        s += `<ellipse cx="${f1(xr)}" cy="${f1(y - 2)}" rx="${f1(rnd(4, 7))}" ry="2.4" fill="#eef6ff" transform="rotate(${f1(-rnd(15, 30))} ${f1(xr)} ${f1(y)})"/>`;
      }

      // Light strands and gold bead garland
      const y0 = T.t + h * rnd(0.42, 0.55);
      const y2 = Math.min(T.b - 8, y0 + h * 0.28);
      strands.push({ ti, p0: [cx - halfAt(T, y0) * 0.9, y0], p2: [cx + halfAt(T, y2) * 0.9, y2], sag: h * 0.16 });
      const g0 = T.t + h * 0.8, g2 = T.t + h * 0.5;
      strands.push({ ti, bead: true, p0: [cx + halfAt(T, g0) * 0.88, g0], p2: [cx - halfAt(T, g2) * 0.88, g2], sag: h * 0.14 });

      tierMarkup.push(s);
    });

    const q = (p0, p1, p2, t) => [
      (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
      (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
    ];
    const decor = tiers.map(() => '');
    // Is the point hidden behind the tier above?
    const covered = (ti, x, y, pad) => {
      const U = tiers[ti - 1];
      return !!U && y < U.b + 12 + pad && Math.abs(x - cx) < halfAt(U, Math.min(y, U.b)) + pad;
    };
    let lights = '';
    let li = 0;
    strands.forEach(st => {
      const p1 = [(st.p0[0] + st.p2[0]) / 2, Math.max(st.p0[1], st.p2[1]) + st.sag];
      const len = Math.hypot(st.p2[0] - st.p0[0], st.p2[1] - st.p0[1]) * 1.1;
      let s = '';
      if (st.bead) {
        const cnt = Math.round(len / 6);
        for (let i = 0; i <= cnt; i++) {
          const [x, y] = q(st.p0, p1, st.p2, i / cnt);
          s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="2" fill="#ffd76a"/><circle cx="${f1(x - 0.6)}" cy="${f1(y - 0.6)}" r=".7" fill="#fff8d8"/>`;
        }
      } else {
        s += `<path d="M${f1(st.p0[0])},${f1(st.p0[1])} Q${f1(p1[0])},${f1(p1[1])} ${f1(st.p2[0])},${f1(st.p2[1])}" stroke="#0a1f12" stroke-width="1" fill="none" opacity=".8"/>`;
        const cnt = Math.max(4, Math.round(len / 21));
        const dur = (1.4 + (st.ti % 3) * 0.45).toFixed(2);
        for (let i = 0; i <= cnt; i++) {
          const [x, y] = q(st.p0, p1, st.p2, i / cnt);
          const ci = li++ % LIGHTS.length;
          if (covered(st.ti, x, y + 3, 0)) continue;
          s += `<rect x="${f1(x - 1.6)}" y="${f1(y - 2.5)}" width="3.2" height="3.6" rx=".8" fill="#12301d"/>`;
          lights += `<g class="lt" style="--d:${(i * 0.13).toFixed(2)}s;--dur:${dur}s"><circle cx="${f1(x)}" cy="${f1(y + 3)}" r="13" fill="url(#tr-l${ci})"/><circle cx="${f1(x)}" cy="${f1(y + 3)}" r="3.4" fill="${LIGHTS[ci]}"/><circle cx="${f1(x - 1)}" cy="${f1(y + 2)}" r="1.1" fill="#fff" opacity=".9"/></g>`;
        }
      }
      decor[st.ti] += s;
    });

    // Ornaments: patterned baubles mixed with toys
    const TOYS = {
      cane: `<path d="M-3,14 V-6 a5.5,5.5 0 0 1 11,0 v2" stroke="#8d9bb0" stroke-width="5.6" fill="none" stroke-linecap="round" transform="translate(.8,.8)"/>
        <path d="M-3,14 V-6 a5.5,5.5 0 0 1 11,0 v2" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
        <path d="M-3,14 V-6 a5.5,5.5 0 0 1 11,0 v2" stroke="#e0202f" stroke-width="5" fill="none" stroke-dasharray="3.2 3.6"/>`,
      ginger: `<g fill="#b8702f" stroke="#7a4516" stroke-width=".7"><path d="M-4,-3 L-10,-1 a3,3 0 0 0 1,5.6 L-4.5,4 L-7,12 a3.1,3.1 0 0 0 5.6,2 L0,9 L1.4,14 a3.1,3.1 0 0 0 5.6,-2 L4.5,4 L9,4.6 a3,3 0 0 0 1,-5.6 L4,-3Z"/><circle cy="-7" r="5.6"/></g>
        <g fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round"><path d="M-2.4,-5.4 q2.4,2.2 4.8,0"/><path d="M-10,1.2 l1.6,2 M10,1.2 l-1.6,2 M-6,11 l3,1.4 M6,11 l-3,1.4"/></g>
        <circle cx="-2" cy="-8.4" r=".9" fill="#fff"/><circle cx="2" cy="-8.4" r=".9" fill="#fff"/><circle cy="0" r="1.1" fill="#e0202f"/><circle cy="4" r="1.1" fill="#3fc46a"/>`,
      bell: `<path d="M0,-10 c6,0 7,6 7.6,11 c.3,3 2,4 3,6 h-21.2 c1,-2 2.7,-3 3,-6 C-7,-4 -6,-10 0,-10Z" fill="url(#tr-gold)" stroke="#7a5206" stroke-width=".6"/>
        <path d="M-8,3 q8,3 16,0" stroke="#fff3b0" stroke-width="1.2" fill="none"/><circle cy="9" r="2.8" fill="#b57f12"/><path d="M-3.6,-5 q-1.6,3 -1.8,6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".8"/>`,
      bow: `<path d="M-1,1 L-7,14 L-3,12 L-1,15 L1,3 L4,15 L6,11 L10,13 L2,1Z" fill="#a3121f"/>
        <path d="M0,0 C-5,-9 -14,-8 -13,0 C-13,7 -5,6 0,0 C5,6 13,7 13,0 C14,-8 5,-9 0,0Z" fill="#dc2433" stroke="#7d0a15" stroke-width=".6"/>
        <path d="M-3,-1 C-6,-5 -10,-5 -10,-1 M3,-1 C6,-5 10,-5 10,-1" stroke="#ff8a90" stroke-width="1.2" fill="none"/><rect x="-3" y="-3" width="6" height="6.4" rx="2" fill="#f0404e"/>`,
      cone: `<path d="M0,-9 C8,-7 8,5 0,13 C-8,5 -8,-7 0,-9Z" fill="#6b4020"/>
        <path d="M-5,-5 q2.5,4 5,0 q2.5,4 5,0 M-6.3,-1 q3.1,4.4 6.3,0 q3.1,4.4 6.3,0 M-5.6,3.4 q2.8,4 5.6,0 q2.8,4 5.6,0 M-3.4,7.6 q1.7,3 3.4,0 q1.7,3 3.4,0" stroke="#c08a52" stroke-width="1.3" fill="none"/>
        <path d="M-5,-7 q5,-5 10,0" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    };
    const baubleArt = (r, style) => {
      // A band that follows the curvature of the ball
      const band = (dy, w, c, dash) => {
        const hw = Math.sqrt(r * r - dy * dy) * 0.94;
        return `<path d="M${f1(-hw)},${f1(dy)} Q0,${f1(dy + r * 0.4)} ${f1(hw)},${f1(dy)}" stroke="${c}" stroke-width="${w}" fill="none" ${dash ? `stroke-dasharray="${dash}"` : ''} opacity=".85"/>`;
      };
      if (style === 1) return band(-r * 0.3, 1.3, '#fff2c0') + band(0, 2.4, '#fff', '2 2.2') + band(r * 0.3, 1.3, '#fff2c0');
      if (style === 2) {
        let fl = '';
        for (let i = 0; i < 6; i++) fl += `<path d="M0,0 V${f1(-r * 0.62)} M0,${f1(-r * 0.36)} l${f1(r * 0.17)},${f1(-r * 0.17)} M0,${f1(-r * 0.36)} l${f1(-r * 0.17)},${f1(-r * 0.17)}" transform="rotate(${i * 60})"/>`;
        return `<g stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".9">${fl}</g>`;
      }
      if (style === 3) return band(-r * 0.15, 3.4, '#fff') + band(-r * 0.15, 1.4, '#e8b83a');
      return '';
    };
    const placed = [];
    const kinds = Object.keys(BAUBLES);
    const toyKinds = Object.keys(TOYS);
    let tries = 0, nb = 0, nt = 0;
    while (placed.length < 34 && tries++ < 4000) {
      const ti = Math.floor(Math.pow(R(), 0.7) * tiers.length);
      const T = tiers[ti];
      const y = T.t + (T.b - T.t) * rnd(0.35, 0.9);
      const half = halfAt(T, y) * 0.82;
      const x = cx + rnd(-half, half);
      const behindGifts = y > 478 && x > 100 && x < 305;
      if (behindGifts || covered(ti, x, y, 14) || placed.some(p => Math.hypot(p.x - x, p.y - y) < 29)) continue;
      const toy = placed.length % 5 > 2 ? toyKinds[nt++ % toyKinds.length] : null;
      placed.push({ x, y, ti, toy, r: rnd(8, 12), k: kinds[nb % kinds.length], style: toy ? 0 : nb++ % 4 });
    }
    for (const b of placed) {
      if (b.toy) {
        decor[b.ti] += `<g transform="translate(${f1(b.x)},${f1(b.y)}) rotate(${f1(rnd(-14, 14))})"><path d="M0,-16 V-8" stroke="#d9c27a" stroke-width=".8"/>${TOYS[b.toy]}</g>`;
        continue;
      }
      const r = b.r;
      decor[b.ti] += `<g transform="translate(${f1(b.x)},${f1(b.y)})">
        <circle cx="2" cy="4" r="${f1(r)}" fill="#010f07" opacity=".4"/>
        <path d="M0,${f1(-r - 9)} V${f1(-r)}" stroke="#d9c27a" stroke-width=".8"/>
        <circle cy="${f1(-r - 4)}" r="1.8" fill="none" stroke="#e6c35a" stroke-width=".9"/>
        <circle r="${f1(r)}" fill="url(#tr-b-${b.k})"/>
        ${baubleArt(r, b.style)}
        <path d="M${f1(r * 0.75)},${f1(r * 0.3)} A${f1(r * 0.82)},${f1(r * 0.82)} 0 0 1 ${f1(-r * 0.1)},${f1(r * 0.8)}" stroke="#bfe0ff" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".5"/>
        <rect x="-2.8" y="${f1(-r - 2.6)}" width="5.6" height="4.4" rx="1" fill="url(#tr-gold)"/>
        <ellipse cx="${f1(-r * 0.38)}" cy="${f1(-r * 0.42)}" rx="${f1(r * 0.28)}" ry="${f1(r * 0.17)}" fill="#fff" opacity=".85" transform="rotate(-35 ${f1(-r * 0.38)} ${f1(-r * 0.42)})"/>
      </g>`;
    }

    for (let i = tiers.length - 1; i >= 0; i--) body += `<g>${tierMarkup[i]}${decor[i]}</g>`;

    // Faceted star
    const sp = i => {
      const r = i % 2 ? 11.5 : 27, a = -Math.PI / 2 + (i * Math.PI) / 5;
      return `${f1(cx + r * Math.cos(a))},${f1(sy + r * Math.sin(a))}`;
    };
    const pts = Array.from({ length: 10 }, (_, i) => sp(i));
    body += `<path d="M${pts.join('L')}Z" fill="url(#tr-star)" stroke="#fff6d0" stroke-width="1.6" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => {
      body += `<path d="M${cx},${sy} L${p} L${pts[(i + 1) % 10]}Z" fill="${i % 2 ? '#fffbe0' : '#a86404'}" opacity="${i % 2 ? 0.5 : 0.38}"/>`;
    });
    body += `<circle cx="${cx}" cy="${sy}" r="3" fill="#fff" opacity=".9"/>`;

    // Snow mound and gifts
    body += `<ellipse cx="${cx}" cy="566" rx="200" ry="24" fill="url(#tr-mound)"/>`;
    const BASE = 574;
    // Box in oblique projection: front, right side and top faces
    const gift = ({ x, w, h, c, side, top, rib, ribDark, pat, base = BASE, cross, tag }) => {
      const y = base - h, dx = w * 0.2, dy = w * 0.13, m = x + w / 2, lid = Math.min(11, h * 0.26);
      const bx = m + dx / 2, by = y - dy / 2 - 1; // bow sits in the middle of the lid
      const k = Math.min(1.15, w / 50);
      const loop = sgn => `<g transform="scale(${sgn},1)">
          <path d="M0,0 C5,-15 21,-17 20,-6 C19,2 7,3 0,0Z" fill="${rib}" stroke="${ribDark}" stroke-width=".7"/>
          <path d="M4,-2 C8,-10 16,-11 16,-6 C15,-2 9,-1 4,-2Z" fill="${ribDark}"/>
          <path d="M3,-5 C7,-12 14,-14 17,-11" stroke="#fff" stroke-width="1" fill="none" opacity=".6" stroke-linecap="round"/>
          <path d="M1,0 C6,3 9,7 11,13 L7,11.5 L4,14 C4,8 2,4 -1,1Z" fill="${rib}" stroke="${ribDark}" stroke-width=".5"/>
        </g>`;
      return `<g>
        <ellipse cx="${f1(m + dx / 2)}" cy="${base}" rx="${f1(w * 0.75)}" ry="7" fill="url(#tr-contact)"/>
        <path d="M${x + w},${y} l${f1(dx)},${f1(-dy)} V${f1(base - dy)} L${x + w},${base}Z" fill="${side}"/>
        <path d="M${f1(x + w + dx * 0.38)},${f1(y - dy * 0.38)} l${f1(dx * 0.24)},${f1(-dy * 0.24)} V${f1(base - dy * 0.62)} l${f1(-dx * 0.24)},${f1(dy * 0.24)}Z" fill="${ribDark}"/>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#tr-p-${pat})"/>
        ${cross ? `<rect x="${x}" y="${f1(y + h * 0.56)}" width="${w}" height="7" fill="${rib}"/>` : ''}
        <rect x="${m - 4}" y="${y}" width="8" height="${h}" fill="${rib}"/>
        <path d="M${m - 2.6},${y} V${base} M${m + 2.6},${y} V${base}" stroke="${ribDark}" stroke-width=".6" opacity=".7"/>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#tr-gloss)"/>
        <rect x="${x}" y="${f1(y + lid)}" width="${w}" height="3" fill="#000" opacity=".25"/>
        <path d="M${x + w + 2},${y - 1} l${f1(dx)},${f1(-dy)} v${f1(lid)} l${f1(-dx)},${f1(dy)}Z" fill="${side}"/>
        <rect x="${x - 2}" y="${y - 1}" width="${w + 4}" height="${f1(lid)}" rx="1" fill="${c}"/>
        <rect x="${m - 4}" y="${y - 1}" width="8" height="${f1(lid)}" fill="${rib}"/>
        <rect x="${x - 2}" y="${y - 1}" width="${w + 4}" height="${f1(lid)}" rx="1" fill="url(#tr-gloss)"/>
        <path d="M${x - 2},${y - 1} l${f1(dx)},${f1(-dy)} h${w + 4} l${f1(-dx)},${f1(dy)}Z" fill="${top}"/>
        <path d="M${m - 4},${y - 1} l${f1(dx)},${f1(-dy)} h8 l${f1(-dx)},${f1(dy)}Z" fill="${rib}"/>
        <path d="M${x - 1},${y - 1} h${w + 2}" stroke="#fff" stroke-width=".9" opacity=".6"/>
        <path d="M${x - 3},${y - 1} l${f1(dx)},${f1(-dy - 1)} h${f1(w * 0.3)} q-3,3 -7,${f1(dy * 0.7)} q-4,1 -5,4 q-3,3 -6,-1 q-4,4 -${f1(w * 0.12)},0Z" fill="#f4f9ff"/>
        <g transform="translate(${f1(bx)},${f1(by)}) scale(${f1(k)})">${loop(-1)}${loop(1)}<ellipse cy="-1" rx="4" ry="3.6" fill="${rib}" stroke="${ribDark}" stroke-width=".7"/></g>
        ${tag ? `<g transform="translate(${m + 6},${f1(y + lid + 3)}) rotate(16)"><path d="M0,0 L4,-3 H15 V6 H4Z" fill="#fff4dc" stroke="#b8955a" stroke-width=".6"/><circle cx="4" cy="1.4" r="1" fill="#8a6a3a"/><path d="M7,0 h6 M7,2.8 h4.5" stroke="#b03040" stroke-width=".8"/></g>` : ''}
      </g>`;
    };
    const teddy = (x, base) => `<g transform="translate(${x},${base})">
        <ellipse cy="0" rx="28" ry="6" fill="url(#tr-contact)"/>
        <g fill="url(#tr-fur)" stroke="#5a3315" stroke-width=".6">
          <circle cx="-10" cy="-45" r="5.4"/><circle cx="10" cy="-45" r="5.4"/>
          <ellipse cy="-14" rx="14" ry="15"/>
          <ellipse cx="-14" cy="-17" rx="4.6" ry="9.5" transform="rotate(28 -14 -17)"/><ellipse cx="14" cy="-17" rx="4.6" ry="9.5" transform="rotate(-28 14 -17)"/>
          <circle cy="-36" r="13"/>
          <ellipse cx="-12" cy="-4" rx="7" ry="6.4"/><ellipse cx="12" cy="-4" rx="7" ry="6.4"/>
        </g>
        <g fill="#efcf9f"><circle cx="-10" cy="-45" r="2.7"/><circle cx="10" cy="-45" r="2.7"/><ellipse cy="-12" rx="8" ry="9"/><ellipse cy="-32" rx="6.4" ry="5"/><circle cx="-12.5" cy="-3.6" r="3.6"/><circle cx="12.5" cy="-3.6" r="3.6"/></g>
        <circle cx="-5" cy="-38.5" r="1.7" fill="#1c0f06"/><circle cx="5" cy="-38.5" r="1.7" fill="#1c0f06"/>
        <circle cx="-5.5" cy="-39.1" r=".6" fill="#fff"/><circle cx="4.5" cy="-39.1" r=".6" fill="#fff"/>
        <ellipse cy="-34" rx="2.4" ry="1.7" fill="#2a1508"/><path d="M0,-32.4 v1.6 m-3,-.4 q3,3 6,0" stroke="#2a1508" stroke-width=".9" fill="none" stroke-linecap="round"/>
        <path d="M-11,-25.5 q11,6 22,0 v4 q-11,6 -22,0Z" fill="#d32231"/><path d="M4,-22 l7,-1 1,14 -6,1Z" fill="#b51825"/><path d="M5,-12 l6.6,-1" stroke="#fff" stroke-width="1.4"/>
      </g>`;
    const ball = (x, y, r, k) => `<g transform="translate(${x},${y})"><ellipse cx="2" cy="${r}" rx="${r * 1.3}" ry="3" fill="url(#tr-contact)"/><circle r="${r}" fill="url(#tr-b-${k})"/>${baubleArt(r, 3)}<ellipse cx="${f1(-r * 0.38)}" cy="${f1(-r * 0.42)}" rx="${f1(r * 0.28)}" ry="${f1(r * 0.17)}" fill="#fff" opacity=".85"/></g>`;

    const RED = { c: '#c81e2c', side: '#7d0d18', top: '#e8505a', rib: '#ffd34d', ribDark: '#b07a10' };
    const BLUE = { c: '#1f5fc4', side: '#0f3478', top: '#5a93ea', rib: '#f0f4fc', ribDark: '#8fa3c4' };
    const GREEN = { c: '#1d8a4a', side: '#0c4a26', top: '#4fbd7a', rib: '#ff4d5a', ribDark: '#9c1622' };
    const PURPLE = { c: '#7a35b8', side: '#431a6b', top: '#a86ae0', rib: '#ffd98a', ribDark: '#a87a24' };
    const CREAM = { c: '#e9dcc3', side: '#a3906c', top: '#fbf4e4', rib: '#d32231', ribDark: '#7d0d18' };
    body += gift({ ...PURPLE, x: 110, w: 46, h: 62, pat: 'stars', base: 568 });
    body += gift({ ...CREAM, x: 236, w: 50, h: 58, pat: 'plaid', base: 568, cross: true });
    body += gift({ ...RED, x: 64, w: 60, h: 40, pat: 'flakes', tag: true });
    body += gift({ ...BLUE, x: 268, w: 56, h: 36, pat: 'stripes', tag: true });
    body += gift({ ...GREEN, x: 166, w: 38, h: 26, pat: 'dots', base: 576 });
    body += teddy(234, 577);
    body += `<g transform="translate(150,556) rotate(-14) scale(1.35)">${TOYS.cane}</g>`;
    body += ball(143, 573, 7, 'gold') + ball(337, 573, 8, 'red') + ball(50, 574, 6, 'silver');

    // Uneven drift in front, partly burying the boxes
    let drift = 'M30,580';
    for (let x = 30; x < 370; x += 20) drift += ` q10,${f1(-rnd(5, 11))} 20,0`;
    body += `<path d="${drift} Q200,604 30,580Z" fill="#fff"/>`;
    let spark = '';
    for (let i = 0; i < 14; i++) spark += `<circle cx="${f1(rnd(40, 360))}" cy="${f1(rnd(578, 587))}" r="${f1(rnd(0.5, 1.1))}" fill="#c3d8f5"/>`;
    body += spark;

    // Animated parts are kept apart so the heavy static layer is not repainted every frame
    const layer = html => `<svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${html}</svg>`;
    container.innerHTML = layer(back) + layer(`<defs>${defs}</defs>${body}`) + layer(lights);
  };

  /* ======================= Snowy landscape (SVG) ======================= */
  NY.buildLandscape = function (container) {
    const R = NY.mulberry32(7);
    const rnd = (a, b) => a + (b - a) * R();
    const W = 1600, H = 420;
    const wave = (base, comps) => {
      const ph = comps.map(() => rnd(0, 6.28));
      return x => base + comps.reduce((s, [a, f], i) => s + a * Math.sin(x * f + ph[i]), 0);
    };
    const hillPath = fy => {
      let d = `M0,${H} L0,${f1(fy(0))}`;
      for (let x = 20; x <= W; x += 20) d += ` L${x},${f1(fy(x))}`;
      return d + ` L${W},${H} Z`;
    };
    const pine = (x, y, h, fill, snow) => {
      const w = h * 0.42;
      let d = '';
      let s = '';
      for (let i = 0; i < 3; i++) {
        const top = y - h + i * h * 0.26;
        const bot = y - h * 0.12 - (2 - i) * h * 0.2;
        const ww = w * (0.55 + i * 0.25);
        d += `M${f1(x)},${f1(top)} L${f1(x - ww)},${f1(bot)} L${f1(x + ww)},${f1(bot)} Z `;
        if (snow) s += `M${f1(x - ww * 0.85)},${f1(bot - 1)} L${f1(x + ww * 0.85)},${f1(bot - 1)} `;
      }
      let out = `<rect x="${f1(x - h * 0.03)}" y="${f1(y - h * 0.14)}" width="${f1(h * 0.06)}" height="${f1(h * 0.16)}" fill="${fill}"/><path d="${d}" fill="${fill}"/>`;
      if (snow) out += `<path d="${s}" stroke="${snow}" stroke-width="${f1(Math.max(1.2, h * 0.04))}" stroke-linecap="round" opacity=".85"/><path d="M${f1(x)},${f1(y - h)} l-${f1(w * 0.18)},${f1(h * 0.1)} l${f1(w * 0.36)},0 z" fill="${snow}" opacity=".85"/>`;
      return out;
    };
    const house = (x, y, s) => {
      const w = 46 * s, h = 30 * s;
      return `<g>
        <rect x="${f1(x)}" y="${f1(y - h)}" width="${f1(w)}" height="${f1(h)}" fill="#15203f"/>
        <path d="M${f1(x - 6 * s)},${f1(y - h)} L${f1(x + w / 2)},${f1(y - h - 22 * s)} L${f1(x + w + 6 * s)},${f1(y - h)} Z" fill="#dfe9fb"/>
        <rect x="${f1(x + w * 0.68)}" y="${f1(y - h - 20 * s)}" width="${f1(6 * s)}" height="${f1(12 * s)}" fill="#15203f"/>
        <rect class="win" style="--d:${rnd(0, 3).toFixed(1)}s" x="${f1(x + w * 0.14)}" y="${f1(y - h * 0.72)}" width="${f1(w * 0.22)}" height="${f1(h * 0.36)}" fill="#ffcf6b"/>
        <rect class="win" style="--d:${rnd(0, 3).toFixed(1)}s" x="${f1(x + w * 0.62)}" y="${f1(y - h * 0.72)}" width="${f1(w * 0.22)}" height="${f1(h * 0.36)}" fill="#ffb84d"/>
        <circle cx="${f1(x + w * 0.5)}" cy="${f1(y - h * 0.5)}" r="${f1(w * 0.8)}" fill="url(#ls-warm)"/>
      </g>`;
    };

    const far = wave(212, [[22, 0.004], [10, 0.011], [4, 0.03]]);
    const mid = wave(286, [[18, 0.0032], [8, 0.009], [3, 0.025]]);
    const near = x => 352 + 10 * Math.sin(x * 0.0021 + 1.3) + 4 * Math.sin(x * 0.007);

    let s = `<defs>
      <linearGradient id="ls-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3d74"/><stop offset="1" stop-color="#101b3e"/></linearGradient>
      <linearGradient id="ls-mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8aa4d6"/><stop offset=".5" stop-color="#5a75ab"/><stop offset="1" stop-color="#34497c"/></linearGradient>
      <linearGradient id="ls-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6faff"/><stop offset=".35" stop-color="#d3e1f6"/><stop offset="1" stop-color="#a9bfe4"/></linearGradient>
      <radialGradient id="ls-warm"><stop offset="0" stop-color="#ffc060" stop-opacity=".35"/><stop offset="1" stop-color="#ffc060" stop-opacity="0"/></radialGradient>
      <linearGradient id="ls-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a64b0" stop-opacity="0"/><stop offset="1" stop-color="#4a64b0" stop-opacity=".25"/></linearGradient>
    </defs>`;
    s += `<rect x="0" y="120" width="${W}" height="120" fill="url(#ls-haze)"/>`;
    s += `<path d="${hillPath(far)}" fill="url(#ls-far)"/>`;
    for (let i = 0; i < 90; i++) {
      const x = rnd(0, W);
      s += pine(x, far(x) + 4, rnd(18, 42), '#0b1532', null);
    }
    s += house(250, far(270) + 6, 0.9) + house(1180, far(1200) + 6, 0.8) + house(1430, far(1450) + 6, 1);
    s += `<path d="${hillPath(mid)}" fill="url(#ls-mid)"/>`;
    for (let i = 0; i < 26; i++) {
      let x = rnd(0, W);
      if (x > 600 && x < 1000) x = R() < 0.5 ? rnd(0, 600) : rnd(1000, W);
      s += pine(x, mid(x) + 6, rnd(40, 92), '#0c1d3b', '#dbe8fb');
    }
    s += `<path d="${hillPath(near)}" fill="url(#ls-near)"/>`;
    for (let i = 0; i < 14; i++) {
      let x = rnd(0, W);
      if (x > 520 && x < 1080) continue;
      s += pine(x, near(x) + 18, rnd(90, 150), '#0a1a33', '#eef5ff');
    }
    for (let i = 0; i < 70; i++) {
      const x = rnd(0, W);
      const y = rnd(near(x) + 6, H - 4);
      s += `<circle class="spk" style="--d:${rnd(0, 3).toFixed(2)}s;--dur:${rnd(1.5, 3.5).toFixed(2)}s" cx="${f1(x)}" cy="${f1(y)}" r="${f1(rnd(0.8, 1.8))}" fill="#ffffff"/>`;
    }
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`;
  };
})();
