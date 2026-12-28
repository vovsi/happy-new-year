(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});

  // Deterministic PRNG so the tree/landscape look the same on every load
  NY.mulberry32 = function (seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  NY.rand = (a, b) => a + (b - a) * Math.random();
  NY.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  NY.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  NY.easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  NY.plural = function (n, forms) {
    const a = Math.abs(n) % 100;
    const b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  };

  // The moon in the ground view, in fractions of the window; `low` is its height when there is no room beside
  // the timer. Everything is lit from its side (-1 left, 1 right)
  NY.MOON = { x: 0.134, y: 0.18, low: 0.4 };
  NY.MOON.side = NY.MOON.x < 0.5 ? -1 : 1;

  NY.canvas = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
})();
