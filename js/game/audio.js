// Small synthesized soundscape. No audio files needed; muted until the visitor turns it on.
// To use real recordings later, drop files in assets/audio/ and swap the functions below.

export function createAudio() {
  let ctx = null, master = null, roar = null, on = false, ambienceStarted = false, chirpTimer = null;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    return true;
  }

  function noiseBuffer(seconds = 2) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    return buf;
  }

  function startAmbience() {
    if (ambienceStarted) return;
    ambienceStarted = true;
    // wind through leaves
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(4); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = 0.18;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.1;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(bp).connect(g).connect(master);
    src.start(); lfo.start();
    // the waterfall: a deep, steady rush that grows as you come closer
    const fall = ctx.createBufferSource();
    fall.buffer = noiseBuffer(5); fall.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
    roar = ctx.createGain(); roar.gain.value = 0;
    fall.connect(lp).connect(roar).connect(master);
    fall.start();
    scheduleChirp();
  }

  function chirp() {
    const t = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 4);
    const base = 2200 + Math.random() * 1800;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(master); }
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      const st = t + i * (0.09 + Math.random() * 0.05);
      o.type = 'sine';
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), st);
      o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), st + 0.06);
      g.gain.setValueAtTime(0, st);
      g.gain.linearRampToValueAtTime(0.025, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.08);
      o.connect(g).connect(pan || master);
      o.start(st); o.stop(st + 0.1);
    }
  }
  function scheduleChirp() {
    chirpTimer = setTimeout(() => { if (on) chirp(); scheduleChirp(); }, 2500 + Math.random() * 6000);
  }

  return {
    get on() { return on; },
    toggle() {
      if (!ensure()) return false;
      on = !on;
      if (ctx.state === 'suspended') ctx.resume();
      if (on) startAmbience();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(on ? 0.8 : 0, ctx.currentTime + 0.6);
      return on;
    },
    // distance from the listener to the waterfall
    fall(distance) {
      if (on && roar) roar.gain.setTargetAtTime(0.42 * Math.min(1, Math.pow(16 / Math.max(distance, 16), 1.3)), ctx.currentTime, 0.4);
    },
    // soft chime when a ruin wakes (different note per ruin)
    chime(i = 0) {
      if (!on || !ctx) return;
      const t = ctx.currentTime;
      const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19];
      const f0 = 392 * Math.pow(2, scale[i % scale.length] / 12);
      [1, 2, 3.01].forEach((h, k) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f0 * h;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.12 / (k + 1), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4 / (k * 0.5 + 1));
        o.connect(g).connect(master);
        o.start(t); o.stop(t + 2.6);
      });
      // low stone rumble
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(1.2);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      src.connect(lp).connect(g).connect(master); src.start(t);
    },
    // wing whoosh on take-off
    flap() {
      if (!on || !ctx) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.3);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
        const g = ctx.createGain(); const st = t + i * 0.13;
        g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime(0.25, st + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.12);
        src.connect(bp).connect(g).connect(master); src.start(st);
      }
    },
  };
}
