(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { rand, pick } = NY;
  const TAU = Math.PI * 2;

  const HUES = [0, 18, 38, 50, 120, 160, 195, 220, 265, 300, 330];
  const TYPES = [
    ['peony', 14], ['chrys', 12], ['double', 10], ['ring', 8], ['willow', 9], ['palm', 7],
    ['crackle', 8], ['strobe', 6], ['kamuro', 7], ['multi', 9], ['heart', 3], ['saturn', 5],
  ];
  const TOTAL_W = TYPES.reduce((s, t) => s + t[1], 0);
  function pickType() {
    let r = Math.random() * TOTAL_W;
    for (const [t, w] of TYPES) if ((r -= w) <= 0) return t;
    return 'peony';
  }

  NY.Fireworks = class {
    constructor(canvas, sky, audio) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.sky = sky;
      this.audio = audio;
      this.parts = [];
      this.rockets = [];
      this.glows = [];
      this.queue = [];
      this.sprites = new Map();
      this.active = false;
      this.finale = false;
      this.t = 0;
      this.next = 0;
      this.idle = 0;
      this.crackles = 0;
      this.cracklePan = 0;
      this.resize();
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.c.width = Math.round(this.W * this.dpr);
      this.c.height = Math.round(this.H * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    sprite(hue, sat) {
      const h = Math.round(hue / 10) * 10;
      const key = h + '|' + sat;
      let s = this.sprites.get(key);
      if (s) return s;
      s = document.createElement('canvas');
      s.width = s.height = 64;
      const g = s.getContext('2d');
      const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg.addColorStop(0, `hsla(${h},${sat}%,97%,1)`);
      rg.addColorStop(0.15, `hsla(${h},${sat}%,78%,0.95)`);
      rg.addColorStop(0.4, `hsla(${h},${sat}%,58%,0.35)`);
      rg.addColorStop(1, `hsla(${h},${sat}%,50%,0)`);
      g.fillStyle = rg;
      g.fillRect(0, 0, 64, 64);
      this.sprites.set(key, s);
      return s;
    }

    start(opening) {
      this.active = true;
      this.finale = false;
      this.t = 0;
      this.next = opening ? 5.5 : 0.4;
      if (opening) {
        // Opening salvo: rockets fly up past the timer, the camera follows them
        this.queue.push({ at: 0.2, opts: { x: this.W * 0.3, type: 'peony', ty: this.H * 0.15 } });
        this.queue.push({ at: 0.45, opts: { x: this.W * 0.7, type: 'chrys', ty: this.H * 0.12 } });
        for (let i = 0; i < 7; i++) {
          this.queue.push({ at: 3.6 + i * 0.16, opts: { x: this.W * (0.15 + (i / 6) * 0.7), type: i % 2 ? 'chrys' : 'peony', ty: this.H * rand(0.15, 0.32) } });
        }
      }
    }

    stop() {
      this.active = false;
      this.queue.length = 0;
    }

    shift(dy) {
      if (!dy) return;
      for (const p of this.parts) { p.y += dy; p.py += dy; }
      for (const g of this.glows) g.y += dy;
      this.sky.shiftFlashes(dy);
    }

    launch(o) {
      o = o || {};
      const W = this.W, H = this.H;
      const x = o.x != null ? o.x : W * rand(0.1, 0.9);
      const ty = o.ty != null ? o.ty : H * rand(0.1, 0.42);
      const y = H + 10;
      const g = H * 0.45;
      const vy = -Math.sqrt(2 * g * (y - ty));
      const vx = (W / 2 - x) * rand(0, 0.12) + rand(-1, 1) * H * 0.03;
      const hue = o.hue != null ? o.hue : pick(HUES);
      this.rockets.push({
        x, y, vx, vy, g,
        type: o.type || pickType(),
        hue, hue2: (hue + rand(90, 200)) % 360,
        size: o.size || rand(0.85, 1.25),
      });
      this.audio.launch(this.pan(x), Math.random() < 0.3);
    }

    pan(x) { return (x / this.W) * 2 - 1; }

    salvo(n, type) {
      const base = this.t;
      const cx = rand(0.25, 0.75);
      for (let i = 0; i < n; i++) {
        this.queue.push({ at: base + i * rand(0.06, 0.16), opts: { type, x: this.W * NY.clamp(cx + (i - n / 2) * 0.07 + rand(-0.03, 0.03), 0.06, 0.94) } });
      }
    }

    burst(r) {
      const { x, y, type } = r;
      let hue = r.hue;
      const H = this.H;
      const Rr = H * 0.15 * r.size;
      const parts = this.parts;
      const base = { x, y, px: x, py: y, age: 0, size: 2, k: 1.6, g: H * 0.07, life: 1.8, hue, sat: 100, fade: 0.6, trail: false, emit: 0, crackle: false, strobe: false, flick: 0, ph: 0 };
      const add = o => { const p = Object.assign({}, base, o); p.ph = Math.random() * TAU; parts.push(p); };
      const sphere = (n, speed, f) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * TAU;
          const u = Math.random() * 2 - 1;
          const s = speed * Math.sqrt(1 - u * u) * rand(0.94, 1.06);
          add(Object.assign({ vx: Math.cos(a) * s, vy: Math.sin(a) * s }, f ? f(i) : null));
        }
      };
      let boom = 1;
      switch (type) {
        case 'peony':
          sphere(150, Rr * 1.6, () => ({ life: rand(1.3, 1.9), hue: hue + rand(-6, 6) }));
          break;
        case 'chrys':
          sphere(130, Rr * 1.7, () => ({ k: 1.7, trail: true, life: rand(1.6, 2.2), size: 1.6, flick: 0.65, hue: hue + rand(-6, 6) }));
          break;
        case 'double':
          sphere(110, Rr * 1.65, () => ({ life: rand(1.5, 2) }));
          sphere(60, Rr * 0.85, () => ({ hue: r.hue2, life: rand(1.2, 1.6), size: 2.2 }));
          break;
        case 'ring': {
          const n = 80, tilt = Math.random() * Math.PI, ys = rand(0.25, 0.85), s = Rr * 1.6;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            const ex = Math.cos(a), ey = Math.sin(a) * ys;
            add({ vx: (ex * Math.cos(tilt) - ey * Math.sin(tilt)) * s, vy: (ex * Math.sin(tilt) + ey * Math.cos(tilt)) * s, life: rand(1.5, 1.9), size: 2.2 });
          }
          sphere(25, Rr * 0.5, () => ({ hue: r.hue2, life: 1.2 }));
          break;
        }
        case 'saturn': {
          sphere(80, Rr * 1.0, () => ({ life: rand(1.6, 2) }));
          const n = 70, tilt = rand(-0.5, 0.5), s = Rr * 2;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            const ex = Math.cos(a), ey = Math.sin(a) * 0.22;
            add({ vx: (ex * Math.cos(tilt) - ey * Math.sin(tilt)) * s, vy: (ex * Math.sin(tilt) + ey * Math.cos(tilt)) * s, hue: r.hue2, life: rand(1.7, 2.1), size: 1.8 });
          }
          break;
        }
        case 'willow':
          hue = 42;
          sphere(110, Rr * 2.4, () => ({ k: 2.4, g: H * 0.11, life: rand(3, 4), hue: 42, sat: 90, size: 1.8, fade: 0.35, emit: 22 }));
          boom = 0.9;
          break;
        case 'kamuro':
          hue = 38;
          sphere(170, Rr * 2.2, () => ({ k: 2.2, g: H * 0.1, life: rand(3, 3.8), hue: 38, sat: 80, size: 2.1, fade: 0.4, emit: 10, flick: 0.5 }));
          boom = 1.2;
          break;
        case 'palm': {
          const n = 10;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rand(-0.1, 0.1);
            const s = Rr * 1.5 * rand(0.9, 1.1);
            add({ vx: Math.cos(a) * s, vy: Math.sin(a) * s - Rr * 0.3, k: 1.3, g: H * 0.1, life: rand(1.8, 2.3), size: 3.2, emit: 70, sat: 90, hue: 40 });
          }
          sphere(40, Rr * 0.6, () => ({ life: 1.2 }));
          break;
        }
        case 'crackle':
          hue = 48;
          sphere(100, Rr * 1.4, () => ({ hue: 48, sat: 70, k: 1.8, life: rand(1, 1.4), crackle: true, size: 1.8 }));
          break;
        case 'strobe':
          sphere(120, Rr * 1.5, () => ({ sat: 0, strobe: true, life: rand(2.2, 2.8), size: 1.8, fade: 0.8 }));
          hue = 210;
          break;
        case 'multi':
          sphere(160, Rr * 1.6, i => ({ hue: HUES[i % HUES.length], life: rand(1.4, 1.9) }));
          break;
        case 'heart': {
          const n = 90, s = (Rr * 1.5) / 17, rot = rand(-0.25, 0.25);
          hue = 340;
          for (let i = 0; i < n; i++) {
            const t = (i / n) * TAU;
            const hx = 16 * Math.pow(Math.sin(t), 3);
            const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            add({ vx: (hx * Math.cos(rot) - hy * Math.sin(rot)) * s, vy: (hx * Math.sin(rot) + hy * Math.cos(rot)) * s, hue: 340, g: H * 0.025, life: rand(1.8, 2.1), size: 2.2 });
          }
          break;
        }
      }
      this.sky.flash(x, y, hue, 0.8 * r.size);
      this.glows.push({ x, y, r: Rr * 1.1, a: 1, hue });
      this.audio.boom(this.pan(x), boom * r.size);
    }

    update(dt) {
      const H = this.H;
      if (this.active) {
        this.t += dt;
        if (this.t >= this.next) {
          if (!this.finale && Math.random() < 0.12) this.salvo(Math.floor(rand(4, 8)), pickType());
          else this.launch();
          if (this.finale && Math.random() < 0.3) this.launch();
          this.next = this.t + (this.finale ? rand(0.1, 0.3) : rand(0.35, 1.4));
        }
      }
      for (let i = this.queue.length - 1; i >= 0; i--) {
        if (this.queue[i].at <= this.t) { this.launch(this.queue[i].opts); this.queue.splice(i, 1); }
      }

      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const r = this.rockets[i];
        r.vy += r.g * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        for (let k = 0; k < 2; k++) {
          this.parts.push({ x: r.x, y: r.y, px: r.x, py: r.y, vx: rand(-25, 25), vy: rand(10, 70), k: 3, g: H * 0.2, life: rand(0.3, 0.7), age: 0, hue: 35, sat: 90, size: rand(0.9, 1.7), fade: 0.2, trail: false, emit: 0, crackle: false, strobe: false, flick: 0.4, ph: 0 });
        }
        if (r.vy > -H * 0.05) {
          this.burst(r);
          this.rockets[i] = this.rockets[this.rockets.length - 1];
          this.rockets.pop();
        }
      }

      const parts = this.parts;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        const kd = Math.exp(-p.k * dt);
        p.px = p.x;
        p.py = p.y;
        p.vx *= kd;
        p.vy = p.vy * kd + p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.age += dt;
        if (p.emit && Math.random() < p.emit * dt) {
          parts.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: rand(-12, 12), vy: rand(0, 30), k: 2, g: H * 0.12, life: rand(0.5, 1), age: 0, hue: p.hue, sat: p.sat, size: p.size * 0.6, fade: 0.1, trail: false, emit: 0, crackle: false, strobe: false, flick: 0.3, ph: 0 });
        }
        if (p.age >= p.life) {
          if (p.crackle) {
            for (let k = 0; k < 3; k++) {
              parts.push({ x: p.x, y: p.y, px: p.x, py: p.y, vx: rand(-70, 70), vy: rand(-70, 70), k: 5, g: 0, life: rand(0.05, 0.14), age: 0, hue: 50, sat: 20, size: 1.6, fade: 0.5, trail: false, emit: 0, crackle: false, strobe: false, flick: 0, ph: 0 });
            }
            this.crackles++;
            this.cracklePan = this.pan(p.x);
          }
          parts[i] = parts[parts.length - 1];
          parts.pop();
        }
      }
      if (this.crackles) {
        this.audio.crackle(this.crackles, this.cracklePan);
        this.crackles = 0;
      }
    }

    draw(dt) {
      const ctx = this.ctx, W = this.W, H = this.H;
      const empty = !this.parts.length && !this.rockets.length && !this.glows.length;
      if (empty) {
        this.idle += dt;
        if (this.idle > 1.5 && this.idle - dt <= 1.5) ctx.clearRect(0, 0, W, H);
        return;
      }
      this.idle = 0;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(0.8, dt * 60)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      for (let i = this.glows.length - 1; i >= 0; i--) {
        const g = this.glows[i];
        ctx.globalAlpha = g.a * 0.55;
        ctx.drawImage(this.sprite(g.hue, 90), g.x - g.r, g.y - g.r, g.r * 2, g.r * 2);
        g.a -= dt * 7;
        if (g.a <= 0) this.glows.splice(i, 1);
      }

      for (const r of this.rockets) {
        ctx.globalAlpha = 1;
        ctx.drawImage(this.sprite(40, 80), r.x - 6, r.y - 6, 12, 12);
      }

      for (const p of this.parts) {
        const f = p.age / p.life;
        let a = f < p.fade ? 1 : 1 - (f - p.fade) / (1 - p.fade);
        if (p.strobe) a *= Math.sin(p.age * 38 + p.ph) > 0.2 ? 1 : 0.05;
        if (p.flick && f > p.flick) a *= Math.random() < 0.5 ? 1 : 0.15;
        if (a <= 0.01) continue;
        const size = p.size * (1.25 - 0.5 * f);
        if (p.trail) {
          ctx.globalAlpha = a;
          ctx.strokeStyle = `hsl(${p.hue},${p.sat}%,${55 + 25 * (1 - f)}%)`;
          ctx.lineWidth = size;
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.globalAlpha = a;
        const s = size * 3.8;
        ctx.drawImage(this.sprite(p.hue, p.sat), p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  };
})();
