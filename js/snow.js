(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { rand } = NY;

  function sprite(soft) {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(soft ? 0.25 : 0.45, 'rgba(240,248,255,0.85)');
    rg.addColorStop(1, 'rgba(230,242,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 32, 32);
    return c;
  }

  // Falling snow in 3D-ish depth layers; near flakes are bigger, faster and softer.
  NY.Snow = class {
    constructor(canvas) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.sharp = sprite(false);
      this.soft = sprite(true);
      this.t = 0;
      this.flakes = [];
      this.resize();
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.c.width = Math.round(this.W * this.dpr);
      this.c.height = Math.round(this.H * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const n = NY.clamp(Math.round((this.W * this.H) / 2300), 250, 950);
      while (this.flakes.length < n) this.flakes.push(this.make(true));
      this.flakes.length = n;
    }

    make(anyY) {
      const z = Math.pow(Math.random(), 1.7); // 0 = far, 1 = near
      return {
        x: Math.random() * this.W,
        y: anyY ? Math.random() * this.H : -10,
        z,
        r: 0.6 + z * 3.8,
        vy: 22 + z * 75 + Math.random() * 14,
        sway: 8 + z * 30,
        ph: Math.random() * 6.283,
        fs: rand(0.4, 1.4),
        a: 0.4 + z * 0.55,
      };
    }

    shift(dy) {
      for (const f of this.flakes) f.y += dy * (0.3 + f.z * 1.3);
    }

    update(dt) {
      this.t += dt;
      const t = this.t;
      const wind = Math.sin(t * 0.13) * 22 + Math.sin(t * 0.047 + 1) * 14;
      const W = this.W, H = this.H;
      for (const f of this.flakes) {
        f.y += f.vy * dt;
        f.x += (wind * (0.4 + f.z) + Math.cos(t * f.fs + f.ph) * f.sway) * dt;
        // wrap modulo the screen height so camera moves don't bunch flakes into a line
        if (f.y > H + 12) { f.y -= H + 24; f.x = Math.random() * W; }
        else if (f.y < -12) { if (f.y < -40) { f.y += H + 24; f.x = Math.random() * W; } }
        if (f.x < -12) f.x = W + 12;
        else if (f.x > W + 12) f.x = -12;
      }
    }

    draw() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.W, this.H);
      for (const f of this.flakes) {
        ctx.globalAlpha = f.a;
        const s = f.r * 3.2;
        ctx.drawImage(f.z > 0.75 ? this.soft : this.sharp, f.x - s / 2, f.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    }
  };
})();
