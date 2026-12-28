(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { rand } = NY;

  const GLOW = 7; // glow radius in moon radii
  // The crescent is the disc minus a shifted circle, so its horns reach round like the letter C
  const SHADE = { x: 0.4, r: 0.86 }, TILT = 0.16; // offset and radius of the shade in moon radii, lean in radians
  // Lunar seas on the unit disc, north up: x, y, half-width, half-height, darkness
  const MARIA = [
    [-0.28, -0.48, 0.32, 0.27, 0.9], // Imbrium
    [0.27, -0.42, 0.19, 0.18, 0.95], // Serenitatis
    [0.45, -0.13, 0.25, 0.19, 1], // Tranquillitatis
    [0.8, -0.28, 0.09, 0.12, 0.95], // Crisium
    [0.72, 0.1, 0.13, 0.2, 0.8], // Fecunditatis
    [0.52, 0.27, 0.1, 0.1, 0.8], // Nectaris
    [-0.66, -0.12, 0.25, 0.42, 0.85], // Procellarum
    [-0.6, 0.41, 0.12, 0.12, 0.85], // Humorum
    [-0.25, 0.33, 0.24, 0.17, 0.75], // Nubium
    [0, -0.82, 0.42, 0.06, 0.55], // Frigoris
  ];
  // Bright ray craters: x, y, radius, ray length, brightness
  const RAYS = [
    [-0.13, 0.68, 0.045, 0.4, 0.26], // Tycho
    [-0.33, -0.16, 0.04, 0.13, 0.26], // Copernicus
    [-0.6, -0.13, 0.025, 0.09, 0.22], // Kepler
    [-0.68, -0.4, 0.025, 0.07, 0.28], // Aristarchus
  ];

  // Night sky: pre-rendered gradient + stars + Milky Way + moon on a canvas 1.5x screen
  // height, scrolled with parallax by the camera. Twinkling stars and firework flashes
  // are drawn on top every frame.
  NY.Sky = class {
    constructor(canvas) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.flashes = [];
      this.aurora = NY.buildAurora();
      this.resize();
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.c.width = Math.round(this.W * this.dpr);
      this.c.height = Math.round(this.H * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.build();
    }

    build() {
      const W = this.W;
      const SH = (this.SH = this.H * 1.5);
      const bg = document.createElement('canvas');
      bg.width = Math.round(W * this.dpr);
      bg.height = Math.round(SH * this.dpr);
      const g = bg.getContext('2d');
      g.scale(this.dpr, this.dpr);

      const grd = g.createLinearGradient(0, 0, 0, SH);
      grd.addColorStop(0, '#030617');
      grd.addColorStop(0.35, '#070d2c');
      grd.addColorStop(0.62, '#101452');
      grd.addColorStop(0.82, '#2a2580');
      grd.addColorStop(0.95, '#46349a');
      grd.addColorStop(1, '#46349a');
      g.fillStyle = grd;
      g.fillRect(0, 0, W, SH);

      // Milky Way: soft haze + dense faint stars along a diagonal band
      const ax = -0.1 * W, ay = SH * 0.05, bx = 1.1 * W, by = SH * 0.62;
      const len = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / len, ny = (bx - ax) / len;
      g.globalCompositeOperation = 'lighter';
      const { fbm } = NY.makeNoise(31);
      {
        const k = 0.25, w = Math.round(W * k), h = Math.round(SH * k);
        const m = NY.canvas(w, h), mg = m.getContext('2d'), im = mg.createImageData(w, h);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const X = x / k, Y = y / k;
            const off = ((X - ax) * nx + (Y - ay) * ny) / (SH * 0.15);
            const u = X / SH, v = Y / SH;
            const dust = NY.smooth(0.42, 0.66, fbm(u * 6 + 9, v * 6, 5)) * Math.exp(-off * off * 3);
            const a = Math.exp(-off * off) * (0.25 + 0.9 * fbm(u * 4, v * 4 + 5, 5)) * (1 - 0.75 * dust) * (1 - v * 0.8);
            const o = (y * w + x) * 4;
            im.data[o] = 150 + 40 * dust; im.data[o + 1] = 158; im.data[o + 2] = 190 - 40 * dust;
            im.data[o + 3] = 48 * a + Math.random();
          }
        }
        mg.putImageData(im, 0, 0);
        g.drawImage(m, 0, 0, W, SH);

        // Thin clouds: a horizontally seamless strip that drifts across the moon
        const cw = 640, ch = 200;
        const cl = NY.canvas(cw, ch), cg = cl.getContext('2d'), ci = cg.createImageData(cw, ch);
        for (let y = 0; y < ch; y++) {
          for (let x = 0; x < cw; x++) {
            const f = X => fbm(X * 0.011 + 40, y * 0.032 + 3, 6);
            const q = x / cw, n = f(x) * (1 - q) + f(x - cw) * q;
            const o = (y * cw + x) * 4, e = Math.sin((y / ch) * Math.PI);
            ci.data[o] = 104; ci.data[o + 1] = 122; ci.data[o + 2] = 160;
            ci.data[o + 3] = 125 * e * NY.smooth(0.46, 0.72, n);
          }
        }
        cg.putImageData(ci, 0, 0);
        this.clouds = cl;
      }
      // Moon (visible both from the ground view and the sky view); no stars shine through its dark side
      const mr = Math.max(26, Math.min(W, this.H) * 0.058);
      const margin = (W - Math.min(W * 0.94, 1250, this.H)) / 2; // free space beside the timer, see #countdown
      const mx = W * NY.MOON.x, beside = Math.min(mx, W - mx) + mr * 1.2 < margin;
      const my = SH - this.H * (1 - (beside ? NY.MOON.y : NY.MOON.low));
      const behind = (x, y) => Math.hypot(x - mx, y - my) < mr + 1;
      const dense = Math.round((W * SH) / 1400);
      for (let i = 0; i < dense; i++) {
        const t = Math.random();
        const gauss = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
        const off = gauss * SH * 0.12;
        const x = ax + (bx - ax) * t + nx * off;
        const y = ay + (by - ay) * t + ny * off;
        if (behind(x, y)) continue;
        g.fillStyle = `rgba(220,225,255,${rand(0.15, 0.55)})`;
        g.fillRect(x, y, rand(0.4, 1.1), rand(0.4, 1.1));
      }
      g.globalCompositeOperation = 'source-over';

      // Regular stars: many faint, very few bright; dimmed by the haze near the horizon
      const n = Math.round((W * SH) / 650);
      for (let i = 0; i < n; i++) {
        const x = Math.random() * W;
        const y = Math.random() * SH;
        if (behind(x, y)) continue;
        const fade = Math.pow(1 - y / SH, 0.8);
        const m = Math.pow(Math.random(), 7);
        const r = 0.35 + m * 0.95;
        const tint = NY.pick(['255,255,255', '205,220,255', '255,236,210', '185,205,255']);
        g.fillStyle = `rgba(${tint},${(0.2 + 0.8 * Math.sqrt(m)) * fade})`;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        if (m > 0.6) {
          const rg = g.createRadialGradient(x, y, 0, x, y, r * 5);
          rg.addColorStop(0, `rgba(${tint},${0.25 * fade})`);
          rg.addColorStop(1, `rgba(${tint},0)`);
          g.fillStyle = rg;
          g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
        }
      }

      this.disc = { img: this.moon(mr * this.dpr), glow: this.moonGlow(mr), x: mx, y: my, r: mr };

      this.bg = bg;
      const tw = Math.round((W * SH) / 14000);
      this.tw = Array.from({ length: tw }, () => ({
        x: Math.random() * W,
        y: Math.random() * SH * 0.75,
        r: rand(0.5, 1.1),
        p: Math.random() * 6.283,
        s: rand(0.8, 3.2),
      })).filter(q => Math.hypot(q.x - mx, q.y - my) > mr + 3); // none in front of the moon
    }

    // Moonlight scattered in frosty air: a tight bloom along the crescent and a wide faint haze
    moonGlow(r) {
      const R = (r * GLOW) / 2; // half the resolution is enough for something this soft
      const arc = [];
      for (let a = -1.8; a <= 1.81; a += 0.3) {
        const k = 0.5 + 0.5 * Math.cos(a), q = 0.98 - 0.26 * k, x = -q * Math.cos(a), y = q * Math.sin(a);
        arc.push([x * Math.cos(TILT) - y * Math.sin(TILT), x * Math.sin(TILT) + y * Math.cos(TILT), k]);
      }
      const sum = arc.reduce((s, p) => s + p[2], 0);
      const c = NY.canvas(R * 2, R * 2);
      const g = c.getContext('2d');
      const im = g.createImageData(c.width, c.height);
      for (let j = 0; j < c.height; j++) {
        for (let i = 0; i < c.width; i++) {
          const x = ((i + 0.5 - R) / r) * 2, y = ((j + 0.5 - R) / r) * 2;
          const d = Math.hypot(x, y), edge = 1 - NY.smooth(GLOW * 0.5, GLOW, d);
          let bloom = 0;
          for (const p of arc) bloom += p[2] * Math.exp(-Math.hypot(x - p[0], y - p[1]) * 3);
          bloom *= 0.85 / sum;
          const haze = 0.11 * Math.exp(-Math.hypot(x + 0.5, y) * 0.75);
          const a = (bloom + haze) * edge;
          const o = (j * c.width + i) * 4, w = bloom / (bloom + haze); // white core, cool haze
          im.data[o] = 165 + 80 * w;
          im.data[o + 1] = 190 + 58 * w;
          im.data[o + 2] = 250 + 5 * w;
          im.data[o + 3] = 255 * a + Math.random(); // dithered against banding
        }
      }
      g.putImageData(im, 0, 0);
      return c;
    }

    // Crescent shaped like the letter C, shaded per pixel: near-side maria, ray craters, small relief
    moon(r) {
      const s = Math.ceil(r * 2);
      const c = NY.canvas(s, s);
      const g = c.getContext('2d');
      const im = g.createImageData(s, s);
      const { fbm } = NY.makeNoise(12);
      const R = NY.mulberry32(8);
      const craters = Array.from({ length: 90 }, () => [R() * 1.8 - 0.9, R() * 1.8 - 0.9, 0.022 + 0.06 * Math.pow(R(), 3)]);
      for (let j = 0; j < s; j++) {
        for (let i = 0; i < s; i++) {
          const x = ((i + 0.5) / s) * 2 - 1, y = ((j + 0.5) / s) * 2 - 1;
          const d = Math.hypot(x, y);
          if (d >= 1) continue;
          // Noise-warped coordinates give the maria ragged shores
          const wx = x + 0.2 * (fbm(x * 3.5 + 4, y * 3.5 + 8, 5) - 0.5);
          const wy = y + 0.2 * (fbm(x * 3.5 + 24, y * 3.5 + 18, 5) - 0.5);
          let sea = 0;
          for (const [cx, cy, rx, ry, k] of MARIA) {
            sea += k * Math.exp(-0.9 * (Math.pow((wx - cx) / rx, 2) + Math.pow((wy - cy) / ry, 2)));
          }
          // Summed before thresholding, so neighbouring seas flow into each other
          const maria = NY.smooth(0.2, 0.95, sea + 0.5 * (fbm(x * 5 + 50, y * 5 + 40, 5) - 0.5)) * (0.75 + 0.5 * fbm(x * 4 + 70, y * 4, 4));
          let v = 0.98 - 0.25 * maria + 0.2 * (fbm(x * 8 + 30, y * 8 + 5, 5) - 0.5);
          for (const [cx, cy, cr] of craters) {
            const dx = x - cx, dy = y - cy, q = Math.hypot(dx, dy) / cr;
            // Walls: lit on the side facing the light, shaded on the other
            if (q < 1.3) v += 0.07 * Math.exp(-Math.pow((q - 0.9) / 0.25, 2)) * (1 + (dx + dy) / cr) - (q < 0.8 ? 0.035 : 0);
          }
          for (const [cx, cy, cr, len, k] of RAYS) {
            const dx = x - cx, dy = y - cy, q = Math.hypot(dx, dy);
            const an = Math.atan2(dy, dx);
            const streak = Math.pow(0.5 + 0.5 * Math.sin(an * 9 + 2.5 * Math.sin(an * 2 + cx * 9)), 3);
            v += k * (Math.exp(-q / (cr * 2)) + 0.6 * streak * Math.exp(-q / len));
            if (q < cr * 0.6) v -= k * 0.7;
          }
          const sx = x * Math.cos(TILT) + y * Math.sin(TILT), sy = y * Math.cos(TILT) - x * Math.sin(TILT);
          const lit = Math.hypot(sx - SHADE.x, sy) - SHADE.r; // how far the point is from the shade
          const day = NY.smooth(-0.02, 0.2, lit + 0.06 * (v - 0.9));
          const light = 0.8 + 0.24 * day;
          const l = NY.clamp(v * light, 0, 1.02);
          const o = (j * s + i) * 4;
          // White highlands, slightly bluish maria
          im.data[o] = 255 * Math.min(1, l * (1.04 - 0.07 * maria));
          im.data[o + 1] = 253 * Math.min(1, l * (1.03 - 0.02 * maria));
          im.data[o + 2] = 255 * Math.min(1, l * (1.04 + 0.03 * maria));
          im.data[o + 3] = 255 * Math.min(1, (1 - d) * r) * day;
        }
      }
      g.putImageData(im, 0, 0);
      return c;
    }

    flash(x, y, hue, strength) {
      if (this.flashes.length > 12) this.flashes.shift();
      this.flashes.push({ x, y, hue, a: strength });
    }

    shiftFlashes(dy) {
      for (const f of this.flashes) f.y += dy;
    }

    draw(cam, t, dt) {
      const ctx = this.ctx;
      const off = -(this.SH - this.H) * (1 - cam);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(this.bg, 0, off, this.W, this.SH);

      if (this.aurora) {
        this.aurora.draw(t);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.aurora.canvas, 0, off + this.SH * 0.08, this.W, this.SH * 0.84);
        ctx.globalCompositeOperation = 'source-over';
      }
      const m = this.disc; // over the aurora, which must not tint it
      const gr = m.r * GLOW;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(m.glow, m.x - gr, m.y - gr + off, gr * 2, gr * 2);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(m.img, m.x - m.r, m.y - m.r + off, m.r * 2, m.r * 2);

      ctx.fillStyle = '#fff';
      for (const s of this.tw) {
        const y = s.y + off;
        if (y < -4 || y > this.H + 4) continue;
        const a = 0.5 + 0.5 * Math.sin(t * s.s + s.p);
        ctx.globalAlpha = a * a * 0.8;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, 0, 6.283);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      const cw = Math.max(this.W, this.H * 1.4) * 1.3, cx = (t * 5) % cw;
      for (let x = cx - cw; x < this.W; x += cw) ctx.drawImage(this.clouds, x, off + this.H * 0.72, cw, this.H * 0.5);

      if (this.flashes.length) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1;
        const R = Math.max(this.W, this.H) * 0.8;
        for (let i = this.flashes.length - 1; i >= 0; i--) {
          const f = this.flashes[i];
          const rg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
          rg.addColorStop(0, `hsla(${f.hue},70%,60%,${f.a * 0.28})`);
          rg.addColorStop(0.5, `hsla(${f.hue},70%,50%,${f.a * 0.08})`);
          rg.addColorStop(1, `hsla(${f.hue},70%,50%,0)`);
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, this.W, this.H);
          f.a *= Math.exp(-dt * 3.5);
          if (f.a < 0.01) this.flashes.splice(i, 1);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
    }
  };
})();
