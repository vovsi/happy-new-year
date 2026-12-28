(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { smooth, clamp } = NY;
  const TAU = Math.PI * 2;
  const FOG = [54, 48, 138]; // haze colour near the horizon

  let sprites = null;
  // Snow-laden forest spruces, painted once and reused at different distances
  function forestSprites() {
    if (sprites) return sprites;
    sprites = [
      { seed: 3, width: 118 }, { seed: 21, width: 138 }, { seed: 34, width: 104 }, { seed: 55, width: 128 }, { seed: 89, width: 134 },
    ].map(o => {
      const s = 1.3, c = NY.canvas(400 * s, 600 * s), g = c.getContext('2d');
      g.scale(s, s);
      NY.paintConifer(g, Object.assign({ branches: 330, needles: 2.1, needleW: 0.72, needleLen: 5.8, snow: 1.3, snowDabs: 2.1 }, o));
      c.skirt = o.width / 600; // radius of the lowest branches in tree heights
      return c;
    });
    return sprites;
  }

  // Spruces fading into the haze, cached by its amount
  const hazy = new Map();
  function hazed(amount) {
    const key = Math.round(amount * 50) / 50;
    if (!key) return forestSprites();
    if (!hazy.has(key)) {
      hazy.set(key, forestSprites().map(src => {
        const c = NY.canvas(src.width, src.height), g = c.getContext('2d');
        g.drawImage(src, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = `rgba(${FOG},${key})`;
        g.fillRect(0, 0, c.width, c.height);
        c.skirt = src.skirt;
        return c;
      }));
    }
    return hazy.get(key);
  }

  // Wooded hills, a village and deep moonlit snow, painted to fit the current window.
  // `front` gets the snow lying before the main tree.
  NY.buildLandscape = function (container, front) {
    const R = NY.mulberry32(7);
    const rnd = (a, b) => a + (b - a) * R();
    const { fbm } = NY.makeNoise(5);
    const W = container.clientWidth || window.innerWidth;
    const H = container.clientHeight || window.innerHeight / 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const sheet = k => {
      const cv = NY.canvas(W * k, H * k), q = cv.getContext('2d');
      q.scale(k, k);
      q.imageSmoothingQuality = 'high';
      return q;
    };
    const HZ = H * 0.5; // horizon line
    const full = H * 2;  // window height
    const view = NY.groundView({ W, H, HZ, full });
    const back = sheet(dpr);

    NY.paintHills(back, { view, fbm, R, fog: FOG, dpr, sprites: hazed });

    /* What stands on the snow: the main tree (painted in tree.js), lanterns, snowmen, forest edges */
    const treeH = Math.min(full * 0.53, W * 1.2);
    const treeY = H - full * 0.045 - treeH * (1 - 566 / 600);
    const [, treeZ] = view.at(W / 2, treeY);
    const treeU = view.units(treeH, treeZ);

    // On narrow windows the snowmen come forward, before the branches of the main tree
    const manX = Math.min(treeH * 0.5, W / 2 - treeH * 0.085), beside = manX > treeH * 0.4;
    const snowmen = [
      { m: -1, size: 0.25, hat: 'top', cloth: ['#7c1420', '#e0434a'] },
      { m: 1, size: 0.22, hat: 'knit', cloth: ['#0f4d3a', '#2fae74'] },
    ].map(o => Object.assign(o, {
      x: W / 2 + o.m * manX, y: treeY + treeH * (beside ? -0.035 : 0.045), h: treeH * o.size, r: treeH * o.size * 0.25,
    }));
    const lanterns = [[-0.36, 0.012, 0.115], [0.36, 0.012, 0.115], [-0.66, 0.024, 0.14], [0.66, 0.024, 0.14]]
      .map(([dx, dy, k]) => ({ x: W / 2 + dx * treeH, y: treeY + dy * full, s: k * treeH }))
      .filter(l => l.x > l.s * 0.5 && l.x < W - l.s * 0.5 && snowmen.every(o => Math.abs(o.x - l.x) > o.r + l.s * 0.3));

    const near = [];
    const clear = Math.min(0.37, (treeH * 0.42) / W + 0.06);
    const count = clamp(Math.round((W / full) * 24), 14, 56);
    for (let i = 0; i < count; i++) {
      const d = 0.12 + 0.88 * Math.pow(R(), 1.3); // 0 = far, 1 = near
      const side = i % 2 ? 1 : -1;
      const inner = Math.max(clear + d * 0.08, d < 0.62 ? 0.45 : 0); // the village stays in view
      const x = W / 2 + side * W * (inner + (0.55 - inner) * Math.pow(R(), 0.8));
      const y = HZ + (H - HZ) * (0.07 + 0.44 * d);
      const k = Math.floor(R() * 5), h = Math.min(full * (0.13 + 0.3 * d) * rnd(0.8, 1.15), y * 1.03); // keep the top inside the sheet
      if (near.some(o => Math.hypot(o.x - x, (o.y - y) * 4) < h * 0.2)) continue;
      near.push({ d, x, y, h, k, r: h * forestSprites()[k].skirt * 0.92 });
    }
    near.sort((a, b) => a.y - b.y);

    const village = NY.planVillage(view, R);
    const spots = lanterns.map(l => view.at(l.x, l.y));
    const ground = NY.buildGround({
      view, fbm, R, fog: FOG, dpr,
      amp(X, Z) {
        const open = 0.1 + 0.24 * smooth(0.9, 3, Math.abs(X) / treeU * 2.4);
        return open + (0.035 - open) * smooth(village.front - 1.9, village.front - 0.2, Z) + 0.2 * smooth(village.back, village.back + 5, Z);
      },
      flats: [{ X: 0, Z: treeZ, r: treeU * 0.32 }].concat(spots.map(([X, Z]) => ({ X, Z, r: 0.2 }))),
      roads: village.roads,
      ridges: village.ridges,
      trees: near.concat(snowmen),
      lights: village.lights.concat(
        spots.map(([X, Z], i) => ({ X, Y: view.units(lanterns[i].s * 0.35, Z), Z: Z - 0.05, c: [0.075, 0.03, 0.006], soft: 0.012 })),
        [-0.3, 0.3].map(u => ({ X: u * treeU, Y: treeU * 0.2, Z: treeZ - treeU * 0.12, c: [0.34, 0.15, 0.035], soft: 0.12 })),
        [{ X: 0, Y: treeU * 0.5, Z: treeZ - treeU * 0.2, c: [0.5, 0.22, 0.09], soft: 0.3 }]),
      bank: { x: W / 2, y: treeY, r: treeH * 0.3, crest: treeY + treeH * 0.031 },
    });
    ground.draw(back);

    const lamps = []; // small lights: { x, y, c, r, h }
    // Is the point behind one of the spruces of the forest edges?
    const covered = (x, y) => near.some(o => y < o.base && Math.abs(x - o.x) < 0.24 * o.h * (1 - (o.base - y) / o.h));
    const town = sheet(dpr);
    const alive = NY.paintVillage(town, village, { view, ground, fbm, fog: FOG, dpr, spruce: (k, haze) => hazed(haze)[k % 5] });
    back.drawImage(town.canvas, 0, 0, W, H);
    for (const l of alive.lamps) if (!covered(l.x, l.y)) lamps.push(Object.assign(l, { c: 0 }));

    /* Forest edges framing the clearing, far to near; their feet are deep in the snow */
    const g = sheet(dpr);
    const FK = 0.25;
    const flex = sheet(FK); // red channel: how far each point may bend
    const levels = [0.3, 0.2, 0.1, 0.04, 0];
    for (const t of near) {
      const w = (t.h * 400) / 600, top = t.base - t.h * 0.91;
      g.drawImage(hazed(levels[Math.min(4, Math.floor(t.d * 6))])[t.k], t.x - w / 2, top, w, t.h);
      ground.bury(g, t, t.x - t.h * 0.3, t.base - t.h * 0.3, t.x + t.h * 0.3, t.base + t.h * 0.1);
      const fl = flex.createLinearGradient(0, t.base, 0, t.base - t.h);
      fl.addColorStop(0.15, '#000');
      fl.addColorStop(1, `rgb(${Math.round(255 * Math.min(1, t.h / (full * 0.48)))},0,0)`);
      flex.fillStyle = fl;
      flex.beginPath();
      flex.moveTo(t.x - t.h * 0.3, t.base);
      flex.lineTo(t.x - t.h * 0.08, t.base - t.h * 1.03);
      flex.lineTo(t.x + t.h * 0.08, t.base - t.h * 1.03);
      flex.lineTo(t.x + t.h * 0.3, t.base);
      flex.fill();
    }

    for (const o of snowmen) {
      NY.paintSnowman(g, o.x, o.base + o.h * 0.06, o.h, { fbm, warm: -o.m, look: -o.m, hat: o.hat, cloth: o.cloth, dpr });
      ground.bury(g, o, o.x - o.h * 0.5, o.base - o.h * 0.5, o.x + o.h * 0.5, o.base + o.h * 0.2);
    }

    /* Candle lanterns standing in the snow around the tree */
    lanterns.forEach((l, i) => { l.y = view.project(...spots[i], ground.height(...spots[i]) - 0.02)[1]; });
    for (const { x, y, s: z } of lanterns) {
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
      const metal = g.createLinearGradient(x - (NY.MOON.side * w) / 2, 0, x + (NY.MOON.side * w) / 2, 0);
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

    // The drift before the main tree goes over it, so that the gifts sink into the snow
    const drift = sheet(dpr);
    ground.cover(drift, { x: W / 2, y: treeY, r: treeH * 0.285 }, W / 2 - treeH * 0.34, treeY - treeH * 0.12, W / 2 + treeH * 0.34, H);
    front.innerHTML = '';
    front.appendChild(drift.canvas);

    /* Frost glints on the nearest snow */
    back.fillStyle = '#eaf2ff';
    for (let i = 0; i < W * 0.35; i++) {
      const v = Math.sqrt(R());
      back.globalAlpha = rnd(0.1, 0.7) * v;
      back.beginPath();
      back.arc(R() * W, HZ + (H - HZ) * (0.35 + 0.65 * v), rnd(0.25, 0.75), 0, TAU);
      back.fill();
    }
    back.globalAlpha = 1;

    const glc = NY.canvas(forest.canvas.width, forest.canvas.height);
    const wind = !NY.still && NY.windLayer(glc, [forest.canvas, flex.canvas], `${NY.GUST_GLSL}
vec4 shade(vec2 uv) {
  vec2 px = uv * vec2(${W.toFixed(1)}, ${H.toFixed(1)}) / ${full.toFixed(1)};
  float f = texture2D(t1, uv).r, g = gust(t - px.x * 1.5);
  float bend = f * f * (.0030 * sin(t * .8 + px.x * 9.) + .0012 * sin(t * 1.7 + px.x * 23.)) * g;
  vec2 d = vec2(bend, 0.);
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
        alive.pipes.forEach(([hx, hy, hs], vi) => {
          for (let i = 0; i < 12; i++) {
            const k = (t / 11 + i / 12 + vi * 0.37) % 1, z = hs * (0.1 + k * 0.8);
            airBack.save();
            airBack.globalAlpha = 0.5 * Math.min(1, k * 9) * Math.pow(1 - k, 1.4);
            airBack.translate(hx + hs * (1.5 * k * k + 0.07 * k * Math.sin(t * 0.7 + i * 2.1)), hy - hs * 1.8 * k);
            airBack.rotate(i * 1.7 + t * 0.06);
            airBack.drawImage(smoke[i % 2], -z, -z * 0.7, z * 2, z * 1.4);
            airBack.restore();
          }
        });
        // Hearth light flickering in the windows
        airBack.fillStyle = '#ffc070';
        alive.panes.forEach(([x, y, w, h], i) => {
          const vi = Math.floor(i / 3);
          airBack.globalAlpha = 0.14 + 0.06 * Math.sin(t * 7.3 + vi) + 0.06 * Math.sin(t * 11.9 + vi * 2);
          airBack.fillRect(x, y, w, h);
        });

        airFront.globalCompositeOperation = 'lighter';
        lamps.forEach((l, i) => {
          NY.drawLamp(airFront, l.x, l.y, l.c, l.r, l.h, 0.85 + 0.1 * Math.sin(t * (1 + (i % 5) * 0.23) + i * 2.4), 0.95);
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
