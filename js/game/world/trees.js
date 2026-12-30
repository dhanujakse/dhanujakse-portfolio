import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp } from '../util.js';

// Grows plants the way they really look: a trunk that forks into limbs and twigs, with
// clusters of scanned leaves at the twig ends. Leaf clusters are flat cards cut out by alpha,
// but they are shaded with normals that point out of the crown, so the crown reads as one volume.

// tiles in assets/textures/foliage.webp (4 x 2)
export const TILE = { hazel: 0, maple: 1, pine: 2, fern: 3, palm: 4, grass: 5, shrub: 6, leaf: 7 };
const UP = new THREE.Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- wood ----------
class Wood {
  constructor() { this.p = []; this.n = []; this.i = []; }
  // points: [{ p, r }] from thick to thin
  tube(points, sides, wobble = 0, seed = 0) {
    const start = this.p.length / 3, t = V(), a = V(), b = V(), d = V();
    a.set(1, 0, 0);
    points.forEach((q, k) => {
      const prev = points[Math.max(k - 1, 0)].p, next = points[Math.min(k + 1, points.length - 1)].p;
      t.subVectors(next, prev).normalize();
      a.addScaledVector(t, -a.dot(t));
      if (a.lengthSq() < 1e-4) a.set(t.y, -t.x, 0.01);
      a.normalize(); b.crossVectors(t, a);
      for (let s = 0; s <= sides; s++) {
        const u = (s / sides) * Math.PI * 2;
        const r = q.r * (1 + wobble * (q.flare || 0.35) * Math.sin(u * 5 + seed + k * 0.25) + wobble * 0.3 * Math.sin(u * 3 - seed + k));
        d.copy(a).multiplyScalar(Math.cos(u)).addScaledVector(b, Math.sin(u));
        this.p.push(q.p.x + d.x * r, q.p.y + d.y * r, q.p.z + d.z * r);
        this.n.push(d.x, d.y, d.z);
      }
    });
    const w = sides + 1;
    for (let k = 0; k < points.length - 1; k++) for (let s = 0; s < sides; s++) {
      const o = start + k * w + s;
      this.i.push(o, o + 1, o + w, o + 1, o + w + 1, o + w);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setIndex(this.i);
    return g;
  }
}

// ---------- leaf cards ----------
class Cards {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  // base: where the stem starts. dir: where it grows. side: width axis. bend: droop towards the tip
  add(tile, base, dir, side, len, width, { segs = 1, bend = 0, normal, shade = 1, shadeTip = shade } = {}) {
    const start = this.p.length / 3, p = base.clone(), d = dir.clone(), n = V();
    const u0 = (tile % 4) / 4 + 0.003, u1 = u0 + 0.244, v0 = tile < 4 ? 0.503 : 0.003;
    for (let k = 0; k <= segs; k++) {
      const f = k / segs, sh = lerp(shade, shadeTip, f);
      for (const s of [-0.5, 0.5]) {
        this.p.push(p.x + side.x * s * width, p.y + side.y * s * width, p.z + side.z * s * width);
        if (normal) n.copy(normal(p)); else n.crossVectors(side, d).normalize();
        if (!normal && n.y < 0) n.negate();
        this.n.push(n.x, n.y, n.z);
        this.uv.push(s < 0 ? u0 : u1, v0 + f * 0.494);
        this.c.push(sh, sh, sh);
      }
      p.addScaledVector(d, len / segs);
      d.y -= bend / segs; d.normalize();
    }
    for (let k = 0; k < segs; k++) { const o = start + k * 2; this.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}

// ---------- growing ----------
const perp = (dir, r) => V(r() - 0.5, r() - 0.5, r() - 0.5).cross(dir).normalize();

// Puts leaf clusters on the collected twig ends. Clusters inside the crown are darker.
function leafUp(cards, tips, { tile, size, r, far, squash = 0.75 }) {
  const c = V(); tips.forEach(t => c.add(t.p)); c.divideScalar(tips.length); c.y -= size * 0.4;
  let R = 0; tips.forEach(t => { R = Math.max(R, V().subVectors(t.p, c).length()); });
  const out = p => V().subVectors(p, c).multiply(V(1, 1.25, 1)).normalize().addScaledVector(UP, 0.25).normalize();
  tips.forEach((t, i) => {
    if (far && i % 4) return;
    const s = size * (0.75 + r() * 0.5) * (far ? 1.75 : 1);
    const dir = t.d.clone().add(out(t.p).multiplyScalar(0.7)).add(V(r() - 0.5, r() * 0.4 - 0.15, r() - 0.5).multiplyScalar(0.9)).normalize();
    const depth = Math.min(1, t.p.distanceTo(c) / R), low = Math.max(0, Math.min(1, (t.p.y - c.y) / R + 0.5));
    const shade = 0.34 + 0.4 * depth * depth + 0.26 * low;
    cards.add(tile, t.p.clone().addScaledVector(dir, -s * 0.25), dir, perp(dir, r), s, s * (squash + 0.3), { normal: out, shade: shade * 0.8, shadeTip: Math.min(1, shade * 1.12) });
  });
}

function grow(wood, tips, r, o, p, d, len, rad, level) {
  const segs = level === 0 ? 5 : 3, pts = [{ p: p.clone(), r: rad }];
  const q = p.clone(), dir = d.clone(), end = level === o.levels ? rad * 0.35 : rad * 0.6;
  for (let k = 1; k <= segs; k++) {
    dir.add(V((r() - 0.5) * o.crook, (r() - 0.35) * o.crook * 0.7 + o.lift, (r() - 0.5) * o.crook)).normalize();
    q.addScaledVector(dir, len / segs);
    pts.push({ p: q.clone(), r: lerp(rad, end, k / segs) });
    if (level >= o.leafFrom) for (let j = 0; j < o.perSeg; j++) tips.push({ p: q.clone().add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(o.spread)), d: dir.clone() });
  }
  // bare twigs that would hang below `floor` are left out, together with everything on them
  const hidden = o.hidden, hide = hidden || (level > 0 && o.floor !== undefined && pts.some(q => q.p.y < o.floor));
  if (level <= o.woodTo && !hide) wood.tube(pts, Math.max(3, o.sides - level * 2));
  if (level === o.levels) return;
  o.hidden = hide;
  const n = o.forks[level], off = r() * 6.28;
  for (let i = 0; i < n; i++) {
    const from = pts[i === 0 ? segs : 1 + Math.floor(r() * (segs - 0.01))];
    const side = perp(dir, r).applyAxisAngle(dir, off + (i / n) * 6.28);
    const nd = dir.clone().addScaledVector(side, i === 0 ? 0.35 : 0.75 + r() * 0.5).normalize();
    grow(wood, tips, r, o, from.p, nd, len * (0.62 + r() * 0.2), from.r * 0.72, level + 1);
  }
  o.hidden = hidden;
}

// Trunk with a flared, buttressed foot
function trunk(wood, r, h, r0, r1, lean, sides) {
  const pts = [], K = 8; let x = 0, z = 0; const a = r() * 6.28;
  for (let k = 0; k <= K; k++) {
    const f = k / K, y = f * f * 0.35 * h + f * 0.65 * h, flare = Math.exp(-y * 1.3 / (r0 * 3));
    x += Math.cos(a + f * 2) * lean * h / K; z += Math.sin(a + f * 2) * lean * h / K;
    pts.push({ p: V(x, y - 0.35, z), r: lerp(r0, r1, f) * (1 + flare * 0.75), flare: 0.3 + flare * 1.6 });
  }
  wood.tube(pts, sides, 0.16, r() * 6);
  return pts[K];
}

const done = (wood, cards) => ({ wood: wood && wood.geometry(), leaves: cards.geometry() });

export function broadleaf(seed, { tile = TILE.hazel, height = 5, girth = 0.42, far = false, limbs = 5, reach = 3.2, flat = 0, size = 2.3 } = {}) {
  const r = rng(seed), wood = new Wood(), cards = new Cards(), tips = [];
  const top = trunk(wood, r, height, girth, girth * 0.6, 0.05, far ? 5 : 11);
  const o = { levels: 2, leafFrom: 1, woodTo: far ? 0 : 1, perSeg: 2, spread: 1.1, crook: 0.5, lift: 0.05 - flat * 0.06, sides: far ? 4 : 7, forks: [3, 3] };
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * 6.28 + r() * 0.7, up = i === 0 ? 1.8 : 0.75 - flat * 0.45 + r() * 0.35;
    const from = top.p.clone().addScaledVector(UP, i === 0 ? 0 : -r() * height * 0.18);
    grow(wood, tips, r, o, from, V(Math.cos(a), up, Math.sin(a)).normalize(), reach * (0.85 + r() * 0.3), girth * 0.42, 0);
  }
  leafUp(cards, tips, { tile, size, r, far });
  return done(wood, cards);
}

export function conifer(seed, { height = 13, far = false } = {}) {
  const r = rng(seed), wood = new Wood(), cards = new Cards();
  trunk(wood, r, height, 0.34, 0.04, 0.01, far ? 4 : 8);
  const rows = far ? 9 : 17;
  for (let k = 0; k < rows; k++) {
    const f = k / (rows - 1), y = lerp(height * 0.14, height * 0.95, f), len = lerp(3.4, 0.7, Math.pow(f, 0.85)), n = Math.round(lerp(far ? 5 : 8, 4, f)), off = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * 6.28 + r() * 0.3, d = V(Math.cos(a), lerp(-0.1, 0.6, f), Math.sin(a)).normalize();
      const side = V(-Math.sin(a), (r() - 0.5) * 0.5, Math.cos(a)).normalize();
      const L = len * (0.85 + r() * 0.3), out = V(Math.cos(a) * 0.75, 0.65, Math.sin(a) * 0.75).normalize();
      cards.add(TILE.pine, V(0, y, 0), d, side, L, L * (far ? 1.05 : 0.8), { segs: far ? 1 : 2, bend: 0.45, normal: () => out, shade: 0.42, shadeTip: 1 });
    }
  }
  cards.add(TILE.pine, V(0, height * 0.9, 0), UP, V(1, 0, 0), 1.7, 0.9, { shade: 0.9 });
  return done(wood, cards);
}

export function palm(seed, { far = false } = {}) {
  const r = rng(seed), wood = new Wood(), cards = new Cards(), pts = [];
  const h = 7 + r() * 2, a = r() * 6.28, bend = 1.2 + r() * 1.4, K = far ? 5 : 16;
  for (let k = 0; k <= K; k++) {
    const f = k / K, b = f * f * bend;
    pts.push({ p: V(Math.cos(a) * b, f * h - 0.3, Math.sin(a) * b), r: lerp(0.3, 0.17, f) * (1 + (far ? 0 : (k % 2) * 0.12)) + 0.18 * Math.exp(-f * 14) });
  }
  wood.tube(pts, far ? 5 : 9);
  const top = pts[K].p, n = far ? 10 : 20;
  for (let i = 0; i < n; i++) {
    const u = i * 2.4 + r() * 0.3, lift = lerp(1.3, -0.25, i / n), d = V(Math.cos(u), lift, Math.sin(u)).normalize();
    const side = V(-Math.sin(u), (r() - 0.5) * 0.35, Math.cos(u)).normalize();
    cards.add(TILE.palm, top, d, side, 3.7 + r() * 0.9, 1.75, { segs: far ? 2 : 5, bend: 1.35, shade: 0.6, shadeTip: 1 });
  }
  return done(wood, cards);
}

export function shrub(seed, { far = false, radius = 0.9, n = 20, tile = TILE.shrub, size = 1.25 } = {}) {
  const r = rng(seed), cards = new Cards(), c = V(0, 0.1, 0);
  const out = p => V().subVectors(p, c).normalize().addScaledVector(UP, 0.5).normalize();
  for (let i = 0; i < (far ? 6 : n); i++) {
    const a = i * 2.4, up = 0.25 + r() * 1.1, d = V(Math.cos(a), up, Math.sin(a)).normalize();
    const s = size * (0.8 + r() * 0.5) * (far ? 1.5 : 1);
    cards.add(tile, V(Math.cos(a) * r() * radius * 0.5, r() * radius * 0.35 - 0.1, Math.sin(a) * r() * radius * 0.5), d, perp(d, r), s, s, { normal: out, shade: 0.4, shadeTip: 1 });
  }
  return done(null, cards);
}

export function fern(seed, { far = false } = {}) {
  const r = rng(seed), cards = new Cards(), n = far ? 5 : 11;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.3, d = V(Math.cos(a), 0.9 + r() * 0.7, Math.sin(a)).normalize(), L = 1.15 + r() * 0.5;
    cards.add(TILE.fern, V(0, 0, 0), d, V(-Math.sin(a), 0, Math.cos(a)), L, L * 0.5, { segs: far ? 1 : 3, bend: 1.5, shade: 0.45, shadeTip: 1 });
  }
  return done(null, cards);
}

export function grass(seed, { h = 0.75 } = {}) {
  const r = rng(seed), cards = new Cards();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + r() * 0.5, s = h * (0.8 + r() * 0.5);
    cards.add(TILE.grass, V((r() - 0.5) * 0.4, -0.05, (r() - 0.5) * 0.4), V((r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4).normalize(), V(Math.cos(a), 0, Math.sin(a)), s, s * 1.5, { normal: () => UP, shade: 0.45, shadeTip: 1.05 });
  }
  return done(null, cards);
}

// Crown for the Elder Tree: heavy limbs from a point on its own carved trunk
export function greatCrown(seed, { y = 13, reach = 6.2, limbs = 9, girth = 1.0 } = {}) {
  const r = rng(seed), wood = new Wood(), cards = new Cards(), tips = [];
  const o = { levels: 2, leafFrom: 1, woodTo: 2, perSeg: 5, spread: 2.4, crook: 0.55, lift: 0.04, sides: 10, forks: [4, 3], floor: y + 0.4 };
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * 6.28 + r() * 0.4;
    grow(wood, tips, r, o, V(Math.cos(a) * 0.9, y + r() * 1.5, Math.sin(a) * 0.9), V(Math.cos(a), i % 3 === 0 ? 1.5 : 0.55, Math.sin(a)).normalize(), reach * (0.8 + r() * 0.35), girth * (0.75 + r() * 0.4), 0);
  }
  // keep the crown above the perch, so the bird is never hidden
  leafUp(cards, tips.filter(t => t.p.y > y + 2.6), { tile: TILE.maple, size: 2.7, r, far: false });
  return done(wood, cards);
}

// One old branch to stand on. The origin is the spot on top of it where the feet go:
// it comes out of the trunk behind (-x, -z), levels off here, then thins out and rises (+x).
export function branch(seed) {
  const r = rng(seed), wood = new Wood(), cards = new Cards(), tips = [];
  const bones = [[-3.3, -2.3, -3.0, 0.80], [-2.4, -1.35, -2.15, 0.58], [-1.35, -0.62, -1.15, 0.42], [-0.55, -0.35, -0.42, 0.34], [0, -0.29, 0, 0.30],
    [0.6, -0.27, 0.32, 0.27], [1.4, -0.32, 0.55, 0.23], [2.3, -0.22, 0.62, 0.18], [3.2, 0.12, 0.8, 0.12], [4.0, 0.62, 0.85, 0.06], [4.5, 0.98, 0.95, 0.02]];
  const curve = new THREE.CatmullRomCurve3(bones.map(([x, y, z]) => V(x, y, z))), N = 40, K = bones.length - 1;
  const at = f => { const k = Math.min(f * K, K - 1e-4), i = Math.floor(k); return { p: curve.getPoint(f), r: lerp(bones[i][3], bones[i + 1][3], k - i) }; };
  wood.tube(Array.from({ length: N + 1 }, (_, i) => { const q = at(i / N); q.flare = 0.5; q.r *= 1 + Math.sin(i * 1.7) * 0.03; return q; }), 14, 0.16, 2);
  // side twigs: [place along the branch, direction, length]. None near the feet, so nothing crosses the bird
  const o = { levels: 1, leafFrom: 0, woodTo: 1, perSeg: 2, spread: 0.35, crook: 0.45, lift: 0.03, sides: 6, forks: [3] };
  for (const [f, d, len] of [[0.66, V(0.5, -0.35, 0.9), 1.2], [0.74, V(0.7, 0.5, -0.8), 1.2], [0.82, V(0.9, -0.3, 0.7), 1.3], [0.90, V(0.6, 0.9, 0.2), 1.2], [1, V(1, 0.5, 0.1), 0.9]]) {
    const q = at(f);
    grow(wood, tips, r, o, q.p, d.normalize(), len, Math.max(0.03, q.r * 0.4), 0);
  }
  leafUp(cards, tips, { tile: TILE.maple, size: 0.95, r, far: false });
  return done(wood, cards);
}

// Ivy: small clusters that hang down a wall. Grows down from the origin, facing +z.
export function ivy(seed, { length = 2, width = 1, size = 0.7 } = {}) {
  const r = rng(seed), cards = new Cards(), n = Math.round(length * width * 9);
  for (let i = 0; i < n; i++) {
    const y = -Math.pow(r(), 1.5) * length, x = (r() - 0.5) * width * (1 + y / length * 0.6);
    const d = V((r() - 0.5) * 0.9, -0.8, 0.35 + r() * 0.5).normalize(), s = size * (0.7 + r() * 0.6);
    cards.add(r() > 0.4 ? TILE.maple : TILE.hazel, V(x, y, 0.02 + r() * 0.1), d, V(1, 0, (r() - 0.5) * 0.7).normalize(), s, s, { normal: () => V(d.x * 0.5, 0.45, 0.8).normalize(), shade: 0.55 + r() * 0.2, shadeTip: 1 });
  }
  return cards.geometry();
}

export { mergeGeometries };
