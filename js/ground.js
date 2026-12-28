(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { tone, smooth, clamp } = NY;

  // World units: X right, Z away from the viewer, heights up. Depth d is Z / FAR; d = 1 is the bottom of the window.
  const SPAN = 3.4, FAR = 2.4;
  const MOON = [0.77 * NY.MOON.side, 0.56, 0.3]; // direction towards the moon

  // Camera shared by everything that stands on the snow; screen coordinates are window pixels
  NY.groundView = function ({ W, H, HZ, full }) {
    const h = H - HZ, K = SPAN / full, EYE = (h / 0.9) * K;
    const depthAt = y => 1 / (0.1 + (0.9 * (y - HZ)) / h);
    return {
      W, H, HZ, full, h, K, EYE, depthAt,
      // Point of the plain under a screen position
      at: (x, y) => { const d = depthAt(y); return [(x - W / 2) * K * d, d * FAR]; },
      project: (X, Z, Y) => { const d = Z / FAR; return [W / 2 + X / (K * d), HZ + (h * ((1 - (Y || 0) / EYE) / d - 0.1)) / 0.9]; },
      pixels: (size, Z) => (size * FAR) / (K * Z),
      units: (px, Z) => (px * K * Z) / FAR,
    };
  };

  /**
   * Snow as a real height field: every column is marched from the viewer to the horizon,
   * so drifts hide what is behind them, catch the moonlight and cast shadows.
   *
   * o: { view, fbm, R, fog, dpr, amp, flats, roads, ridges, trees, lights, bank }; sizes are in world units
   *  amp(X, Z)               how high the drifts may grow at a place
   *  flats  { X, Z, r }      levelled round places
   *  roads  { pts, w }       trodden or cleared ways along a polyline of [X, Z], half width w
   *  ridges { pts, w, a }    low banks of snow, height a
   *  trees  { x, y, h, r }   spruces: base on the plain, height and skirt radius in pixels; get `base`, their screen y
   *  lights { X, Y, Z, c }   small lamps, linear colour
   *  bank   { x, y, r, crest }  bank around the main tree: radius in pixels, screen y of its front crest
   */
  NY.buildGround = function (o) {
    const { fbm, R, view } = o;
    const { W, H, HZ, full, h, K, EYE, depthAt } = view;
    const rnd = (a, b) => a + (b - a) * R();
    const s = Math.min(o.dpr || 1, 1900 / W), w = Math.round(W * s);

    /* Height grid: one row per half pixel of the plain, nearest first */
    const V0 = 1.5, n = Math.round(h * V0 * s * 2);
    const dep = new Float32Array(n), G = new Float32Array(n * w), contact = new Float32Array(n * w).fill(1), pack = new Float32Array(n * w).fill(1);
    for (let j = 0; j < n; j++) dep[j] = 1 / (0.1 + 0.9 * V0 * (1 - j / (n - 1)));
    const rowOf = d => ((V0 - (1 / d - 0.1) / 0.9) / V0) * (n - 1);
    const colOf = (X, d) => (X / (K * d) + W / 2) * s;
    const worldX = (x, d) => (x - W / 2) * K * d;
    // Visits the cells of a world rectangle: fn(index, X, Z)
    const within = (X0, X1, Z0, Z1, fn) => {
      const j0 = Math.max(0, Math.floor(rowOf(Math.max(dep[0], Z0 / FAR))));
      const j1 = Math.min(n - 1, Math.ceil(rowOf(Math.min(dep[n - 1], Z1 / FAR))));
      for (let j = j0; j <= j1; j++) {
        const d = dep[j];
        const i0 = Math.max(0, Math.floor(colOf(X0, d))), i1 = Math.min(w - 1, Math.ceil(colOf(X1, d)));
        for (let i = i0; i <= i1; i++) fn(j * w + i, worldX(i / s, d), d * FAR);
      }
    };
    const around = (X, Z, r, fn) => within(X - r, X + r, Z - r, Z + r, (c, x, z) => {
      const q = Math.hypot(x - X, z - Z);
      if (q < r) fn(c, q);
    });
    // Cells within r of a polyline: fn(index, distance)
    const along = (pts, r, fn) => {
      for (let k = 1; k < pts.length; k++) {
        const [ax, az] = pts[k - 1], [bx, bz] = pts[k], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz;
        within(Math.min(ax, bx) - r, Math.max(ax, bx) + r, Math.min(az, bz) - r, Math.max(az, bz) + r, (c, x, z) => {
          const t = clamp(((x - ax) * ux + (z - az) * uz) / l2, 0, 1);
          const q = Math.hypot(x - ax - ux * t, z - az - uz * t);
          if (q < r) fn(c, q);
        });
      }
    };

    // Rolling drifts with softer lumps on top
    for (let j = 0; j < n; j++) {
      const d = dep[j], Z = d * FAR, detail = smooth(7, 2.5, d);
      for (let i = 0; i < w; i++) {
        const X = worldX(i / s, d);
        const bend = fbm(X * 0.5 + 9, Z * 0.5 + 3, 2) * 1.6;
        const big = fbm(X * 0.75 + bend + 40, Z * 1.15 + bend + 20, 2);
        G[j * w + i] = o.amp(X, Z) * (smooth(0.22, 0.85, big) + 0.24 * detail * fbm(X * 2.7 + 7, Z * 3.6 + bend * 2, 3));
      }
    }
    // Puffy heaps
    const heaps = Math.round(clamp((W / full) * 46, 26, 110));
    for (let k = 0; k < heaps; k++) {
      const d = 1 / (0.1 + 0.9 * rnd(0.12, 1.25)), X = worldX(rnd(-0.05, 1.05) * W, d);
      const r = rnd(0.16, 0.5), a = r * rnd(0.6, 1.1) * o.amp(X, d * FAR);
      around(X, d * FAR, r, (c, q) => { const m = 1 - (q * q) / (r * r); G[c] += a * m * m; });
    }
    for (const f of o.flats) around(f.X, f.Z, f.r * 1.8, (c, q) => { G[c] *= smooth(f.r * 0.8, f.r * 1.8, q); });

    // Snow is pushed aside from the roads into low banks
    const way = new Float32Array(n * w).fill(9), wide = new Float32Array(n * w);
    for (const r of o.roads) along(r.pts, r.w * 2.2, (c, q) => { if (q / r.w < way[c]) { way[c] = q / r.w; wide[c] = r.w; } });
    const bank = new Float32Array(n * w);
    for (const r of o.ridges) along(r.pts, r.w * 2.5, (c, q) => { bank[c] = Math.max(bank[c], r.a * Math.exp(-(q * q) / (r.w * r.w))); });
    for (let j = 0; j < n; j++) {
      const Z = dep[j] * FAR;
      for (let i = 0; i < w; i++) {
        const c = j * w + i, q = way[c];
        if (q > 2.2 && !bank[c]) continue;
        const rough = 0.6 + 0.8 * fbm(worldX(i / s, dep[j]) * 4 + 3, Z * 4, 2);
        const clear = smooth(0.8, 1.25, q);
        G[c] = G[c] * clear + bank[c] * rough * clear;
        if (q > 2.2) continue;
        G[c] += Math.min(0.09, wide[c] * 0.35) * Math.exp(-((q - 1.4) * (q - 1.4)) / 0.09) * rough;
        if (wide[c] > 0.3) G[c] -= 0.012 * Math.exp(-((q - 0.45) * (q - 0.45)) / 0.012); // wheel ruts
        const track = wide[c] > 0.3 ? Math.exp(-((q - 0.45) * (q - 0.45)) / 0.012) : 0;
        pack[c] = 0.7 - 0.24 * track * rough + 0.3 * clear; // trodden snow is darker
      }
    }

    // Every spruce stands on the snow as it is and is then half buried by a drift
    const drift = new Float32Array(n * w);
    for (const t of o.trees) {
      t.d = depthAt(t.y);
      t.wr = t.r * K * t.d;
      const X = worldX(t.x, t.d), Z = t.d * FAR, a = t.wr * rnd(0.46, 0.62);
      const at = Math.round(rowOf(t.d)) * w + clamp(Math.round(t.x * s), 0, w - 1);
      t.base = t.y - G[at] / (K * t.d);
      around(X, Z, t.wr * 2.3, (c, q) => {
        drift[c] = Math.max(drift[c], a * smooth(t.wr * 2.3, t.wr * 0.7, q));
        contact[c] = Math.min(contact[c], 1 - 0.6 * smooth(t.wr * 1.35, t.wr * 0.6, q));
      });
    }
    for (let j = 0; j < n; j++) {
      const Z = dep[j] * FAR;
      for (let i = 0; i < w; i++) {
        const c = j * w + i;
        if (drift[c]) G[c] += drift[c] * (0.7 + 0.6 * fbm(worldX(i / s, dep[j]) * 3.1 + 5, Z * 3.1, 2));
      }
    }
    {
      const b = o.bank, d = depthAt(b.y), r = b.r * K * d, front = d - r / FAR;
      const top = EYE * (1 - front * (0.1 + (0.9 * (b.crest - HZ)) / h));
      const X = worldX(b.x, d), Z = d * FAR;
      around(X, Z, r * 1.7, (c, q) => {
        const u = q / r - 1;
        const wave = 0.8 + 0.4 * fbm((c % w) * 0.011 / s, 3.3, 2);
        G[c] += top * wave * (u < 0 ? 0.18 + 0.82 * Math.exp(-(u * u) / 0.02) : Math.exp(-(u * u) / 0.07));
        contact[c] = Math.min(contact[c], 1 - 0.5 * smooth(r * 0.95, r * 0.5, q));
      });
    }

    // Height of the finished snow, or -1 nearer or farther than the grid
    const heightAt = (X, Z) => {
      const d = Z / FAR;
      const j = Math.round(rowOf(d)), i = clamp(Math.round(colOf(X, d)), 0, w - 1); // the snow goes on past the sides
      return j < 0 || j >= n ? -1 : G[j * w + i];
    };

    /* Moon shadows of the drifts and the spruces, soft enough for a coarse grid */
    const Q = 3, sw = Math.ceil(w / Q) + 2, shn = Math.ceil(n / Q) + 2, sh = new Float32Array(sw * shn);
    const cones = o.trees.map(t => ({ X: worldX(t.x, t.d), Z: t.d * FAR, h: t.h * K * t.d, r: t.wr }));
    const flat2 = MOON[0] * MOON[0] + MOON[2] * MOON[2], flat = Math.sqrt(flat2);
    for (let j = 0; j < shn; j++) {
      const jj = Math.min(n - 1, j * Q), d = dep[jj], Z = d * FAR;
      for (let i = 0; i < sw; i++) {
        const ii = Math.min(w - 1, i * Q), X = worldX(ii / s, d), Y = G[jj * w + ii];
        let k = 1;
        for (let l = 0.03; l < 1.6; l *= 1.4) {
          const over = heightAt(X + MOON[0] * l, Z + MOON[2] * l) - (Y + MOON[1] * l);
          k = Math.min(k, 1 - smooth(-0.01 - 0.05 * l, 0.01 + 0.07 * l, over));
        }
        for (const c of cones) {
          const ax = c.X - X, az = c.Z - Z, l = (ax * MOON[0] + az * MOON[2]) / flat2;
          if (l < 0 || l > 5) continue;
          const miss = Math.abs(ax * MOON[2] - az * MOON[0]) / flat;
          const rad = c.r * (1 - (Y + MOON[1] * l) / c.h);
          if (rad <= 0) continue;
          const soft = 0.05 + 0.1 * l;
          k = Math.min(k, 1 - 0.8 * smooth(rad + soft, rad - soft, miss) * smooth(5, 1.4, l));
        }
        sh[j * sw + i] = k;
      }
    }
    const shadow = (i, j) => {
      const x = i / Q, y = j / Q, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, c = yi * sw + xi;
      return (sh[c] * (1 - fx) + sh[c + 1] * fx) * (1 - fy) + (sh[c + sw] * (1 - fx) + sh[c + sw + 1] * fx) * fy;
    };

    // `far` is the squared distance at which a lamp fades out completely
    const lights = o.lights.map(l => Object.assign({ soft: 0.02, far: Math.max(...l.c) / 0.006 }, l));

    const col = [0, 0, 0];
    const shade = (i, j) => {
      const d = dep[j], X = worldX(i / s, d), Z = d * FAR, c = j * w + i, Y = G[c];
      const e = Math.max(0.02, 1.5 * K * d / s);
      const step = Math.max(1, Math.round(e / ((K * d) / s)));
      const il = Math.max(0, i - step), ir = Math.min(w - 1, i + step);
      const hx = (G[j * w + ir] - G[j * w + il]) / (((ir - il) / s) * K * d);
      const jn = Math.max(0, j - 2), jf = Math.min(n - 1, j + 2);
      const near = G[jn * w + clamp(Math.round(colOf(X, dep[jn])), 0, w - 1)];
      const far = G[jf * w + clamp(Math.round(colOf(X, dep[jf])), 0, w - 1)];
      const hz = (far - near) / ((dep[jf] - dep[jn]) * FAR);
      const len = 1 / Math.hypot(hx, 1, hz), nx = -hx * len, ny = len, nz = -hz * len;

      // Hollows see less of the sky
      const a = 0.16;
      let ring = 0, cnt = 0;
      for (const [u, v] of [[a, 0], [-a, 0], [0, a], [0, -a]]) {
        const q = heightAt(X + u, Z + v);
        if (q >= 0) { ring += q; cnt++; }
      }
      const open = clamp(1 - ((cnt ? ring / cnt : Y) - Y) * 9, 0.45, 1.25) * contact[c];
      const moon = Math.max(0, nx * MOON[0] + ny * MOON[1] + nz * MOON[2]) * shadow(i, j) * (0.5 + 0.5 * contact[c]);
      const sky = (0.55 + 0.45 * ny + 0.25 * nx * NY.MOON.side) * open;
      const soil = pack[c];
      col[0] = moon * 0.5 + sky * 0.06;
      col[1] = moon * 0.6 + sky * 0.075;
      col[2] = moon * 1.02 + sky * 0.33;
      for (const l of lights) {
        const lx = l.X - X, ly = l.Y - Y, lz = l.Z - Z;
        const r2 = lx * lx + ly * ly + lz * lz;
        if (r2 > l.far) continue;
        const k = (Math.max(0, (nx * lx + ny * ly + nz * lz) / Math.sqrt(r2) + 0.15) / 1.15 / (r2 + l.soft)) * open * (1 - r2 / l.far) * (1 - r2 / l.far);
        col[0] += l.c[0] * k; col[1] += l.c[1] * k; col[2] += l.c[2] * k;
      }
      for (let k = 0; k < 3; k++) col[k] *= soil;
      return col;
    };

    /* Paint: nearest cells first, each one fills only what rises above the previous ones */
    const TOPV = -0.1, rows = Math.round(h * (1 - TOPV) * s * 2), y0 = HZ + TOPV * h;
    const cv = NY.canvas(w, rows), g = cv.getContext('2d'), im = g.createImageData(w, rows);
    const seen = new Float32Array(w * rows).fill(99);
    for (let i = 0; i < w; i++) {
      let edge = rows, pr = 0, pg = 0, pb = 0, last = -2;
      for (let j = 0; j < n && edge > 0; j++) {
        const d = dep[j];
        const y = (((((1 - G[j * w + i] / EYE) / d - 0.1) / 0.9 - TOPV) / (1 - TOPV)) * rows);
        if (y >= edge) continue;
        const to = Math.max(0, Math.ceil(y));
        const [r, gg, b] = shade(i, j);
        if (last !== j - 1) { pr = r; pg = gg; pb = b; }
        const f = Math.pow(clamp(1 - (1 / d - 0.1) / 0.9, 0, 1), 3.2) * 0.85, alpha = 255 * smooth(10, 7.4, d);
        const span = edge - to;
        for (let q = edge - 1; q >= to; q--) {
          const m = (edge - q) / (span + 0.001), grain = 0.95 + 0.1 * R(), c = q * w + i, p = c * 4;
          im.data[p] = tone((pr + (r - pr) * m) * grain) * (1 - f) + o.fog[0] * f;
          im.data[p + 1] = tone((pg + (gg - pg) * m) * grain) * (1 - f) + o.fog[1] * f;
          im.data[p + 2] = tone((pb + (b - pb) * m) * grain) * (1 - f) + o.fog[2] * f;
          im.data[p + 3] = alpha;
          seen[c] = d;
        }
        pr = r; pg = gg; pb = b; last = j;
        edge = Math.min(edge, to);
      }
    }
    g.putImageData(im, 0, 0);

    /**
     * The snow lying in front of a round object: { x, y, r } is its base on the plain and radius in pixels.
     * Returns a patch covering the given window area; a painted one melts into the snow at its edges.
     */
    const ahead = (obj, ax, ay, bx, by, paint) => {
      const d = depthAt(obj.y), wr = obj.r * K * d;
      const x0 = clamp(Math.floor(ax * s), 0, w - 1), x1 = clamp(Math.ceil(bx * s), x0 + 1, w);
      const ky = rows / (H - y0);
      const r0 = clamp(Math.floor((ay - y0) * ky), 0, rows - 1), r1 = clamp(Math.ceil((by - y0) * ky), r0 + 1, rows);
      const c = NY.canvas(x1 - x0, r1 - r0), q = c.getContext('2d'), out = q.createImageData(c.width, c.height);
      for (let x = x0; x < x1; x++) {
        const dx = worldX(x / s, d) - worldX(obj.x, d);
        const cut = d - (Math.sqrt(Math.max(0, wr * wr - dx * dx)) * 0.9) / FAR;
        for (let y = r0; y < r1; y++) {
          const p = ((y - r0) * c.width + x - x0) * 4, src = y * w + x;
          if (paint) for (let k = 0; k < 3; k++) out.data[p + k] = im.data[src * 4 + k];
          let a = clamp((cut - seen[src]) / 0.012 + 0.5, 0, 1);
          if (paint) a *= smooth(x0, x0 + (x1 - x0) * 0.12, x) * smooth(x1, x1 - (x1 - x0) * 0.12, x) * smooth(r1, r0 + (r1 - r0) * 0.55, y);
          out.data[p + 3] = 255 * a;
        }
      }
      q.putImageData(out, 0, 0);
      return ctx => ctx.drawImage(c, x0 / s, y0 + r0 / ky, c.width / s, c.height / ky);
    };

    return {
      height: (X, Z) => Math.max(0, heightAt(X, Z)),
      draw(ctx) { ctx.drawImage(cv, 0, y0, W, H - y0); },
      // Hides the parts of an already painted object that are below the snow in front of it
      bury(ctx, obj, ax, ay, bx, by) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ahead(obj, ax, ay, bx, by, false)(ctx);
        ctx.restore();
      },
      cover(ctx, obj, ax, ay, bx, by) { ahead(obj, ax, ay, bx, by, true)(ctx); },
    };
  };
})();
