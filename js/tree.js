(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const TAU = Math.PI * 2;
  const clamp = NY.clamp;

  /* ======================= Shared rendering helpers ======================= */
  // Linear light -> filmic-ish curve -> sRGB byte
  const tone = v => Math.round(255 * Math.pow(1 - Math.exp(-Math.max(0, v)), 1 / 2.2));
  const css = (r, g, b, a) => `rgba(${tone(r)},${tone(g)},${tone(b)},${a == null ? 1 : a})`;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  NY.makeNoise = function (seed) {
    const R = NY.mulberry32(seed);
    const tab = new Float32Array(65536);
    for (let i = 0; i < tab.length; i++) tab[i] = R();
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const at = (i, j) => tab[((j & 255) << 8) | (i & 255)];
      const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    const fbm = (x, y, oct) => {
      let s = 0, amp = 0.5, n = 0;
      for (let i = 0; i < oct; i++) {
        s += noise(x, y) * amp;
        n += amp;
        amp *= 0.5;
        x = x * 2.03 + 17.1;
        y = y * 2.03 + 9.7;
      }
      return s / n;
    };
    return { noise, fbm };
  };
  NY.tone = tone;
  NY.css = css;
  NY.smooth = smooth;

  /* ======================= 3D conifer ======================= */
  // Model space: X right, Y up from the ground, Z towards the viewer; units match a 400x600 box.
  // The camera looks slightly down, so nearer points land lower on the screen.
  const TOP = 512, LOW = 66, GROUND = 556, TILT = 0.2;
  const px = p => 200 + p[0];
  const py = p => GROUND - p[1] + p[2] * TILT;

  function coneRadius(Y, width) {
    return width * Math.pow(clamp((TOP - Y) / (TOP - LOW), 0, 1), 0.86) + 3;
  }

  /**
   * Paints a conifer needle by needle, far twigs first.
   * o: { seed, scale, width, branches, needles, needleW, snow, bulbs, extras }
   * extras are { z, draw(ctx) } items (ornaments) merged into the depth order.
   */
  NY.paintConifer = function (ctx, o) {
    const R = NY.mulberry32(o.seed);
    const rnd = (a, b) => a + (b - a) * R();
    const bulbs = o.bulbs || [];
    const items = (o.extras || []).slice();

    // Light arriving at a point: night ambient, moon from the right, nearby bulbs
    const light = (p, up) => {
      const r = Math.hypot(p[0], p[2]);
      const ao = 0.1 + 0.9 * Math.pow(clamp(r / coneRadius(p[1], o.width), 0, 1), 2.2);
      const moon = Math.max(0, 0.35 + 0.65 * (p[0] / (r + 1))) * ao;
      let lr = 0, lg = 0, lb = 0;
      for (const b of bulbs) {
        const dx = p[0] - b[0], dy = p[1] - b[1], dz = p[2] - b[2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 1600) continue;
        const k = 1 / (16 + d2), c = NY.LAMPS[b[3]].lin;
        lr += k * c[0]; lg += k * c[1]; lb += k * c[2];
      }
      const gain = (o.gain || 75) / (1 + 7 * Math.max(lr, lg, lb)); // soft limit next to a bulb
      const amb = (0.55 + 0.45 * up) * ao;
      return [
        amb * 0.5 + moon * 0.6 + lr * gain,
        amb * 0.6 + moon * 0.72 + lg * gain,
        amb * 1.7 + moon * 1.9 + lb * gain,
      ];
    };

    const twig = (a, dir, len, snowAmt) => {
      const mid = [a[0] + dir[0] * len * 0.5, a[1] + dir[1] * len * 0.5, a[2] + dir[2] * len * 0.5];
      items.push({ z: mid[2] + mid[1] * 0.04, a, dir, len, mid, snow: snowAmt });
    };

    const total = o.branches;
    for (let i = 0; i < total; i++) {
      const t = (i + 0.5) / total;
      const Y0 = TOP - 8 - (TOP - LOW - 8) * Math.pow(t, 0.62) + rnd(-5, 5);
      const phi = i * 2.39996 + rnd(-0.25, 0.25);
      const L = coneRadius(Y0, o.width) * rnd(0.8, 1.1);
      const low = 1 - (Y0 - LOW) / (TOP - LOW);
      const cx = Math.cos(phi), cz = Math.sin(phi);
      if (cz < -0.55 && R() < 0.6) continue; // hidden behind the tree
      const rise = 0.75 - low * 0.75 + rnd(-0.08, 0.08);
      const sag = 0.5 + low * 0.2;
      const at = s => [cx * L * s, Y0 + L * (rise * s - sag * s * s + 0.24 * s * s * s), cz * L * s];
      const snowB = clamp(rnd(-0.35, 1.25), 0, 1) * o.snow;
      const step = Math.max(0.045, 5.2 / L);
      for (let s = 0.22; s < 1; s += step) {
        const p = at(s), q = at(s + 0.03);
        const dl = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        const f = [(q[0] - p[0]) / dl, (q[1] - p[1]) / dl, (q[2] - p[2]) / dl];
        twig(p, f, L * step * 1.5 + 2, snowB);
        for (const side of [-1, 1]) {
          const tl = Math.min(32, L * 0.42) * Math.pow(1 - s, 0.7) * rnd(0.75, 1.2) + 5;
          const k = side * rnd(0.8, 1.15);
          let d = [f[0] - cz * k, f[1] - rnd(0.02, 0.32), f[2] + cx * k];
          const n = Math.hypot(d[0], d[1], d[2]);
          d = [d[0] / n, d[1] / n, d[2] / n];
          twig(p, d, tl, snowB);
        }
      }
      twig(at(0.97), [cx * 0.92, 0.2, cz * 0.92], 8, snowB);
    }
    for (let y = TOP - 30; y < TOP - 2; y += 5) twig([0, y, 0], [rnd(-0.1, 0.1), 0.99, 0.05], 10, 0.3 * o.snow);

    // Trunk and a dark core so the sky never shows through the middle
    const g = ctx.createLinearGradient(188, 0, 212, 0);
    g.addColorStop(0, '#0b0806');
    g.addColorStop(0.6, '#2a2019');
    g.addColorStop(1, '#17110d');
    ctx.fillStyle = g;
    ctx.fillRect(190, 470, 20, 90);
    ctx.fillStyle = '#050b0a';
    ctx.beginPath();
    ctx.moveTo(200, 66);
    for (const sd of [1, -1]) {
      for (let k = 0; k <= 30; k++) {
        const y = sd > 0 ? TOP - 20 - (k / 30) * (TOP - LOW - 30) : LOW + 10 + (k / 30) * (TOP - LOW - 30);
        ctx.lineTo(200 + sd * coneRadius(y, o.width) * rnd(0.5, 0.74), GROUND - y + 6);
      }
    }
    ctx.fill();

    items.sort((a, b) => a.z - b.z);
    ctx.lineCap = 'round';
    const nl0 = o.needleLen || 5.2;
    for (const it of items) {
      if (it.draw) { it.draw(ctx); continue; }
      const { a, dir: T, len, mid } = it;
      const lum = light(mid, 0.5);
      // Basis around the twig
      const ul = Math.hypot(T[0], T[2]) || 1;
      const U = [-T[2] / ul, 0, T[0] / ul];
      const V = [U[1] * T[2] - U[2] * T[1], U[2] * T[0] - U[0] * T[2], U[0] * T[1] - U[1] * T[0]];
      if (V[1] < 0) { V[0] = -V[0]; V[1] = -V[1]; V[2] = -V[2]; }

      const x0 = px(a), y0 = py(a);
      const dx = T[0] * len, dy = -T[1] * len + T[2] * len * TILT;
      ctx.strokeStyle = css(lum[0] * 0.05, lum[1] * 0.034, lum[2] * 0.02);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + dx, y0 + dy);
      ctx.stroke();

      const n = Math.round(len * o.needles);
      const paths = [new Path2D(), new Path2D(), new Path2D()];
      for (let i = 0; i < n; i++) {
        const s = (i + R()) / n;
        const w = R() * TAU, cw = Math.cos(w), sw = Math.sin(w);
        const nl = nl0 * (1 - 0.35 * s) * (0.75 + 0.5 * R());
        const f = 0.62 + 0.3 * s, q = 0.72 - 0.3 * s;
        const ex = (T[0] * f + (U[0] * cw + V[0] * sw) * q) * nl;
        const ey = (T[1] * f + (U[1] * cw + V[1] * sw) * q) * nl;
        const ez = (T[2] * f + (U[2] * cw + V[2] * sw) * q) * nl;
        const X = x0 + dx * s, Yy = y0 + dy * s;
        const pth = paths[sw < -0.15 ? 0 : sw < 0.6 ? 1 : 2];
        pth.moveTo(X, Yy);
        pth.lineTo(X + ex, Yy - ey + ez * TILT);
      }
      const hue = 0.85 + 0.3 * ((it.z * 7.3) % 1 + 1) % 1;
      ctx.lineWidth = o.needleW;
      for (let k = 0; k < 3; k++) {
        const m = [0.32, 0.85, 1.6][k];
        ctx.strokeStyle = css(lum[0] * 0.05 * m * hue, lum[1] * 0.13 * m, lum[2] * 0.045 * m);
        ctx.stroke(paths[k]);
      }

      // Snow resting on the upper side of the twig
      const r = Math.hypot(mid[0], mid[2]) / coneRadius(mid[1], o.width);
      const amt = it.snow * smooth(0.35, 0.8, r);
      if (amt > 0.12) {
        const cnt = Math.round(len * amt * (o.snowDabs || 1.1));
        const lo = new Path2D(), hi = new Path2D();
        for (let i = 0; i < cnt; i++) {
          const s = R(), j = rnd(-1.7, 1.7);
          const rr = rnd(0.45, 1.5) * (0.55 + 0.75 * amt);
          const X = x0 + dx * s + U[0] * j, Yy = y0 + dy * s - rnd(0.6, 2) + U[2] * j * TILT;
          lo.moveTo(X + rr, Yy + 0.7);
          lo.arc(X, Yy + 0.7, rr, 0, TAU);
          hi.moveTo(X + rr * 0.85, Yy - 0.15);
          hi.arc(X + 0.15, Yy - 0.15, rr * 0.8, 0, TAU);
        }
        ctx.fillStyle = css(lum[0] * 0.14, lum[1] * 0.16, lum[2] * 0.2, 0.85);
        ctx.fill(lo);
        ctx.fillStyle = css(lum[0] * 0.42, lum[1] * 0.46, lum[2] * 0.5, 0.92);
        ctx.fill(hi);
      }
    }
  };

  // Helix of bulbs around a conifer: [x, y, z, colour index]
  NY.windBulbs = function (R, width, gap, pitch, color) {
    const bulbs = [];
    let a = R() * TAU;
    const end = LOW - width * 0.36; // the lowest branches droop this far below their roots
    for (let Y = TOP - 26; Y > end;) {
      const r = coneRadius(Y, width), q = r * (0.86 + 0.16 * R());
      bulbs.push([Math.cos(a) * q, Y + r * 0.02 + R() * 12 - 6, Math.sin(a) * q, color(bulbs.length)]);
      const da = gap / (r + 6);
      a += da * (0.75 + 0.5 * R());
      Y -= da * pitch;
    }
    return bulbs;
  };
  // The bulbs facing the viewer, in the coordinates of the 400x600 painting
  NY.visibleBulbs = (bulbs, width) => bulbs
    .filter(b => b[2] > -coneRadius(b[1], width) * 0.12)
    .map(b => ({ x: px(b), y: py(b), z: b[2], c: b[3] }));

  /* ======================= Glass ornaments ======================= */
  // Every ball is shaded per pixel against a tiny procedural environment
  const FINISH = [
    { c: [0.62, 0.025, 0.03], gloss: 1 },
    { c: [0.85, 0.5, 0.13], gloss: 0.9 },
    { c: [0.72, 0.74, 0.78], gloss: 1 },
    { c: [0.5, 0.02, 0.035], gloss: 0.18 },
    { c: [0.86, 0.6, 0.3], gloss: 0.22 },
    { c: [0.03, 0.17, 0.55], gloss: 1 },
    { c: [0.02, 0.34, 0.12], gloss: 1 },
    { c: [0.5, 0.05, 0.42], gloss: 0.9 },
  ];
  function renderBall(rPx, fin, R) {
    const s = Math.ceil(rPx * 2 + 4);
    const c = NY.canvas(s, s), g = c.getContext('2d');
    const im = g.createImageData(s, s);
    const spots = [];
    for (let i = 0; i < 20; i++) {
      const a = R() * TAU, y = R() * 1.6 - 0.7, h = Math.sqrt(Math.max(0, 1 - y * y));
      spots.push([Math.cos(a) * h, y, Math.sin(a) * h * 0.9 + 0.1, NY.LAMPS[i % 2 ? 0 : (i >> 1) % 6].lin]);
    }
    const tight = fin.gloss > 0.5 ? 420 : 14;
    for (let j = 0; j < s; j++) {
      for (let i = 0; i < s; i++) {
        const nx = (i + 0.5 - s / 2) / rPx, ny = -(j + 0.5 - s / 2) / rPx;
        const q = nx * nx + ny * ny;
        const edge = clamp((1 - Math.sqrt(q)) * rPx + 0.5, 0, 1);
        if (!edge) continue;
        const nz = Math.sqrt(Math.max(0, 1 - q));
        const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
        // Sky above, moonlit snow below, dark needles behind
        const snow = smooth(0.05, -0.35, ry), sky = smooth(-0.1, 0.9, ry);
        const front = smooth(-0.55, 0.25, rz);
        let er = (0.035 + 0.16 * snow + 0.02 * sky) * front + 0.012;
        let eg = (0.05 + 0.2 * snow + 0.035 * sky) * front + 0.016;
        let eb = (0.1 + 0.34 * snow + 0.1 * sky) * front + 0.014;
        for (const p of spots) {
          const d = rx * p[0] + ry * p[1] + rz * p[2];
          if (d < 0.6) continue;
          const v = Math.pow(d, tight) * (fin.gloss > 0.5 ? 3.2 : 0.32);
          er += v * p[3][0]; eg += v * p[3][1]; eb += v * p[3][2];
        }
        const md = Math.max(0, rx * 0.62 + ry * 0.55 + rz * 0.56);
        const moon = Math.pow(md, tight) * (fin.gloss > 0.5 ? 5 : 0.35);
        const fr = Math.pow(1 - nz, 4) * fin.gloss;
        const dif = 0.3 + 0.4 * Math.max(0, nx * 0.5 + ny * 0.6 + nz * 0.6);
        const k = 1.5 + fin.gloss;
        const o = (j * s + i) * 4;
        im.data[o] = tone(fin.c[0] * (dif + er * k) + fr * er * 1.6 + moon * 0.8);
        im.data[o + 1] = tone(fin.c[1] * (dif + eg * k) + fr * eg * 1.6 + moon * 0.9);
        im.data[o + 2] = tone(fin.c[2] * (dif + eb * k) + fr * eb * 1.6 + moon);
        im.data[o + 3] = 255 * edge;
      }
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  /* ======================= Wrapped gifts ======================= */
  function drawGift(ctx, b, R) {
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    const P = (u, h, v) => {
      const X = (u - 0.5) * b.w, Z = (v - 0.5) * b.d;
      const p = [b.x + X * c - Z * s, h * b.h, b.z + X * s + Z * c];
      return [px(p), GROUND - p[1] + p[2] * 0.3];
    };
    // Draw in the unit square of a face spanned by o->a (across) and o->e (down)
    const face = (o, a, e, w, h, lit, warmSide, fn) => {
      ctx.save();
      ctx.transform((a[0] - o[0]) / w, (a[1] - o[1]) / w, (e[0] - o[0]) / h, (e[1] - o[1]) / h, o[0], o[1]);
      ctx.beginPath();
      ctx.rect(-0.15, -0.15, w + 0.3, h + 0.3);
      ctx.clip();
      const col = (k, m) => css(k[0] * lit[0] * m, k[1] * lit[1] * m, k[2] * lit[2] * m);
      const g = ctx.createLinearGradient(0, 0, w * 0.35, h);
      g.addColorStop(0, col(b.paper, 1.25));
      g.addColorStop(0.5, col(b.paper, 0.9));
      g.addColorStop(1, col(b.paper, 0.42));
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, w + 2, h + 2);
      fn(w, h, col);
      // Paper folds and grain
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = R() < 0.5 ? 'rgba(255,240,220,.06)' : 'rgba(0,0,0,.12)';
        ctx.lineWidth = 0.35;
        ctx.beginPath();
        const y = R() * h;
        ctx.moveTo(R() * w * 0.3, y);
        ctx.lineTo(w * (0.6 + R() * 0.4), y + (R() - 0.5) * h * 0.25);
        ctx.stroke();
      }
      ctx.restore();
    };
    const ribbon = (across, down) => (w, h, col) => {
      if (b.stripe) {
        ctx.fillStyle = col(b.stripe, 0.8);
        for (let x = 1; x < w; x += 3.4) ctx.fillRect(x, 0, 0.7, h);
      }
      const rw = 4.4;
      const band = (x, y, W, H2, vert) => {
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.fillRect(x - 0.5, y - 0.5, W + 1, H2 + 1);
        const g = vert ? ctx.createLinearGradient(x, 0, x + W, 0) : ctx.createLinearGradient(0, y, 0, y + H2);
        g.addColorStop(0, col(b.ribbon, 0.5));
        g.addColorStop(0.35, col(b.ribbon, 1.7));
        g.addColorStop(0.6, col(b.ribbon, 1));
        g.addColorStop(1, col(b.ribbon, 0.45));
        ctx.fillStyle = g;
        ctx.fillRect(x, y, W, H2);
      };
      if (down) band(w / 2 - rw / 2, 0, rw, h, true);
      if (across) band(0, h / 2 - rw / 2, w, rw, false);
    };

    // Contact shadow
    const o0 = P(0.5, 0, 0.5);
    ctx.save();
    ctx.translate(o0[0], o0[1] + 2);
    ctx.scale(1, 0.3);
    const sh = ctx.createRadialGradient(0, 0, b.w * 0.3, 0, 0, b.w * 0.95);
    sh.addColorStop(0, 'rgba(4,7,16,.8)');
    sh.addColorStop(1, 'rgba(4,7,16,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(-b.w, -b.w, b.w * 2, b.w * 2);
    ctx.restore();

    if (b.rot > 0) face(P(0, 1, 0), P(0, 1, 1), P(0, 0, 0), b.d, b.h, [0.6, 0.55, 0.62], 0, ribbon(false, true));
    else face(P(1, 1, 1), P(1, 1, 0), P(1, 0, 1), b.d, b.h, [0.75, 0.75, 0.9], 0, ribbon(false, true));
    face(P(0, 1, 1), P(1, 1, 1), P(0, 0, 1), b.w, b.h, [1.05, 0.92, 0.85], 1, ribbon(false, true));
    face(P(0, 1, 0), P(1, 1, 0), P(0, 1, 1), b.w, b.d, [1.7, 1.35, 1.1], 1, ribbon(true, true));

    // Satin bow
    const m = P(0.5, 1, 0.5);
    const col = (k, a) => css(b.ribbon[0] * 1.3 * k, b.ribbon[1] * 1.15 * k, b.ribbon[2] * 1.1 * k, a);
    const loop = (ang, len, wd) => {
      ctx.save();
      ctx.translate(m[0], m[1] - 1);
      ctx.rotate(ang);
      ctx.scale(1, 0.9);
      const g = ctx.createLinearGradient(0, -wd, 0, wd);
      g.addColorStop(0, col(1.8));
      g.addColorStop(0.35, col(0.9));
      g.addColorStop(0.55, col(0.25));
      g.addColorStop(1, col(0.75));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.4, -wd * 1.5, len * 1.1, -wd * 1.2, len, 0);
      ctx.bezierCurveTo(len * 0.95, wd * 0.9, len * 0.4, wd * 0.8, 0, 0);
      ctx.fill();
      ctx.fillStyle = col(0.13, 0.85);
      ctx.beginPath();
      ctx.ellipse(len * 0.66, -wd * 0.05, len * 0.22, wd * 0.34, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    };
    const k = Math.min(1.1, b.w / 46);
    loop(0.35, 13 * k, 4 * k);
    loop(Math.PI - 0.35, 13 * k, 4 * k);
    loop(-0.5, 14 * k, 4.4 * k);
    loop(Math.PI + 0.5, 14 * k, 4.4 * k);
    loop(-1.25, 10 * k, 3.6 * k);
    loop(Math.PI + 1.3, 10 * k, 3.6 * k);
    ctx.fillStyle = col(1);
    ctx.beginPath();
    ctx.ellipse(m[0], m[1] - 1.5, 2.6 * k, 2 * k, 0, 0, TAU);
    ctx.fill();
  }

  /* ======================= Star ======================= */
  function drawStar(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    const pt = i => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? r * 0.42 : r;
      return [Math.cos(a) * q, Math.sin(a) * q];
    };
    for (let i = 0; i < 10; i++) {
      const a = pt(i), b = pt(i + 1);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const lit = 0.35 + 1.5 * Math.max(0, (i % 2 ? 0.75 : 0.25) + (mx * 0.4 - my * 0.5) / r);
      const g = ctx.createLinearGradient(0, 0, i % 2 ? b[0] : a[0], i % 2 ? b[1] : a[1]);
      g.addColorStop(0, css(3 * lit, 0.09 * lit, 0.06 * lit));
      g.addColorStop(1, css(1.25 * lit, 0.02 * lit, 0.03 * lit));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.closePath();
      ctx.fill();
    }
    // Bright bevelled outline
    ctx.beginPath();
    for (let i = 0; i < 10; i++) ctx.lineTo(...pt(i));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,130,105,.9)';
    ctx.lineWidth = r * 0.035;
    ctx.stroke();
    ctx.restore();
  }

  /* ======================= Decorated tree ======================= */
  const BOX = { x: -60, y: -60, w: 520, h: 700 }; // canvas area in tree units
  const WIDTH = 158;

  // Wind offset and garland brightness at a point of the tree. The GLSL twin below must
  // stay in step with these two, otherwise bulbs drift away from their branches.
  function sway(x, y, t) {
    const h = clamp((GROUND - y) / 520, 0, 1), e = Math.min(1, Math.abs(x - 200) / 80), g = NY.gust(t);
    return [
      g * (h * h * (2.6 * Math.sin(t * 0.9) + 1.2 * Math.sin(t * 1.57 + 1)) + e * 1.1 * Math.sin(t * 2.1 + y * 0.045 + x * 0.02)),
      g * e * 1.7 * Math.sin(t * 1.7 + x * 0.05 + y * 0.03),
    ];
  }
  const glow = (x, y, t) => 0.62 + 0.38 * Math.sin(t * 1.15 + 2.4 * Math.sin(x * 0.021 + 1) + y * 0.024);
  const SWAY_GLSL = `${NY.GUST_GLSL}
vec4 shade(vec2 uv) {
  vec2 q = uv * vec2(${BOX.w}., ${BOX.h}.) + vec2(${BOX.x}., ${BOX.y}.);
  float h = clamp((${GROUND}. - q.y) / 520., 0., 1.), e = min(1., abs(q.x - 200.) / 80.), g = gust(t);
  vec2 d = vec2(
    g * (h * h * (2.6 * sin(t * .9) + 1.2 * sin(t * 1.57 + 1.)) + e * 1.1 * sin(t * 2.1 + q.y * .045 + q.x * .02)),
    g * e * 1.7 * sin(t * 1.7 + q.x * .05 + q.y * .03));
  q -= d;
  vec2 s = uv - d / vec2(${BOX.w}., ${BOX.h}.);
  float k = .62 + .38 * sin(t * 1.15 + 2.4 * sin(q.x * .021 + 1.) + q.y * .024);
  return mix(texture2D(t1, s), texture2D(t0, s), .3 + .7 * k);
}`;

  NY.buildTree = function (container) {
    const R = NY.mulberry32(2027);
    const rnd = (a, b) => a + (b - a) * R();
    const cssScale = (container.clientHeight || 480) / 600;
    const scale = clamp(cssScale * Math.min(window.devicePixelRatio || 1, 2), 1.2, 2.6);
    container.innerHTML = '';
    const paper = () => {
      const c = NY.canvas(BOX.w * scale, BOX.h * scale);
      const g = c.getContext('2d');
      g.scale(scale, scale);
      g.translate(-BOX.x, -BOX.y);
      return g;
    };
    const mount = (c, cls) => {
      c.className = 'tree-layer ' + (cls || '');
      c.style.cssText = `left:${BOX.x / 4}%;top:${BOX.y / 6}%;width:${BOX.w / 4}%;height:${BOX.h / 6}%`;
      container.appendChild(c);
      return c;
    };

    // Fairy lights wound around the tree: every other one warm, the rest coloured
    const bulbs = NY.windBulbs(R, WIDTH, 11.5, 5.2, i => (i % 2 ? 1 + (i >> 1) % 7 : 0));

    // Ornaments hang on the visible side, kept apart on screen
    const extras = [];
    const placed = [];
    for (let i = 0; i < 6000 && placed.length < 58; i++) {
      const Y = LOW + 8 + (TOP - LOW - 70) * Math.pow(R(), 1.35);
      const phi = rnd(0.12, Math.PI - 0.12);
      const q = coneRadius(Y, WIDTH) * rnd(0.9, 0.99);
      const p = [Math.cos(phi) * q, Y - 8, Math.sin(phi) * q];
      const x = px(p), y = py(p);
      if (placed.some(o => Math.hypot(o[0] - x, o[1] - y) < 27)) continue;
      placed.push([x, y]);
      const r = rnd(6, 9.2) * (0.75 + 0.25 * (1 - (Y - LOW) / (TOP - LOW)));
      const ball = renderBall(r * scale, FINISH[placed.length % FINISH.length], R);
      const s = ball.width / scale;
      extras.push({
        z: p[2] + p[1] * 0.04 + 7,
        draw(g) {
          const sh = g.createRadialGradient(x, y + 2, r * 0.6, x, y + 2, r * 1.5);
          sh.addColorStop(0, 'rgba(0,4,4,.6)');
          sh.addColorStop(1, 'rgba(0,4,4,0)');
          g.fillStyle = sh;
          g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
          g.drawImage(ball, x - s / 2, y - s / 2, s, s);
          const cap = g.createLinearGradient(x - 2, 0, x + 2, 0);
          cap.addColorStop(0, '#4a3413');
          cap.addColorStop(0.4, '#e8c98a');
          cap.addColorStop(1, '#5c4018');
          g.fillStyle = cap;
          g.fillRect(x - r * 0.22, y - r - 1.4, r * 0.44, 2.2);
          g.strokeStyle = '#a58348';
          g.lineWidth = 0.4;
          g.beginPath();
          g.arc(x, y - r - 2.3, 1.1, 0, TAU);
          g.stroke();
        },
      });
    }

    // Painted twice, with the garland on and off: the shader blends the two so that
    // needles, snow and glass brighten and dim together with the bulbs next to them
    const paint = on => {
      const g = paper();
      NY.paintConifer(g, {
        seed: 11, width: WIDTH, branches: 430, needles: 2.9, needleW: 0.56, snow: 0.72, bulbs: on ? bulbs : [], extras,
      });
      return g.canvas;
    };
    const lit = paint(true);
    const glc = NY.canvas(lit.width, lit.height);
    const wind = NY.windLayer(glc, [lit, paint(false)], SWAY_GLSL);
    mount(wind ? glc : lit);

    // Bulbs shimmer one by one on top of the swaying branches
    const lamps = NY.visibleBulbs(bulbs, WIDTH).map(b => ({
      x: b.x, y: b.y, near: 0.6 + 0.4 * smooth(-20, 90, b.z), c: b.c, hr: rnd(15, 25), r: rnd(1.1, 1.7), ph: R() * TAU, sp: rnd(1.2, 3),
    }));
    const lg = paper();
    mount(lg.canvas);

    // Star with a soft bloom, riding on the swaying top
    const star = paper();
    const bloom = star.createRadialGradient(200, 26, 0, 200, 26, 86);
    bloom.addColorStop(0, 'rgba(255,120,90,1)');
    bloom.addColorStop(0.2, 'rgba(255,40,30,.6)');
    bloom.addColorStop(0.5, 'rgba(255,20,24,.2)');
    bloom.addColorStop(1, 'rgba(255,10,20,0)');
    star.fillStyle = bloom;
    star.fillRect(110, -60, 180, 175);
    const starTop = paper();
    drawStar(starTop, 200, 27, 33);

    const front = paper();
    mount(front.canvas);

    // Gifts, far ones first
    const RED = [0.75, 0.025, 0.035], GREEN = [0.02, 0.2, 0.09], KRAFT = [0.36, 0.2, 0.09];
    const CREAM = [0.6, 0.5, 0.36], GOLD = [0.62, 0.36, 0.08], NAVY = [0.03, 0.1, 0.42], PLUM = [0.32, 0.04, 0.34];
    [
      { x: -62, z: 62, w: 52, d: 38, h: 36, rot: 0.28, paper: GREEN, ribbon: GOLD },
      { x: 66, z: 60, w: 56, d: 40, h: 40, rot: -0.24, paper: RED, ribbon: CREAM },
      { x: 2, z: 84, w: 44, d: 36, h: 27, rot: -0.12, paper: KRAFT, ribbon: RED },
      { x: -96, z: 104, w: 42, d: 32, h: 22, rot: -0.3, paper: CREAM, stripe: RED, ribbon: RED },
      { x: 100, z: 106, w: 38, d: 32, h: 24, rot: 0.32, paper: NAVY, ribbon: GOLD },
      { x: -128, z: 84, w: 36, d: 30, h: 30, rot: 0.3, paper: NAVY, ribbon: CREAM },
      { x: 134, z: 80, w: 38, d: 30, h: 32, rot: -0.3, paper: PLUM, ribbon: GOLD },
      { x: -38, z: 122, w: 32, d: 28, h: 17, rot: 0.2, paper: RED, ribbon: GOLD },
      { x: 48, z: 126, w: 34, d: 26, h: 15, rot: -0.35, paper: GREEN, ribbon: CREAM },
    ].forEach(b => drawGift(front, b, R));

    return {
      draw(t) {
        const w = wind ? t : 0;
        if (wind) wind.draw(t);
        lg.globalCompositeOperation = 'source-over';
        lg.clearRect(BOX.x, BOX.y, BOX.w, BOX.h);
        lg.globalCompositeOperation = 'lighter';
        const top = sway(200, 40, w);
        lg.globalAlpha = 0.9 + 0.1 * Math.sin(t * 1.9);
        lg.drawImage(star.canvas, 0, 0, star.canvas.width, 170 * scale, BOX.x + top[0], BOX.y + top[1], BOX.w, 170);
        lg.globalCompositeOperation = 'source-over'; // the star itself is solid, only its bloom adds light
        lg.globalAlpha = 1;
        lg.drawImage(starTop.canvas, 0, 0, starTop.canvas.width, 170 * scale, BOX.x + top[0], BOX.y + top[1], BOX.w, 170);
        lg.globalCompositeOperation = 'lighter';
        for (const l of lamps) {
          const [dx, dy] = sway(l.x, l.y, w);
          const x = l.x + dx, y = l.y + dy;
          const k = glow(l.x, l.y, t) * (0.86 + 0.14 * Math.sin(t * l.sp + l.ph));
          NY.drawLamp(lg, x, y, l.c, l.r, l.hr * l.near, k, l.near);
        }
      },
      dispose() { if (wind) wind.dispose(); },
    };
  };
})();
