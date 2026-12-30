// The soundscape. Every sound is made in code, so there are no audio files to load.
// Muted until the visitor turns it on. Each character has its own voice:
//   peacock: call, wing beats, rustle of the opening fan     waterfall: rush that grows as you come closer
//   fires: crackle     every ruin: its own sound when it wakes (see VOICES)

export function createAudio() {
  let ctx = null, master = null, voices = null, on = false, started = false;
  let roar = null, white = null, fireNear = 0, lastCall = -99;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    // keeps sudden sums of sounds from distorting
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.2;
    master.connect(limit).connect(ctx.destination);
    // the characters are clearly louder than the wind behind them
    voices = ctx.createGain(); voices.gain.value = 1.9; voices.connect(master);
    white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = white.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  // ---------- building blocks ----------
  function out(pan) {
    if (!pan || !ctx.createStereoPanner) return voices;
    const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(voices);
    return p;
  }
  function envelope(at, attack, length, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    return g;
  }
  // a pitched note; `slide` is a list of [seconds, frequency]
  function tone(freq, { at = 0, attack = 0.005, length = 0.5, vol = 0.1, type = 'sine', slide = [], pan = 0, low = 0 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = envelope(t, attack, length, vol);
    o.type = type; o.frequency.setValueAtTime(freq, t);
    slide.forEach(([s, f]) => o.frequency.exponentialRampToValueAtTime(f, t + s));
    let from = o;
    if (low) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; o.connect(f); from = f; }
    from.connect(g).connect(out(pan));
    o.start(t); o.stop(t + length + 0.05);
  }
  // a burst of filtered noise
  function hiss({ at = 0, attack = 0.01, length = 0.3, vol = 0.1, type = 'bandpass', freq = 1000, to = 0, q = 0.8, pan = 0 } = {}) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = envelope(t, attack, length, vol);
    s.buffer = white; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + length);
    s.connect(f).connect(g).connect(out(pan));
    s.start(t, Math.random() * 1.5); s.stop(t + length + 0.05);
  }
  // struck metal or glass: several partials that do not line up
  function strike(freq, partials, opts = {}) {
    partials.forEach(([ratio, vol, length], i) => tone(freq * ratio, { ...opts, vol: vol * (opts.vol ?? 0.1), length: length * (opts.length ?? 1), at: (opts.at ?? 0) + i * 0.001 }));
  }
  const BELL = [[0.5, 0.6, 4], [1, 1, 3.4], [1.19, 0.5, 2.6], [1.5, 0.35, 2.2], [2, 0.5, 1.8], [2.74, 0.25, 1.1], [3.76, 0.15, 0.7]];
  const GLASS = [[1, 1, 1.6], [2.76, 0.35, 0.8], [5.4, 0.12, 0.4]];
  const ANVIL = [[1, 0.7, 0.9], [1.71, 1, 1.2], [2.63, 0.6, 0.7], [3.94, 0.4, 0.45], [5.2, 0.25, 0.25]];
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- one voice per ruin, in the order of the journey ----------
  const VOICES = [
    function elderTree() { // old wood creaks, leaves answer, a warm chord
      tone(62, { type: 'sawtooth', attack: 0.25, length: 1.3, vol: 0.22, low: 420, slide: [[0.5, 88], [1.2, 58]] });
      hiss({ attack: 0.5, length: 2.2, vol: 0.10, freq: 3600, to: 1800, q: 0.5 });
      [196, 246.9, 293.7, 392].forEach((f, i) => tone(f, { type: 'triangle', at: 0.35 + i * 0.13, attack: 0.02, length: 2.4, vol: 0.075 }));
    },
    function temple() { strike(233, BELL, { vol: 0.16 }); strike(349, BELL, { at: 0.75, vol: 0.08 }); },
    function runeStones() { // four crystals, one for each stone
      [784, 988, 1175, 1568].forEach((f, i) => strike(f, GLASS, { at: i * 0.17, vol: 0.095, pan: -0.6 + i * 0.4 }));
      tone(98, { attack: 0.4, length: 2.4, vol: 0.12 });
    },
    function fiveShrines() { [523, 659, 784, 880, 1047].forEach((f, i) => strike(f, BELL, { at: i * 0.2 + rnd(0, 0.04), vol: 0.085, length: 0.55, pan: -0.8 + i * 0.4 })); },
    function forge() { // hammer on the anvil, then the fire flares
      [0, 0.36, 0.72].forEach((at, i) => { strike(920 + i * 14, ANVIL, { at, vol: 0.085 }); hiss({ at, attack: 0.001, length: 0.05, vol: 0.28, freq: 2600 }); tone(120, { at, attack: 0.002, length: 0.16, vol: 0.25, slide: [[0.12, 60]] }); });
      hiss({ at: 0.85, attack: 0.25, length: 1.2, vol: 0.22, type: 'lowpass', freq: 500, to: 240 });
    },
    function observatory() { // stars switching on over a slow pad
      for (let i = 0; i < 12; i++) strike(1400 * Math.pow(2, [0, 2, 4, 7, 9][i % 5] / 12 + (i > 6 ? 1 : 0)), GLASS, { at: i * 0.09 + rnd(0, 0.05), vol: 0.032, length: 0.6, pan: rnd(-0.8, 0.8) });
      [146.8, 220, 277.2].forEach(f => tone(f, { type: 'triangle', attack: 0.7, length: 3, vol: 0.07 }));
    },
    function watchtower() { // a horn call from the top of the tower
      [[196, 0, 0.55], [293.7, 0.5, 1.7]].forEach(([f, at, length]) => [1, 1.004, 2].forEach((h, i) => tone(f * h, { type: 'sawtooth', at, attack: 0.09, length, vol: i === 2 ? 0.03 : 0.075, low: 900 })));
    },
    function vault() { // the stone door slides open, gold glitters inside
      hiss({ attack: 0.2, length: 1.2, vol: 0.55, type: 'lowpass', freq: 170, to: 110 });
      tone(48, { attack: 0.1, length: 1.0, vol: 0.25 });
      for (let i = 0; i < 9; i++) strike(rnd(2100, 3900), GLASS, { at: 0.65 + i * 0.07 + rnd(0, 0.03), vol: 0.035, length: 0.35, pan: rnd(-0.5, 0.5) });
    },
    function messenger() { // doves coo and flutter away
      [0, 0.75].forEach((at, i) => { tone(430, { at, attack: 0.05, length: 0.24, vol: 0.17, slide: [[0.12, 500], [0.22, 450]], pan: -0.3 + i * 0.6 }); tone(440, { at: at + 0.24, attack: 0.06, length: 0.44, vol: 0.18, slide: [[0.14, 540], [0.4, 400]], pan: -0.3 + i * 0.6 }); });
      for (let i = 0; i < 9; i++) hiss({ at: 1.25 + i * 0.075, attack: 0.012, length: 0.06, vol: 0.13 * (1 - i / 11), freq: 1500, pan: i / 9 });
    },
  ];

  // ---------- peacock ----------
  // the famous two-part cry: a short rise, then a long falling wail
  function cry() {
    const cryAt = (at, f0, f1, f2, length, vol) => {
      const t = ctx.currentTime + at, g = envelope(t, 0.05, length, vol), o = ctx.createOscillator(), o2 = ctx.createOscillator();
      const vib = ctx.createOscillator(), depth = ctx.createGain(); vib.frequency.value = 7; depth.gain.value = 9; vib.connect(depth);
      [o, o2].forEach((x, i) => {
        x.type = i ? 'square' : 'sawtooth'; depth.connect(x.frequency);
        x.frequency.setValueAtTime(f0 * (1 + i * 0.006), t); x.frequency.exponentialRampToValueAtTime(f1, t + length * 0.35); x.frequency.exponentialRampToValueAtTime(f2, t + length);
      });
      [[1150, 5, 1], [2300, 6, 0.45]].forEach(([freq, q, v]) => { // the throat
        const f = ctx.createBiquadFilter(), k = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; k.gain.value = v;
        o.connect(f); o2.connect(f); f.connect(k).connect(g);
      });
      g.connect(voices);
      [o, o2, vib].forEach(x => { x.start(t); x.stop(t + length + 0.05); });
    };
    cryAt(0, 480, 720, 640, 0.24, 0.34);
    cryAt(0.24, 640, 1010, 590, 0.85, 0.42);
  }

  // ---------- things that never stop ----------
  function noiseBuffer(seconds) { // soft, deep noise
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    return buf;
  }
  function chirp() {
    const base = rnd(2200, 4000), pan = rnd(-0.8, 0.8), notes = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < notes; i++) tone(base * rnd(0.9, 1.1), { at: i * 0.11, attack: 0.01, length: 0.08, vol: 0.014, slide: [[0.06, base * rnd(1.2, 1.6)]], pan });
  }
  function repeat(fn, min, max) { setTimeout(() => { if (on && !document.hidden) fn(); repeat(fn, min, max); }, rnd(min, max)); }
  function startAmbience() {
    if (started) return;
    started = true;
    const loop = (seconds, type, freq, vol) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuffer(seconds); s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = 0.6; g.gain.value = vol;
      s.connect(f).connect(g).connect(master); s.start();
      return g;
    };
    const wind = loop(4, 'bandpass', 500, 0.18), lfo = ctx.createOscillator(), sway = ctx.createGain();
    lfo.frequency.value = 0.08; sway.gain.value = 0.1; lfo.connect(sway).connect(wind.gain); lfo.start();
    roar = loop(5, 'lowpass', 1100, 0);
    repeat(chirp, 2500, 8500);
    repeat(() => { if (fireNear > 0.05) for (let i = 0; i < 3; i++) hiss({ at: rnd(0, 0.2), attack: 0.001, length: rnd(0.015, 0.05), vol: rnd(0.03, 0.12) * fireNear, freq: rnd(1200, 4200), q: 2 }); }, 60, 260);
  }

  const play = fn => (...a) => { if (on && ctx && !document.hidden) fn(...a); };
  return {
    get on() { return on; },
    toggle() {
      if (!ensure()) return false;
      on = !on;
      if (ctx.state === 'suspended') ctx.resume();
      if (on) startAmbience();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(on ? 0.8 : 0, ctx.currentTime + 0.6);
      return on;
    },
    // distance from the listener to the waterfall and to the nearest fire
    listen(fall, fire) {
      if (!on || !roar) return;
      roar.gain.setTargetAtTime(0.42 * Math.min(1, Math.pow(16 / Math.max(fall, 16), 1.3)), ctx.currentTime, 0.4);
      fireNear = Math.max(0, Math.min(1, 1.6 - fire / 24));
    },
    arrive: play(i => VOICES[i % VOICES.length]()),
    call: play(() => { if (ctx.currentTime - lastCall < 9) return; lastCall = ctx.currentTime; cry(); }),
    // one beat of the wings, 0 soft .. 1 strong
    wing: play(power => { hiss({ attack: 0.05, length: 0.24, vol: 0.10 + power * 0.22, freq: 950, to: 320, q: 0.7 }); }),
    // long feathers sliding open, then trembling
    fan: play(opening => {
      hiss({ attack: opening ? 0.9 : 0.15, length: opening ? 1.6 : 1.0, vol: opening ? 0.13 : 0.07, freq: opening ? 1800 : 4200, to: opening ? 5200 : 1600, q: 0.6 });
      if (opening) for (let i = 0; i < 16; i++) hiss({ at: 1.4 + i * 0.035, attack: 0.005, length: 0.03, vol: 0.05, freq: 5200, q: 1.2, pan: i % 2 ? 0.4 : -0.4 });
    }),
  };
}
