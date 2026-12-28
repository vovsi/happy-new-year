(function () {
  'use strict';
  const NY = window.NY;
  const audio = NY.audio;
  const $ = s => document.querySelector(s);

  /* ---------------- settings ---------------- */
  const LS_KEY = 'ny-countdown-settings';
  const DEFAULTS = { auto: true, target: '', duration: 15, volume: 0.8, muted: false, lang: 'en', eco: false };
  let settings = Object.assign({}, DEFAULTS);
  try { Object.assign(settings, JSON.parse(localStorage.getItem(LS_KEY) || '{}')); } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } };

  if (!Object.prototype.hasOwnProperty.call(NY.LANGS, settings.lang)) settings.lang = DEFAULTS.lang;
  let L = NY.LANGS[settings.lang];

  // URL overrides for quick tests (not persisted): ?in=10  ?target=2026-12-31T23:59:50  ?duration=1
  const qs = new URLSearchParams(location.search);
  let urlTarget = null, urlDuration = null;
  if (qs.has('in')) urlTarget = Date.now() + parseFloat(qs.get('in')) * 1000;
  else if (qs.has('target')) { const d = new Date(qs.get('target')); if (!isNaN(d)) urlTarget = d.getTime(); }
  if (qs.has('duration')) { const v = parseFloat(qs.get('duration')); if (v > 0) urlDuration = v; }

  const durMs = () => (urlDuration || settings.duration || 15) * 60000;
  function autoTarget(now) {
    const y = new Date(now).getFullYear();
    const thisNY = new Date(y, 0, 1).getTime();
    return now - thisNY < durMs() ? thisNY : new Date(y + 1, 0, 1).getTime();
  }
  function getTarget(now) {
    if (urlTarget) return urlTarget;
    if (!settings.auto && settings.target) {
      const t = new Date(settings.target).getTime();
      if (!isNaN(t)) return t;
    }
    return autoTarget(now);
  }
  const yearOf = t => { const d = new Date(t); return d.getMonth() === 0 && d.getDate() === 1 ? d.getFullYear() : d.getFullYear() + 1; };
  const toLocalInput = ms => {
    const d = new Date(ms);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };

  /* ---------------- scene ---------------- */
  // Eco mode: a still picture without WebGL and moving layers, see still() below
  const applyEco = () => {
    NY.still = settings.eco;
    document.body.classList.toggle('eco', settings.eco);
    audio.setRelaxed(settings.eco);
  };
  applyEco();
  const sky = new NY.Sky($('#sky'));
  const snow = new NY.Snow($('#snow'));
  const fw = new NY.Fireworks($('#fireworks'), sky, audio);
  const timer = new NY.Timer($('#timer'));
  const world = $('#world');
  const greeting = $('#greeting');
  let H = window.innerHeight;

  // The scene is painted for the current size, so repaint it once resizing settles
  let sceneSize = '', sceneTimer = null, scene = [];
  function paintScene() {
    const size = window.innerWidth + 'x' + window.innerHeight;
    if (size === sceneSize) return;
    sceneSize = size;
    scene.forEach(p => p.dispose());
    scene = [NY.buildLandscape($('#landscape'), $('#drift')), NY.buildTree($('#tree'))];
  }

  function onResize() {
    H = window.innerHeight;
    document.documentElement.style.setProperty('--vh', H + 'px');
    sky.resize();
    snow.resize();
    fw.resize();
    clearTimeout(sceneTimer);
    if (!sceneSize) { paintScene(); return; }
    if (settings.eco) drawStill();
    sceneTimer = setTimeout(() => { paintScene(); if (settings.eco) drawStill(); }, 250);
  }
  window.addEventListener('resize', onResize);
  onResize();

  /* ---------------- camera ---------------- */
  const camAnim = { from: 0, to: 0, start: 0, dur: 1 };
  let cam = 0;
  function moveCam(to, dur, delay) {
    camAnim.from = cam;
    camAnim.to = to;
    camAnim.start = performance.now() + (delay || 0) * 1000;
    camAnim.dur = dur * 1000;
  }
  function camAt(now) {
    if (now <= camAnim.start) return camAnim.from;
    const k = Math.min(1, (now - camAnim.start) / camAnim.dur);
    return camAnim.from + (camAnim.to - camAnim.from) * NY.easeInOutCubic(k);
  }

  /* ---------------- state machine ---------------- */
  let mode = 'countdown'; // countdown | celebrate | after
  let celebEnd = 0;
  let celebTarget = 0;
  let dismissed = null;
  let partyOver = false; // keeps the after-party music on when the auto target moves to the next year
  let lastSec = null;
  const timeouts = [];
  const later = (fn, ms) => timeouts.push(setTimeout(fn, ms));
  const clearLater = () => { while (timeouts.length) clearTimeout(timeouts.pop()); };

  function updateTitle() {
    document.title = mode === 'celebrate' ? L.happy(yearOf(celebTarget)) : L.title;
  }

  function startCelebration(target, end, now) {
    mode = 'celebrate';
    celebTarget = target;
    celebEnd = end;
    clearLater();
    const elapsed = (now - target) / 1000;
    const year = yearOf(target);
    NY.buildYear($('#greet-year'), year);
    updateTitle();
    $('#btn-stop').hidden = false;

    if (elapsed < 5) {
      const f = $('#flash');
      f.classList.remove('on');
      void f.offsetWidth;
      f.classList.add('on');
      audio.zero();
      audio.chimes(12, 2.4);
      later(() => audio.startMusic(), 1200);
      if (!settings.eco) fw.start(true);
      moveCam(1, 5.5, 0.7);
      later(() => greeting.classList.add('show'), settings.eco ? 0 : 4200);
    } else {
      // Page opened in the middle of the celebration
      audio.startMusic();
      if (!settings.eco) fw.start(false);
      moveCam(1, 2.5, 0);
      later(() => greeting.classList.add('show'), settings.eco ? 0 : 1500);
    }
    scheduleFinale();
    updateHint();
  }

  let finaleTimer = null;
  function scheduleFinale() {
    clearTimeout(finaleTimer);
    fw.finale = false;
    const left = celebEnd - Date.now();
    finaleTimer = setTimeout(() => { fw.finale = true; }, Math.max(0, left - 25000));
  }

  function endCelebration(quick) {
    if (mode !== 'celebrate') return;
    clearLater();
    clearTimeout(finaleTimer);
    fw.stop();
    audio.stopMusic(quick ? 1.5 : 5);
    audio.stopChimes();
    greeting.classList.remove('show');
    moveCam(0, quick ? 2.5 : 5, quick ? 0.3 : 3);
    $('#btn-stop').hidden = true;
    mode = 'after';
    updateTitle();
    updateHint();
  }

  function render(target, now) {
    let ms = Math.max(0, target - now);
    if (mode === 'celebrate') ms = 0;
    const total = Math.ceil(ms / 1000);
    const d = Math.floor(total / 86400);
    let h = Math.floor((total % 86400) / 3600);
    let m = Math.floor((total % 3600) / 60);
    let s = total % 60;
    if (mode !== 'celebrate' && now >= target) {
      // The countdown is over: show the current time instead of zeros
      const t = new Date(now);
      h = t.getHours();
      m = t.getMinutes();
      s = t.getSeconds();
    }
    const parts = [];
    if (d > 0) parts.push({ v: d, n: Math.max(2, String(d).length), label: L.days(d) });
    parts.push({ v: h, n: 2, label: L.hours(h) });
    parts.push({ v: m, n: 2, label: L.minutes(m) });
    parts.push({ v: s, n: 2, label: L.seconds(s) });
    timer.render(parts);

    const year = yearOf(target);
    const cap = $('#caption');
    const txt = total > 0 ? L.left(year) : L.happy(year);
    if (cap.textContent !== txt) cap.textContent = txt;

    if (total !== lastSec) {
      if (lastSec !== null && total > 0 && total <= 10 && total < lastSec) {
        const el = $('#timer');
        el.classList.remove('beat');
        void el.offsetWidth;
        el.classList.add('beat');
        audio.tick(total);
      }
      lastSec = total;
    }
  }

  // Music before midnight: the closer, the grander; the last seconds belong to the clock
  const TICK_MS = 10000, GRAND_MS = 60000, FESTIVE_MS = 5 * 60000;
  function preludePhase(ms) {
    if (ms <= TICK_MS) return null;
    if (ms <= GRAND_MS) return 'grand';
    return ms <= FESTIVE_MS ? 'festive' : 'calm';
  }

  // Once the party is over the last-minute music plays on, until the next countdown gets close
  function musicPhase(ms) {
    return ms <= 0 || (partyOver && ms > FESTIVE_MS) ? 'grand' : preludePhase(ms);
  }

  function check() {
    const now = Date.now();
    const target = getTarget(now);
    const end = target + durMs();
    if (mode === 'celebrate') {
      if (now >= celebEnd || target !== celebTarget) {
        partyOver = now >= celebEnd;
        endCelebration(target !== celebTarget);
      }
    }
    if (mode !== 'celebrate') {
      if (now >= target && now < end && dismissed !== target) startCelebration(target, end, now);
      else if (now < target) { mode = 'countdown'; dismissed = null; }
    }
    if (mode !== 'celebrate') audio.prelude(musicPhase(target - now));
    render(target, now);
  }

  /* ---------------- main loop ---------------- */
  let lastT = performance.now();
  let clock = 0, raf = 0, stillTimer = null;
  const placeWorld = () => { world.style.transform = `translate3d(0, ${((cam - 1) * H).toFixed(1)}px, 0)`; };
  function frame(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;
    clock += dt;
    check();
    const prev = cam;
    cam = camAt(t);
    const dCam = cam - prev;
    placeWorld();
    if (dCam) {
      fw.shift(dCam * H);
      snow.shift(dCam * H);
    }
    sky.draw(cam, clock, dt);
    if (cam < 0.995) scene.forEach(p => p.draw(clock)); // off screen while the camera is up in the sky
    fw.update(dt);
    fw.draw(dt);
    snow.update(dt);
    snow.draw();
    raf = requestAnimationFrame(frame);
  }

  // Eco mode: the picture is drawn only when the view changes, the clock wakes the page up once a second
  function drawStill() {
    cam = camAnim.to;
    placeWorld();
    sky.draw(cam, clock, 0);
    scene.forEach(p => p.draw(clock));
  }
  function still() {
    check();
    if (cam !== camAnim.to) drawStill();
    const now = Date.now(), left = getTarget(now) - now;
    stillTimer = setTimeout(still, (left > 0 ? left % 1000 : 1000 - (now % 1000)) + 5);
  }

  function run() {
    cancelAnimationFrame(raf);
    clearTimeout(stillTimer);
    lastT = performance.now();
    if (!settings.eco) { raf = requestAnimationFrame(frame); return; }
    drawStill();
    still();
  }
  run();
  setInterval(() => { if (document.hidden && !settings.eco) check(); }, 250);

  function setEco(on) {
    settings.eco = on;
    applyEco();
    sceneSize = '';
    paintScene();
    timer.key = ''; // rebuilt with or without the moving light
    if (mode === 'celebrate') {
      NY.buildYear($('#greet-year'), yearOf(celebTarget));
      if (on) fw.stop();
      else fw.start(false);
    }
    run();
  }

  /* ---------------- sound UI ---------------- */
  const soundBtn = $('#sound-btn');
  const hint = $('#sound-hint');
  audio.setVolume(settings.volume);
  audio.setMuted(settings.muted);

  function updateHint() {
    const on = audio.ready() && !settings.muted;
    soundBtn.classList.toggle('on', on);
    soundBtn.classList.toggle('pulse', !audio.ready());
    const needed = !audio.ready() && !settings.muted;
    hint.classList.toggle('hide', !needed);
    hint.classList.toggle('loud', needed && mode === 'celebrate');
    hint.textContent = mode === 'celebrate' ? L.hintMusic : L.hintSound;
  }

  function afterUnlock(ok) {
    if (ok && mode === 'celebrate') audio.startMusic();
    updateHint();
  }
  function onGesture() {
    if (audio.ready()) return;
    audio.unlock().then(afterUnlock);
  }
  document.addEventListener('pointerdown', onGesture, true);
  document.addEventListener('keydown', onGesture, true);

  soundBtn.addEventListener('click', () => {
    const active = audio.ready() && !settings.muted;
    settings.muted = active;
    audio.setMuted(settings.muted);
    save();
    if (!active) audio.unlock().then(afterUnlock);
    else updateHint();
  });
  updateHint();

  /* ---------------- language ---------------- */
  // The caption and the timer labels pick the new language up on the next frame
  function setLang(lang) {
    settings.lang = lang;
    L = NY.LANGS[lang];
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = L[el.dataset.i18n]; });
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      el.title = L[el.dataset.i18nTitle];
      el.setAttribute('aria-label', el.title);
    });
    updateTitle();
    updateHint();
  }
  setLang(settings.lang);

  /* ---------------- settings panel ---------------- */
  const optLang = $('#opt-lang');
  const panel = $('#panel');
  const optAuto = $('#opt-auto');
  const optTarget = $('#opt-target');
  const optDur = $('#opt-duration');
  const optVol = $('#opt-volume');
  const optEco = $('#opt-eco');

  function fillPanel() {
    optLang.value = settings.lang;
    optAuto.checked = settings.auto && !urlTarget;
    optTarget.value = settings.target || toLocalInput(getTarget(Date.now()));
    if (urlTarget) optTarget.value = toLocalInput(urlTarget);
    optTarget.disabled = optAuto.checked;
    optDur.value = urlDuration || settings.duration;
    optVol.value = settings.volume;
    optEco.checked = settings.eco;
  }
  $('#settings-btn').addEventListener('click', () => {
    if (panel.hidden) fillPanel();
    panel.hidden = !panel.hidden;
  });
  optAuto.addEventListener('change', () => {
    optTarget.disabled = optAuto.checked;
    if (optAuto.checked) optTarget.value = toLocalInput(autoTarget(Date.now()));
  });
  optLang.addEventListener('change', () => {
    setLang(optLang.value);
    save();
  });
  optEco.addEventListener('change', () => {
    setEco(optEco.checked);
    save();
  });
  optVol.addEventListener('input', () => {
    settings.volume = parseFloat(optVol.value);
    audio.setVolume(settings.volume);
    save();
  });

  function apply() {
    urlTarget = null;
    urlDuration = null;
    if (location.search) history.replaceState(null, '', location.pathname);
    settings.auto = optAuto.checked;
    settings.target = optTarget.value;
    const d = parseFloat(optDur.value);
    settings.duration = d > 0 ? d : DEFAULTS.duration;
    save();
    dismissed = null;
    partyOver = false;
    lastSec = null;
    if (mode === 'celebrate') {
      celebEnd = getTarget(Date.now()) + durMs();
      scheduleFinale();
    }
    check();
  }
  panel.addEventListener('submit', e => {
    e.preventDefault();
    apply();
    panel.hidden = true;
  });
  $('#btn-test').addEventListener('click', () => {
    if (mode === 'celebrate') endCelebration(true);
    optAuto.checked = false;
    optTarget.disabled = false;
    optTarget.value = toLocalInput(Date.now() + 10000);
    apply();
    panel.hidden = true;
  });
  $('#btn-stop').addEventListener('click', () => {
    dismissed = celebTarget;
    partyOver = true;
    endCelebration(true);
    panel.hidden = true;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') panel.hidden = true; });

  window.addEventListener('visibilitychange', () => { lastT = performance.now(); });
})();
