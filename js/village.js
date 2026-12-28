(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const { clamp } = NY;
  const TAU = Math.PI * 2;

  // World layout (units as in ground.js): two rows of neighbouring yards, each along its own street
  const LOT = 2.5, HOUSE = 1.12, START = 1.45, LANE = 1.5;
  const FRONT = { house: 9.9, fence: 7.55, street: 6.65 };
  const BACK = { house: 16.6, fence: 14.6, street: 13.7 };
  const PICKET = 0.23;

  const WALLS = [
    ['#14121a', '#33262a'], ['#2a1414', '#5c2a24'], ['#12202c', '#2b4a58'], ['#2b1f12', '#6a4a28'], ['#17221c', '#33503f'],
  ];

  NY.planVillage = function (view, R) {
    const { W } = view, rnd = (a, b) => a + (b - a) * R();
    const edge = Z => view.units(W / 2, Z) + HOUSE;
    const streetZ = (row, X) => row.street + 0.16 * Math.sin(X * 0.42 + row.street);
    const fence = (row, X) => row.fence + 0.16 * Math.sin(X * 0.42 + row.street);
    const lots = [], lanes = [], roads = [], ridges = [], lamps = [];

    const lot = (row, X, k) => {
      const door = X + rnd(-0.1, 0.1);
      lots.push({
        row, X, Z: row.house + rnd(-0.15, 0.2), gate: X + rnd(-0.35, 0.35), door, kind: k % 2, mirror: R() < 0.5 ? -1 : 1,
        wall: WALLS[Math.floor(R() * WALLS.length)], extra: k % 3, spruce: Math.floor(R() * 5), smoke: row === FRONT ? R() < 0.75 : R() < 0.25,
      });
    };
    for (const side of [-1, 1]) {
      let X = START;
      for (let k = 0; X < edge(FRONT.house); k++) {
        if (k === (side < 0 ? 1 : 2)) { // a lane between the yards leads to the next street
          lanes.push(side * (X + LANE / 2));
          X += LANE;
        }
        lot(FRONT, side * (X + LOT / 2), k + (side > 0 ? 1 : 0));
        X += LOT;
      }
    }
    for (let k = 0, X = -Math.ceil(edge(BACK.house) / LOT) * LOT; X < edge(BACK.house); X += LOT, k++) lot(BACK, X + 0.6, k);

    for (const row of [FRONT, BACK]) {
      const e = edge(row.house) + 2, pts = [];
      for (let X = -e; X <= e; X += 1.2) pts.push([X, streetZ(row, X)]);
      roads.push({ pts, w: 0.62 });
    }
    for (const X of lanes) {
      roads.push({ pts: [[X, streetZ(FRONT, X)], [X + 0.1, 10], [X, BACK.street]], w: 0.4 });
      for (const m of [-1, 1]) lamps.push([X + m * 0.72, fence(FRONT, X) - 0.12]);
    }
    lamps.push([START + LOT, fence(FRONT, START + LOT) - 0.12]);
    for (const l of lots) {
      const f = fence(l.row, l.gate);
      roads.push({ pts: [[l.door, l.Z - 0.05], [(l.door + l.gate) / 2, (l.Z + f) / 2 + 0.3], [l.gate, f], [l.gate, streetZ(l.row, l.gate)]], w: 0.13 });
      const a = l.X - LOT / 2, b = l.X + LOT / 2;
      ridges.push({ pts: [[a, f - 0.1], [l.gate - 0.3, f - 0.1]], w: 0.12, a: 0.09 }, { pts: [[l.gate + 0.3, f - 0.1], [b, f - 0.1]], w: 0.12, a: 0.09 });
      ridges.push({ pts: [[l.X - HOUSE * 0.7, l.Z - 0.12], [l.X + HOUSE * 0.7, l.Z - 0.12]], w: 0.16, a: 0.1 });
      if (l.row === FRONT) for (const X of [a, b]) ridges.push({ pts: [[X, f], [X, l.Z]], w: 0.13, a: 0.07 });
    }
    return {
      lots, roads, ridges, lamps, fence, front: FRONT.street - 0.85, back: BACK.house + 1,
      lights: lots.filter(l => l.row === FRONT).map(l => ({ X: l.X, Y: 0.35, Z: l.Z - 0.4, c: [0.2, 0.085, 0.02], soft: 0.12 }))
        .concat(lamps.map(([X, Z]) => ({ X, Y: 0.8, Z: Z - 0.05, c: [0.26, 0.13, 0.035], soft: 0.05 }))),
    };
  };

  /* A house seen from the street; s is its scale in pixels. Returns the window rectangles */
  function house(g, x, y, s, l, dpr) {
    const m = l.mirror, X = u => x + u * m * s, Y = v => y - v * s;
    const box = (u, v, w, h) => g.fillRect(Math.min(X(u), X(u + w)), Y(v + h), w * s, h * s);
    const wall = g.createLinearGradient(0, Y(0.5), 0, y);
    wall.addColorStop(0, l.wall[0]);
    wall.addColorStop(1, l.wall[1]);
    const half = l.kind ? 0.5 : 0.62, tall = l.kind ? 0.5 : 0.46, panes = [];
    const window_ = (u, v, w, h) => {
      const wx = Math.min(X(u), X(u + w)), wy = Y(v + h);
      g.save();
      g.shadowColor = 'rgba(255,150,60,.95)';
      g.shadowBlur = s * 0.3 * dpr;
      const c = g.createLinearGradient(0, wy, 0, wy + h * s);
      c.addColorStop(0, '#ffdf9c');
      c.addColorStop(1, '#f0953a');
      g.fillStyle = c;
      g.fillRect(wx, wy, w * s, h * s);
      g.restore();
      g.fillStyle = 'rgba(40,20,8,.85)';
      g.fillRect(wx + w * s * 0.45, wy, w * s * 0.1, h * s);
      g.fillRect(wx, wy + h * s * 0.45, w * s, h * s * 0.09);
      g.fillStyle = '#cfdaf6'; // snow on the sill
      g.fillRect(wx - w * s * 0.1, wy + h * s, w * s * 1.2, s * 0.022);
      panes.push([wx - 0.02 * s, wy - 0.02 * s, (w + 0.04) * s, (h + 0.04) * s]);
    };
    const chimney = u => {
      g.fillStyle = '#2a2027';
      box(u, 0.68, 0.12, 0.3);
      g.fillStyle = '#d5dff8';
      box(u - 0.015, 0.97, 0.15, 0.04);
      return [X(u + 0.06), Y(1)];
    };
    const side = NY.MOON.side;
    const snow = g.createLinearGradient(x - side * s * 0.7, Y(0.5), x + side * s * 0.7, Y(0.95));
    snow.addColorStop(0, '#7284b8');
    snow.addColorStop(0.55, '#a9b9e2');
    snow.addColorStop(1, '#d9e3fb');

    const pipe = chimney(l.kind ? 0.2 : 0.26);
    g.fillStyle = wall;
    if (l.kind) { // gable towards the street
      g.beginPath();
      g.moveTo(X(-half), y);
      g.lineTo(X(-half), Y(tall));
      g.lineTo(X(0), Y(0.92));
      g.lineTo(X(half), Y(tall));
      g.lineTo(X(half), y);
      g.fill();
    } else box(-half, 0, half * 2, tall);
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = Math.max(0.4, s * 0.012);
    for (let i = 1; i < 8; i++) {
      g.beginPath();
      g.moveTo(X(-half), Y((tall * i) / 8));
      g.lineTo(X(half), Y((tall * i) / 8));
      g.stroke();
    }

    // Thick rounded snow on the roof with a shaded lower lip
    const roof = lift => {
      g.beginPath();
      if (l.kind) {
        g.moveTo(X(-0.66), Y(0.36 + lift));
        g.quadraticCurveTo(X(-0.7), Y(0.42 + lift), X(-0.62), Y(0.5 + lift));
        g.quadraticCurveTo(X(-0.3), Y(0.82 + lift), X(-0.05), Y(1.05 + lift));
        g.quadraticCurveTo(X(0), Y(1.08 + lift), X(0.05), Y(1.05 + lift));
        g.quadraticCurveTo(X(0.3), Y(0.82 + lift), X(0.62), Y(0.5 + lift));
        g.quadraticCurveTo(X(0.7), Y(0.42 + lift), X(0.66), Y(0.36 + lift));
        g.quadraticCurveTo(X(0.6), Y(0.36 + lift), X(0.54), Y(0.44 + lift));
        g.lineTo(X(0), Y(0.9 + lift));
        g.lineTo(X(-0.54), Y(0.44 + lift));
        g.quadraticCurveTo(X(-0.6), Y(0.36 + lift), X(-0.66), Y(0.36 + lift));
      } else {
        g.moveTo(X(-0.78), Y(0.42 + lift));
        g.quadraticCurveTo(X(-0.8), Y(0.5 + lift), X(-0.68), Y(0.58 + lift));
        g.quadraticCurveTo(X(-0.56), Y(0.72 + lift), X(-0.46), Y(0.86 + lift));
        g.quadraticCurveTo(X(0), Y(0.95 + lift), X(0.46), Y(0.86 + lift));
        g.quadraticCurveTo(X(0.56), Y(0.72 + lift), X(0.68), Y(0.58 + lift));
        g.quadraticCurveTo(X(0.8), Y(0.5 + lift), X(0.78), Y(0.42 + lift));
        g.quadraticCurveTo(X(0.4), Y(0.365 + lift), X(0), Y(0.4 + lift));
        g.quadraticCurveTo(X(-0.4), Y(0.365 + lift), X(-0.78), Y(0.42 + lift));
      }
      g.fill();
    };
    g.fillStyle = '#454c80';
    roof(-0.018);
    g.fillStyle = snow;
    roof(0.012);

    g.fillStyle = '#4a2617';
    box(-0.07, 0, 0.14, 0.32);
    g.strokeStyle = '#8b5a38';
    g.lineWidth = Math.max(0.4, s * 0.014);
    g.strokeRect(x - 0.07 * s, Y(0.32), s * 0.14, s * 0.32);
    if (l.kind) {
      window_(-0.38, 0.15, 0.17, 0.18);
      window_(0.21, 0.15, 0.17, 0.18);
      window_(-0.065, 0.55, 0.13, 0.13);
    } else {
      window_(-0.5, 0.15, 0.14, 0.17);
      window_(-0.28, 0.15, 0.14, 0.17);
      window_(0.24, 0.15, 0.17, 0.17);
    }
    return { panes, pipe };
  }

  /**
   * Paints the planned village on its own sheet, far row first.
   * o: { view, ground, fbm, fog, dpr, spruce(k, haze) }; returns lamps, window panes and chimneys to animate
   */
  NY.paintVillage = function (g, plan, o) {
    const { view, ground } = o;
    const out = { lamps: [], panes: [], pipes: [] };
    const spot = (X, Z, lift) => view.project(X, Z, ground.height(X, Z) + (lift || 0));
    const picket = (X, Z, h, w) => {
      const [x, y] = spot(X, Z, -0.01), H = view.pixels(h, Z), wd = Math.max(0.9, view.pixels(w, Z));
      g.fillStyle = '#33242c';
      g.fillRect(x - wd / 2, y - H, wd, H);
      g.fillStyle = '#ccd8f5';
      g.fillRect(x - wd * 0.7, y - H - wd * 0.35, wd * 1.4, wd * 0.8);
    };
    // Fence between two points; pickets stand on the snow and rails follow it
    const fence = (a, b) => {
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.115));
      const at = i => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      g.strokeStyle = '#3f2d36';
      g.lineWidth = Math.max(0.5, view.pixels(0.02, (a[1] + b[1]) / 2));
      for (const q of [0.4, 0.75]) {
        g.beginPath();
        for (let i = 0; i <= n; i++) g.lineTo(...spot(...at(i), PICKET * q));
        g.stroke();
      }
      for (let i = 0; i <= n; i++) picket(...at(i), PICKET, 0.042);
    };
    const spruce = (X, Z, h, k, haze) => {
      const [x, y] = spot(X, Z), H = view.pixels(h, Z), src = o.spruce(k, haze);
      g.fillStyle = 'rgba(16,14,52,.4)';
      g.beginPath();
      g.ellipse(x - NY.MOON.side * H * 0.06, y, H * 0.26, H * 0.05, 0, 0, TAU);
      g.fill();
      g.drawImage(src, 0, 0, src.width, src.height * 0.88, x - H / 3, y - H * 0.87, (H * 400) / 600, H * 0.88); // the rest is under the snow
      const heap = g.createLinearGradient(0, y - H * 0.05, 0, y + H * 0.05); // snow around the lowest branches
      heap.addColorStop(0, 'rgba(176,184,232,1)');
      heap.addColorStop(1, 'rgba(120,118,196,0)');
      g.fillStyle = heap;
      g.beginPath();
      g.ellipse(x, y + H * 0.025, H * 0.25, H * 0.05, 0, 0, TAU);
      g.fill();
    };
    const veil = a => { // distance haze over everything painted so far
      g.save();
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(${o.fog},${a})`;
      g.fillRect(0, 0, view.W, view.H);
      g.restore();
    };

    const lots = plan.lots.slice().sort((a, b) => b.Z - a.Z);
    for (const far of [true, false]) {
      const row = lots.filter(l => (l.row === BACK) === far);
      for (const l of row) if (l.extra !== 1) spruce(l.X + l.mirror * 1.0, l.Z + 0.7, 1.5 + 0.12 * l.spruce, l.spruce, 0.2);
      for (const l of row) {
        const [x, y] = spot(l.X, l.Z), s = view.pixels(HOUSE, l.Z);
        const { panes, pipe } = house(g, x, y + s * 0.03, s, l, o.dpr);
        if (!far) out.panes.push(...panes); // the far windows are partly hidden, so they do not flicker
        if (l.smoke) out.pipes.push([pipe[0], pipe[1], s]);
        // The drift swept against the wall hides its foot
        ground.bury(g, { x, y: view.project(l.X, l.Z)[1], r: 0 }, x - s, y - s * 0.4, x + s, y + s * 0.2);
      }
      for (const l of row) {
        const f = plan.fence(l.row, l.X), a = l.X - LOT / 2, b = l.X + LOT / 2;
        if (!far) {
          if (l.extra === 2) { // firewood under a snow cap
            const [x, y] = spot(l.X - l.mirror * 0.86, l.Z - 0.3), s = view.pixels(HOUSE, l.Z - 0.3);
            for (let r = 0; r < 3; r++) {
              for (let i = 0; i < 5; i++) {
                g.fillStyle = (i + r) % 2 ? '#a5754b' : '#7c5233';
                g.beginPath();
                g.arc(x + (i - 2) * s * 0.066 + (r % 2) * s * 0.03, y - s * (0.03 + r * 0.056), s * 0.032, 0, TAU);
                g.fill();
              }
            }
            g.fillStyle = '#ccd8f5';
            g.beginPath();
            g.ellipse(x + s * 0.01, y - s * 0.185, s * 0.2, s * 0.045, 0, 0, TAU);
            g.fill();
          }
          fence([a, l.Z + 0.2], [a, f]);
          fence([b, l.Z + 0.2], [b, f]);
          const side = -l.mirror;
          if (l.extra === 0) { // snowman in the yard
            const X = l.X + side * 0.72, Z = f + 0.95, [x, y] = spot(X, Z);
            NY.paintSnowman(g, x, y + 1, view.pixels(0.5, Z), {
              fbm: o.fbm, warm: -side, look: -side, hat: l.spruce % 2 ? 'top' : 'knit', cloth: ['#7c1420', '#e0434a'], dpr: o.dpr,
            });
          } else if (l.extra === 1) spruce(l.X + side * 0.78, f + 0.85, 0.95, l.spruce, 0.06);
          spruce(l.X + l.mirror * 0.92, f + 0.55, 0.7 + 0.05 * l.spruce, l.spruce + 1, 0.05);
        }
        const at = X => [X, plan.fence(l.row, X)];
        fence(at(a), at(l.gate - 0.22));
        fence(at(l.gate + 0.22), at(b));
        for (const m of [-1, 1]) {
          const X = l.gate + m * 0.22, Z = plan.fence(l.row, X);
          picket(X, Z, 0.33, 0.06);
          const [x, y] = spot(X, Z, 0.37);
          if (!far) out.lamps.push({ x, y, r: view.pixels(0.02, Z), h: view.pixels(0.17, Z) });
        }
      }
      veil(far ? 0.3 : 0.07);
    }

    // Street lamps on the corners of the lanes
    for (const [X, Z] of plan.lamps) {
      const [x, y] = spot(X, Z), H = view.pixels(0.86, Z), w = view.pixels(0.035, Z);
      g.fillStyle = '#191722';
      g.fillRect(x - w / 2, y - H, w, H);
      g.fillRect(x - w * 1.3, y - H * 0.09, w * 2.6, H * 0.09);
      g.fillRect(x - w * 1.7, y - H * 0.98, w * 3.4, w * 0.6);
      const glass = g.createLinearGradient(0, y - H * 1.14, 0, y - H * 0.98);
      glass.addColorStop(0, '#ffe9b4');
      glass.addColorStop(1, '#f7a548');
      g.fillStyle = glass;
      g.fillRect(x - w * 1.3, y - H * 1.13, w * 2.6, H * 0.15);
      g.fillStyle = '#d9e3fb';
      g.beginPath();
      g.moveTo(x - w * 2.1, y - H * 1.12);
      g.quadraticCurveTo(x, y - H * 1.27, x + w * 2.1, y - H * 1.12);
      g.fill();
      out.lamps.push({ x, y: y - H * 1.055, r: w * 0.8, h: view.pixels(0.5, Z) });
    }

    // Drifts between the viewer and the street
    ground.bury(g, { x: view.W / 2, y: view.project(0, plan.front)[1], r: 0 }, 0, view.HZ - view.full * 0.02, view.W, view.H);
    out.pipes = out.pipes.slice(-clamp(Math.round(view.W / 180), 3, 8));
    return out;
  };
})();
