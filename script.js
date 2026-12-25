(() => {
'use strict';
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);

/* ================= AUDIO (all original, synthesised live) ================= */
const Sound = (() => {
  let ac, master, sfx, music, noise, timer = null, nextTime = 0, beat = 0;
  let musicOn = true, sfxOn = true, volume = 0.6, lastPop = 0;
  const loops = {};

  function init() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      // Lets iPhone play even with the silent switch on (Safari 16.4+).
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      ac = new AC();
      master = ac.createGain(); master.gain.value = volume;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp); comp.connect(ac.destination);
      sfx = ac.createGain(); sfx.gain.value = sfxOn ? 1 : 0; sfx.connect(master);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return true;
  }

  function tone(out, freq, t, dur, vol, type = 'sine', attack = 0.008, cutoff) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (cutoff) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); f.connect(g); }
    else o.connect(g);
    g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(out, t, dur, vol, type, freq, q = 1, attack = 0.005) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  /* ---- one persistent loop per treatment, so sounds never stack ---- */
  const LOOP = {
    water:  ['bandpass', 1700, 0.6, 0.35],
    bubble: ['lowpass',   900, 0.7, 0.16],
    scrape: ['bandpass', 3300, 3.0, 0.30],
    wax:    ['lowpass',   520, 1.0, 0.45],
    polish: ['bandpass', 1100, 2.2, 0.55]
  };
  function rub(name, dir = 1) {
    if (!ac || !sfxOn) return;
    let l = loops[name];
    if (!l) {
      const [type, freq, q, level] = LOOP[name];
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(sfx); s.start();
      l = loops[name] = { f, g, freq, level };
    }
    const t = ac.currentTime;
    l.g.gain.cancelScheduledValues(t);
    l.g.gain.setTargetAtTime(l.level, t, 0.015);
    l.g.gain.setTargetAtTime(0, t + 0.11, 0.04);
    l.f.frequency.setTargetAtTime(l.freq * (dir > 0 ? 1.25 : 0.85), t, 0.03);
    if ((name === 'bubble' || name === 'water') && t - lastPop > 0.07) {
      lastPop = t; const f0 = rand(350, 900), o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 2.2, t + 0.07);
      g.gain.setValueAtTime(name === 'bubble' ? 0.18 : 0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g); g.connect(sfx); o.start(t); o.stop(t + 0.1);
    }
  }
  function quiet() {
    if (!ac) return;
    for (const l of Object.values(loops)) { l.g.gain.cancelScheduledValues(ac.currentTime); l.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); }
  }
  function chime() {
    if (!init() || !sfxOn) return;
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(sfx, f, ac.currentTime + i * 0.09, 0.7, 0.18));
  }
  function victory() {
    if (!init() || !sfxOn) return;
    const t = ac.currentTime + 0.02;
    // brass fanfare
    [[523,0,.16],[523,.18,.16],[523,.36,.16],[698,.54,.5],[659,1.08,.18],[698,1.28,.18],[880,1.48,1.3]].forEach(([f, at, d]) => {
      tone(sfx, f, t + at, d, 0.2, 'sawtooth', 0.03, 2600);
      tone(sfx, f * 0.75, t + at, d, 0.1, 'sawtooth', 0.03, 1800);
    });
    // cheering crowd: swelling voices plus applause
    for (let i = 0; i < 14; i++) hiss(sfx, t + 0.4 + rand(0, .5), rand(1.6, 2.8), 0.09, 'bandpass', rand(550, 1500), 6, rand(.25, .6));
    for (let i = 0; i < 170; i++) hiss(sfx, t + 0.5 + rand(0, 2.8), 0.035, rand(.04, .16), 'bandpass', rand(1200, 2800), 1.2, 0.002);
    // bells and party poppers
    for (let i = 0; i < 16; i++) tone(sfx, [1568,1760,2093,2349,2637][i % 5], t + 1 + i * 0.13, 0.9, 0.07);
    [0, .55, 1.5, 2.1].forEach(at => hiss(sfx, t + at, 0.3, 0.45, 'highpass', 1800, 0.7, 0.002));
  }

  /* ---- background music: an original 16-bar Christmas lounge swing ---- */
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [
    [41,[57,60,64]], [38,[57,60,65]], [43,[58,62,65]], [36,[58,64,69]],
    [45,[55,60,64]], [38,[54,60,64]], [43,[58,62,65]], [36,[58,64,67]]
  ];
  const TUNE = [ // [beat offset, midi note] per bar
    [[0,81],[1,84],[2,81],[3,79]], [[0,77],[2,81]], [[0,82],[1,81],[2,79],[2.66,77]], [[0,76],[1,79],[2,84]],
    [[0,84],[1.66,83],[2,84],[3,88]], [[0,86],[2,81]], [[0,82],[1,86],[2,84],[3,82]], [[0,81],[1,79],[2,76]],
    [[0,77],[.66,79],[1,81],[3,84]], [[1,81],[2,77]], [[0,79],[1,82],[2,86]], [[0,84],[2,82],[3,79]],
    [[0,76],[1,79],[2,84],[3,83]], [[0,81],[1,78],[2,86]], [[0,82],[1.66,81],[2,79],[3,76]], [[0,77],[2,72]]
  ];
  function playBeat(n, t, spb) {
    const bar = Math.floor(n / 4) % 16, b = n % 4;
    const [root, chord] = CHORDS[bar % 8];
    const nextRoot = CHORDS[(bar + 1) % 8][0];
    // walking bass
    tone(music, hz([root, root + 4 - (chord[1] - chord[0] === 3 || bar % 8 === 1 || bar % 4 === 2 ? 1 : 0), root + 7, nextRoot + 1][b]), t, spb * .9, 0.22, 'triangle', 0.015);
    // gentle piano comping
    const comp = at => chord.forEach(m => { tone(music, hz(m), t + at, spb * .9, 0.045, 'triangle'); tone(music, hz(m) * 2, t + at, spb * .5, 0.01); });
    if (b === 1) comp(0);
    if (b === 2) comp(spb * .66);
    // brushes and sleigh bells
    hiss(music, t, 0.09, 0.03, 'highpass', 6000);
    if (b % 2) { hiss(music, t, 0.16, 0.05, 'bandpass', 2500, 0.8); hiss(music, t + spb * .66, 0.06, 0.025, 'highpass', 7000); }
    [0, .66].forEach(a => { tone(music, 4186, t + spb * a, 0.07, 0.006); tone(music, 5274, t + spb * a, 0.05, 0.004); });
    // chiming melody
    TUNE[bar].forEach(([at, m]) => {
      if (Math.floor(at) !== b) return;
      const when = t + (at - b) * spb;
      tone(music, hz(m), when, 0.8, 0.075); tone(music, hz(m) * 2.76, when, 0.25, 0.012);
    });
    // light brass answers
    if (bar % 4 === 3 && b === 3) chord.forEach(m => tone(music, hz(m + 12), t + spb * .66, 0.28, 0.028, 'sawtooth', 0.03, 1900));
  }
  function startMusic() {
    if (!musicOn || timer !== null || !init()) return;
    music = ac.createGain(); music.gain.value = 0.8; music.connect(master);
    beat = 0; nextTime = ac.currentTime + 0.08;
    const spb = 60 / 112;
    const tick = () => {
      if (ac.state !== 'running') return;
      if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.05;
      while (nextTime < ac.currentTime + 0.3) { playBeat(beat++, nextTime, spb); nextTime += spb; }
    };
    tick(); timer = setInterval(tick, 60);
  }
  function stopMusic() {
    if (timer === null) return;
    clearInterval(timer); timer = null;
    music.disconnect();
  }
  return {
    init, rub, quiet, chime, victory, startMusic,
    silence() { stopMusic(); quiet(); if (ac) ac.suspend().catch(() => {}); },
    setMusic(on) { musicOn = on; on ? startMusic() : stopMusic(); },
    setSfx(on) { sfxOn = on; if (sfx) sfx.gain.value = on ? 1 : 0; if (!on) quiet(); },
    setVolume(v) { volume = v; if (master) master.gain.setTargetAtTime(v, ac.currentTime, 0.02); },
    duck(on) { if (music && timer !== null) music.gain.setTargetAtTime(on ? 0.3 : 0.8, ac.currentTime, 0.2); },
    hidden(h) { if (ac && !document.body.classList.contains('silent')) (h ? ac.suspend() : ac.resume()).catch(() => {}); },
    get musicOn() { return musicOn; },
    get sfxOn() { return sfxOn; },
    status() { return { context: ac ? ac.state : 'none', musicPlaying: timer !== null, loops: Object.keys(loops).length }; }
  };
})();

/* ================= GAME ================= */
const STEPS = [
  { name: 'THE ROYAL RINSE', tool: 'water', goal: 1, icon: '🚿',
    help: 'Press and drag the shower spray over the bottom until all six muddy zones are clean.',
    done: ['EXCELLENT, SIR!', 'The royal rinse is complete.'] },
  { name: 'THE BUBBLE TREATMENT', tool: 'bubble', goal: 0.9, icon: '🫧',
    help: 'Drag the foam brush all over the bottom. Reach 90% foam coverage.',
    done: ['PERFECT FOAM COVERAGE!', 'A gentleman knows the importance of preparation.'] },
  { name: 'THE ROYAL SCRAPE', tool: 'scrape', goal: 0.95, icon: '🪒',
    help: 'Drag the rounded scraper LEFT and RIGHT to clear 95% of the foam.',
    done: ['SPOTLESS!', 'Absolutely marvellous, Sir!'] },
  { name: 'THE GOLDEN WAX', tool: 'wax', goal: 0.9, icon: '🍯',
    help: 'Drag the soft cloth to spread Royal Polish Wax over at least 90% of the bottom.',
    done: ['THE ROYAL WAX HAS BEEN APPLIED.', 'Now, Sir, the moment of truth awaits…'] },
  { name: 'THE SUPERSTAR POLISH', tool: 'polish', goal: 1, icon: '✨',
    help: 'Rub the polishing cloth LEFT and RIGHT, over and over, at a steady pace. Tapping will not do, Sir!' }
];

const canvas = $('play'), ctx = canvas.getContext('2d');
const fx = $('fx'), fxc = fx.getContext('2d');
const SIZE = 600, CELL = 10, LS = 2;

const SHAPE = new Path2D('M300 150C250 122 170 128 140 200C112 262 70 298 75 372C80 462 150 512 222 506C266 502 292 482 300 456C308 482 334 502 378 506C450 512 520 462 525 372C530 298 488 262 460 200C430 128 350 122 300 150Z');

const cells = [];
for (let y = CELL / 2; y < SIZE; y += CELL)
  for (let x = CELL / 2; x < SIZE; x += CELL)
    if (ctx.isPointInPath(SHAPE, x, y))
      cells.push({ x, y, done: false, zone: (x < 300 ? 0 : 1) + (y < 260 ? 0 : y < 385 ? 2 : 4) });

function layer(clip) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE * LS;
  const g = c.getContext('2d'); g.scale(LS, LS); if (clip) g.clip(SHAPE);
  return { c, g };
}
const dirt = layer(true), foam = layer(true), wax = layer(true);
const wipe = l => l.g.clearRect(0, 0, SIZE, SIZE);

let state, timers = [], particles = [], confetti = [];
const pointer = { id: null, x: 0, y: 0, moved: 0, type: 'mouse' };
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

function freshState() {
  return { screen: 'start', step: 0, playing: false, count: 0, shine: 0, finished: false,
    zonesDone: [false,false,false,false,false,false], lastDir: 0, turn: 0, stroke: 0, bucket: 0, clock: 0, warnUntil: 0 };
}

function show(id) {
  for (const s of ['start', 'game', 'card']) $(s).hidden = s !== id;
  state.screen = id;
}

function reset() {
  timers.forEach(clearTimeout); timers = [];
  state = freshState(); particles = []; confetti = [];
  pointer.id = null;
  [dirt, foam, wax].forEach(wipe);
  Sound.quiet(); Sound.duck(false);
  document.body.classList.remove('silent'); $('notice').hidden = true;
  $('celebrate').hidden = true; $('toast').hidden = true; $('flash').classList.remove('go');
  document.querySelectorAll('.reveal').forEach(e => e.classList.remove('on'));
  $('butler').textContent = '';
}

/* ---------- step flow ---------- */
function loadStep(i) {
  state.step = i; state.playing = true; state.count = 0; pointer.id = null;
  cells.forEach(c => c.done = false);
  const s = STEPS[i];
  if (i === 0) paintDirt();
  if (i === 2) { wipe(foam); cells.forEach(c => bubbles(c, 1)); }
  $('stepNo').textContent = `STEP ${i + 1} OF 5`;
  $('stepName').textContent = s.name;
  $('stepHelp').textContent = s.help;
  $('toast').hidden = true;
  $('meterTitle').textContent = i === 4 ? 'ROYAL SHINE METER' : 'TREATMENT PROGRESS';
  $('scale').style.visibility = i === 4 ? 'visible' : 'hidden';
  renderSteps(); updateMeter();
}
function renderSteps(allDone = false) {
  $('steps').innerHTML = STEPS.map((s, i) => {
    const done = allDone || i < state.step, cur = !allDone && i === state.step;
    const mark = done ? '✔' : cur ? '▶' : '🔒';
    return `<li class="${done ? 'done' : cur ? 'current' : 'locked'}" aria-label="Step ${i + 1} ${done ? 'complete' : cur ? 'in progress' : 'locked'}"><span>${mark} ${i + 1}</span><span class="name">${s.name}${done || cur ? '' : ' — locked'}</span></li>`;
  }).join('');
}
function updateMeter() {
  let p, label;
  if (state.step === 4) {
    p = state.shine;
    label = p >= 100 ? 'ABSOLUTELY FABULOUS!' : p >= 75 ? 'ALMOST FABULOUS' : p >= 50 ? 'LOOKING GOOD' : p >= 25 ? 'GETTING THERE' : 'DULL';
    if (performance.now() < state.warnUntil) label = 'GENTLY, SIR!';
  } else {
    p = state.count / cells.length * 100;
    label = state.step === 0 ? `ZONES CLEAN: ${state.zonesDone.filter(Boolean).length} / 6`
      : ['', 'FOAM COVERAGE', 'FOAM REMOVED', 'WAX COVERAGE'][state.step] + ` (goal ${STEPS[state.step].goal * 100}%)`;
  }
  const n = Math.floor(p);
  $('pct').textContent = n + '%';
  $('fill').style.width = n + '%';
  $('meterLabel').textContent = label;
}
function completeStep() {
  const i = state.step, s = STEPS[i];
  state.playing = false; pointer.id = null; Sound.quiet(); Sound.chime();
  if (i === 0) wipe(dirt);
  if (i === 1) cells.forEach(c => { if (!c.done) bubbles(c, 1); });
  if (i === 2) wipe(foam);
  if (i === 3) cells.forEach(c => { if (!c.done) waxDab(c.x, c.y, 16); });
  for (let k = 0; k < 40; k++) {
    const c = cells[Math.random() * cells.length | 0];
    particles.push({ x: c.x, y: c.y, vx: rand(-20, 20), vy: i === 0 ? rand(20, 90) : rand(-60, -10), life: rand(.8, 1.8), kind: i === 0 ? 'drop' : i === 1 ? 'bubble' : 'star', r: rand(4, 10) });
  }
  $('toast').querySelector('strong').textContent = s.done[0];
  $('toast').querySelector('span').textContent = s.done[1];
  $('toast').hidden = false;
  later(() => loadStep(i + 1), 2600);
}

/* ---------- painting ---------- */
function paintDirt() {
  wipe(dirt);
  const g = dirt.g;
  for (let i = 0; i < 170; i++) {
    const c = cells[Math.random() * cells.length | 0];
    g.fillStyle = `rgba(${120 + rand(-20, 20)},${82 + rand(-15, 15)},45,${rand(.18, .5)})`;
    g.beginPath(); g.ellipse(c.x + rand(-6, 6), c.y + rand(-6, 6), rand(5, 24), rand(4, 16), rand(0, 3), 0, 7); g.fill();
  }
}
function bubbles(c, n) {
  const g = foam.g;
  for (let i = 0; i < n; i++) {
    const x = c.x + rand(-4, 4), y = c.y + rand(-4, 4), r = rand(8, 13);
    g.fillStyle = `rgba(${rand(236, 255) | 0},${rand(246, 255) | 0},255,.96)`;
    g.strokeStyle = 'rgba(130,175,200,.55)'; g.lineWidth = 1;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * .35, y - r * .35, r * .22, 0, 7); g.fill();
  }
}
function waxDab(x, y, r) {
  const g = wax.g, grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, 'rgba(255,205,60,.32)'); grad.addColorStop(1, 'rgba(255,205,60,0)');
  g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}

/* Mark the cells within r of the segment a→b. Returns the newly covered ones. */
function sweep(ax, ay, bx, by, r) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, fresh = [];
  for (const c of cells) {
    if (c.done) continue;
    const t = len2 ? Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.y - ay) * dy) / len2)) : 0;
    if ((c.x - ax - t * dx) ** 2 + (c.y - ay - t * dy) ** 2 <= r * r) { c.done = true; fresh.push(c); }
  }
  state.count += fresh.length;
  return fresh;
}
const onBottom = (x, y) => ctx.isPointInPath(SHAPE, x * canvas.width / SIZE, y * canvas.height / SIZE);

function rinse(ax, ay, bx, by) {
  sweep(ax, ay, bx, by, 46);
  const g = dirt.g;
  g.save(); g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = 94;
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx + .01, by); g.stroke(); g.restore();
  for (let z = 0; z < 6; z++) {
    if (state.zonesDone[z]) continue;
    const zone = cells.filter(c => c.zone === z), clean = zone.filter(c => c.done).length;
    if (clean / zone.length >= 0.92) {
      state.zonesDone[z] = true;
      g.save(); g.globalCompositeOperation = 'destination-out';
      zone.forEach(c => { if (!c.done) { c.done = true; state.count++; } g.beginPath(); g.arc(c.x, c.y, 16, 0, 7); g.fill(); });
      g.restore();
    }
  }
}

function groom(ax, ay, bx, by, elapsed) {
  const dx = bx - ax, dy = by - ay, dist = Math.hypot(dx, dy), i = state.step;
  if (dist < 0.5) return;
  const tool = STEPS[i].tool, dir = Math.sign(dx) || 1;

  if (i === 0) { rinse(ax, ay, bx, by); Sound.rub(tool); }
  else if (i === 1) {
    const fresh = sweep(ax, ay, bx, by, 44);
    fresh.forEach(c => bubbles(c, 1));
    if (onBottom(bx, by)) {
      Sound.rub(tool, dir);
      if (Math.random() < .5) bubbles({ x: bx + rand(-30, 30), y: by + rand(-30, 30) }, 1);
      particles.push({ x: bx + rand(-30, 30), y: by + rand(-30, 30), vx: rand(-15, 15), vy: rand(-45, -10), life: rand(.4, 1), kind: 'bubble', r: rand(3, 8) });
    }
  } else if (i === 2) {
    if (Math.abs(dx) <= Math.abs(dy)) return;      // side-to-side strokes only
    sweep(ax, ay, bx, by, 52);
    const g = foam.g;
    g.save(); g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = 108;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.restore();
    if (onBottom(bx, by)) {
      Sound.rub(tool, dir);
      particles.push({ x: bx, y: by + rand(-40, 40), vx: dir * rand(20, 80), vy: rand(-40, 20), life: rand(.3, .8), kind: 'bubble', r: rand(4, 10) });
    }
  } else if (i === 3) {
    sweep(ax, ay, bx, by, 46);
    const n = Math.max(1, Math.ceil(dist / 14));
    for (let k = 1; k <= n; k++) waxDab(ax + dx * k / n, ay + dy * k / n, 48);
    if (onBottom(bx, by)) Sound.rub(tool, dir);
  } else polish(ax, bx, by, dx, dy, elapsed);

  if (i < 4) {
    const ok = i === 0 ? state.zonesDone.every(Boolean) : state.count / cells.length >= STEPS[i].goal;
    updateMeter();
    if (ok) completeStep();
  }
}

/* Shine only grows with real side-to-side rubbing at a sensible speed. */
function polish(ax, bx, by, dx, dy, elapsed) {
  const now = performance.now();
  const dt = Math.min(0.1, (now - state.clock) / 1000); state.clock = now;
  state.bucket = Math.min(1.2, state.bucket + dt * 9);     // hard cap: about 9% per second
  const ex = Math.abs(dx);
  if (ex < 1 || ex < Math.abs(dy) * 1.1 || !onBottom(bx, by)) return;
  const speed = ex / Math.max(elapsed, 0.008);              // canvas units per second
  if (speed > 4200) { state.warnUntil = now + 900; updateMeter(); return; }
  if (speed < 60) return;
  const dir = Math.sign(dx);
  if (dir !== state.lastDir) {
    state.turn += ex;
    if (!state.lastDir || state.turn > 24) { state.lastDir = dir; state.turn = 0; state.stroke = 0; }
    else return;
  } else state.turn = 0;
  if (state.stroke > 320) return;                           // time to rub back the other way
  state.stroke += ex;
  const gain = Math.min(state.bucket, ex / 80);
  state.bucket -= gain;
  state.shine = Math.min(100, state.shine + gain);
  Sound.rub('polish', dir);
  if (state.shine > 50 && Math.random() < (state.shine > 75 ? .55 : .15))
    particles.push({ x: bx + rand(-50, 50), y: by + rand(-50, 50), vx: rand(-40, 40), vy: rand(-60, 10), life: rand(.4, 1.1), kind: 'star', r: rand(4, state.shine > 75 ? 14 : 8) });
  updateMeter();
  if (state.shine >= 100) finale();
}

/* ---------- finale & card ---------- */
function finale() {
  if (state.finished) return;
  state.finished = true; state.playing = false; pointer.id = null;
  state.shine = 100; updateMeter(); renderSteps(true);
  Sound.quiet(); Sound.duck(true); Sound.victory();
  $('flash').classList.add('go');
  $('celebrate').hidden = false;
  rain(220);
  later(() => rain(120), 900);
  later(() => { $('celebrate').hidden = true; $('notice').hidden = false; }, 4200);
  later(showCard, 7700);
}
function rain(n) {
  const w = innerWidth, h = innerHeight, colors = ['#f6d87a', '#d9bd7d', '#fff3bd', '#b3283d', '#1f7a51', '#fbf5e6'];
  for (let i = 0; i < n; i++) confetti.push({ x: rand(0, w), y: rand(-h, 0), vx: rand(-40, 40), vy: rand(130, 320), a: rand(0, 6), va: rand(-6, 6), s: rand(6, 14), star: i % 3 === 0, ribbon: i % 7 === 1, color: i % 3 === 0 ? '#ffdd6e' : colors[i % colors.length] });
}
function showCard() {
  $('notice').hidden = true; confetti = [];
  document.body.classList.add('silent'); Sound.silence();   // the secret message is read in silence
  show('card'); $('card').scrollTop = 0;
  const items = [...document.querySelectorAll('.reveal')];
  items.forEach((el, i) => later(() => {
    el.classList.add('on');
    if (el.getBoundingClientRect().bottom > innerHeight) el.scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (el.id === 'butler') narrate();
  }, 900 + i * 1500));
}
const LINE = '“Well done, Sir! You are now officially ready to shine your way into 2027!”';
let typing = 0;
function narrate() {
  const el = $('butler'), run = ++typing, game = state;
  let n = 0;
  (function type() {
    if (run !== typing || game !== state) return;
    el.textContent = LINE.slice(0, ++n);
    if (n < LINE.length) later(type, 45);
  })();
}

/* ---------- input ---------- */
function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  const lift = e.pointerType === 'touch' ? 45 : 0;  // keep the tool visible above the finger
  return { x: (e.clientX - r.left) * SIZE / r.width, y: (e.clientY - r.top) * SIZE / r.height - lift };
}
canvas.addEventListener('pointerdown', e => {
  e.preventDefault(); Sound.init();
  if (!state.playing || pointer.id !== null) return;
  pointer.id = e.pointerId; pointer.type = e.pointerType; pointer.moved = 0; pointer.t = e.timeStamp;
  Object.assign(pointer, toCanvas(e));
  state.clock = performance.now();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== pointer.id || !state.playing) return;
  e.preventDefault();
  const p = toCanvas(e), ax = pointer.x, ay = pointer.y, elapsed = (e.timeStamp - pointer.t) / 1000;
  pointer.x = p.x; pointer.y = p.y; pointer.t = e.timeStamp;
  pointer.moved += Math.hypot(p.x - ax, p.y - ay);
  if (pointer.moved < 14) return;                   // a tap is not a drag
  groom(ax, ay, p.x, p.y, elapsed);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(type, e => { if (e.pointerId === pointer.id) { pointer.id = null; Sound.quiet(); } });
$('game').addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

/* ---------- drawing ---------- */
function star(g, x, y, r, rot = 0) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + i * Math.PI / 4, rr = i % 2 ? r * .28 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}
function round(x, y, w, h, r, fill, stroke = '#5b3b22') {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke();
}
function drawBottom(t) {
  const skin = ctx.createRadialGradient(230, 260, 30, 300, 340, 290);
  skin.addColorStop(0, '#ffe3cf'); skin.addColorStop(.65, '#f7c3a4'); skin.addColorStop(1, '#e59f82');
  ctx.fillStyle = skin; ctx.fill(SHAPE);
  ctx.strokeStyle = '#a9604a'; ctx.lineWidth = 4; ctx.stroke(SHAPE);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(303, 232); ctx.bezierCurveTo(292, 300, 310, 380, 300, 452); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(108, 438); ctx.quadraticCurveTo(190, 496, 278, 466); ctx.moveTo(492, 438); ctx.quadraticCurveTo(410, 496, 322, 466);
  ctx.strokeStyle = 'rgba(169,96,74,.35)'; ctx.stroke();
  ctx.fillStyle = 'rgba(232,110,100,.2)';
  for (const x of [165, 435]) { ctx.beginPath(); ctx.ellipse(x, 385, 42, 27, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(169,96,74,.4)';
  for (const x of [262, 338]) { ctx.beginPath(); ctx.arc(x, 195, 4, 0, 7); ctx.fill(); }
}
function drawShine(t) {
  const i = state.step;
  const s = i === 4 ? state.shine / 100 : 0;
  ctx.save(); ctx.clip(SHAPE);
  if (i === 1) { ctx.fillStyle = 'rgba(190,225,255,.1)'; ctx.fillRect(0, 0, SIZE, SIZE); }
  if (s > 0) {
    if (s >= .5) { ctx.fillStyle = `rgba(255,196,40,${(s - .4) * .45})`; ctx.fillRect(0, 0, SIZE, SIZE); }
    for (const x of [185, 415]) {
      const g = ctx.createRadialGradient(x - 20, 270, 0, x - 20, 270, 60 + 60 * s);
      g.addColorStop(0, `rgba(255,255,245,${Math.min(.95, .15 + s)})`); g.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE);
    }
    if (s > .5) {
      const x = (t / 6) % 900 - 150, g = ctx.createLinearGradient(x - 60, 0, x + 60, 40);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,230,${s * .65})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE);
    }
  }
  ctx.restore();
  if (s > .75 || state.finished) {
    ctx.fillStyle = '#ffd34d';
    [[140,215],[455,225],[105,390],[500,395],[230,180],[370,470],[215,350],[400,330]].forEach(([x, y], k) => {
      const p = Math.sin(t / 220 + k * 1.7); if (p > 0) star(ctx, x, y, 6 + p * (state.finished ? 26 : 16), t / 900);
    });
  }
}
function drawHints(t) {
  if (!state.playing || state.step === 4) return;
  if (state.step === 0) {
    ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(15,59,43,.55)'; ctx.lineWidth = 2;
    for (let z = 0; z < 6; z++) if (!state.zonesDone[z]) {
      const col = z % 2, row = z / 2 | 0, y = [145, 263, 388][row], h = [112, 119, 115][row];
      ctx.strokeRect(col ? 304 : 92, y, 204, h);
    }
    ctx.restore();
  }
  if (state.count / cells.length < .6) return;       // show the stragglers near the end
  ctx.fillStyle = `rgba(110,31,47,${.45 + .35 * Math.sin(t / 180)})`;
  for (const c of cells) if (!c.done) { ctx.beginPath(); ctx.arc(c.x, c.y, 2.6, 0, 7); ctx.fill(); }
}
function label(text, x, y, size, color) {
  ctx.fillStyle = color; ctx.font = `700 ${size}px "Playfair Display", Georgia, serif`; ctx.textAlign = 'center'; ctx.fillText(text, x, y);
}
function drawProps() {
  if (state.step === 1) {
    round(40, 505, 92, 80, 14, '#1f6b8a'); round(36, 493, 100, 20, 8, '#d9bd7d');
    label('ROYAL', 86, 541, 17, '#fbf5e6'); label('FOAM', 86, 563, 17, '#fbf5e6');
  }
  if (state.step >= 3) {
    round(30, 515, 120, 68, 16, '#d8a93c'); round(26, 500, 128, 24, 10, '#f3d682');
    label('ROYAL POLISH', 90, 548, 13, '#3a2512'); label('WAX', 90, 570, 18, '#3a2512');
  }
}
function drawTool(t) {
  if (!state.playing) return;
  const active = pointer.id !== null, tool = STEPS[state.step].tool;
  let x = active ? pointer.x : 505, y = active ? pointer.y : 540 + Math.sin(t / 300) * 6;
  ctx.save(); ctx.lineJoin = 'round';
  if (tool === 'water') {
    const hx = active ? Math.min(545, x + 70) : 500, hy = active ? Math.max(50, y - 115) : 95;
    ctx.strokeStyle = '#b8964f'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(600, 20); ctx.quadraticCurveTo(hx + 90, hy - 80, hx + 18, hy - 14); ctx.stroke();
    if (active) {
      ctx.strokeStyle = 'rgba(70,165,230,.8)'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t / 3;
      for (let k = -4; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(hx + k * 6, hy + 12 - k * 3); ctx.quadraticCurveTo(x + k * 12 + 25, y - 55, x + k * 10, y + Math.abs(k) * 2); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    ctx.translate(hx, hy); ctx.rotate(.55);
    round(-10, -40, 20, 34, 8, '#d9bd7d'); round(-40, -10, 80, 26, 13, '#e8d29a');
    ctx.fillStyle = '#5b3b22'; for (let k = -28; k <= 28; k += 14) { ctx.beginPath(); ctx.arc(k, 9, 2.5, 0, 7); ctx.fill(); }
  } else {
    ctx.translate(x, y);
    if (tool === 'bubble') {
      ctx.rotate(active ? Math.sin(t / 70) * .18 : -.3);
      round(-13, -92, 26, 68, 12, '#7b2435'); round(-36, -30, 72, 28, 10, '#d9bd7d');
      ctx.strokeStyle = '#f6edd8'; ctx.lineWidth = 6;
      for (let k = -28; k <= 28; k += 8) { ctx.beginPath(); ctx.moveTo(k, -2); ctx.lineTo(k * 1.12, 24); ctx.stroke(); }
    } else if (tool === 'scrape') {
      round(-10, -12, 74, 24, 12, '#8a5a36'); round(-20, -56, 28, 112, 14, '#d9bd7d'); round(-24, -48, 10, 96, 5, '#fbf5e6');
    } else {
      const c = tool === 'wax' ? '#e9d3a0' : '#8d2a3d';
      ctx.rotate(active ? Math.sin(t / 90) * .1 : -.15);
      round(-52, -34, 104, 68, 26, c);
      ctx.setLineDash([6, 6]); round(-42, -25, 84, 50, 18, c, tool === 'wax' ? '#a8863c' : '#f3d682'); ctx.setLineDash([]);
      label('♛', 0, 10, 28, tool === 'wax' ? '#a8863c' : '#f3d682');
    }
  }
  ctx.restore();
  if (!active) label('DRAG ME', tool === 'water' ? 500 : 505, tool === 'water' ? 165 : 596, 15, '#6e1f2f');
}
function drawParticles(dt) {
  particles = particles.filter(p => (p.life -= dt) > 0);
  if (particles.length > 160) particles.splice(0, particles.length - 160);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.min(1, p.life * 2);
    if (p.kind === 'star') { ctx.fillStyle = '#f5bd23'; star(ctx, p.x, p.y, p.r * 1.3, p.life * 3); }
    else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
      ctx.fillStyle = p.kind === 'drop' ? '#69bdf0' : 'rgba(255,255,255,.75)'; ctx.fill();
      ctx.strokeStyle = '#6aa9cc'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
function drawConfetti(dt) {
  const d = window.devicePixelRatio || 1;
  if (fx.width !== Math.round(innerWidth * d) || fx.height !== Math.round(innerHeight * d)) { fx.width = Math.round(innerWidth * d); fx.height = Math.round(innerHeight * d); }
  fxc.setTransform(d, 0, 0, d, 0, 0); fxc.clearRect(0, 0, innerWidth, innerHeight);
  confetti = confetti.filter(c => c.y < innerHeight + 30);
  for (const c of confetti) {
    c.x += (c.vx + Math.sin(c.a) * 30) * dt; c.y += c.vy * dt; c.a += c.va * dt;
    fxc.fillStyle = fxc.strokeStyle = c.color;
    if (c.star) star(fxc, c.x, c.y, c.s, c.a);
    else if (c.ribbon) { fxc.lineWidth = 4; fxc.beginPath(); for (let k = 0; k < 6; k++) fxc.lineTo(c.x + Math.sin(c.a + k) * 8, c.y + k * 7); fxc.stroke(); }
    else { fxc.save(); fxc.translate(c.x, c.y); fxc.rotate(c.a); fxc.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); fxc.restore(); }
  }
}
let last = performance.now();
function frame(t) {
  const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t;
  if (state.screen === 'game') {
    const px = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1));
    if (px && canvas.width !== px) canvas.width = canvas.height = px;
    // Holding still after a drag keeps the shower running.
    if (state.playing && state.step === 0 && pointer.id !== null && pointer.moved >= 14) {
      rinse(pointer.x, pointer.y, pointer.x, pointer.y); Sound.rub('water'); updateMeter();
      if (state.zonesDone.every(Boolean)) completeStep();
    }
    if (state.step === 4 && state.warnUntil && t > state.warnUntil) { state.warnUntil = 0; updateMeter(); }
    ctx.setTransform(canvas.width / SIZE, 0, 0, canvas.width / SIZE, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    drawBottom(t);
    for (const l of [dirt, wax, foam]) ctx.drawImage(l.c, 0, 0, SIZE, SIZE);
    drawShine(t); drawHints(t); drawProps(); drawParticles(dt); drawTool(t);
  }
  drawConfetti(dt);
  requestAnimationFrame(frame);
}

/* ---------- controls ---------- */
function audioButtons() {
  $('musicBtn').textContent = '♫ Music: ' + (Sound.musicOn ? 'On' : 'Off');
  $('musicBtn').setAttribute('aria-pressed', Sound.musicOn);
  $('sfxBtn').textContent = 'Sound FX: ' + (Sound.sfxOn ? 'On' : 'Off');
  $('sfxBtn').setAttribute('aria-pressed', Sound.sfxOn);
}
let musicStarted = false;
$('musicBtn').addEventListener('click', () => {
  // Before the first note, the first press starts the music rather than muting it.
  if (!musicStarted && Sound.musicOn) { Sound.startMusic(); $('musicBtn').textContent = '♫ Music: On'; musicStarted = true; return; }
  musicStarted = true; Sound.setMusic(!Sound.musicOn); audioButtons();
});
$('sfxBtn').addEventListener('click', () => { Sound.init(); Sound.setSfx(!Sound.sfxOn); audioButtons(); });
$('volume').addEventListener('input', e => Sound.setVolume(e.target.value / 100));
$('startBtn').addEventListener('click', () => {
  reset(); Sound.init(); Sound.startMusic(); musicStarted = true; audioButtons();
  show('game'); loadStep(0);
});
$('againBtn').addEventListener('click', () => { reset(); show('start'); });
document.addEventListener('visibilitychange', () => { Sound.hidden(document.hidden); if (document.hidden) pointer.id = null; });
document.addEventListener('pointerup', () => { if (musicStarted && !document.body.classList.contains('silent')) Sound.init(); });

for (let i = 0; i < 22; i++) {
  const b = document.createElement('i');
  b.style.setProperty('--c', ['#ffd97a', '#ff6b6b', '#7ee0a8', '#fff3d0'][i % 4]);
  b.style.setProperty('--d', (i % 5) * .37 + 's');
  b.style.setProperty('--y', Math.abs(Math.sin(i * .9)) * 8 + 'px');
  $('lights').appendChild(b);
}

state = freshState();
// Read-only snapshot, handy for testing.
window.royalStatus = () => ({ screen: state.screen, step: state.step + 1, playing: state.playing, coverage: state.count / cells.length, shine: state.shine, finished: state.finished, audio: Sound.status() });
requestAnimationFrame(frame);
})();
