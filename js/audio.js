(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});
  const A = (NY.audio = {});

  // Everything is synthesized with WebAudio: no audio files needed.
  let ctx = null, master, musicBus, sfxBus, bellBus, reverb, noiseBuf;
  let volume = 0.8, muted = false;
  A.unlocked = false;

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const acc = s => (s === '#' ? 1 : s === 'b' ? -1 : 0);
  function midi(n) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
    return NOTE[m[1]] + acc(m[2]) + (parseInt(m[3], 10) + 1) * 12;
  }

  /* ---------------- setup ---------------- */
  function makeIR(sec, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * sec);
    const b = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const fadeIn = i < rate * 0.012 ? i / (rate * 0.012) : 1;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * fadeIn;
      }
    }
    return b;
  }
  function makeNoise(sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  A.init = function () {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 10;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(comp);
    comp.connect(ctx.destination);

    reverb = ctx.createConvolver();
    reverb.buffer = makeIR(3.4, 2.6);
    const revOut = ctx.createGain();
    revOut.gain.value = 0.8;
    reverb.connect(revOut);
    revOut.connect(master);

    const bus = (gain, send) => {
      const g = ctx.createGain();
      g.gain.value = gain;
      g.connect(master);
      const s = ctx.createGain();
      s.gain.value = send;
      g.connect(s);
      s.connect(reverb);
      return g;
    };
    musicBus = bus(0.5, 0.32);
    sfxBus = bus(0.75, 0.22);
    bellBus = bus(0.42, 0.75);
    noiseBuf = makeNoise(2);
  };

  A.unlock = function () {
    A.init();
    if (!ctx) return Promise.resolve(false);
    try {
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start(0);
    } catch (e) { /* ignore */ }
    return ctx.resume().then(() => (A.unlocked = ctx.state === 'running')).catch(() => false);
  };
  A.ready = () => !!ctx && ctx.state === 'running';
  function applyGain() {
    if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
  }
  A.setVolume = v => { volume = v; applyGain(); };
  A.setMuted = m => { muted = m; applyGain(); };

  /* ---------------- helpers ---------------- */
  function osc(type, f, t, stop, dest, detune) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (detune) o.detune.value = detune;
    o.connect(dest);
    o.start(t);
    o.stop(stop);
    return o;
  }
  function gainNode(dest) {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(dest);
    return g;
  }
  function filter(type, f, q, dest) {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q != null) b.Q.value = q;
    b.connect(dest);
    return b;
  }
  function noise(t, dur, dest, offset) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    s.connect(dest);
    s.start(t, offset != null ? offset : Math.random() * 1.5);
    s.stop(t + dur);
    return s;
  }
  function panner(pan, dest) {
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(dest);
      return p;
    }
    return dest;
  }

  /* ---------------- instruments ---------------- */
  function pad(t, notes, d, v, dest) {
    const end = t + d;
    const g = gainNode(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.25);
    g.gain.setTargetAtTime(0.0001, end - 0.05, 0.22);
    const lp = filter('lowpass', 1500, 0.6, g);
    const per = 1 / notes.length;
    for (const m of notes) {
      const ng = gainNode(lp);
      ng.gain.value = per;
      osc('sawtooth', mtof(m), t, end + 1.2, ng, -11);
      osc('sawtooth', mtof(m), t, end + 1.2, ng, 11);
    }
  }

  function bass(t, m, d, v, dest) {
    const f = mtof(m);
    const g = gainNode(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.setTargetAtTime(v * 0.5, t + 0.012, 0.2);
    g.gain.setTargetAtTime(0.0001, t + d * 0.92, 0.06);
    const lp = filter('lowpass', 650, 0.8, g);
    osc('triangle', f, t, t + d + 0.5, lp);
    const sg = gainNode(lp);
    sg.gain.value = 0.3;
    osc('sawtooth', f, t, t + d + 0.5, sg);
  }

  function glock(t, m, v, dest) {
    const f = mtof(m);
    [[1, 1, 1.1], [2.76, 0.35, 0.45], [5.4, 0.15, 0.22], [8.93, 0.06, 0.12]].forEach(([r, a, dec]) => {
      const g = gainNode(dest);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v * a, t + 0.002);
      g.gain.setTargetAtTime(0.0001, t + 0.002, dec / 3);
      osc('sine', f * r, t, t + dec * 2.5, g);
    });
  }

  // Harp-like pluck
  function pluck(t, m, v, dest) {
    const f = mtof(m);
    const g = gainNode(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.004);
    g.gain.setTargetAtTime(0.0001, t + 0.004, 0.22);
    osc('triangle', f, t, t + 1.6, g);
    const og = gainNode(g);
    og.gain.value = 0.25;
    osc('sine', f * 2, t, t + 1.6, og);
  }

  // Soft flute that sustains the melody under the bells
  function flute(t, m, d, v, dest) {
    const f = mtof(m);
    const end = t + Math.max(0.1, d * 0.9);
    const g = gainNode(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.05);
    g.gain.setTargetAtTime(0.0001, end, 0.08);
    osc('sine', f, t, end + 0.6, g);
    const og = gainNode(g);
    og.gain.value = 0.18;
    osc('sine', f * 2, t, end + 0.6, og);
  }

  function timp(t, m, v, dest) {
    const f = mtof(m);
    const g = gainNode(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.setTargetAtTime(0.0001, t + 0.006, 0.38);
    const o = osc('sine', f * 1.04, t, t + 2, g);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
    const o2g = gainNode(g);
    o2g.gain.value = 0.35;
    osc('sine', f * 1.5, t, t + 1, o2g);
    const ng = gainNode(dest);
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(v * 0.5, t + 0.003);
    ng.gain.setTargetAtTime(0.0001, t + 0.003, 0.04);
    noise(t, 0.3, filter('lowpass', 500, 0.7, ng));
  }

  function crash(t, v, dest) {
    const g = gainNode(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.004);
    g.gain.setTargetAtTime(0.0001, t + 0.004, 0.7);
    const bp = filter('highpass', 4500, 0.5, g);
    noise(t, 3.5, bp);
  }

  function sleigh(t, v, dest) {
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.011 + Math.random() * 0.006;
      const g = gainNode(dest);
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.linearRampToValueAtTime(v * (1 - i * 0.25), tt + 0.002);
      g.gain.setTargetAtTime(0.0001, tt + 0.002, 0.035);
      noise(tt, 0.25, filter('bandpass', 7500 + i * 900, 4, g));
    }
  }

  const BELL_P = [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166, 5.433, 6.796];
  const BELL_A = [0.5, 0.75, 0.55, 0.3, 0.8, 0.3, 0.15, 0.2, 0.12, 0.08, 0.05];
  const BELL_D = [4, 2.6, 2.2, 1.6, 1.8, 1.1, 0.9, 0.8, 0.6, 0.45, 0.35];
  function bell(t, f, v, dest, dec) {
    dest = dest || bellBus;
    dec = dec || 1;
    BELL_P.forEach((r, i) => {
      const fr = f * r;
      if (fr > 12000) return;
      const g = gainNode(dest);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v * BELL_A[i] * 0.4, t + 0.003);
      g.gain.setTargetAtTime(0.0001, t + 0.003, (BELL_D[i] * dec) / 3);
      osc('sine', fr, t, t + BELL_D[i] * dec * 2.2, g, (Math.random() - 0.5) * 4);
    });
    const ng = gainNode(dest);
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(v * 0.25, t + 0.002);
    ng.gain.setTargetAtTime(0.0001, t + 0.002, 0.02);
    noise(t, 0.15, filter('bandpass', Math.min(f * 4, 9000), 2, ng));
  }

  /* ---------------- songs ---------------- */
  // Melody tokens "NOTE:beats" ("R" = rest); chord tokens "CHORD:beats" ("-" = none). "|" is ignored.
  const parseDur = s => (s.includes('/') ? s.split('/').reduce((a, b) => a / b) : parseFloat(s));
  const parse = str => str.split(/\s+/).filter(x => x && x !== '|').map(tok => {
    const [a, b] = tok.split(':');
    return [a, parseDur(b)];
  });
  const CH = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10] };
  function chord(name, tr) {
    const m = /^([A-G])([#b]?)(.*)$/.exec(name);
    const root = NOTE[m[1]] + acc(m[2]) + tr;
    const notes = CH[m[3]].map(i => {
      let n = (((root + i) % 12) + 12) % 12 + 48;
      while (n < 55) n += 12;
      while (n > 67) n -= 12;
      return n;
    });
    const b = ((root % 12) + 12) % 12 + 36;
    return { notes, bass: b, fifth: b + 7 };
  }

  const SONGS = {
    // Beethoven, "Ode to Joy"
    ode: {
      bpm: 96, bpb: 4, tr: 7, timp: 'bar', glock: true, rep: 2, bells: true,
      mel: 'E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | E4:1.5 D4:0.5 D4:2 | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:0.5 C4:2 | D4:1 D4:1 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 C4:1 | D4:1 E4:0.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 G3:2 | E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 | D4:1.5 C4:0.5 C4:2',
      ch: 'C:4 | G:4 | C:4 | G:4 | C:4 | G:4 | C:4 | G:2 C:2 | G:2 C:2 | G:2 C:2 | G:4 | C:2 G:2 | C:4 | G:4 | C:4 | G:2 C:2',
    },
    // "Jingle Bells" (traditional)
    jingle: {
      bpm: 150, bpb: 4, tr: 5, sleigh: true, glock: true, rep: 1,
      mel: 'G3:1 E4:1 D4:1 C4:1 | G3:3 G3:0.5 G3:0.5 | G3:1 E4:1 D4:1 C4:1 | A3:4 | A3:1 F4:1 E4:1 D4:1 | B3:4 | G4:1 G4:1 F4:1 D4:1 | E4:4 | G3:1 E4:1 D4:1 C4:1 | G3:4 | G3:1 E4:1 D4:1 C4:1 | A3:3 A3:1 | A3:1 F4:1 E4:1 D4:1 | G4:1 G4:1 G4:1 G4:1 | A4:1 G4:1 F4:1 D4:1 | C4:4 |' +
        ' E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | F4:1 F4:1 F4:1.5 F4:0.5 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 | E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | F4:1 F4:1 F4:1 F4:1 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | G4:1 G4:1 F4:1 D4:1 | C4:4 |' +
        ' E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | F4:1 F4:1 F4:1.5 F4:0.5 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 | E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | F4:1 F4:1 F4:1 F4:1 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | G4:1 G4:1 F4:1 D4:1 | C4:4',
      ch: 'C:4 | C:4 | C:4 | F:4 | Dm:4 | G:4 | G7:4 | C:4 | C:4 | C:4 | C:4 | F:4 | Dm:4 | G:4 | G7:4 | C:4 |' +
        ' C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | D7:4 | G7:4 | C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | G7:4 | C:4 |' +
        ' C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | D7:4 | G7:4 | C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | G7:4 | C:4',
    },
    // "Deck the Halls" (traditional)
    deck: {
      bpm: 116, bpb: 4, tr: 2, glock: true, rep: 2, timp: 'bar',
      mel: 'G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 | G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 | D4:1.5 E4:0.5 F4:1 D4:1 | E4:1.5 F4:0.5 G4:1 D4:1 | E4:0.5 F4:0.5 G4:1 A4:0.5 B4:0.5 C5:1 | B4:1 A4:1 G4:2 | G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | A4:0.5 A4:0.5 A4:0.5 A4:0.5 G4:1.5 F4:0.5 | E4:1 D4:1 C4:2',
      ch: 'C:4 | C:4 | F:2 C:2 | G:2 C:2 | C:4 | C:4 | F:2 C:2 | G:2 C:2 | G7:4 | C:2 G:2 | C:2 F:2 | G:4 | C:4 | C:4 | F:2 C:2 | G:2 C:2',
    },
    // "We Wish You a Merry Christmas" (traditional), 3/4 with a pickup beat
    wish: {
      bpm: 138, bpb: 3, tr: 5, sleigh: true, glock: true, rep: 2,
      mel: 'G3:1 | C4:1 C4:0.5 D4:0.5 C4:0.5 B3:0.5 | A3:1 A3:1 A3:1 | D4:1 D4:0.5 E4:0.5 D4:0.5 C4:0.5 | B3:1 G3:1 G3:1 | E4:1 E4:0.5 F4:0.5 E4:0.5 D4:0.5 | C4:1 A3:1 G3:0.5 G3:0.5 | A3:1 D4:1 B3:1 | C4:2 G3:1 | C4:1 C4:1 C4:1 | B3:2 B3:1 | C4:1 B3:1 A3:1 | G3:2 D4:1 | E4:1 D4:1 C4:1 | G4:1 G3:1 G3:0.5 G3:0.5 | A3:1 D4:1 B3:1 | C4:2',
      ch: '-:1 | C:3 | F:3 | D7:3 | G:3 | E7:3 | Am:3 | F:1 G7:2 | C:3 | C:3 | G:3 | Am:3 | G:3 | C:3 | G:3 | F:1 G7:2 | C:2',
    },
    // "Silent Night" (F. X. Gruber)
    silent: {
      bpm: 88, bpb: 3, tr: 0, rep: 1,
      mel: 'G4:1.5 A4:0.5 G4:1 | E4:3 | G4:1.5 A4:0.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 | A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 | D5:2 D5:1 | F5:1.5 D5:0.5 B4:1 | C5:3 | E5:3 | C5:1 G4:1 E4:1 | G4:1.5 F4:0.5 D4:1 | C4:3 | R:3',
      ch: 'C:3 | C:3 | C:3 | C:3 | G7:3 | G7:3 | C:3 | C:3 | F:3 | F:3 | C:3 | C:3 | F:3 | F:3 | C:3 | C:3 | G7:3 | G7:3 | C:3 | C:3 | C:3 | G7:3 | C:3 | C:3',
    },
    // "V lesu rodilas yolochka" (L. Beckman, 1905), 4/4 with a pickup beat
    yolochka: {
      bpm: 116, bpb: 4, tr: 5, sleigh: true, glock: true, rep: 3,
      mel: 'G3:1 | E4:1 E4:1 D4:1 E4:1 | C4:1 G3:1 G3:1 G3:1 | E4:1 E4:1 F4:1 D4:1 | G4:3 G3:1 | A3:1 A3:1 F4:1 F4:1 | E4:1 D4:1 C4:1 G3:1 | E4:1 E4:1 D4:1 E4:1 | C4:3',
      ch: '-:1 | C:4 | C:4 | C:2 G7:2 | G:4 | F:4 | C:1 G7:1 C:2 | C:2 G7:2 | C:3',
    },
    // "Joy to the World" (traditional); two passes fill the 60..10 s window before midnight
    joy: {
      bpm: 94, bpb: 2, tr: 2, rep: 2, timp: 'bar', glock: true, bells: true, sleigh: true,
      mel: 'C5:1 B4:0.75 A4:0.25 | G4:1.5 F4:0.5 | E4:1 D4:1 | C4:1.5 G4:0.5 | A4:1.5 A4:0.5 | B4:1.5 B4:0.5 | C5:1.5 C5:0.5 | C5:0.5 B4:0.5 A4:0.5 G4:0.5 | G4:0.75 F4:0.25 E4:0.5 C5:0.5 | C5:0.5 B4:0.5 A4:0.5 G4:0.5 | G4:0.75 F4:0.25 E4:0.5 E4:0.5 | E4:0.5 E4:0.5 E4:0.5 E4:0.25 F4:0.25 | G4:1.5 F4:0.25 E4:0.25 | D4:0.5 D4:0.5 D4:0.5 D4:0.25 E4:0.25 | F4:1.5 E4:0.25 D4:0.25 | C4:0.5 C5:1 A4:0.5 | G4:0.75 F4:0.25 E4:0.5 F4:0.5 | E4:1 D4:1 | C4:2',
      ch: 'C:2 | C:2 | C:1 G:1 | C:2 | F:2 | G:2 | C:2 | C:2 | C:2 | C:2 | C:2 | C:2 | C:2 | G:2 | G7:2 | C:1 F:1 | C:2 | C:1 G7:1 | C:2',
    },
    // "O Tannenbaum" (traditional), 3/4 with a half-beat pickup
    tannenbaum: {
      bpm: 104, bpb: 3, tr: 0, rep: 1,
      mel: 'C4:0.5 | F4:0.75 F4:0.25 F4:1 G4:1 | A4:0.75 A4:0.25 A4:1.5 A4:0.5 | G4:0.5 A4:0.5 Bb4:1 E4:1 | G4:1 F4:1 R:0.5 C4:0.5 | F4:0.75 F4:0.25 F4:1 G4:1 | A4:0.75 A4:0.25 A4:1.5 A4:0.5 | G4:0.5 A4:0.5 Bb4:1 E4:1 | G4:1 F4:1 R:0.5 C5:0.5 | C5:0.5 A4:0.5 D5:1.5 C5:0.5 | C5:0.5 Bb4:0.5 Bb4:1.5 Bb4:0.5 | Bb4:0.5 G4:0.5 C5:1.5 Bb4:0.5 | Bb4:0.5 A4:0.5 A4:1 R:0.5 C4:0.5 | F4:0.75 F4:0.25 F4:1 G4:1 | A4:0.75 A4:0.25 A4:1.5 A4:0.5 | G4:0.5 A4:0.5 Bb4:1 E4:1 | G4:1 F4:2',
      ch: '-:0.5 | F:3 | F:3 | Gm:2 C7:1 | C7:1 F:2 | F:3 | F:3 | Gm:2 C7:1 | C7:1 F:2 | F:1 Bb:2 | C7:3 | C7:3 | F:3 | F:3 | F:3 | Gm:2 C7:1 | C7:1 F:2',
    },
    // "Good King Wenceslas" (traditional)
    wenceslas: {
      bpm: 132, bpb: 4, tr: 0, rep: 1,
      mel: 'G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 | G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 | D5:1 C5:1 B4:1 A4:1 | B4:1 A4:1 G4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 | D4:1 D4:1 E4:1 F#4:1 | G4:1 G4:1 A4:2 | D5:1 C5:1 B4:1 A4:1 | G4:2 C5:2 | G4:4',
      ch: 'G:4 | G:4 | C:1 G:1 C:1 D:1 | G:4 | G:4 | G:4 | C:1 G:1 C:1 D:1 | G:4 | G:1 D7:1 G:1 D:1 | G:1 D7:1 G:2 | C:1 G:1 C:1 D:1 | G:4 | G:2 C:1 D:1 | Em:2 D:2 | G:1 D7:1 G:1 D:1 | Em:2 C:2 | G:4',
    },
    // "The First Noel" (traditional), 3/4 with a pickup beat
    noel: {
      bpm: 112, bpb: 3, tr: 2, rep: 1,
      mel: 'E4:0.5 D4:0.5 | C4:1.5 D4:0.5 E4:0.5 F4:0.5 | G4:2 A4:0.5 B4:0.5 | C5:1 B4:1 A4:1 | G4:2 A4:0.5 B4:0.5 | C5:1 B4:1 A4:1 | G4:1 A4:1 B4:1 | C5:1 G4:1 F4:1 | E4:2 E4:0.5 D4:0.5 |' +
        ' C4:1.5 D4:0.5 E4:0.5 F4:0.5 | G4:2 A4:0.5 B4:0.5 | C5:1 B4:1 A4:1 | G4:2 A4:0.5 B4:0.5 | C5:1 B4:1 A4:1 | G4:1 A4:1 B4:1 | C5:1 G4:1 F4:1 | E4:2 E4:0.5 D4:0.5 |' +
        ' C4:1.5 D4:0.5 E4:0.5 F4:0.5 | G4:2 C5:0.5 B4:0.5 | A4:2 A4:1 | G4:3 | C5:1 B4:1 A4:1 | G4:1 A4:1 B4:1 | C5:1 G4:1 F4:1 | E4:2',
      ch: '-:1 | C:3 | C:2 G:1 | F:3 | C:2 G:1 | F:3 | C:1 F:1 G:1 | C:2 G7:1 | C:3 |' +
        ' C:3 | C:2 G:1 | F:3 | C:2 G:1 | F:3 | C:1 F:1 G:1 | C:2 G7:1 | C:3 |' +
        ' C:3 | C:3 | F:3 | C:3 | F:3 | C:1 F:1 G:1 | C:2 G7:1 | C:2',
    },
    // "God Rest Ye Merry, Gentlemen" (traditional), 4/4 with a pickup beat
    gentlemen: {
      bpm: 138, bpb: 4, tr: 0, rep: 1,
      mel: 'E4:1 | E4:1 B4:1 B4:1 A4:1 | G4:1 F#4:1 E4:1 D4:1 | E4:1 F#4:1 G4:1 A4:1 | B4:3 E4:1 | E4:1 B4:1 B4:1 A4:1 | G4:1 F#4:1 E4:1 D4:1 | E4:1 F#4:1 G4:1 A4:1 | B4:3 B4:1 | C5:1 A4:1 B4:1 C5:1 | D5:1 E5:1 B4:1 A4:1 | G4:1 E4:1 F#4:1 G4:1 | A4:2 G4:1 A4:1 | B4:2 C5:1 B4:1 | B4:1 A4:1 G4:1 F#4:1 | E4:2 G4:0.5 F#4:0.5 E4:1 | A4:2 G4:1 A4:1 | B4:1 C5:1 D5:1 E5:1 | B4:1 A4:1 G4:1 F#4:1 | E4:3',
      ch: '-:1 | Em:4 | C:4 | Em:2 Am:2 | B7:4 | Em:4 | C:4 | Em:2 Am:2 | B7:4 | Am:4 | G:2 Em:2 | Em:4 | D:4 | G:4 | Em:2 B7:2 | Em:4 | D:4 | G:4 | Em:2 B7:2 | Em:3',
    },
    // "Shchedryk" / "Carol of the Bells" (M. Leontovych, 1916), the ostinato theme
    shchedryk: {
      bpm: 170, bpb: 3, tr: 0, rep: 1,
      mel: 'Bb4:1 A4:0.5 Bb4:0.5 G4:1 | '.repeat(8) + 'D5:1 C5:0.5 D5:0.5 Bb4:1 | '.repeat(8) + 'Bb4:1 A4:0.5 Bb4:0.5 G4:1 | '.repeat(8) + 'G4:3',
      ch: 'Gm:3 | Gm7:3 | Eb:3 | Cm7:3 | '.repeat(2) + 'Gm:3 | Bb:3 | Gm7:3 | Bb:3 | '.repeat(2) + 'Gm:3 | Gm7:3 | Eb:3 | Cm7:3 | '.repeat(2) + 'Gm:3',
    },
    // "O Come, All Ye Faithful" (J. F. Wade), 4/4 with a pickup beat
    faithful: {
      bpm: 118, bpb: 4, tr: 0, rep: 1,
      mel: 'G4:1 | G4:2 D4:1 G4:1 | A4:2 D4:2 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 G4:1 | G4:2 F#4:1 E4:1 | F#4:1 G4:1 A4:1 B4:1 | F#4:2 E4:1.5 D4:0.5 | D4:4 | D5:2 C5:1 B4:1 | C5:2 B4:2 | A4:1 B4:1 G4:1 A4:1 | F#4:1.5 E4:0.5 D4:1 G4:1 | G4:1 F#4:1 G4:1 A4:1 | G4:2 D4:1 B4:1 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 B4:1 | C5:1 B4:1 A4:1 G4:1 | F#4:2 G4:1 C5:1 | B4:2 A4:1.5 G4:0.5 | G4:3',
      ch: '-:1 | G:4 | D:4 | G:1 D:1 G:1 C:1 | G:2 D:1 Em:1 | Em:2 D:1 A7:1 | D:1 G:1 D:1 G:1 | D:2 A7:2 | D:4 | G:4 | D7:2 G:2 | D:1 G:1 Em:1 A7:1 | D:3 G:1 | G:1 D:1 G:1 D:1 | G:4 | G:1 D:1 G:1 D7:1 | G:2 D:1 G:1 | Am:1 G:1 D:1 Em:1 | D:2 G:1 C:1 | G:2 D7:2 | G:3',
    },
    // "Greensleeves" / "What Child Is This?" (traditional), 3/4 with a pickup beat
    greensleeves: {
      bpm: 140, bpb: 3, tr: 0, rep: 1,
      mel: 'E4:1 | G4:2 A4:1 | B4:1.5 C5:0.5 B4:1 | A4:2 F#4:1 | D4:1.5 E4:0.5 F#4:1 | G4:2 E4:1 | E4:1.5 D#4:0.5 E4:1 | F#4:2 D#4:1 | B3:2 E4:1 | G4:2 A4:1 | B4:1.5 C5:0.5 B4:1 | A4:2 F#4:1 | D4:1.5 E4:0.5 F#4:1 | G4:1.5 F#4:0.5 E4:1 | D#4:1.5 C#4:0.5 D#4:1 | E4:3 | E4:3 |' +
        ' D5:3 | D5:1.5 C#5:0.5 B4:1 | A4:2 F#4:1 | D4:1.5 E4:0.5 F#4:1 | G4:2 E4:1 | E4:1.5 D#4:0.5 E4:1 | F#4:2 D#4:1 | B3:3 | D5:3 | D5:1.5 C#5:0.5 B4:1 | A4:2 F#4:1 | D4:1.5 E4:0.5 F#4:1 | G4:1.5 F#4:0.5 E4:1 | D#4:1.5 C#4:0.5 D#4:1 | E4:3 | E4:2',
      ch: '-:1 | Em:3 | Em:3 | D:3 | D:3 | C:3 | Am:3 | B7:3 | B7:3 | Em:3 | Em:3 | D:3 | D:3 | C:3 | B7:3 | Em:3 | Em:3 |' +
        ' G:3 | G:3 | D:3 | D:3 | C:3 | Am:3 | B7:3 | B7:3 | G:3 | G:3 | D:3 | D:3 | C:3 | B7:3 | Em:3 | Em:2',
    },
    // "Auld Lang Syne" (traditional), 4/4 with a pickup beat
    auld: {
      bpm: 112, bpb: 4, tr: 0, rep: 1,
      mel: 'C4:1 | F4:1.5 F4:0.5 F4:1 A4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 F4:0.5 A4:1 C5:1 | D5:3 D5:1 | C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 D4:0.5 D4:1 C4:1 | F4:3 D5:1 | C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1 D5:1 | C5:1.5 A4:0.5 A4:1 C5:1 | D5:3 D5:1 | C5:1.5 A4:0.5 A4:1 F4:1 | G4:1.5 F4:0.5 G4:1 A4:1 | F4:1.5 D4:0.5 D4:1 C4:1 | F4:3',
      ch: '-:1 | F:4 | C7:4 | F:4 | Bb:4 | F:4 | C7:4 | Bb:3 C7:1 | F:4 | F:4 | C7:4 | F:4 | Bb:4 | F:4 | C7:4 | Bb:3 C7:1 | F:3',
    },
    // "Angels We Have Heard on High" (traditional)
    angels: {
      bpm: 118, bpb: 4, tr: 0, rep: 1,
      mel: 'A4:1 A4:1 A4:1 C5:1 | C5:1.5 Bb4:0.5 A4:2 | A4:1 G4:1 A4:1 C5:1 | A4:1.5 G4:0.5 F4:2 | '.repeat(2) +
        'C5:2 D5:0.5 C5:0.5 Bb4:0.5 A4:0.5 | Bb4:2 C5:0.5 Bb4:0.5 A4:0.5 G4:0.5 | A4:2 Bb4:0.5 A4:0.5 G4:0.5 F4:0.5 | G4:1.5 C4:0.5 C4:2 | F4:1 G4:1 A4:1 Bb4:1 | A4:2 G4:2 | ' +
        'C5:2 D5:0.5 C5:0.5 Bb4:0.5 A4:0.5 | Bb4:2 C5:0.5 Bb4:0.5 A4:0.5 G4:0.5 | A4:2 Bb4:0.5 A4:0.5 G4:0.5 F4:0.5 | G4:1.5 C4:0.5 C4:2 | F4:1 G4:1 A4:1 Bb4:1 | A4:2 G4:2 | F4:4',
      ch: 'F:4 | C7:2 F:2 | F:1 C7:1 F:2 | C7:2 F:2 | '.repeat(2) + 'F:2 D7:2 | Gm:2 C7:2 | F:2 Bb:2 | C7:4 | F:1 C7:1 F:1 Bb:1 | F:2 C7:2 | '.repeat(2) + 'F:4',
    },
    // "Hark! The Herald Angels Sing" (F. Mendelssohn)
    hark: {
      bpm: 116, bpb: 4, tr: 0, rep: 1,
      mel: 'D4:1 G4:1 G4:1.5 F#4:0.5 | G4:1 B4:1 B4:1 A4:1 | D5:1 D5:1 D5:1.5 C5:0.5 | B4:1 A4:1 B4:2 | D4:1 G4:1 G4:1.5 F#4:0.5 | G4:1 B4:1 B4:1 A4:1 | D5:1 A4:1 A4:1.5 F#4:0.5 | F#4:1 E4:1 D4:2 |' +
        ' D5:1 D5:1 D5:1 G4:1 | C5:1 B4:1 B4:1 A4:1 | D5:1 D5:1 D5:1 G4:1 | C5:1 B4:1 B4:1 A4:1 | E5:1 E5:1 E5:1 D5:1 | C5:1 B4:1 C5:2 | A4:1 B4:0.5 C5:0.5 D5:1.5 G4:0.5 | G4:1 A4:1 B4:2 |' +
        ' E5:1.5 E5:0.5 E5:1 D5:1 | C5:1 B4:1 C5:2 | A4:1 B4:0.5 C5:0.5 D5:1.5 G4:0.5 | G4:1 A4:1 G4:2',
      ch: 'G:4 | G:3 D:1 | G:4 | G:1 D:1 G:2 | G:4 | G:3 D:1 | D:4 | A7:2 D:2 | G:4 | D7:1 G:2 D:1 | G:4 | D7:1 G:2 D:1 | C:4 | Am:1 E7:1 Am:2 | D7:2 G:2 | G:1 D7:1 G:2 | C:4 | Am:1 E7:1 Am:2 | D7:2 G:2 | G:1 D7:1 G:2',
    },
    // "Away in a Manger" (J. R. Murray, 1887), 3/4 with a pickup beat
    away: {
      bpm: 104, bpb: 3, tr: 0, rep: 1,
      mel: 'C5:1 | C5:1.5 Bb4:0.5 A4:1 | A4:1.5 G4:0.5 F4:1 | F4:1 E4:1 D4:1 | C4:2 C4:1 | C4:1.5 D4:0.5 C4:1 | C4:1 G4:1 E4:1 | D4:1 C4:1 F4:1 | A4:2 C5:1 |' +
        ' C5:1.5 Bb4:0.5 A4:1 | A4:1.5 G4:0.5 F4:1 | F4:1 E4:1 D4:1 | C4:2 C4:1 | Bb4:1.5 A4:0.5 G4:1 | A4:1 G4:1 F4:1 | G4:1 D4:1 E4:1 | F4:2',
      ch: '-:1 | F:3 | F:3 | Bb:3 | F:3 | C7:3 | C7:3 | F:3 | F:3 | F:3 | F:3 | Bb:3 | F:3 | C7:3 | F:3 | Gm:1 C7:2 | F:2',
    },
    // "We Three Kings" (J. H. Hopkins, 1857)
    kings: {
      bpm: 150, bpb: 3, tr: 0, rep: 1,
      mel: 'B4:2 A4:1 | G4:2 E4:1 | F#4:1 G4:1 F#4:1 | E4:3 | '.repeat(2) + 'G4:2 G4:1 | A4:2 A4:1 | B4:2 B4:1 | D5:1 C5:1 B4:1 | A4:1 B4:1 A4:1 | G4:2 F#4:1 | E4:3 | F#4:3 |' +
        ' G4:2 G4:1 | G4:2 D4:1 | G4:2 E4:1 | G4:3 | G4:2 G4:1 | G4:2 D4:1 | G4:2 E4:1 | G4:3 | G4:2 G4:1 | A4:2 B4:1 | C5:2 B4:1 | A4:2 B4:1 | G4:2 G4:1 | G4:2 D4:1 | G4:2 E4:1 | G4:3',
      ch: 'Em:3 | Em:3 | B7:3 | Em:3 | '.repeat(2) + 'G:3 | D:3 | G:3 | G:3 | Am:3 | B7:3 | Em:3 | D7:3 | G:3 | G:3 | C:3 | G:3 | G:3 | G:3 | C:3 | G:3 | G:3 | D:3 | C:3 | D7:3 | G:3 | G:3 | C:3 | G:3',
    },
    // "Jolly Old Saint Nicholas" (traditional)
    nicholas: {
      bpm: 132, bpb: 4, tr: 0, rep: 1, sleigh: true,
      mel: 'B4:1 B4:1 B4:1 B4:1 | A4:1 A4:1 A4:2 | G4:1 G4:1 G4:1 G4:1 | B4:4 | E4:1 E4:1 E4:1 E4:1 | D4:1 D4:1 G4:2 | A4:1 G4:1 A4:1 B4:1 | A4:4 |' +
        ' B4:1 B4:1 B4:1 B4:1 | A4:1 A4:1 A4:2 | G4:1 G4:1 G4:1 G4:1 | B4:4 | E4:1 E4:1 E4:1 E4:1 | D4:1 D4:1 G4:2 | A4:1 G4:1 A4:1 B4:1 | G4:4',
      ch: 'G:4 | D:4 | Em:4 | G:4 | C:4 | G:4 | A7:4 | D7:4 | G:4 | D:4 | Em:4 | G:4 | C:4 | G:4 | D7:4 | G:4',
    },
    // "Ding Dong! Merrily on High" (T. Arbeau, 1589)
    dingdong: {
      bpm: 138, bpb: 4, tr: -5, rep: 1,
      mel: 'C5:1 C5:1 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | G4:3 G4:1 | A4:1 C5:1 C5:1 B4:1 | C5:2 C5:2 | '.repeat(2) +
        ('G5:1.5 F5:0.5 E5:0.5 F5:0.5 G5:0.5 E5:0.5 | F5:1.5 E5:0.5 D5:0.5 E5:0.5 F5:0.5 D5:0.5 | E5:1.5 D5:0.5 C5:0.5 D5:0.5 E5:0.5 C5:0.5 | D5:1.5 C5:0.5 B4:0.5 C5:0.5 D5:0.5 B4:0.5 |' +
        ' C5:1.5 B4:0.5 A4:0.5 B4:0.5 C5:0.5 A4:0.5 | B4:1.5 A4:0.5 G4:1 G4:1 | A4:1 C5:1 C5:1 B4:1 | C5:2 C5:2 | ').repeat(2),
      ch: 'C:2 F:2 | C:4 | F:1 C:1 G7:2 | C:4 | '.repeat(2) + 'C:4 | Dm:4 | C:4 | G:4 | F:4 | G:4 | F:1 C:1 G7:2 | C:4 | '.repeat(2),
    },
    // "O Come, O Come, Emmanuel" (15th century), 4/4 with a pickup beat
    emmanuel: {
      bpm: 104, bpb: 4, tr: 0, rep: 1,
      mel: 'E4:1 | G4:1 B4:1 B4:1 B4:1 | A4:1 C5:1 B4:1 A4:1 | G4:3 A4:1 | B4:1 G4:1 E4:1 G4:1 | A4:1 F#4:1 E4:1 D4:1 | E4:3 A4:1 | A4:1 E4:1 E4:1 F#4:1 | G4:2 F#4:1 E4:1 | D4:3 G4:1 | A4:1 B4:1 B4:1 B4:1 | A4:1 C5:1 B4:1 A4:1 | G4:3 D5:1 |' +
        ' D5:3 B4:1 | B4:3 B4:1 | A4:1 C5:1 B4:1 A4:1 | G4:3 A4:1 | B4:1 G4:1 E4:1 G4:1 | A4:1 F#4:1 E4:1 D4:1 | E4:3',
      ch: '-:1 | Em:4 | Am:2 D:2 | G:4 | Em:4 | Am:2 D:2 | Em:4 | Am:4 | Em:4 | D:4 | G:4 | Am:2 D:2 | G:4 | D:4 | Em:4 | Am:2 D:2 | G:4 | Em:4 | Am:2 D:2 | Em:3',
    },
    // "Morgen kommt der Weihnachtsmann" (to the 18th-century "Ah! vous dirai-je, maman")
    morgen: {
      bpm: 120, bpb: 4, tr: 5, rep: 1,
      mel: 'C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2 | G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2 | G4:1 G4:1 F4:1 F4:1 | E4:1 E4:1 D4:2 | C4:1 C4:1 G4:1 G4:1 | A4:1 A4:1 G4:2 | F4:1 F4:1 E4:1 E4:1 | D4:1 D4:1 C4:2',
      ch: 'C:4 | F:2 C:2 | F:2 C:2 | G7:2 C:2 | C:2 F:2 | C:2 G:2 | C:2 F:2 | C:2 G:2 | C:4 | F:2 C:2 | F:2 C:2 | G7:2 C:2',
    },
    // "Ihr Kinderlein, kommet" (J. A. P. Schulz, 1794), 2/4 with a half-beat pickup
    kinderlein: {
      bpm: 84, bpb: 2, tr: 2, rep: 1,
      mel: 'G4:0.5 | G4:1 E4:0.5 G4:0.5 | G4:1 E4:0.5 G4:0.5 | F4:1 D4:0.5 F4:0.5 | E4:1.5 G4:0.5 | G4:1 E4:0.5 G4:0.5 | G4:1 E4:0.5 G4:0.5 | F4:1 D4:0.5 F4:0.5 | E4:1.5 E4:0.5 |' +
        ' D4:1 D4:0.5 D4:0.5 | F4:1 F4:0.5 F4:0.5 | E4:1 E4:0.5 E4:0.5 | A4:1.5 A4:0.5 | G4:1 G4:0.5 G4:0.5 | C5:1 G4:0.5 E4:0.5 | G4:1 F4:0.5 D4:0.5 | C4:1.5',
      ch: '-:0.5 | C:2 | C:2 | G7:2 | C:2 | C:2 | C:2 | G7:2 | C:2 | G7:2 | G7:2 | C:2 | F:2 | C:2 | C:2 | G7:2 | C:1.5',
    },
    // Lullaby (J. Brahms, 1868), 3/4 with a pickup beat
    lullaby: {
      bpm: 92, bpb: 3, tr: 0, rep: 1,
      mel: 'E4:0.5 E4:0.5 | G4:1.5 E4:0.5 E4:1 | G4:2 E4:0.5 G4:0.5 | C5:1 B4:1.5 A4:0.5 | A4:1 G4:1 D4:0.5 E4:0.5 | F4:1 D4:1 D4:0.5 E4:0.5 | F4:2 D4:0.5 F4:0.5 | B4:0.5 A4:0.5 G4:1 B4:1 | C5:2 C4:0.5 C4:0.5 |' +
        ' C5:2 A4:0.5 F4:0.5 | G4:2 E4:0.5 C4:0.5 | F4:1 G4:1 A4:1 | G4:2 C4:0.5 C4:0.5 | C5:2 A4:0.5 F4:0.5 | G4:2 E4:0.5 C4:0.5 | F4:1 E4:1 D4:1 | C4:2',
      ch: '-:1 | C:3 | C:3 | C:3 | C:3 | G7:3 | G7:3 | G7:3 | C:3 | F:3 | C:3 | F:3 | C:3 | F:3 | C:3 | G7:3 | C:2',
    },
    // "Es ist ein Ros entsprungen" (M. Praetorius, 1609), 4/4 with a half-bar pickup
    rose: {
      bpm: 108, bpb: 4, tr: 0, rep: 1,
      mel: 'C5:2 | C5:1 C5:1 D5:1 C5:1 | C5:2 A4:2 | Bb4:2 A4:1 G4:1 | G4:1 F4:2 E4:1 | F4:2 C5:2 | C5:1 C5:1 D5:1 C5:1 | C5:2 A4:2 | Bb4:2 A4:1 G4:1 | G4:1 F4:2 E4:1 | F4:2 R:1 A4:1 |' +
        ' G4:1 E4:1 F4:1 D4:1 | C4:2 R:1 C5:1 | C5:1 C5:1 D5:1 C5:1 | C5:2 A4:2 | Bb4:2 A4:1 G4:1 | G4:1 F4:2 E4:1 | F4:2',
      ch: '-:2 | F:2 Bb:1 F:1 | F:2 Dm:2 | Bb:2 F:1 C:1 | C:1 F:2 C:1 | F:4 | F:2 Bb:1 F:1 | F:2 Dm:2 | Bb:2 F:1 C:1 | C:1 F:2 C:1 | F:4 | C:2 F:1 G:1 | C:4 | F:2 Bb:1 F:1 | F:2 Dm:2 | Bb:2 F:1 C:1 | C:1 F:2 C:1 | F:2',
    },
    // "In dulci jubilo" / "Good Christian Men, Rejoice" (14th century), 6/8 written as pairs of 3/4 bars
    dulci: {
      bpm: 200, bpb: 3, tr: 0, rep: 1,
      mel: 'F4:1 | F4:2 F4:1 | A4:2 Bb4:1 | C5:2 D5:1 | C5:2 F4:1 | F4:2 F4:1 | A4:2 Bb4:1 | C5:2 D5:1 | C5:2 C5:1 |' +
        ' C5:2 D5:1 | C5:2 Bb4:1 | A4:3 | F4:2 F4:1 | G4:2 G4:1 | A4:2 G4:1 | F4:2 G4:1 | A4:2 C5:1 |' +
        ' C5:2 D5:1 | C5:2 Bb4:1 | A4:3 | F4:2 F4:1 | G4:2 G4:1 | A4:2 G4:1 | F4:2 G4:1 | A4:3 |' +
        ' D4:2 D4:1 | E4:2 E4:1 | F4:3 | C5:3 | A4:2 A4:1 | G4:2 G4:1 | F4:3 | F4:2',
      ch: '-:1 | F:3 | F:3 | F:3 | F:3 | F:3 | F:3 | F:3 | F:3 | F:3 | C7:3 | F:3 | Dm:3 | C7:3 | C7:3 | Dm:3 | F:3 | F:3 | C7:3 | F:3 | Dm:3 | C7:3 | C7:3 | Dm:3 | F:3 | Gm:3 | C7:3 | F:3 | F:3 | F:3 | C7:3 | F:3 | F:2',
    },
    // "In the Bleak Midwinter" (G. Holst, 1906)
    bleak: {
      bpm: 100, bpb: 4, tr: 0, rep: 1,
      mel: 'A4:1.5 Bb4:0.5 C5:1 A4:1 | G4:2 F4:2 | G4:1.5 A4:0.5 G4:1 D4:1 | G4:4 | A4:1.5 Bb4:0.5 C5:1 A4:1 | G4:2 F4:2 | G4:1 A4:1 G4:1.5 F4:0.5 | F4:4 |' +
        ' Bb4:1.5 A4:0.5 Bb4:1 C5:1 | D5:1 D5:1 A4:2 | C5:2 A4:2 | G4:4 | A4:1.5 Bb4:0.5 C5:1 A4:1 | G4:2 F4:2 | G4:1 A4:1 G4:1.5 F4:0.5 | F4:4',
      ch: 'F:4 | Dm:4 | Gm:4 | C7:4 | F:4 | Dm:4 | C7:4 | F:4 | Bb:4 | Dm:4 | Am:4 | C7:4 | F:4 | Dm:4 | C7:4 | F:4',
    },
  };

  // Each phase has a playlist, an arrangement (overrides song fields) and a level.
  // The prelude phases grow from a music box to a sparkling bell ensemble.
  const PHASES = {
    calm: {
      order: [
        'silent', 'jingle', 'tannenbaum', 'shchedryk', 'noel', 'wish', 'greensleeves', 'yolochka',
        'faithful', 'deck', 'gentlemen', 'auld', 'wenceslas', 'angels', 'hark', 'away', 'kings', 'nicholas', 'dingdong',
        'emmanuel', 'morgen', 'kinderlein', 'lullaby', 'rose', 'dulci', 'bleak',
      ],
      shuffle: true, gain: 0.8, gap: 3,
      arr: { lead: 'box', tempo: 0.78, rep: 1, timp: null, bells: false, glock: false, sleighVol: 0.02 },
    },
    festive: {
      order: ['yolochka', 'jingle', 'wish', 'deck', 'angels', 'hark', 'nicholas', 'dingdong'], shuffle: true, gain: 0.95, gap: 1.2,
      arr: { lead: 'chime', sleigh: true, glock: false, timp: null, bells: false },
    },
    grand: { order: ['joy'], gain: 1.1, gap: 0.3, arr: { lead: 'chime', sparkle: true, timp: null, bells: false } },
    // After zero: fast, high and ringing, with a second voice and nothing in the low register
    party: {
      order: ['jingle', 'yolochka', 'deck', 'wish', 'ode', 'joy'], gain: 1.1, gap: 0.4, peal: true,
      arr: { lead: 'chime', tempo: 1.25, bright: true, sparkle: true, sleigh: true, glock: false, timp: null, bells: false },
    },
  };

  // Name of the chord sounding `dt` seconds into a repetition
  function chordAt(chs, dt, spb) {
    let x = dt / spb + 0.001;
    for (const [c, b] of chs) {
      if (x < b) return c;
      x -= b;
    }
    return '-';
  }
  // Second voice: the nearest chord tone at least a minor third below the melody
  function harmony(m, name, tr) {
    if (name === '-') return null;
    const pcs = chord(name, tr).notes.map(n => n % 12);
    for (let h = m - 3; h >= m - 9; h--) if (pcs.includes(h % 12)) return h;
    return null;
  }

  function compile(base, t0, arr) {
    const song = Object.assign({ lead: 'chime', tempo: 1, sleighVol: 0.07 }, base, arr);
    song.bpm *= song.tempo;
    const box = song.lead === 'box';
    const chime = song.lead === 'chime'; // bells, flute and harp only: no brass, no low bass
    const spb = 60 / song.bpm;
    const lift = song.bright ? 12 : 0; // raises the harp out of the low register
    const ev = [];
    let t = t0;
    let beat = 0; // global beat counter for bar positions
    const mel = parse(song.mel), chs = parse(song.ch);
    for (let r = 0; r < song.rep; r++) {
      const start = t;
      let tm = start;
      for (const [n, b] of mel) {
        if (n !== 'R') {
          const m = midi(n) + song.tr;
          if (box) ev.push({ t: tm, k: 'glock', m: m + 12, v: 0.2 });
          else {
            ev.push({ t: tm, k: 'glock', m: m + 12, v: 0.24 });
            ev.push({ t: tm, k: 'flute', m: m + 12, d: b * spb, v: 0.09 });
            ev.push({ t: tm, k: 'pluck', m: m + lift, v: 0.12 });
            if (song.bright) {
              const h = harmony(m + 12, chordAt(chs, tm - start, spb), song.tr);
              if (h) {
                ev.push({ t: tm, k: 'glock', m: h, v: 0.1 });
                ev.push({ t: tm, k: 'flute', m: h, d: b * spb, v: 0.05 });
              }
            }
          }
          if (song.sparkle) ev.push({ t: tm, k: 'glock', m: m + 24, v: 0.07 });
          if (song.glock && (r === 1 || song.rep === 1)) ev.push({ t: tm, k: 'glock', m: m + 12, v: 0.09 });
        }
        tm += b * spb;
      }
      let tc = start;
      let pos = 0; // beats from start of this repetition
      const pickup = chs[0][0] === '-' ? chs[0][1] : 0;
      for (const [c, b] of chs) {
        if (c !== '-') {
          const C = chord(c, song.tr);
          if (!chime && !box) ev.push({ t: tc, k: 'pad', notes: C.notes, d: b * spb, v: 0.11 });
          for (let q = 0; q < b; q++) {
            const bb = ((pos + q - pickup) % song.bpb + song.bpb) % song.bpb;
            const tq = tc + q * spb;
            if (box) {
              // Soft broken chords over a harp note; sustained pads and bass hum like a horn here
              ev.push({ t: tq, k: 'glock', m: C.notes[bb % C.notes.length] + 12, v: 0.05 });
              if (bb === 0) ev.push({ t: tq, k: 'pluck', m: C.bass + 12, v: 0.12 });
            } else if (chime) {
              // Rising harp arpeggio in eighths
              const n = C.notes.length;
              ev.push({ t: tq, k: 'pluck', m: (bb === 0 ? C.bass : C.notes[(bb * 2) % n]) + 12 + lift, v: bb === 0 ? 0.16 : 0.08 });
              ev.push({ t: tq + spb / 2, k: 'pluck', m: C.notes[(bb * 2 + 1) % n] + 12 + lift, v: 0.06 });
            } else if (bb === 0) ev.push({ t: tq, k: 'bass', m: C.bass, d: spb * (song.bpb === 3 ? 2 : 1.6), v: 0.32 });
            else if (bb === 2 && song.bpb === 4) ev.push({ t: tq, k: 'bass', m: C.fifth, d: spb * 1.6, v: 0.26 });
            if (song.timp === 'bar' && bb === 0) ev.push({ t: tq, k: 'timp', m: C.bass + 12, v: 0.42 });
          }
        }
        tc += b * spb;
        pos += b;
      }
      const end = Math.max(tm, tc);
      if (song.sleigh) for (let x = start + pickup * spb; x < end - 0.01; x += spb / 2) ev.push({ t: x, k: 'sleigh', v: song.sleighVol });
      if (song.bells && r === 0) ev.push({ t: start, k: 'bell', f: mtof(55 + song.tr - 12), v: 0.8 });
      if (r === 1 && song.rep > 1 && !chime) ev.push({ t: start, k: 'crash', v: 0.22 });
      t = end;
      beat += pos;
    }
    ev.sort((a, b) => a.t - b.t);
    return { ev, end: t };
  }

  const music = { playing: false, phase: null, quietAt: 0, cur: null, i: 0, nextAt: 0, order: [], oi: 0, last: null, timer: null, out: null, bells: null };

  function play(e) {
    const out = music.out;
    switch (e.k) {
      case 'glock': glock(e.t, e.m, e.v, out); break;
      case 'pluck': pluck(e.t, e.m, e.v, out); break;
      case 'flute': flute(e.t, e.m, e.d, e.v, out); break;
      case 'pad': pad(e.t, e.notes, e.d, e.v, out); break;
      case 'bass': bass(e.t, e.m, e.d, e.v, out); break;
      case 'timp': timp(e.t, e.m, e.v, out); break;
      case 'crash': crash(e.t, e.v, out); break;
      case 'sleigh': sleigh(e.t, e.v, out); break;
      case 'bell': bell(e.t, e.f, e.v, music.bells, 1.4); break;
      case 'peal': bell(e.t, e.f, e.v, music.bells, 0.9); break;
    }
  }

  // Quick bell run down and up the scale between songs
  function peal(t0) {
    const scale = [96, 95, 93, 91, 89, 88, 86, 84];
    const ev = [];
    let t = t0;
    for (const m of scale.concat(scale.slice().reverse())) { ev.push({ t, k: 'peal', f: mtof(m - 12), v: 0.22 }); t += 0.12; }
    return { ev, end: t + 0.3 };
  }

  // Playlist for a phase; a shuffled one never starts with the tune that has just been played
  function playlist(phase) {
    const list = phase.order.slice();
    if (!phase.shuffle) return list;
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    if (list[0] === music.last) list.push(list.shift());
    return list;
  }

  // In eco mode notes are queued in bigger portions, so that the page wakes up once a second
  let relaxed = false;
  const arm = () => { music.timer = setInterval(schedule, relaxed ? 1000 : 40); };
  A.setRelaxed = function (on) {
    relaxed = on;
    if (!music.playing) return;
    clearInterval(music.timer);
    arm();
  };

  function schedule() {
    if (!music.playing) return;
    const phase = PHASES[music.phase];
    const until = ctx.currentTime + (relaxed ? 2.6 : document.hidden ? 1.6 : 0.3);
    for (;;) {
      if (!music.cur) {
        if (music.nextAt > until) break;
        const name = music.order[music.oi];
        if (name !== '_peal') music.last = name;
        music.oi++;
        if (music.oi >= music.order.length) { music.order = playlist(phase); music.oi = 0; }
        music.cur = name === '_peal' ? peal(music.nextAt) : compile(SONGS[name], music.nextAt, phase.arr);
        music.isPeal = name === '_peal';
        music.i = 0;
      }
      const ev = music.cur.ev;
      while (music.i < ev.length && ev[music.i].t < until) play(ev[music.i++]);
      if (music.i < ev.length) break;
      music.nextAt = music.cur.end + (music.isPeal ? 0.2 : phase.gap);
      music.cur = null;
      if (phase.peal && !music.isPeal) music.order.splice(music.oi, 0, '_peal');
    }
  }

  A.musicPlaying = () => music.playing;

  function startPhase(name) {
    if (!A.ready() || (music.playing && music.phase === name)) return;
    A.stopMusic(1);
    const phase = PHASES[name];
    music.playing = true;
    music.phase = name;
    music.out = ctx.createGain();
    music.out.gain.value = phase.gain;
    music.out.connect(musicBus);
    music.bells = ctx.createGain();
    music.bells.connect(bellBus);
    music.order = playlist(phase);
    music.oi = 0;
    music.cur = null;
    // Let the previous music fade out first
    music.nextAt = Math.max(ctx.currentTime + 0.1, music.quietAt);
    schedule();
    arm();
  }

  A.startMusic = () => startPhase('party');

  // Countdown music: 'calm' | 'festive' | 'grand', or null for silence. Safe to call every frame.
  A.prelude = function (name) {
    if (name) startPhase(name);
    else A.stopMusic(0.8);
  };

  A.stopMusic = function (fade) {
    if (!music.playing) return;
    fade = fade == null ? 3 : fade;
    music.playing = false;
    clearInterval(music.timer);
    const outs = [music.out, music.bells];
    const now = ctx.currentTime;
    music.quietAt = now + fade * 0.8;
    outs.forEach(g => {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + fade);
    });
    setTimeout(() => outs.forEach(g => g.disconnect()), (fade + 4) * 1000);
  };

  /* ---------------- event sounds ---------------- */
  // Clear clock strikes at midnight, kept soft and high to sit with the music
  let chimesOut = null;
  A.chimes = function (count, interval) {
    if (!A.ready()) return;
    A.stopChimes();
    chimesOut = ctx.createGain();
    chimesOut.connect(bellBus);
    const t0 = ctx.currentTime + 0.05;
    for (let i = 0; i < count; i++) bell(t0 + i * interval, mtof(72), 0.45, chimesOut, 1);
  };
  // Drops the strikes still scheduled when the celebration ends early
  A.stopChimes = function () {
    if (!chimesOut) return;
    const g = chimesOut;
    chimesOut = null;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    setTimeout(() => g.disconnect(), 2500);
  };

  A.zero = function () {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.02;
    bell(t, mtof(72), 0.9, bellBus, 1.4);
    crash(t, 0.35, sfxBus);
  };

  // Clock hand: "tick" on even seconds, "tock" on odd ones; the last three also get a bell
  A.tick = function (sec) {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.01;
    const tock = sec % 2 === 1;
    // Escapement: a sharp click followed by a weaker one
    [[0, 1], [0.045, 0.4]].forEach(([dt, a]) => {
      const g = gainNode(sfxBus);
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.linearRampToValueAtTime(1.6 * a, t + dt + 0.001);
      g.gain.setTargetAtTime(0.0001, t + dt + 0.001, 0.012);
      noise(t + dt, 0.12, filter('bandpass', tock ? 2100 : 3000, 3, g));
      // Wooden case resonance
      const w = gainNode(sfxBus);
      w.gain.setValueAtTime(0.0001, t + dt);
      w.gain.linearRampToValueAtTime(0.4 * a, t + dt + 0.002);
      w.gain.setTargetAtTime(0.0001, t + dt + 0.002, 0.025);
      osc('sine', tock ? 620 : 830, t + dt, t + dt + 0.25, w);
    });
    if (sec <= 3) bell(t, mtof(72), 0.35, bellBus, 0.6);
  };

  A.launch = function (pan, whistle) {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.01;
    const out = panner(pan, sfxBus);
    if (whistle) {
      const g = gainNode(out);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.15);
      g.gain.setValueAtTime(0.035, t + 1.3);
      g.gain.linearRampToValueAtTime(0.0001, t + 1.7);
      const o = osc('sine', 1300, t, t + 1.8, g);
      o.frequency.exponentialRampToValueAtTime(2900, t + 1.6);
    } else {
      const g = gainNode(out);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 1.3);
      const bp = filter('bandpass', 400, 1.4, g);
      bp.frequency.setValueAtTime(350, t);
      bp.frequency.exponentialRampToValueAtTime(2400, t + 1.2);
      noise(t, 1.4, bp);
    }
  };

  A.boom = function (pan, size) {
    if (!A.ready()) return;
    const t = ctx.currentTime + 0.04 + Math.random() * 0.22;
    const out = panner(pan * 0.8, sfxBus);
    size = size || 1;
    const og = gainNode(out);
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.8 * size, t + 0.01);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    const o = osc('sine', 95, t, t + 1, og);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.5);
    const ng = gainNode(out);
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.75 * size, t + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
    const lp = filter('lowpass', 2600, 0.7, ng);
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + 1.3);
    noise(t, 2, lp);
  };

  A.crackle = function (n, pan) {
    if (!A.ready()) return;
    n = Math.min(n, 36);
    const out = filter('highpass', 2200, 0.7, panner(pan * 0.8, sfxBus));
    const now = ctx.currentTime;
    for (let i = 0; i < n; i++) {
      const t = now + 0.03 + Math.random() * 0.55;
      const g = gainNode(out);
      const v = 0.08 + Math.random() * 0.25;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.012 + Math.random() * 0.02);
      noise(t, 0.04, g);
    }
  };
})();
