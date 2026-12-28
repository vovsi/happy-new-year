(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { tone, smooth, clamp } = NY;
  const TAU = Math.PI * 2;
  const FOG = [54, 48, 138]; // haze colour near the horizon

  let sprites = null;
  // Snow-laden forest spruces, painted once and reused at different distances
  function forestSprites() {
    if (sprites) return sprites;
    // Each one glows in its own colours, which also tint its snow
    sprites = [
      { seed: 3, width: 118, lamps: [1, 5, 1, 4] },
      { seed: 21, width: 138, lamps: [3, 6, 7, 3] },
      { seed: 34, width: 104, lamps: [2, 7, 2, 0] },
      { seed: 55, width: 128, lamps: [0, 4, 0, 1] },
      { seed: 89, width: 134, lamps: [5, 6, 1, 3, 2, 0] },
    ].map(o => {
      const s = 1.3, c = NY.canvas(400 * s, 600 * s), g = c.getContext('2d');
      g.scale(s, s);
      const bulbs = NY.windBulbs(NY.mulberry32(o.seed), o.width, 20, 7, i => o.lamps[i % o.lamps.length]);
      NY.paintConifer(g, Object.assign({ branches: 330, needles: 2.1, needleW: 0.72, needleLen: 5.8, snow: 1.15, snowDabs: 1.8, bulbs, gain: 105 }, o));
      c.bulbs = NY.visibleBulbs(bulbs, o.width);
      c.main = o.lamps[0];
      return c;
    });
    return sprites;
  }

  function hazed(src, amount) {
    const c = NY.canvas(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgba(${FOG},${amount})`;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // Mountains, misty forest and moonlit snow, painted to fit the current window
  NY.buildLandscape = function (container) {
    const R = NY.mulberry32(7);
    const rnd = (a, b) => a + (b - a) * R();
    const { fbm, noise } = NY.makeNoise(5);
    const W = container.clientWidth || window.innerWidth;
    const H = container.clientHeight || window.innerHeight / 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const sheet = k => {
      const cv = NY.canvas(W * k, H * k), q = cv.getContext('2d');
      q.scale(k, k);
      q.imageSmoothingQuality = 'high';
      return q;
    };
    let g = sheet(dpr); // far scenery first, later switched to the near forest
    const HZ = H * 0.5; // horizon line
    const full = H * 2;  // window height

    /* Mountains */
    {
      const s = 0.75, w = Math.round(W * s), h = Math.round(HZ * s) + 4;
      const m = NY.canvas(w, h), mg = m.getContext('2d'), im = mg.createImageData(w, h);
      const u = 1 / (full * s);
      const elev = (x, y) => {
        let v = 0, amp = 0.5;
        x *= u * 7; y *= u * 11;
        for (let i = 0; i < 5; i++) { v += (1 - Math.abs(noise(x, y) * 2 - 1)) * amp; x = x * 2.1 + 5; y = y * 2.1 + 3; amp *= 0.5; }
        return v;
      };
      for (let x = 0; x < w; x++) {
        const X = x * u;
        const big = fbm(X * 2.3 + 3, 1.5, 2), rough = fbm(X * 11, 7.5, 5);
        const ridge = h * (0.98 - 0.62 * big - 0.26 * rough);
        for (let y = Math.max(0, Math.floor(ridge)); y < h; y++) {
          const depth = (y - ridge) / h;
          const d = elev(x + 1.5, y) - elev(x - 1.5, y) + 0.5 * (elev(x, y + 1.5) - elev(x, y - 1.5));
          const lit = clamp(0.42 - d * 5.5, 0.04, 1);
          const rock = smooth(0.42, 0.6, fbm(X * 24, y * u * 30, 4) + depth * 0.25);
          const a = 0.03 + 0.21 * lit * (1 - 0.72 * rock);
          const f = smooth(-0.05, 0.62, depth) * 0.85 + 0.12;
          const o = (y * w + x) * 4;
          im.data[o] = tone(a * 0.55) * (1 - f) + FOG[0] * f;
          im.data[o + 1] = tone(a * 0.78) * (1 - f) + FOG[1] * f;
          im.data[o + 2] = tone(a * 1.35) * (1 - f) + FOG[2] * f;
          im.data[o + 3] = 255 * clamp(y - ridge, 0, 1);
        }
      }
      mg.putImageData(im, 0, 0);
      g.drawImage(m, 0, 0, W, h / s);
    }

    const spr = forestSprites();
    const tree = (src, x, base, h) => {
      const w = (h * 400) / 600;
      g.drawImage(src, x - w / 2, base - h * 0.93, w, h);
    };
    const mist = (y, h, a) => {
      const l = g.createLinearGradient(0, y - h, 0, y + h);
      l.addColorStop(0, `rgba(${FOG},0)`);
      l.addColorStop(0.5, `rgba(${FOG},${a})`);
      l.addColorStop(1, `rgba(${FOG},0)`);
      g.fillStyle = l;
      g.fillRect(0, y - h, W, h * 2);
    };

    /* Distant forest in the haze */
    [[0.62, 0.075, 0.0], [0.42, 0.11, 0.012]].forEach(([fog, size, dy], li) => {
      const set = spr.map(s => hazed(s, fog));
      const th = full * size;
      for (let x = -th; x < W + th; x += th * rnd(0.14, 0.34)) {
        const k = 0.55 + 0.75 * fbm((x / full) * 5 + li * 9, li * 4 + 0.5, 3);
        tree(set[Math.floor(R() * set.length)], x, HZ + full * dy + rnd(-1, 2), th * k * rnd(0.8, 1.15));
      }
      mist(HZ + full * dy, full * 0.05, 0.4);
    });

    /* Snow field in perspective */
    const treeH = Math.min(full * 0.53, W * 1.2);
    const lamps = []; // small lights: { x, y, c, r, h, f } where f is how much the wind moves them
    const treeY = H - full * 0.045 - treeH * (1 - 566 / 600);
    {
      const s = Math.min(1, 2200 / W), w = Math.round(W * s), h = Math.round((H - HZ) * s);
      const m = NY.canvas(w, h), mg = m.getContext('2d'), im = mg.createImageData(w, h);
      // Coloured floodlights hidden in the drifts: x, y (0..1 of the field), radius, light
      const spots = [
        [0.0, 0.95, 0.42, [0.0, 0.42, 1.5]], [1.0, 0.95, 0.42, [0.0, 0.42, 1.5]],
        [0.17, 0.5, 0.2, [0.7, 0.01, 0.5]], [0.84, 0.48, 0.2, [0.6, 0.01, 0.7]],
        [0.3, 0.98, 0.2, [0.08, 0.06, 1.1]], [0.7, 0.98, 0.2, [0.3, 0.02, 1.0]],
        [0.02, 0.4, 0.17, [0.8, 0.05, 0.03]], [0.98, 0.38, 0.17, [0.02, 0.5, 0.25]],
      ];
      const hgt = (a, b) => fbm(a * 0.7, b * 1.1, 3) * 1.25 + fbm(a * 4 + 7, b * 5.5, 4) * 0.2;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const depth = 1 / (0.1 + v * 0.9);
        const f = Math.pow(1 - v, 3.2) * 0.85;
        for (let x = 0; x < w; x++) {
          const sx = x / s, sy = HZ + y / s;
          const wx = ((sx - W / 2) / full) * 3.4 * depth + 40, wz = depth * 2.4 + 20;
          const e = 0.05;
          const h0 = hgt(wx, wz);
          const dx = (hgt(wx + e, wz) - h0) / e, dz = (hgt(wx, wz + e) - h0) / e;
          const lit = clamp(0.5 - dx * 0.5 + dz * 0.26, 0.04, 1.3);
          const grain = 0.93 + 0.14 * R();
          // Warm light of the garlands spilling around the tree, plus its own shadow
          const tx = (sx - W / 2) / treeH, ty = (sy - treeY) / treeH;
          const pool = 1.35 * Math.exp(-(tx * tx * 4 + ty * ty * 45)) * (0.85 + 0.3 * lit);
          const occ = 1 - 0.75 * Math.exp(-(tx * tx * 26 + (ty + 0.005) * (ty + 0.005) * 900));
          const b = (0.04 + 0.34 * lit) * grain;
          const o = (y * w + x) * 4;
          let r = b * 0.27 + pool * 0.85, gg = b * 0.2 + pool * 0.3, bb = b * 1.9 + pool * 0.05;
          for (const l of spots) {
            const qx = (sx - l[0] * W) / full, qy = (sy - HZ - l[1] * (H - HZ)) / full;
            const k = Math.exp(-(qx * qx + qy * qy * 7) / (l[2] * l[2])) * (0.06 + 1.1 * lit) * grain;
            r += l[3][0] * k; gg += l[3][1] * k; bb += l[3][2] * k;
          }
          r = tone(r * occ); gg = tone(gg * occ); bb = tone(bb * occ);
          im.data[o] = r * (1 - f) + FOG[0] * f;
          im.data[o + 1] = gg * (1 - f) + FOG[1] * f;
          im.data[o + 2] = bb * (1 - f) + FOG[2] * f;
          im.data[o + 3] = 255 * smooth(0, 0.05, v);
        }
      }
      mg.putImageData(im, 0, 0);
      g.drawImage(m, 0, HZ, W, H - HZ);
    }

    /* Cabin with lit windows, far on the left */
    const cabin = (x, y, s) => {
      const glow = g.createRadialGradient(x, y, 0, x, y, s * 2.4);
      glow.addColorStop(0, 'rgba(255,165,75,.7)');
      glow.addColorStop(1, 'rgba(255,140,50,0)');
      g.save();
      g.translate(0, y * 0.72);
      g.scale(1, 0.28);
      g.fillStyle = glow;
      g.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
      g.restore();
      const wall = g.createLinearGradient(0, y - s * 0.5, 0, y);
      wall.addColorStop(0, '#0d0f16');
      wall.addColorStop(1, '#231d1c');
      g.fillStyle = wall;
      g.fillRect(x - s * 0.62, y - s * 0.46, s * 1.24, s * 0.46);
      g.strokeStyle = 'rgba(0,0,0,.45)';
      g.lineWidth = Math.max(0.4, s * 0.012);
      for (let i = 1; i < 7; i++) {
        g.beginPath();
        g.moveTo(x - s * 0.62, y - (s * 0.46 * i) / 7);
        g.lineTo(x + s * 0.62, y - (s * 0.46 * i) / 7);
        g.stroke();
      }
      g.fillStyle = '#1a1c25';
      g.fillRect(x + s * 0.26, y - s * 0.98, s * 0.12, s * 0.3);
      const roof = g.createLinearGradient(x - s * 0.7, y - s * 0.4, x + s * 0.7, y - s * 0.9);
      roof.addColorStop(0, '#5d7198');
      roof.addColorStop(1, '#a9bbda');
      g.fillStyle = roof;
      g.beginPath();
      g.moveTo(x - s * 0.76, y - s * 0.41);
      g.quadraticCurveTo(x - s * 0.62, y - s * 0.55, x - s * 0.44, y - s * 0.84);
      g.quadraticCurveTo(x, y - s * 0.89, x + s * 0.44, y - s * 0.84);
      g.quadraticCurveTo(x + s * 0.62, y - s * 0.55, x + s * 0.76, y - s * 0.41);
      g.quadraticCurveTo(x, y - s * 0.36, x - s * 0.76, y - s * 0.41);
      g.fill();
      for (let i = 0; i <= 12; i++) { // lights along the eaves
        const u = i / 12;
        lamps.push({ x: x + s * (u - 0.5) * 1.46, y: y - s * (0.41 - 0.2 * u * (1 - u)) + 1, c: i % 6, r: s * 0.013, h: s * 0.11, f: 0 });
      }
      for (const k of [-0.4, -0.05, 0.3]) {
        const wx = x + k * s, wy = y - s * 0.31, ww = s * 0.14, wh = s * 0.16;
        g.shadowColor = 'rgba(255,150,60,.95)';
        g.shadowBlur = s * 0.35 * dpr;
        const l = g.createLinearGradient(0, wy, 0, wy + wh);
        l.addColorStop(0, '#ffdf9c');
        l.addColorStop(1, '#f0953a');
        g.fillStyle = l;
        g.fillRect(wx, wy, ww, wh);
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(40,20,8,.85)';
        g.fillRect(wx + ww * 0.45, wy, ww * 0.1, wh);
        g.fillRect(wx, wy + wh * 0.45, ww, wh * 0.09);
      }
    };

    /* Fenced yard in front of a cabin; units are fractions of the cabin size s */
    const yard = (x, y, s, k) => {
      const X = u => x + u * s, Y = v => y + v * s;
      const DOOR = 0.195, GATE = 0.3, BACK = [0.92, -0.05], FRONT = [1.22, 0.46]; // [half width, depth]
      const shade = (u, v, r, a) => {
        g.save();
        g.translate(X(u), Y(v));
        g.scale(1, 0.25);
        g.fillStyle = `rgba(14,12,44,${a})`;
        g.beginPath();
        g.arc(0, 0, r * s, 0, TAU);
        g.fill();
        g.restore();
      };

      // Door and the trodden path to the gate
      g.fillStyle = '#4a2617';
      g.fillRect(X(DOOR - 0.06), Y(-0.31), s * 0.12, s * 0.31);
      g.strokeStyle = '#8b5a38';
      g.lineWidth = Math.max(0.4, s * 0.014);
      g.strokeRect(X(DOOR - 0.06), Y(-0.31), s * 0.12, s * 0.31);
      const path = g.createLinearGradient(0, Y(0), 0, Y(0.62));
      path.addColorStop(0, 'rgba(255,196,124,.6)');
      path.addColorStop(0.6, 'rgba(150,104,150,.5)');
      path.addColorStop(1, 'rgba(110,84,170,0)');
      g.fillStyle = path;
      g.beginPath();
      g.moveTo(X(DOOR - 0.06), Y(0));
      g.quadraticCurveTo(X(DOOR - 0.08), Y(0.25), X(GATE - 0.13), Y(0.62));
      g.lineTo(X(GATE + 0.15), Y(0.62));
      g.quadraticCurveTo(X(DOOR + 0.1), Y(0.25), X(DOOR + 0.06), Y(0));
      g.fill();

      const picket = (u, v, h, w) => {
        g.fillStyle = '#2b1d25';
        g.fillRect(X(u) - (w * s) / 2, Y(v - h), w * s, h * s);
        g.fillStyle = '#c3d0ee';
        g.fillRect(X(u) - w * s * 0.65, Y(v - h) - s * 0.012, w * s * 1.3, s * 0.03);
      };
      const run = (a, b, n) => { // a stretch of fence between two [u, v] points
        const size = v => 0.13 + (0.07 * (v - BACK[1])) / (FRONT[1] - BACK[1]);
        g.strokeStyle = '#3a2830';
        g.lineWidth = Math.max(0.5, s * 0.018);
        for (const q of [0.35, 0.72]) {
          g.beginPath();
          g.moveTo(X(a[0]), Y(a[1] - size(a[1]) * q));
          g.lineTo(X(b[0]), Y(b[1] - size(b[1]) * q));
          g.stroke();
        }
        for (let i = 0; i <= n; i++) {
          const v = a[1] + ((b[1] - a[1]) * i) / n;
          picket(a[0] + ((b[0] - a[0]) * i) / n, v, size(v), 0.034);
        }
      };
      for (const m of [-1, 1]) run([m * BACK[0], BACK[1]], [m * FRONT[0], FRONT[1]], 9);

      // Firewood stacked by the wall
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 5 - row; i++) {
          g.fillStyle = (i + row) % 2 ? '#9a6a42' : '#7c5233';
          g.beginPath();
          g.arc(X(0.55 + i * 0.066 + row * 0.033), Y(0.05 - row * 0.056), s * 0.032, 0, TAU);
          g.fill();
        }
      }
      g.fillStyle = '#c3d0ee';
      g.fillRect(X(0.6), Y(-0.105), s * 0.17, s * 0.03);

      // Small decorated spruce
      const src = spr[k % spr.length], th = s * 0.72, tu = -0.78, tv = 0.2;
      shade(tu, tv, 0.2, 0.45);
      tree(src, X(tu), Y(tv), th);
      src.bulbs.forEach((b, i) => {
        const bx = X(tu) + ((b.x - 200) * th) / 600, by = Y(tv) - th * 0.93 + (b.y * th) / 600;
        if (i % 3 || covered(bx, by, 0)) return;
        lamps.push({ x: bx, y: by, c: b.c, r: 0, h: s * 0.045, f: 0 });
      });

      // Snowman
      const mu = -0.3, mv = 0.27;
      shade(mu, mv, 0.13, 0.5);
      for (const [up, r] of [[0.075, 0.09], [0.205, 0.066], [0.31, 0.047]]) {
        const ball = g.createRadialGradient(X(mu + r * 0.35), Y(mv - up - r * 0.4), 0, X(mu), Y(mv - up), r * s);
        ball.addColorStop(0, '#f3f6ff');
        ball.addColorStop(1, '#8794cc');
        g.fillStyle = ball;
        g.beginPath();
        g.arc(X(mu), Y(mv - up), r * s, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#c22a30';
      g.fillRect(X(mu - 0.052), Y(mv - 0.275), s * 0.104, s * 0.024);
      g.fillStyle = '#15131f';
      g.fillRect(X(mu - 0.055), Y(mv - 0.355), s * 0.11, s * 0.016);
      g.fillRect(X(mu - 0.035), Y(mv - 0.42), s * 0.07, s * 0.07);
      for (const e of [-0.018, 0.018]) g.fillRect(X(mu + e) - s * 0.005, Y(mv - 0.325), s * 0.011, s * 0.011);
      g.fillStyle = '#ff8a2a';
      g.fillRect(X(mu), Y(mv - 0.31), s * 0.045, s * 0.013);

      // Front fence with an open gate and a lamp on each post
      run([-FRONT[0], FRONT[1]], [GATE - 0.16, FRONT[1]], 15);
      run([GATE + 0.18, FRONT[1]], [FRONT[0], FRONT[1]], 8);
      for (const u of [GATE - 0.16, GATE + 0.18]) {
        picket(u, FRONT[1] + 0.01, 0.28, 0.05);
        if (covered(X(u), Y(FRONT[1] - 0.31), 0)) continue;
        lamps.push({ x: X(u), y: Y(FRONT[1] - 0.31), c: 0, r: s * 0.02, h: s * 0.16, f: 0 });
      }
    };

    /* Forest edges framing the clearing, far to near */
    const cabX = W / 2 - Math.max(treeH * 0.42, W * 0.2), cabY = HZ + (H - HZ) * 0.15, cabS = full * 0.075;
    const village = [
      [cabX, cabY, cabS],
      [W / 2 + Math.max(treeH * 0.4, W * 0.17), HZ + (H - HZ) * 0.1, full * 0.052],
      [W / 2 - Math.max(treeH * 0.3, W * 0.115), HZ + (H - HZ) * 0.065, full * 0.036],
      [W / 2 + Math.max(treeH * 0.52, W * 0.245), HZ + (H - HZ) * 0.06, full * 0.034],
    ];
    const near = [];
    const clear = Math.min(0.36, (treeH * 0.42) / W + 0.05);
    const count = clamp(Math.round((W / full) * 26), 14, 60);
    for (let i = 0; i < count; i++) {
      const d = Math.pow(R(), 1.5); // 0 = far, 1 = near
      const side = i % 2 ? 1 : -1;
      const inner = clear + d * 0.1;
      const x = W / 2 + side * W * (inner + (0.54 - inner) * Math.pow(R(), 0.7));
      if (village.some(v => Math.abs(x - v[0]) < v[2] * (1 + d * 1.6))) continue; // keep the houses in view
      const y = HZ + (H - HZ) * (0.07 + 0.42 * d);
      const h = Math.min(full * (0.13 + 0.3 * d) * rnd(0.8, 1.15), y * 1.04); // keep the top inside the sheet
      near.push({ d, x, y, h, k: i % spr.length });
    }
    near.sort((a, b) => a.d - b.d);
    // Is the point behind one of the spruces, counting from the given one?
    const covered = (x, y, from) => near.slice(from).some(o => y < o.y && Math.abs(x - o.x) < 0.24 * o.h * (1 - (o.y - y) / o.h));
    const levels = [0.36, 0.2, 0.08, 0, 0].map(f => spr.map(s => (f ? hazed(s, f) : s)));
    for (let i = village.length - 1; i >= 0; i--) {
      cabin(...village[i]);
      yard(...village[i], i);
    }
    const back = g;
    g = sheet(dpr);
    const FK = 0.25;
    const flex = sheet(FK); // red channel: how far each point may bend
    near.forEach((t, ti) => {
      const w = t.h * 0.3;
      g.save();
      g.translate(t.x - w * 0.35, t.y);
      g.scale(1, 0.2);
      const sh = g.createRadialGradient(0, 0, 0, 0, 0, w * 1.5);
      sh.addColorStop(0, `rgba(8,13,30,${0.3 + 0.4 * t.d})`);
      sh.addColorStop(1, 'rgba(8,13,30,0)');
      g.fillStyle = sh;
      g.fillRect(-w * 2, -w * 2, w * 4, w * 4);
      g.restore();
      tree(levels[Math.min(4, Math.floor(t.d * 6))][t.k], t.x, t.y, t.h);
      const fl = flex.createLinearGradient(0, t.y, 0, t.y - t.h);
      fl.addColorStop(0, '#000');
      fl.addColorStop(1, `rgb(${Math.round(255 * Math.min(1, t.h / (full * 0.48)))},0,0)`);
      flex.fillStyle = fl;
      flex.beginPath();
      flex.moveTo(t.x - t.h * 0.3, t.y);
      flex.lineTo(t.x - t.h * 0.08, t.y - t.h * 1.03);
      flex.lineTo(t.x + t.h * 0.08, t.y - t.h * 1.03);
      flex.lineTo(t.x + t.h * 0.3, t.y);
      flex.fill();
      // Bulbs of this spruce, except those hidden by nearer ones
      const amp = Math.min(1, t.h / (full * 0.48)), q = t.h / 600;
      for (const u of spr[t.k].bulbs) {
        const x = t.x + (u.x - 200) * q, y = t.y - t.h * 0.93 + u.y * q;
        if (covered(x, y, ti + 1)) continue;
        lamps.push({ x, y, c: u.c, r: 0, h: t.h * 0.036 + 2.5, f: clamp((amp * (t.y - y)) / t.h, 0, 1) });
      }
      // Its light on the snow around
      const pr = t.h * 0.5, glow = NY.LAMPS[spr[t.k].main].glow;
      back.save();
      back.globalCompositeOperation = 'lighter';
      back.translate(t.x, t.y);
      back.scale(1, 0.24);
      const pool = back.createRadialGradient(0, 0, 0, 0, 0, pr);
      pool.addColorStop(0, `rgba(${glow},.55)`);
      pool.addColorStop(0.5, `rgba(${glow},.2)`);
      pool.addColorStop(1, `rgba(${glow},0)`);
      back.fillStyle = pool;
      back.fillRect(-pr, -pr, pr * 2, pr * 2);
      back.restore();
    });

    /* Candle lanterns standing in the snow around the tree */
    const lanterns = [[-0.4, 0.004, 0.115], [0.4, 0.004, 0.115], [-0.56, 0.022, 0.14], [0.56, 0.022, 0.14]]
      .map(([dx, dy, k]) => ({ x: W / 2 + dx * treeH, y: treeY + dy * full, s: k * treeH }))
      .filter(l => l.x > l.s * 0.5 && l.x < W - l.s * 0.5);
    for (const { x, y, s: z } of lanterns) {
      g.save();
      g.translate(x, y);
      g.scale(1, 0.26);
      const pool = g.createRadialGradient(0, 0, 0, 0, 0, z * 2.1);
      pool.addColorStop(0, 'rgba(255,170,80,.75)');
      pool.addColorStop(0.35, 'rgba(255,150,60,.3)');
      pool.addColorStop(1, 'rgba(255,140,50,0)');
      g.fillStyle = pool;
      g.fillRect(-z * 2.2, -z * 2.2, z * 4.4, z * 4.4);
      g.restore();
      const w = z * 0.42, top = y - z * 0.72;
      const glass = g.createRadialGradient(x, y - z * 0.27, 0, x, y - z * 0.3, z * 0.5);
      glass.addColorStop(0, '#ffe7ae');
      glass.addColorStop(0.35, '#f59a3c');
      glass.addColorStop(1, '#5a2409');
      g.fillStyle = glass;
      g.fillRect(x - w / 2, top, w, z * 0.68);
      const wax = g.createLinearGradient(0, y - z * 0.24, 0, y);
      wax.addColorStop(0, '#fff0cc');
      wax.addColorStop(1, '#c07a3c');
      g.fillStyle = wax;
      g.fillRect(x - w * 0.2, y - z * 0.24, w * 0.4, z * 0.2);
      const metal = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      metal.addColorStop(0, '#0c0d12');
      metal.addColorStop(0.7, '#2b2c35');
      metal.addColorStop(1, '#6b7288');
      g.fillStyle = metal;
      const bar = z * 0.03;
      for (const bx of [-w / 2, -bar / 2, w / 2 - bar]) g.fillRect(x + bx, top, bar, z * 0.7);
      g.fillRect(x - w * 0.6, y - z * 0.05, w * 1.2, z * 0.06);
      g.fillRect(x - w * 0.58, top - z * 0.03, w * 1.16, z * 0.05);
      g.beginPath();
      g.moveTo(x - w * 0.55, top - z * 0.02);
      g.lineTo(x - w * 0.16, top - z * 0.17);
      g.lineTo(x + w * 0.16, top - z * 0.17);
      g.lineTo(x + w * 0.55, top - z * 0.02);
      g.fill();
      g.strokeStyle = '#3a3c48';
      g.lineWidth = z * 0.022;
      g.beginPath();
      g.arc(x, top - z * 0.21, z * 0.075, 0, TAU);
      g.stroke();
      const cap = g.createLinearGradient(0, top - z * 0.2, 0, top);
      cap.addColorStop(0, '#e6eeff');
      cap.addColorStop(1, '#8ea3cf');
      g.fillStyle = cap;
      g.beginPath();
      g.moveTo(x - w * 0.6, top - z * 0.015);
      g.quadraticCurveTo(x - w * 0.42, top - z * 0.16, x - w * 0.14, top - z * 0.19);
      g.quadraticCurveTo(x, top - z * 0.215, x + w * 0.14, top - z * 0.19);
      g.quadraticCurveTo(x + w * 0.42, top - z * 0.16, x + w * 0.6, top - z * 0.015);
      g.quadraticCurveTo(x, top - z * 0.06, x - w * 0.6, top - z * 0.015);
      g.fill();
    }
    const forest = g;
    g = back;
    mist(HZ + full * 0.025, full * 0.05, 0.3);

    /* Frost glints on the nearest snow */
    g.fillStyle = '#eaf2ff';
    for (let i = 0; i < W * 0.35; i++) {
      const v = Math.sqrt(R());
      g.globalAlpha = rnd(0.1, 0.7) * v;
      g.beginPath();
      g.arc(R() * W, HZ + (H - HZ) * (0.35 + 0.65 * v), rnd(0.25, 0.75), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;

    const glc = NY.canvas(forest.canvas.width, forest.canvas.height);
    const wind = NY.windLayer(glc, [forest.canvas, flex.canvas], `${NY.GUST_GLSL}
vec4 shade(vec2 uv) {
  vec2 px = uv * vec2(${W.toFixed(1)}, ${H.toFixed(1)}) / ${full.toFixed(1)};
  float f = texture2D(t1, uv).r, g = gust(t - px.x * 1.5);
  vec2 d = vec2(
    f * f * (.0045 * sin(t * .8 + px.x * 9.) + .002 * sin(t * 1.7 + px.x * 23.)) + f * .0011 * sin(t * 2.3 + px.y * 70. + px.x * 40.),
    f * .0011 * sin(t * 1.9 + px.x * 90. + px.y * 30.)) * g;
  return texture2D(t0, uv - d * ${full.toFixed(1)} / vec2(${W.toFixed(1)}, ${H.toFixed(1)}));
}`);

    // Same bend as in the shader above, for the lights hanging on the spruces
    const bend = (x, y, f, t) => {
      const u = x / full, v = y / full, k = NY.gust(t - u * 1.5) * full;
      return [
        k * (f * f * (0.0045 * Math.sin(t * 0.8 + u * 9) + 0.002 * Math.sin(t * 1.7 + u * 23)) + f * 0.0011 * Math.sin(t * 2.3 + v * 70 + u * 40)),
        k * f * 0.0011 * Math.sin(t * 1.9 + u * 90 + v * 30),
      ];
    };

    /* Moving air: mist, chimney smoke, spindrift, glints */
    const puff = (seed, rgb) => {
      const w = 256, h = 96, m = NY.canvas(w, h), mg = m.getContext('2d'), im = mg.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const nx = (x / w) * 2 - 1, ny = (y / h) * 2 - 1;
          const edge = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - ny * ny);
          const o = (y * w + x) * 4;
          im.data[o] = rgb[0]; im.data[o + 1] = rgb[1]; im.data[o + 2] = rgb[2];
          im.data[o + 3] = 255 * edge * edge * smooth(0.3, 0.78, fbm(x * 0.022 + seed * 7, y * 0.045 + seed, 5));
        }
      }
      mg.putImageData(im, 0, 0);
      return m;
    };
    const fogs = [1, 2, 3].map(k => puff(k, [104, 92, 190]));
    const smoke = [4, 5].map(k => puff(k, [166, 160, 220]));
    const mists = Array.from({ length: 9 }, (_, i) => ({
      s: fogs[i % 3], x: R() * 1.6, y: HZ + full * rnd(-0.015, 0.06), w: full * rnd(0.6, 1.1), h: full * rnd(0.05, 0.1), v: rnd(0.006, 0.016), a: rnd(0.35, 0.65),
    }));
    const drifts = Array.from({ length: 6 }, (_, i) => ({
      s: smoke[i % 2], x: R() * 1.6, y: HZ + (H - HZ) * rnd(0.25, 0.95), w: full * rnd(0.35, 0.7), h: full * rnd(0.018, 0.035), v: rnd(0.07, 0.13), a: rnd(0.12, 0.26), ph: R() * TAU,
    }));
    const glints = Array.from({ length: Math.round(W / 11) }, () => ({
      x: R() * W, y: HZ + (H - HZ) * (0.3 + 0.7 * Math.sqrt(R())), r: rnd(0.4, 1), ph: R() * TAU, s: rnd(0.5, 1.6),
    }));
    const airBack = sheet(1), airFront = sheet(1);
    const span = W + full * 2.2;
    const slide = (q, m, t, a) => {
      const x = ((m.x * span + t * m.v * full) % span) - full * 1.1;
      q.globalAlpha = a;
      q.drawImage(m.s, x, m.y - m.h / 2, m.w, m.h);
    };

    container.innerHTML = '';
    for (const cv of [back.canvas, airBack.canvas, wind ? glc : forest.canvas, airFront.canvas]) container.appendChild(cv);

    return {
      draw(t) {
        if (wind) wind.draw(t);
        airBack.clearRect(0, 0, W, H);
        airFront.clearRect(0, 0, W, H);
        mists.forEach((m, i) => slide(i % 3 ? airBack : airFront, m, t, m.a * (i % 3 ? 1 : 0.5)));
        for (const m of drifts) slide(airFront, m, t, m.a * Math.max(0, NY.gust(t) - 0.3 + 0.3 * Math.sin(t * 0.4 + m.ph)));

        // Smoke: puffs rise from the chimney, widen and lean with the wind
        village.forEach(([hx, hy, hs], vi) => {
          for (let i = 0; i < 14; i++) {
            const k = (t / 11 + i / 14 + vi * 0.37) % 1, z = hs * (0.13 + k * 1.05);
            airBack.save();
            airBack.globalAlpha = 0.55 * Math.min(1, k * 9) * Math.pow(1 - k, 1.4);
            airBack.translate(hx + hs * (0.32 + 1.5 * k * k + 0.07 * k * Math.sin(t * 0.7 + i * 2.1)), hy - hs * (1 + 2 * k));
            airBack.rotate(i * 1.7 + t * 0.06);
            airBack.drawImage(smoke[i % 2], -z, -z * 0.7, z * 2, z * 1.4);
            airBack.restore();
          }
          // Hearth light flickering in the windows
          airBack.globalAlpha = 0.14 + 0.06 * Math.sin(t * 7.3 + vi) + 0.06 * Math.sin(t * 11.9 + vi * 2);
          airBack.fillStyle = '#ffc070';
          for (const k of [-0.4, -0.05, 0.3]) airBack.fillRect(hx + (k - 0.02) * hs, hy - hs * 0.33, hs * 0.18, hs * 0.2);
        });

        airFront.globalCompositeOperation = 'lighter';
        lamps.forEach((l, i) => {
          const [dx, dy] = l.f ? bend(l.x, l.y, l.f, t) : [0, 0];
          NY.drawLamp(airFront, l.x + dx, l.y + dy, l.c, l.r, l.h, 0.68 + 0.32 * Math.sin(t * (1 + (i % 5) * 0.23) + i * 2.4), 0.95);
        });
        lanterns.forEach((l, i) => {
          const k = 0.72 + 0.12 * Math.sin(t * 6.1 + i * 2) + 0.1 * Math.sin(t * 9.7 + i * 5) + 0.06 * Math.sin(t * 17 + i);
          const fy = l.y - l.s * 0.3;
          NY.drawLamp(airFront, l.x, fy, 0, 0, l.s * 1.15, k, 0.8);
          airFront.globalAlpha = 0.95;
          airFront.fillStyle = '#fff4d2';
          airFront.beginPath();
          airFront.ellipse(l.x + Math.sin(t * 5 + i) * l.s * 0.006, fy, l.s * 0.02, l.s * 0.06 * (0.8 + 0.3 * k), 0, 0, TAU);
          airFront.fill();
        });
        airFront.globalCompositeOperation = 'source-over';

        airFront.fillStyle = '#f2f7ff';
        for (const p of glints) {
          const a = Math.pow(Math.max(0, Math.sin(t * p.s + p.ph)), 14);
          if (a < 0.03) continue;
          airFront.globalAlpha = a * 0.9;
          airFront.beginPath();
          airFront.arc(p.x, p.y, p.r, 0, TAU);
          airFront.fill();
        }
        airBack.globalAlpha = airFront.globalAlpha = 1;
      },
      dispose() { if (wind) wind.dispose(); },
    };
  };
})();
