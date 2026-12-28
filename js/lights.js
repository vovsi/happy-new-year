(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const TAU = Math.PI * 2;

  // Fairy light colours: linear light for shading, sRGB triplets for the glow
  NY.LAMPS = [
    { lin: [1, 0.55, 0.18], glow: '255,176,84', core: '#fff1d6' },
    { lin: [1, 0.07, 0.05], glow: '255,58,44', core: '#ffd2c4' },
    { lin: [0.1, 0.85, 0.22], glow: '70,235,110', core: '#dcffe0' },
    { lin: [0.1, 0.35, 1], glow: '70,140,255', core: '#dbe8ff' },
    { lin: [1, 0.4, 0.04], glow: '255,146,30', core: '#ffe6bd' },
    { lin: [0.95, 0.12, 0.65], glow: '255,84,196', core: '#ffdcf3' },
    { lin: [0.42, 0.08, 1], glow: '150,80,255', core: '#e8dcff' },
    { lin: [0.03, 0.75, 1], glow: '40,214,255', core: '#d8f8ff' },
  ];

  const halos = NY.LAMPS.map(l => {
    const c = NY.canvas(64, 64), g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, l.core);
    rg.addColorStop(0.07, l.core);
    rg.addColorStop(0.12, `rgba(${l.glow},.65)`);
    rg.addColorStop(0.38, `rgba(${l.glow},.16)`);
    rg.addColorStop(1, `rgba(${l.glow},0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    return c;
  });

  // One glowing bulb; k is its brightness 0..1. Expects additive blending on g.
  NY.drawLamp = function (g, x, y, color, core, halo, k, alpha) {
    const h = halo * (0.55 + 0.6 * k);
    g.globalAlpha = alpha * (0.15 + 0.85 * k);
    g.drawImage(halos[color], x - h, y - h, h * 2, h * 2);
    if (!core) return; // the sprite centre is enough for small distant bulbs
    g.globalAlpha = alpha * (0.35 + 0.65 * k);
    g.fillStyle = NY.LAMPS[color].core;
    g.beginPath();
    g.arc(x, y, core, 0, TAU);
    g.fill();
  };

  /* ======================= Northern lights ======================= */
  // Low resolution is enough: the curtains are soft and get stretched over the sky
  NY.buildAurora = function () {
    const c = NY.canvas(420, 240);
    const layer = NY.windLayer(c, [], `
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 curtain(vec2 p, float z, float s) {
  float x = p.x * 1.6 + s * 7.;
  float wave = .13 * sin(x * 1.9 + t * .11 + s) + .07 * sin(x * 4.3 - t * .17) + .05 * noise(vec2(x * 5., t * .12 + s));
  float h = z + wave - p.y;                       // height above the lower edge
  float rays = .35 + .65 * noise(vec2(x * 24. + 4. * wave, t * .35 + s * 3.)) * (.5 + noise(vec2(x * 70., t * .6)));
  float patches = smoothstep(.22, .75, noise(vec2(x * 1.3 - t * .05, t * .06 + s * 5.)));
  float a = smoothstep(-.015, .05, h) * exp(-max(h, 0.) * 4.6) * rays * patches;
  vec3 col = mix(vec3(.12, 1., .5), vec3(.2, .5, 1.), smoothstep(.05, .28, h));
  return mix(col, vec3(.85, .22, .8), smoothstep(.2, .52, h)) * a;
}
vec4 shade(vec2 uv) {
  vec3 c = curtain(uv, .74, 0.) + .7 * curtain(uv, .56, 1.7);
  c *= smoothstep(0., .1, uv.y) * smoothstep(1., .88, uv.y) * .62;
  return vec4(c, max(c.r, max(c.g, c.b)) * .35);
}`);
    return layer && { canvas: c, draw: layer.draw };
  };
})();
