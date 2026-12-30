import * as THREE from 'three';
import { M, FAMILY, mesh, box, cyl, lumpy, leafCard, ivy } from './shapes.js';
import * as T from './trees.js';
import { instance, normalizeModel } from './models.js';
import { FALL, heightAt, riverDist, roadDist } from './terrain.js';
import { STOPS, stopPosition } from '../config.js';
import { rng } from '../util.js';
import { addSurface, addWind } from './surface.js';

// ---------- plants grown in code: each returns { wood, leaves } ----------
const plant = (fn, ...args) => far => {
  const { wood, leaves } = fn(far), g = new THREE.Group();
  if (wood) g.add(mesh(wood, M.bark));
  if (leaves) g.add(mesh(leaves, leafCard));
  return g;
};
const PLANTS = {
  trees: [
    plant(far => T.broadleaf(3, { far, height: 5.2, size: 2.4 })),
    plant(far => T.broadleaf(8, { far, height: 9.5, girth: 0.6, limbs: 6, reach: 3.6, flat: 1, size: 2.7, tile: T.TILE.maple })),
    plant(far => T.conifer(5, { far, height: 13.5 })),
    plant(far => T.broadleaf(21, { far, height: 6.4, girth: 0.5, limbs: 6, reach: 3.0, size: 2.3, tile: T.TILE.maple })),
  ],
  palms: [plant(far => T.palm(4, { far })), plant(far => T.palm(9, { far }))],
  bushes: [plant(far => T.shrub(2, { far })), plant(far => T.shrub(6, { far, tile: T.TILE.hazel, size: 1.1 }))],
  ferns: [plant(far => T.fern(3, { far }))],
  grass: [plant(() => T.grass(1)), plant(() => T.grass(5, { h: 0.55 }))],
};

// ---------- stones ----------
const ROCK = M.stoneGrey.clone(); // not part of the block-stone family
ROCK.userData = {};
function rock(seed) {
  const g = new THREE.Group();
  g.add(mesh(lumpy(1, 1, seed, 0.22), ROCK, { p: [0, 0.3, 0], s: [1.25, 0.75, 1] }));
  return g;
}
function pillar(seed) {
  const r = rng(seed), g = new THREE.Group();
  const h = 1.5 + r() * 2.5;
  g.add(mesh(box(1.2, 0.4, 1.2), M.stoneDark, { p: [0, 0.2, 0] }));
  g.add(mesh(cyl(0.42, 0.48, h, 8), M.stone, { p: [0, 0.4 + h / 2, 0] }));
  g.add(mesh(cyl(0.42, 0.42, 1.4, 8), M.stone, { p: [1.3, 0.42, 0.6], r: [0, r() * 3, Math.PI / 2] }));
  return g;
}
function statue(seed) {
  const g = new THREE.Group();
  g.add(mesh(box(1.8, 2.2, 1.5), M.stoneGrey, { p: [0, 1.1, 0] }));
  g.add(mesh(box(1.9, 0.35, 0.4), M.stoneDark, { p: [0, 1.65, 0.75] }));
  g.add(mesh(box(0.35, 0.7, 0.35), M.stoneDark, { p: [0, 1.15, 0.85] }));
  g.add(mesh(box(1.0, 0.18, 0.2), M.dark, { p: [0, 0.6, 0.76] }));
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
  rocks: [s => rock(s), s => rock(s + 40)],
  pillars: [s => pillar(s)], statues: [s => statue(s)], walls: [s => wall(s)],
};
const SIZES = { trees: 12, palms: 9, bushes: 1.8, ferns: 1.3, rocks: 1.4, pillars: 4, statues: 2.6, walls: 3 };

// size of the squares used for culling; kinds with few copies are drawn as one group
const CHUNK = { trees: 44, palms: 60, bushes: 44, ferns: 44, grass: 26 };
// beyond this many units a chunk switches to its simple version, or (for ground plants) disappears
const SWAP = { trees: 40, palms: 45, bushes: 34, ferns: 26, grass: 0 };
const GONE = { ferns: 62, grass: 40, bushes: 110 };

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
// and leave an open view of the waterfall from the two ruins beside it, and from the opening shot
const FALL_LINES = [...CAM_LINES.slice(1, 3).map(l => [l.bx, l.bz]), [2, 8]].map(([bx, bz]) => ({ ax: FALL.x, az: FALL.z, bx, bz }));
const hidesFall = (x, z, w) => FALL_LINES.some(l => segDist(x, z, l) < w) || Math.hypot(x - FALL.x + FALL.dir.x * 8, z - FALL.z + FALL.dir.z * 8) < w + 8;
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
      if (windOn) obj.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { addWind(m, 0.008); addSurface(m, { sss: 0.8, rim: 0.4 }); }); });
      return obj;
    })
    : PLANTS[kind] || PLACEHOLDERS[kind].map((f, i) => () => f(i * 7 + 3));
  const buckets = variants.map(() => []);
  items.forEach((it, i) => buckets[i % variants.length].push(it.m));
  buckets.forEach((mats, i) => {
    if (!mats.length) return;
    const options = { castShadow: !['ferns', 'grass', 'bushes'].includes(kind), chunk: CHUNK[kind] || 1e6, families: FAMILY };
    const grown = !loadedVariants.length && PLANTS[kind];
    const near = instance(variants[i](false), mats, options);
    near.name = kind;
    group.add(near);
    if (grown && SWAP[kind]) {
      const far = instance(variants[i](true), mats, options);
      far.name = kind;
      group.add(far);
      group.userData.sets.push({ meshes: near.children, from: 0, to: SWAP[kind] }, { meshes: far.children, from: SWAP[kind], to: GONE[kind] || 1e6 });
    } else if (GONE[kind]) group.userData.sets.push({ meshes: near.children, from: 0, to: GONE[kind] });
  });
}

export function createForest(loaded, quality = 1) {
  const q = n => Math.round(n * (quality < 1 ? 0.6 + quality * 0.3 : 1));
  const group = new THREE.Group();
  group.name = 'forest';
  addSurface(ROCK, { layer: 'rock', repeat: 0.33, keep: 0.2, bump: 1.3, moss: 0.75 });
  group.userData.sets = [];
  // picks the detailed or the simple version of every chunk; simpleOnly is used for the reflection
  group.userData.updateDetail = (eye, simpleOnly = false) => {
    for (const set of group.userData.sets) for (const m of set.meshes) {
      const c = m.userData.centre, d = Math.hypot(eye.x - c.x, eye.z - c.z) - m.userData.reach;
      m.visible = simpleOnly ? set.from > 0 && d < set.to : d >= set.from && d < set.to;
    }
  };
  const pick = names => names.map(n => loaded[n]).filter(Boolean);
  const offRoad = (x, z, d, w) => d > 72 || roadDist(x, z) > w;
  const dry = (x, z, d, w) => d > 84 || riverDist(x, z) > w;

  const trees = scatter({
    count: q(520), seed: 11, rMin: 10, rMax: 128, spacing: 3.6, scale: [0.8, 1.35],
    accept: (x, z, d, r) => {
      if (!dry(x, z, d, 6.5) || !offRoad(x, z, d, 6.5) || nearPad(x, z, 4) || inCameraView(x, z, 7)) return false;
      const dens = d < 30 ? 0.22 : d < 58 ? 0.45 : 1;
      return r() < dens && heightAt(x, z) < 46 && !hidesFall(x, z, 7);
    },
  });
  const palms = scatter({
    count: 70, seed: 12, rMin: 8, rMax: 75, spacing: 4,
    accept: (x, z, d) => riverDist(x, z) > 5 && riverDist(x, z) < 14 && offRoad(x, z, d, 5) && !nearPad(x, z, 3) && !inCameraView(x, z, 6) && !hidesFall(x, z, 7),
  });
  const bushes = scatter({
    count: q(360), seed: 13, rMin: 4, rMax: 110, spacing: 1.8, scale: [0.7, 1.5],
    accept: (x, z, d) => dry(x, z, d, 4) && offRoad(x, z, d, 2.6) && !nearPad(x, z, -1),
  });
  const ferns = scatter({
    count: q(750), seed: 14, rMin: 4, rMax: 100, spacing: 1.2, scale: [0.7, 1.6],
    accept: (x, z, d) => dry(x, z, d, 3.2) && offRoad(x, z, d, 2.2) && !nearPad(x, z, -2),
  });
  const grass = scatter({
    count: quality >= 0.9 ? 9000 : 2200, seed: 19, rMin: 14, rMax: 78, spacing: 0.55, scale: [0.7, 1.35],
    accept: (x, z, d) => dry(x, z, d, 5.4) && offRoad(x, z, d, 2.3) && !nearPad(x, z, -1.6),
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
  populate(group, 'grass', grass, [], false);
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
  g.add(ivy(-0.4, innerHeight + 1.1, 0.85, { length: 3.4, width: 5.5, size: 1.0, seed: 4 }), ivy(0.8, innerHeight + 1.1, -0.85, { length: 2.6, width: 5, size: 1.0, ry: Math.PI, seed: 9 }));
  return g;
}

export function makeBridge(length) {
  const g = new THREE.Group();
  g.add(mesh(box(3.2, 0.5, length), M.stone, { p: [0, 0.9, 0] }));
  [-1, 1].forEach(s => g.add(mesh(box(0.35, 0.6, length), M.stoneDark, { p: [s * 1.45, 1.4, 0] })));
  g.add(mesh(box(3.2, 1.6, 1.4), M.stoneDark, { p: [0, -0.1, 0] }));
  return g;
}
