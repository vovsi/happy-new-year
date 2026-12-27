(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { tone, smooth, clamp } = NY;
  const TAU = Math.PI * 2;
  const FOG = [40, 58, 96]; // haze colour near the horizon

  let sprites = null;
  // Snow-laden forest spruces, painted once and reused at different distances
  function forestSprites() {
    if (sprites) return sprites;
    sprites = [
      { seed: 3, width: 118 }, { seed: 21, width: 138 }, { seed: 34, width: 100 }, { seed: 55, width: 126 },
    ].map(o => {
      const s = 1.3, c = NY.canvas(400 * s, 600 * s), g = c.getContext('2d');
      g.scale(s, s);
      NY.paintConifer(g, Object.assign({ branches: 330, needles: 2.1, needleW: 0.72, needleLen: 5.8, snow: 0.95, snowDabs: 1.5 }, o));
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
    [[0.8, 0.075, 0.0], [0.62, 0.105, 0.012]].forEach(([fog, size, dy], li) => {
      const set = spr.map(s => hazed(s, fog));
      const th = full * size;
      for (let x = -th; x < W + th; x += th * rnd(0.14, 0.34)) {
        const k = 0.55 + 0.75 * fbm((x / full) * 5 + li * 9, li * 4 + 0.5, 3);
        tree(set[Math.floor(R() * 4)], x, HZ + full * dy + rnd(-1, 2), th * k * rnd(0.8, 1.15));
      }
      mist(HZ + full * dy, full * 0.05, 0.55);
    });

    /* Snow field in perspective */
    const treeH = Math.min(full * 0.53, W * 1.2);
    const treeY = H - full * 0.045 - treeH * (1 - 566 / 600);
    {
      const s = Math.min(1, 2200 / W), w = Math.round(W * s), h = Math.round((H - HZ) * s);
      const m = NY.canvas(w, h), mg = m.getContext('2d'), im = mg.createImageData(w, h);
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
          const lit = clamp(0.5 - dx * 0.42 + dz * 0.2, 0.06, 1.2);
          const grain = 0.93 + 0.14 * R();
          // Warm light of the garlands spilling around the tree, plus its own shadow
          const tx = (sx - W / 2) / treeH, ty = (sy - treeY) / treeH;
          const pool = Math.exp(-(tx * tx * 5.5 + ty * ty * 60)) * (0.85 + 0.3 * lit);
          const occ = 1 - 0.75 * Math.exp(-(tx * tx * 26 + (ty + 0.005) * (ty + 0.005) * 900));
          const b = (0.05 + 0.3 * lit) * grain;
          const o = (y * w + x) * 4;
          const r = tone((b * 0.62 + pool * 0.7) * occ), gg = tone((b * 0.83 + pool * 0.42) * occ), bb = tone((b * 1.3 + pool * 0.2) * occ);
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
      glow.addColorStop(0, 'rgba(255,160,70,.32)');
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

    /* Forest edges framing the clearing, far to near */
    const cabX = W / 2 - Math.max(treeH * 0.42, W * 0.2), cabY = HZ + (H - HZ) * 0.15, cabS = full * 0.062;
    const near = [];
    const clear = Math.min(0.36, (treeH * 0.42) / W + 0.05);
    const count = clamp(Math.round((W / full) * 26), 14, 60);
    for (let i = 0; i < count; i++) {
      const d = Math.pow(R(), 1.5); // 0 = far, 1 = near
      const side = i % 2 ? 1 : -1;
      const inner = clear + d * 0.1;
      const x = W / 2 + side * W * (inner + (0.54 - inner) * Math.pow(R(), 0.7));
      if (Math.abs(x - cabX) < cabS * (1 + d * 1.6)) continue; // keep the cabin in view
      const y = HZ + (H - HZ) * (0.07 + 0.42 * d);
      const h = Math.min(full * (0.13 + 0.3 * d) * rnd(0.8, 1.15), y * 1.04); // keep the top inside the sheet
      near.push({ d, x, y, h, k: Math.floor(R() * 4) });
    }
    near.sort((a, b) => a.d - b.d);
    const levels = [0.5, 0.34, 0.2, 0.08, 0].map(f => spr.map(s => (f ? hazed(s, f) : s)));
    cabin(cabX, cabY, cabS);
    const back = g;
    g = sheet(dpr);
    const FK = 0.25;
    const flex = sheet(FK); // red channel: how far each point may bend
    for (const t of near) {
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
    const fogs = [1, 2, 3].map(k => puff(k, [92, 112, 152]));
    const smoke = [4, 5].map(k => puff(k, [150, 162, 190]));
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
        for (let i = 0; i < 16; i++) {
          const k = (t / 11 + i / 16) % 1, z = cabS * (0.13 + k * 1.05);
          const x = cabX + cabS * (0.32 + 1.5 * k * k + 0.07 * k * Math.sin(t * 0.7 + i * 2.1));
          const y = cabY - cabS * (1 + 2 * k);
          airBack.save();
          airBack.globalAlpha = 0.5 * Math.min(1, k * 9) * Math.pow(1 - k, 1.4);
          airBack.translate(x, y);
          airBack.rotate(i * 1.7 + t * 0.06);
          airBack.drawImage(smoke[i % 2], -z, -z * 0.7, z * 2, z * 1.4);
          airBack.restore();
        }
        // Hearth light flickering over the windows
        airBack.globalAlpha = 0.1 + 0.05 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 11.9 + 1);
        airBack.fillStyle = '#ffb45c';
        for (const k of [-0.4, -0.05, 0.3]) airBack.fillRect(cabX + (k - 0.02) * cabS, cabY - cabS * 0.33, cabS * 0.18, cabS * 0.2);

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
