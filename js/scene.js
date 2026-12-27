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
      </radialGradient>`;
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
    body += `<g class="star-rays">${rays}</g><circle class="star-glow" cx="${cx}" cy="${sy}" r="70" fill="url(#tr-star-glow)"/>`;

    // Trunk
    body += `<rect x="${cx - 16}" y="505" width="32" height="62" rx="4" fill="url(#tr-trunk)"/>`;

    // Tiers, bottom first so the upper ones overlap
    const tierMarkup = [];
    const strands = [];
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

      let s = `<path d="${d}" fill="url(#tr-needle)"/><path d="${d}" fill="url(#tr-shade)"/><path d="${d}" fill="url(#tr-moon)"/>`;

      // Needle texture
      let needles = '';
      for (let i = 0; i < 26 + ti * 16; i++) {
        const f = Math.pow(rnd(0.08, 1), 0.7);
        const y = T.t + h * f;
        const half = T.w * f * 0.92;
        const x = cx + rnd(-half, half);
        const dir = x < cx ? -1 : 1;
        needles += `M${f1(x)},${f1(y)} l${f1(dir * rnd(4, 10))},${f1(rnd(3, 8))} `;
      }
      s += `<path d="${needles}" stroke="#3fa55f" stroke-width="1.3" stroke-linecap="round" opacity=".45" fill="none"/>`;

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
          s += `<g class="lt" style="--d:${(i * 0.13).toFixed(2)}s;--dur:${dur}s"><circle cx="${f1(x)}" cy="${f1(y + 3)}" r="13" fill="url(#tr-l${ci})"/><circle cx="${f1(x)}" cy="${f1(y + 3)}" r="3.4" fill="${LIGHTS[ci]}"/><circle cx="${f1(x - 1)}" cy="${f1(y + 2)}" r="1.1" fill="#fff" opacity=".9"/></g>`;
        }
      }
      decor[st.ti] += s;
    });

    // Baubles
    const placed = [];
    const kinds = Object.keys(BAUBLES);
    let tries = 0;
    while (placed.length < 17 && tries++ < 600) {
      const ti = 1 + Math.floor(R() * (tiers.length - 1));
      const T = tiers[ti];
      const y = T.t + (T.b - T.t) * rnd(0.35, 0.95);
      const half = halfAt(T, y) * 0.8;
      const x = cx + rnd(-half, half);
      if (placed.some(p => Math.hypot(p.x - x, p.y - y) < 34)) continue;
      const r = rnd(8, 12.5);
      placed.push({ x, y, r, ti, k: kinds[placed.length % kinds.length] });
    }
    for (const b of placed) {
      decor[b.ti] += `<g>
        <line x1="${f1(b.x)}" y1="${f1(b.y - b.r - 9)}" x2="${f1(b.x)}" y2="${f1(b.y - b.r)}" stroke="#d9c27a" stroke-width=".8"/>
        <rect x="${f1(b.x - 2.6)}" y="${f1(b.y - b.r - 3.5)}" width="5.2" height="4.5" rx="1" fill="#e6c35a"/>
        <circle cx="${f1(b.x)}" cy="${f1(b.y)}" r="${f1(b.r)}" fill="url(#tr-b-${b.k})"/>
        <ellipse cx="${f1(b.x - b.r * 0.35)}" cy="${f1(b.y - b.r * 0.38)}" rx="${f1(b.r * 0.28)}" ry="${f1(b.r * 0.17)}" fill="#fff" opacity=".75" transform="rotate(-30 ${f1(b.x)} ${f1(b.y)})"/>
      </g>`;
    }

    for (let i = tiers.length - 1; i >= 0; i--) body += `<g>${tierMarkup[i]}${decor[i]}</g>`;

    // Star
    let star = '';
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 26;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      star += `${i ? 'L' : 'M'}${f1(cx + r * Math.cos(a))},${f1(sy + r * Math.sin(a))}`;
    }
    body += `<path d="${star}Z" fill="url(#tr-star)" stroke="#fff6d0" stroke-width="1.5" stroke-linejoin="round"/>`;
    body += `<circle cx="${cx - 5}" cy="${sy - 6}" r="3" fill="#fff" opacity=".85"/>`;

    // Snow mound and gifts
    body += `<ellipse cx="${cx}" cy="566" rx="200" ry="24" fill="url(#tr-mound)"/>`;
    const gift = (x, y, w, hgt, c1, c2, rib) => `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="3" fill="${c1}"/>
        <rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="3" fill="url(#tr-shade)"/>
        <rect x="${x - 3}" y="${y - 7}" width="${w + 6}" height="10" rx="2" fill="${c2}"/>
        <rect x="${x + w / 2 - 4}" y="${y - 7}" width="8" height="${hgt + 7}" fill="${rib}"/>
        <path d="M${x + w / 2},${y - 7} c-14,-14 -22,-2 -12,4 z M${x + w / 2},${y - 7} c14,-14 22,-2 12,4 z" fill="${rib}"/>
        <rect x="${x - 3}" y="${y - 9}" width="${w + 6}" height="3" rx="1.5" fill="#fff" opacity=".9"/>
      </g>`;
    body += gift(108, 520, 62, 48, '#c81e2c', '#e02a38', '#ffd34d');
    body += gift(238, 530, 56, 38, '#1f5fc4', '#2a72e0', '#e8eef8');
    body += gift(170, 545, 40, 26, '#1d8a4a', '#24a85a', '#ff4d5a');
    body += `<ellipse cx="${cx}" cy="575" rx="160" ry="8" fill="#ffffff" opacity=".85"/>`;

    container.innerHTML = `<svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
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
