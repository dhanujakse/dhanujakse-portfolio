import * as THREE from 'three';
import { M, mesh, box, cyl, cone, lumpy } from './shapes.js';
import { instance, normalizeModel } from './models.js';
import { heightAt, riverDist, roadDist } from './terrain.js';
import { STOPS, stopPosition } from '../config.js';
import { rng } from '../util.js';

export const windUniform = { value: 0 };

export function addWind(material, strength = 0.012) {
  if (material.userData.wind) return;
  material.userData.wind = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wPhase = 0.0;
      #ifdef USE_INSTANCING
        wPhase = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
      #endif
      float wAmt = max(position.y - 0.5, 0.0) * ${strength.toFixed(4)};
      transformed.x += sin(uWindTime * 1.3 + wPhase) * wAmt;
      transformed.z += cos(uWindTime * 1.05 + wPhase * 1.3) * wAmt * 0.6;`);
  };
  material.customProgramCacheKey = () => 'wind' + strength;
}
[M.leaf1, M.leaf2, M.leaf3, M.leaf4, M.palm].forEach(m => addWind(m));

// ---------- placeholder models (base at y=0, identity transform) ----------
const leafMats = [M.leaf1, M.leaf2, M.leaf3, M.leaf4];

function broadleaf(seed) {
  const r = rng(seed), g = new THREE.Group();
  const h = 5.5 + r() * 2;
  g.add(mesh(cyl(0.3, 0.55, h, 6), M.bark, { p: [0, h / 2, 0], r: [0, 0, (r() - 0.5) * 0.1] }));
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2, d = i ? 1.4 + r() : 0;
    g.add(mesh(lumpy(2.0 + r() * 1.2, 1, seed + i, 0.16), leafMats[(seed + i) % 4], { p: [Math.cos(a) * d, h + 0.8 + r() * 1.6, Math.sin(a) * d], s: [1, 0.8, 1] }));
  }
  return g;
}
function kapok(seed) {
  const r = rng(seed), g = new THREE.Group();
  const h = 10 + r() * 3;
  g.add(mesh(cyl(0.35, 0.8, h, 7), M.bark, { p: [0, h / 2, 0] }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r();
    const rg = new THREE.Group(); rg.rotation.y = -a; g.add(rg);
    rg.add(mesh(cone(0.5, 3, 4), M.bark, { p: [0.9, 1.1, 0], r: [0, 0, -0.45], s: [0.4, 1, 1] }));
  }
  g.add(mesh(lumpy(4.6, 1, seed, 0.18), leafMats[seed % 4], { p: [0, h + 0.6, 0], s: [1, 0.42, 1] }));
  g.add(mesh(lumpy(3.0, 1, seed + 3, 0.18), leafMats[(seed + 1) % 4], { p: [1.2, h + 1.6, -0.6], s: [1, 0.5, 1] }));
  return g;
}
function cypress(seed) {
  const r = rng(seed), g = new THREE.Group();
  g.add(mesh(cyl(0.22, 0.4, 3, 6), M.bark, { p: [0, 1.5, 0] }));
  for (let i = 0; i < 3; i++) g.add(mesh(cone(2.4 - i * 0.6, 3.4, 7), i % 2 ? M.leaf4 : M.leaf2, { p: [0, 3.2 + i * 1.9, 0], r: [0, r() * 3, 0] }));
  return g;
}
function palm(seed) {
  const r = rng(seed), g = new THREE.Group();
  let x = 0, y = 0;
  const bend = 0.12 + r() * 0.1;
  for (let i = 0; i < 6; i++) {
    const seg = mesh(cyl(0.2, 0.26, 1.35, 6), M.bark, { p: [x, y + 0.65, 0], r: [0, 0, -bend * i * 0.6] });
    g.add(seg);
    x += Math.sin(bend * i * 0.6) * 1.3; y += Math.cos(bend * i * 0.6) * 1.3;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lg = new THREE.Group(); lg.position.set(x, y, 0); lg.rotation.y = a; g.add(lg);
    lg.add(mesh(cone(0.45, 3.2, 4), M.palm, { p: [1.5, -0.35, 0], r: [0, 0, -1.9], s: [1, 1, 0.25] }));
  }
  return g;
}
function bush(seed) {
  const r = rng(seed), g = new THREE.Group();
  for (let i = 0; i < 3; i++) g.add(mesh(lumpy(0.8 + r() * 0.5, 1, seed + i, 0.2), leafMats[(seed + i) % 4], { p: [(r() - 0.5) * 1.2, 0.6, (r() - 0.5) * 1.2], s: [1, 0.8, 1] }));
  return g;
}
function fern(seed) {
  const r = rng(seed), g = new THREE.Group();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.4;
    const fg = new THREE.Group(); fg.rotation.y = a; g.add(fg);
    fg.add(mesh(cone(0.22, 1.7, 4), i % 2 ? M.leaf3 : M.leaf1, { p: [0.6, 0.45, 0], r: [0, 0, -1.05 - r() * 0.3], s: [1, 1, 0.25], shadow: false }));
  }
  return g;
}
function rock(seed) {
  const g = new THREE.Group();
  g.add(mesh(lumpy(1, 1, seed, 0.22), M.stoneGrey, { p: [0, 0.35, 0], s: [1.2, 0.65, 1] }));
  g.add(mesh(lumpy(0.75, 1, seed + 1, 0.2), M.moss, { p: [0.1, 0.72, 0], s: [1.1, 0.3, 0.9] }));
  return g;
}
function pillar(seed) {
  const r = rng(seed), g = new THREE.Group();
  const h = 1.5 + r() * 2.5;
  g.add(mesh(box(1.2, 0.4, 1.2), M.stoneDark, { p: [0, 0.2, 0] }));
  g.add(mesh(cyl(0.42, 0.48, h, 8), M.stone, { p: [0, 0.4 + h / 2, 0] }));
  g.add(mesh(lumpy(0.45, 1, seed, 0.25), M.moss, { p: [0, 0.45 + h, 0], s: [1, 0.35, 1] }));
  g.add(mesh(cyl(0.42, 0.42, 1.4, 8), M.stone, { p: [1.3, 0.42, 0.6], r: [0, r() * 3, Math.PI / 2] }));
  return g;
}
function statue(seed) {
  const g = new THREE.Group();
  g.add(mesh(box(1.8, 2.2, 1.5), M.stoneGrey, { p: [0, 1.1, 0] }));
  g.add(mesh(box(1.9, 0.35, 0.4), M.stoneDark, { p: [0, 1.65, 0.75] }));
  g.add(mesh(box(0.35, 0.7, 0.35), M.stoneDark, { p: [0, 1.15, 0.85] }));
  g.add(mesh(box(1.0, 0.18, 0.2), M.dark, { p: [0, 0.6, 0.76] }));
  g.add(mesh(lumpy(0.9, 1, seed, 0.25), M.moss, { p: [0.2, 2.25, 0], s: [1.2, 0.3, 1] }));
  return g;
}
function wall(seed) {
  const r = rng(seed), g = new THREE.Group();
  let x = -3;
  for (let i = 0; i < 5; i++) {
    const h = 0.8 + r() * 2.2;
    g.add(mesh(box(1.3, h, 0.9), i % 2 ? M.stone : M.stoneDark, { p: [x, h / 2, (r() - 0.5) * 0.2] }));
    x += 1.35 + (r() > 0.75 ? 0.8 : 0);
  }
  return g;
}

const PLACEHOLDERS = {
  trees: [s => broadleaf(s), s => kapok(s), s => cypress(s), s => broadleaf(s + 50)],
  palms: [s => palm(s)], bushes: [s => bush(s)], ferns: [s => fern(s)], rocks: [s => rock(s)],
  pillars: [s => pillar(s)], statues: [s => statue(s)], walls: [s => wall(s)],
};
const SIZES = { trees: 12, palms: 9, bushes: 1.8, ferns: 1.3, rocks: 1.4, pillars: 4, statues: 2.6, walls: 3 };

// ---------- placement ----------
const PADS = STOPS.map(s => ({ ...stopPosition(s), r: s.key === 'experience' ? 15 : s.key === 'nest' ? 11 : 10 }));
const nearPad = (x, z, extra) => PADS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + extra);

// keep the line between each ruin and its camera free of tall trees
const UP = new THREE.Vector3(0, 1, 0);
const CAM_LINES = STOPS.map(s => {
  const p = stopPosition(s);
  const dir = new THREE.Vector3(-p.x, 0, -p.z).normalize().applyAxisAngle(UP, s.cam.yaw);
  const reach = s.cam.dist * 1.35 + 4;
  return { ax: p.x, az: p.z, bx: p.x + dir.x * reach, bz: p.z + dir.z * reach };
});
function segDist(x, z, l) {
  const vx = l.bx - l.ax, vz = l.bz - l.az;
  const t = Math.max(0, Math.min(1, ((x - l.ax) * vx + (z - l.az) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(x - (l.ax + vx * t), z - (l.az + vz * t));
}
const inCameraView = (x, z, w) => CAM_LINES.some(l => segDist(x, z, l) < w);

function scatter({ count, seed, rMin = 6, rMax = 125, accept, spacing = 0, scale = [0.8, 1.3] }) {
  const r = rng(seed);
  const out = [];
  const grid = new Map();
  const cell = spacing || 1;
  const key = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  let tries = 0;
  while (out.length < count && tries++ < count * 30) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r() * (rMax * rMax - rMin * rMin) + rMin * rMin);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!accept(x, z, d, r)) continue;
    if (spacing) {
      const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
      let clash = false;
      for (let i = -1; i <= 1 && !clash; i++) for (let j = -1; j <= 1; j++) {
        const o = grid.get(`${cx + i},${cz + j}`);
        if (o && Math.hypot(o[0] - x, o[1] - z) < spacing) { clash = true; break; }
      }
      if (clash) continue;
      grid.set(key(x, z), [x, z]);
    }
    const s = scale[0] + r() * (scale[1] - scale[0]);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, heightAt(x, z) - 0.15, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.08, r() * Math.PI * 2, (r() - 0.5) * 0.08)),
      new THREE.Vector3(s, s * (0.9 + r() * 0.2), s),
    );
    out.push({ m, x, z, d });
  }
  return out;
}

// builds instanced groups for one category, using loaded models if any, else placeholders
function populate(group, kind, items, loadedVariants, windOn) {
  const variants = loadedVariants.length
    ? loadedVariants.map(gltf => () => {
      const obj = normalizeModel(gltf.scene, { height: SIZES[kind] });
      if (windOn) obj.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => addWind(m, 0.008)); });
      return obj;
    })
    : PLACEHOLDERS[kind].map((f, i) => () => f(i * 7 + 3));
  const buckets = variants.map(() => []);
  items.forEach((it, i) => buckets[i % variants.length].push(it.m));
  buckets.forEach((mats, i) => {
    if (!mats.length) return;
    const shadow = kind !== 'ferns';
    group.add(instance(variants[i](), mats, { castShadow: shadow }));
  });
}

export function createForest(loaded, quality = 1) {
  const q = n => Math.round(n * (quality < 1 ? 0.6 + quality * 0.3 : 1));
  const group = new THREE.Group();
  group.name = 'forest';
  const pick = names => names.map(n => loaded[n]).filter(Boolean);
  const offRoad = (x, z, d, w) => d > 72 || roadDist(x, z) > w;
  const dry = (x, z, d, w) => d > 84 || riverDist(x, z) > w;

  const trees = scatter({
    count: q(520), seed: 11, rMin: 10, rMax: 128, spacing: 3.6, scale: [0.8, 1.35],
    accept: (x, z, d, r) => {
      if (!dry(x, z, d, 6.5) || !offRoad(x, z, d, 6.5) || nearPad(x, z, 4) || inCameraView(x, z, 7)) return false;
      const dens = d < 30 ? 0.22 : d < 58 ? 0.45 : 1;
      return r() < dens && heightAt(x, z) < 46;
    },
  });
  const palms = scatter({
    count: 70, seed: 12, rMin: 8, rMax: 75, spacing: 4,
    accept: (x, z, d) => riverDist(x, z) > 5 && riverDist(x, z) < 14 && offRoad(x, z, d, 5) && !nearPad(x, z, 3) && !inCameraView(x, z, 6),
  });
  const bushes = scatter({
    count: q(360), seed: 13, rMin: 4, rMax: 110, spacing: 1.8, scale: [0.7, 1.5],
    accept: (x, z, d) => dry(x, z, d, 4) && offRoad(x, z, d, 2.6) && !nearPad(x, z, -1),
  });
  const ferns = scatter({
    count: q(750), seed: 14, rMin: 4, rMax: 100, spacing: 1.2, scale: [0.7, 1.6],
    accept: (x, z, d) => dry(x, z, d, 3.2) && offRoad(x, z, d, 2.2) && !nearPad(x, z, -2),
  });
  const rocks = scatter({
    count: 140, seed: 15, rMin: 4, rMax: 115, spacing: 3, scale: [0.6, 2.2],
    accept: (x, z, d) => offRoad(x, z, d, 2.5) && !nearPad(x, z, 0),
  });
  const pillars = scatter({
    count: 40, seed: 16, rMin: 20, rMax: 68, spacing: 5, scale: [0.8, 1.2],
    accept: (x, z, d) => roadDist(x, z) > 2.8 && roadDist(x, z) < 6.5 && dry(x, z, d, 5) && !nearPad(x, z, 0) && !inCameraView(x, z, 3),
  });
  const statues = scatter({
    count: 8, seed: 17, rMin: 25, rMax: 66, spacing: 14, scale: [0.9, 1.4],
    accept: (x, z, d) => roadDist(x, z) > 3.5 && roadDist(x, z) < 7 && dry(x, z, d, 6) && !nearPad(x, z, 1) && !inCameraView(x, z, 4),
  });
  const walls = scatter({
    count: 14, seed: 18, rMin: 15, rMax: 70, spacing: 9, scale: [0.9, 1.2],
    accept: (x, z, d) => roadDist(x, z) > 4 && roadDist(x, z) < 9 && dry(x, z, d, 6) && !nearPad(x, z, 2) && !inCameraView(x, z, 4),
  });

  populate(group, 'trees', trees, pick(['tree_1', 'tree_2', 'tree_3', 'tree_4']), true);
  populate(group, 'palms', palms, pick(['palm']), true);
  populate(group, 'bushes', bushes, pick(['bush']), true);
  populate(group, 'ferns', ferns, pick(['fern']), true);
  populate(group, 'rocks', rocks, pick(['rocks']), false);
  populate(group, 'pillars', pillars, pick(['pillar_broken']), false);
  populate(group, 'statues', statues, pick(['statue']), false);
  populate(group, 'walls', walls, pick(['wall_ruin']), false);
  return group;
}

// ---------- stone arch the bird flies through ----------
export function makeArch(loaded, innerHeight) {
  const gltf = loaded.arch;
  if (gltf) return normalizeModel(gltf.scene.clone(true), { height: innerHeight + 1.8 });
  const g = new THREE.Group();
  const w = 6.5;
  [-1, 1].forEach(s => {
    g.add(mesh(box(1.3, innerHeight, 1.3), M.stone, { p: [s * w / 2, innerHeight / 2, 0] }));
    g.add(mesh(box(1.6, 0.5, 1.6), M.stoneDark, { p: [s * w / 2, 0.25, 0] }));
  });
  g.add(mesh(box(w + 2.2, 1.2, 1.6), M.stoneLight, { p: [0, innerHeight + 0.6, 0] }));
  g.add(mesh(lumpy(1, 1, 3, 0.25), M.moss, { p: [-1.5, innerHeight + 1.25, 0], s: [1.6, 0.35, 0.9] }));
  for (let i = 0; i < 4; i++) g.add(mesh(box(0.15, 1.5 + (i % 2) * 1.2, 0.1), M.leaf2, { p: [-2 + i * 1.3, innerHeight - 0.6 - (i % 2) * 0.5, 0.82], shadow: false }));
  return g;
}

export function makeBridge(length) {
  const g = new THREE.Group();
  g.add(mesh(box(3.2, 0.5, length), M.stone, { p: [0, 0.9, 0] }));
  [-1, 1].forEach(s => g.add(mesh(box(0.35, 0.6, length), M.stoneDark, { p: [s * 1.45, 1.4, 0] })));
  g.add(mesh(box(3.2, 1.6, 1.4), M.stoneDark, { p: [0, -0.1, 0] }));
  return g;
}
