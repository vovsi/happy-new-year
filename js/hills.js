(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { tone, smooth, clamp } = NY;
  const SIDE = NY.MOON.side;

  // Shrinks a sprite in halves so that tiny trees stay crisp
  function shrink(src, h) {
    let c = src;
    while (c.height > h * 2) {
      const n = NY.canvas(c.width / 2, c.height / 2), g = n.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, 0, 0, n.width, n.height);
      c = n;
    }
    return c;
  }

  /**
   * Rolling snowy hills behind the village, overgrown with spruces; the far ones fade into the haze.
   * o: { view, fbm, R, fog, dpr, sprites(amount) } where sprites() returns spruces hazed by the given amount
   */
  NY.paintHills = function (g, o) {
    const { W, HZ, full } = o.view, { fbm, R, fog } = o;
    const rnd = (a, b) => a + (b - a) * R();
    [
      { low: 0.045, high: 0.13, freq: 1.5, seed: 2.2, haze: 0.6, tree: 0.027, count: 1300 },
      { low: 0.012, high: 0.088, freq: 2.1, seed: 11.7, haze: 0.42, tree: 0.045, count: 620 },
    ].forEach(l => {
      const crest = x => HZ - full * (l.low + (l.high - l.low) * smooth(0.22, 0.78, fbm((x / full) * l.freq + l.seed, l.seed, 2)));
      const s = 0.75, w = Math.round(W * s), top = HZ - full * (l.high + 0.01), foot = HZ + full * 0.02;
      const h = Math.round((foot - top) * s), m = NY.canvas(w, h), mg = m.getContext('2d'), im = mg.createImageData(w, h);
      for (let x = 0; x < w; x++) {
        const X = x / s, c = crest(X), slope = (crest(X + 6) - crest(X - 6)) / 12;
        for (let y = Math.max(0, Math.floor((c - top) * s)); y < h; y++) {
          const Y = top + y / s, deep = clamp((Y - c) / (foot - c), 0, 1), u = X / full, v = Y / full;
          const fold = p => fbm(p * 9 + l.seed, v * 26, 4);
          const lit = clamp(0.42 + SIDE * (slope * 1.1 + (fold(u) - fold(u + 0.004)) * 7) + 0.35 * smooth(0.12, 0, deep), 0.05, 1.2);
          const f = l.haze * (0.72 + 0.4 * deep), p = (y * w + x) * 4;
          im.data[p] = tone(lit * 0.3 + 0.02) * (1 - f) + fog[0] * f;
          im.data[p + 1] = tone(lit * 0.36 + 0.025) * (1 - f) + fog[1] * f;
          im.data[p + 2] = tone(lit * 0.68 + 0.13) * (1 - f) + fog[2] * f;
          im.data[p + 3] = 255 * clamp((Y - c) * s, 0, 1);
        }
      }
      mg.putImageData(im, 0, 0);
      g.drawImage(m, 0, top, W, h / s);

      // Woods in patches, with a few loners in the clearings; higher trees are farther and go first
      const set = o.sprites(l.haze * 0.9).map(c => shrink(c, full * l.tree * 1.3 * o.dpr));
      const woods = [];
      for (let i = 0; i < l.count * (W / full); i++) {
        const x = rnd(-0.02, 1.02) * W, c = crest(x), deep = Math.pow(R(), 1.2);
        const y = c + (foot - c) * deep;
        const dense = fbm((x / full) * 5 + l.seed * 3, (y / full) * 14, 3);
        if (dense < 0.44 && R() < 0.8) continue;
        woods.push([x, y, full * l.tree * (0.72 + 0.4 * deep) * rnd(0.7, 1.25), Math.floor(R() * set.length)]);
      }
      woods.sort((a, b) => a[1] - b[1]);
      for (const [x, y, th, k] of woods) {
        const tw = (th * 400) / 600;
        g.fillStyle = `rgba(16,14,52,${0.3 * (1 - l.haze)})`;
        g.beginPath();
        g.ellipse(x - SIDE * th * 0.12, y, th * 0.24, th * 0.05, 0, 0, Math.PI * 2);
        g.fill();
        g.drawImage(set[k], x - tw / 2, y - th * 0.9, tw, th);
      }
    });
  };
})();
