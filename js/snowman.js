(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { tone, clamp } = NY;
  const TAU = Math.PI * 2;
  const SIDE = NY.MOON.side;

  // A ball of packed snow, lit like the ground: cold light from the moon's side, warm lights from `warm` (-1 left, 1 right)
  function ball(rPx, warm, fbm, seed) {
    const s = Math.ceil(rPx * 2 + 4), c = NY.canvas(s, s), g = c.getContext('2d'), im = g.createImageData(s, s);
    for (let j = 0; j < s; j++) {
      for (let i = 0; i < s; i++) {
        const x = (i + 0.5 - s / 2) / rPx, y = -(j + 0.5 - s / 2) / rPx;
        const q = x * x + y * y, edge = clamp((1 - Math.sqrt(q)) * rPx + 0.5, 0, 1);
        if (!edge) continue;
        const z = Math.sqrt(Math.max(0, 1 - q));
        const lump = (fbm(x * 3 + seed, y * 3 + seed, 3) - 0.5) * 0.7;
        const moon = Math.max(0, x * SIDE * 0.62 + y * 0.6 + z * 0.4 + lump * 0.6);
        const glow = Math.max(0, x * warm * 0.8 - y * 0.1 + z * 0.35 + lump * 0.5);
        const sky = (0.62 + 0.38 * y) * (0.55 + 0.45 * z);
        const o = (j * s + i) * 4;
        im.data[o] = tone(moon * 0.55 + sky * 0.08 + glow * 0.34);
        im.data[o + 1] = tone(moon * 0.65 + sky * 0.1 + glow * 0.16);
        im.data[o + 2] = tone(moon * 1.05 + sky * 0.38 + glow * 0.04);
        im.data[o + 3] = 255 * edge;
      }
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  /**
   * Paints a snowman standing at x, y; `size` is its height without the hat.
   * o: { fbm, warm, look: 1 | -1 (where the carrot points), hat: 'top' | 'knit', cloth, dpr }
   */
  NY.paintSnowman = function (g, x, y, size, o) {
    const look = o.look, dpr = (o.dpr || 1) * 1.5;
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    g.lineCap = 'round';
    const put = (cy, r, seed) => {
      const b = ball(Math.max(4, r * size * dpr), o.warm, o.fbm, seed), k = b.width / (size * dpr);
      g.drawImage(b, -k / 2, -cy - k / 2, k, k);
    };
    const crease = (cy, r) => { // shade where two balls meet
      const l = g.createRadialGradient(0, 0, 0, 0, 0, r);
      l.addColorStop(0, 'rgba(18,16,58,.6)');
      l.addColorStop(1, 'rgba(18,16,58,0)');
      g.save();
      g.translate(0, -cy);
      g.scale(1, 0.3);
      g.fillStyle = l;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    };
    const arm = (m, lift) => {
      g.strokeStyle = '#2c1c17';
      const twig = (ax, ay, bx, by, w) => {
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(m * ax, -ay);
        g.quadraticCurveTo(m * (ax + bx) * 0.5, -(ay + by) * 0.5 + 0.02, m * bx, -by);
        g.stroke();
      };
      twig(0.13, 0.52, 0.36, 0.56 + lift, 0.017);
      twig(0.29, 0.55 + lift * 0.7, 0.34, 0.65 + lift, 0.011);
      twig(0.3, 0.55 + lift * 0.72, 0.4, 0.5 + lift, 0.011);
      g.strokeStyle = 'rgba(214,226,255,.75)';
      g.lineWidth = 0.007;
      g.beginPath();
      g.moveTo(m * 0.16, -0.532);
      g.quadraticCurveTo(m * 0.25, -(0.55 + lift * 0.5) + 0.01, m * 0.35, -(0.569 + lift));
      g.stroke();
    };

    put(0.19, 0.245, 1.3);
    crease(0.385, 0.15);
    arm(-look, 0.12);
    put(0.5, 0.17, 4.1);
    arm(look, 0.03);
    crease(0.645, 0.11);
    put(0.755, 0.125, 7.7);

    const coal = (cx, cy, r) => {
      g.fillStyle = '#100e17';
      g.beginPath();
      g.arc(cx, -cy, r, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(190,205,255,.55)';
      g.beginPath();
      g.arc(cx + SIDE * r * 0.3, -cy - r * 0.35, r * 0.3, 0, TAU);
      g.fill();
    };
    for (const v of [0.565, 0.5, 0.43]) coal(look * 0.022, v, 0.0155);
    const f = look * 0.022; // the face is turned a little
    coal(f - 0.042, 0.79, 0.0155);
    coal(f + 0.042, 0.79, 0.0155);
    for (let i = -2; i <= 2; i++) coal(f + i * 0.023, 0.7 + 0.0045 * i * i, 0.0075);
    const carrot = g.createLinearGradient(0, -0.785, 0, -0.735);
    carrot.addColorStop(0, '#ffa94d');
    carrot.addColorStop(1, '#c4500f');
    g.fillStyle = carrot;
    g.beginPath();
    g.moveTo(f, -0.778);
    g.quadraticCurveTo(f + look * 0.07, -0.765, f + look * 0.135, -0.742);
    g.quadraticCurveTo(f + look * 0.06, -0.735, f, -0.738);
    g.quadraticCurveTo(f - look * 0.018, -0.758, f, -0.778);
    g.fill();

    // Knitted scarf with a loose end
    const [dark, light] = o.cloth;
    const wool = g.createLinearGradient(-0.13 * SIDE, 0, 0.13 * SIDE, 0);
    wool.addColorStop(0, dark);
    wool.addColorStop(0.6, light);
    wool.addColorStop(1, dark);
    g.fillStyle = wool;
    g.beginPath();
    g.moveTo(-0.112, -0.672);
    g.quadraticCurveTo(0, -0.61, 0.112, -0.672);
    g.lineTo(0.128, -0.625);
    g.quadraticCurveTo(0, -0.555, -0.128, -0.625);
    g.fill();
    g.save();
    g.translate(-look * 0.075, -0.61);
    g.rotate(look * 0.12);
    g.fillRect(-0.029, 0, 0.058, 0.17);
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 0.011;
    for (const v of [0.115, 0.138]) { g.beginPath(); g.moveTo(-0.028, v); g.lineTo(0.028, v); g.stroke(); }
    g.strokeStyle = light;
    g.lineWidth = 0.007;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 0.0125, 0.17); g.lineTo(i * 0.0135, 0.193); g.stroke(); }
    g.restore();

    g.save();
    g.translate(0, -0.85);
    g.rotate(look * 0.09);
    if (o.hat === 'top') {
      const felt = g.createLinearGradient(-0.09 * SIDE, 0, 0.09 * SIDE, 0);
      felt.addColorStop(0, '#0d0c14');
      felt.addColorStop(0.7, '#33323f');
      felt.addColorStop(1, '#5c6079');
      g.fillStyle = felt;
      g.beginPath();
      g.ellipse(0, 0, 0.145, 0.028, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(-0.085, 0);
      g.lineTo(-0.093, -0.17);
      g.lineTo(0.093, -0.17);
      g.lineTo(0.085, 0);
      g.quadraticCurveTo(0, 0.026, -0.085, 0);
      g.fill();
      g.fillStyle = light;
      g.beginPath();
      g.moveTo(-0.0865, -0.045);
      g.quadraticCurveTo(0, -0.022, 0.0865, -0.045);
      g.lineTo(0.085, -0.006);
      g.quadraticCurveTo(0, 0.02, -0.085, -0.006);
      g.fill();
      g.fillStyle = '#dbe5ff';
      g.beginPath();
      g.moveTo(-0.098, -0.163);
      g.quadraticCurveTo(-0.06, -0.206, 0.01, -0.2);
      g.quadraticCurveTo(0.075, -0.2, 0.098, -0.163);
      g.quadraticCurveTo(0, -0.148, -0.098, -0.163);
      g.fill();
    } else {
      g.fillStyle = wool;
      g.beginPath();
      g.moveTo(-0.112, 0.005);
      g.bezierCurveTo(-0.11, -0.15, 0.11, -0.15, 0.112, 0.005);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,.18)';
      g.lineWidth = 0.007;
      for (let i = -3; i <= 3; i++) {
        g.beginPath();
        g.moveTo(i * 0.03, -0.01);
        g.quadraticCurveTo(i * 0.028, -0.08, i * 0.008, -0.11);
        g.stroke();
      }
      g.fillStyle = '#e4ebff';
      g.beginPath();
      if (g.roundRect) g.roundRect(-0.122, -0.022, 0.244, 0.046, 0.022);
      else g.rect(-0.122, -0.022, 0.244, 0.046);
      g.fill();
      g.beginPath();
      g.arc(0, -0.13, 0.034, 0, TAU);
      g.fill();
    }
    g.restore();
    g.restore();
  };
})();
