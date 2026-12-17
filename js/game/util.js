import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const dampV3 = (v, target, lambda, dt) => v.lerp(target, 1 - Math.exp(-lambda * dt));
export const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeInOutSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

// deterministic random so the forest is the same on every visit
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// value noise + fbm
function hash(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1;
}
export function fbm(x, y, oct = 4) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * noise2(x * f, y * f); f *= 2.03; amp *= 0.5; }
  return s;
}

// canvas textures
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a soft round dot, used for particles
export function dotTexture() {
  return canvasTexture(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
}

// procedural "ancient rune" glyph drawn with strokes
export function drawGlyph(g, cx, cy, size, seed) {
  const r = rng(seed);
  g.beginPath();
  const pts = [];
  for (let i = 0; i < 5; i++) pts.push([cx + (r() - 0.5) * size, cy + (r() - 0.5) * size * 1.3]);
  g.moveTo(cx, cy - size * 0.65); g.lineTo(cx, cy + size * 0.65);
  for (let i = 0; i < 3; i++) {
    const [x, y] = pts[i];
    g.moveTo(cx, y); g.lineTo(x, y + (r() - 0.5) * size * 0.6);
  }
  if (r() > 0.5) { g.moveTo(cx - size * 0.3, cy - size * 0.2); g.lineTo(cx + size * 0.3, cy + size * 0.2); }
  if (r() > 0.6) { g.moveTo(cx + size * 0.35, cy - size * 0.45); g.arc(cx, cy - size * 0.45, size * 0.35, 0, Math.PI); }
  g.stroke();
}

export function runeTexture(seed = 7, color = '#bffcf2') {
  return canvasTexture(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = color; g.shadowBlur = 18;
    drawGlyph(g, w / 2, h / 2, 150, seed);
  });
}

export function runeRingTexture(seed = 3) {
  return canvasTexture(1024, 1024, (g, w) => {
    const c = w / 2;
    g.clearRect(0, 0, w, w);
    g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    g.lineWidth = 10; g.beginPath(); g.arc(c, c, w * 0.47, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.arc(c, c, w * 0.36, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, w * 0.30, 0, Math.PI * 2); g.stroke();
    const n = 16;
    g.lineWidth = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.save(); g.translate(c + Math.cos(a) * w * 0.415, c + Math.sin(a) * w * 0.415); g.rotate(a + Math.PI / 2);
      drawGlyph(g, 0, 0, 52, seed * 31 + i);
      g.restore();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath(); g.moveTo(c + Math.cos(a) * w * 0.30, c + Math.sin(a) * w * 0.30);
      g.lineTo(c + Math.cos(a + Math.PI / 6) * w * 0.12, c + Math.sin(a + Math.PI / 6) * w * 0.12); g.stroke();
    }
  });
}

export function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isMobile() {
  return window.matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
}
