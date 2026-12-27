(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { rand } = NY;

  // Night sky: pre-rendered gradient + stars + Milky Way + moon on a canvas 1.5x screen
  // height, scrolled with parallax by the camera. Twinkling stars and firework flashes
  // are drawn on top every frame.
  NY.Sky = class {
    constructor(canvas) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.flashes = [];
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
      grd.addColorStop(0, '#010209');
      grd.addColorStop(0.35, '#030923');
      grd.addColorStop(0.68, '#0a1644');
      grd.addColorStop(0.88, '#18296a');
      grd.addColorStop(1, '#2c3f82');
      g.fillStyle = grd;
      g.fillRect(0, 0, W, SH);

      // Milky Way: soft haze + dense faint stars along a diagonal band
      const ax = -0.1 * W, ay = SH * 0.05, bx = 1.1 * W, by = SH * 0.62;
      const len = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / len, ny = (bx - ax) / len;
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 90; i++) {
        const t = Math.random();
        const off = (Math.random() - 0.5) * SH * 0.16;
        const x = ax + (bx - ax) * t + nx * off;
        const y = ay + (by - ay) * t + ny * off;
        const r = rand(SH * 0.05, SH * 0.13);
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        const hue = Math.random() < 0.5 ? '120,140,255' : '170,120,230';
        rg.addColorStop(0, `rgba(${hue},0.035)`);
        rg.addColorStop(1, `rgba(${hue},0)`);
        g.fillStyle = rg;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const dense = Math.round((W * SH) / 1400);
      for (let i = 0; i < dense; i++) {
        const t = Math.random();
        const gauss = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
        const off = gauss * SH * 0.12;
        const x = ax + (bx - ax) * t + nx * off;
        const y = ay + (by - ay) * t + ny * off;
        g.fillStyle = `rgba(220,225,255,${rand(0.15, 0.55)})`;
        g.fillRect(x, y, rand(0.4, 1.1), rand(0.4, 1.1));
      }
      g.globalCompositeOperation = 'source-over';

      // Regular stars, fainter near the horizon
      const n = Math.round((W * SH) / 1100);
      for (let i = 0; i < n; i++) {
        const x = Math.random() * W;
        const y = Math.random() * SH;
        const fade = 1 - (y / SH) * 0.75;
        const big = Math.random() < 0.025;
        const r = big ? rand(1.1, 1.8) : rand(0.3, 1);
        const tint = NY.pick(['255,255,255', '210,225,255', '255,240,215', '190,210,255']);
        g.fillStyle = `rgba(${tint},${rand(0.35, 1) * fade})`;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        if (big) {
          const rg = g.createRadialGradient(x, y, 0, x, y, r * 6);
          rg.addColorStop(0, `rgba(${tint},${0.35 * fade})`);
          rg.addColorStop(1, `rgba(${tint},0)`);
          g.fillStyle = rg;
          g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
        }
      }

      // Moon (visible both from the ground view and the sky view)
      const mx = W * 0.88, my = this.H * 1.02;
      const mr = Math.max(22, Math.min(W, this.H) * 0.045);
      let rg = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 7);
      rg.addColorStop(0, 'rgba(200,215,255,0.22)');
      rg.addColorStop(0.4, 'rgba(150,170,255,0.06)');
      rg.addColorStop(1, 'rgba(150,170,255,0)');
      g.fillStyle = rg;
      g.fillRect(mx - mr * 7, my - mr * 7, mr * 14, mr * 14);
      rg = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
      rg.addColorStop(0, '#fffdf0');
      rg.addColorStop(0.7, '#efeacf');
      rg.addColorStop(1, '#d6d0b4');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(mx, my, mr, 0, Math.PI * 2);
      g.fill();
      g.save();
      g.beginPath();
      g.arc(mx, my, mr, 0, Math.PI * 2);
      g.clip();
      const craters = [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [0.05, 0.45, 0.12], [-0.4, 0.35, 0.1], [0.35, -0.4, 0.12], [0.0, -0.05, 0.08]];
      for (const [cx, cy, cr] of craters) {
        g.fillStyle = 'rgba(160,150,120,0.22)';
        g.beginPath();
        g.arc(mx + cx * mr, my + cy * mr, cr * mr, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      this.bg = bg;
      const tw = Math.round((W * SH) / 7000);
      this.tw = Array.from({ length: tw }, () => ({
        x: Math.random() * W,
        y: Math.random() * SH * 0.88,
        r: rand(0.7, 1.7),
        p: Math.random() * 6.283,
        s: rand(0.8, 3.2),
      }));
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

      ctx.fillStyle = '#fff';
      for (const s of this.tw) {
        const y = s.y + off;
        if (y < -4 || y > this.H + 4) continue;
        const a = 0.5 + 0.5 * Math.sin(t * s.s + s.p);
        ctx.globalAlpha = a * a * 0.95;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, 0, 6.283);
        ctx.fill();
      }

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
