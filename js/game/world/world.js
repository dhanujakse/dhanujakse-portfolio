import * as THREE from 'three';
import { createTerrain, createWater, createWaterfall, heightAt, riverDist, loopRadius } from './terrain.js';
import { buildRuin, modelNamesFor, pickGltf } from './ruins.js';
import { createForest, makeArch, makeBridge } from './foliage.js';
import { loadTextures } from './textures.js';
import { tryLoadModel, loadedModels } from './models.js';
import { FlightPath } from '../path.js';
import { STOPS, FOREST_MODELS, GLOW, stopPosition } from '../config.js';
import { damp, lerp } from '../util.js';
import { dressMaterials } from './shapes.js';
import { setSurfaceQuality, surfaceUniforms, windUniform } from './surface.js';

export async function createWorld(scene, onProgress = () => {}, quality = 1) {
  const shaderUniforms = [];
  setSurfaceQuality(quality);
  await loadTextures(quality, p => onProgress(p * 0.7));
  dressMaterials();
  const terrain = createTerrain();
  const water = createWater(shaderUniforms, terrain.userData.heights);
  scene.add(terrain, water);
  const fall = createWaterfall(shaderUniforms);
  scene.add(fall.mesh);

  // ---- try to load every model; missing files are skipped quietly ----
  const names = new Set(['arch']);
  STOPS.forEach(s => modelNamesFor(s).forEach(n => names.add(n)));
  Object.values(FOREST_MODELS).flat().forEach(n => names.add(n));
  const loaded = {};
  let done = 0;
  await Promise.all([...names].map(n => tryLoadModel(n).then(g => {
    if (g) loaded[n] = g;
    onProgress(0.7 + 0.3 * (++done / names.size));
  })));

  // ---- ruins ----
  const ruins = STOPS.map((stop, i) => {
    const built = buildRuin(stop, pickGltf(stop, loaded));
    const { x, z } = stopPosition(stop);
    const y = heightAt(x, z);
    const g = built.group;
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(-x, -z); // front (+z) faces the valley centre
    g.updateMatrixWorld(true);
    scene.add(g);
    built.glows.forEach(gl => { gl.cur = 0; gl.apply(0); });
    return {
      index: i, stop, ...built,
      base: new THREE.Vector3(x, y, z),
      front: new THREE.Vector3(-x, 0, -z).normalize(),
      focus: new THREE.Vector3(x, y + built.focusY, z),
      perchWorld: g.localToWorld(built.perch.clone()),
      active: false, visited: false, wakeT: 0, level: 0,
    };
  });

  // ---- forest ----
  const forest = createForest(loaded, quality);
  scene.add(forest);

  // ---- flight path ----
  const path = new FlightPath(STOPS, ruins.map(r => r.perchWorld));

  // ---- arches over the flight path (the bird flies through them) ----
  [0, 3, 6, 7].forEach(k => {
    const s = path.midS(k);
    const p = path.point(s), t = path.tangent(s);
    const ground = heightAt(p.x, p.z);
    const inner = p.y - ground + 2.4;
    if (inner > 13) return;
    const side = new THREE.Vector3(t.z, 0, -t.x).normalize().multiplyScalar(3.3);
    if (riverDist(p.x + side.x, p.z + side.z) < 4 || riverDist(p.x - side.x, p.z - side.z) < 4) return;
    const arch = makeArch(loaded, inner);
    arch.position.set(p.x, Math.min(heightAt(p.x + side.x, p.z + side.z), heightAt(p.x - side.x, p.z - side.z)) - 0.3, p.z);
    arch.rotation.y = Math.atan2(t.x, t.z);
    scene.add(arch);
  });

  // ---- bridges where the old road crosses the river ----
  let lastCross = -10;
  for (let deg = 0; deg < 360; deg += 0.25) {
    const th = THREE.MathUtils.degToRad(deg);
    const R = loopRadius(th);
    const x = Math.cos(th) * R, z = Math.sin(th) * R;
    if (riverDist(x, z) < 0.6 && deg - lastCross > 20) {
      lastCross = deg;
      const tan = new THREE.Vector3(-Math.sin(th), 0, Math.cos(th));
      const L = 17;
      const e1 = heightAt(x + tan.x * L / 2, z + tan.z * L / 2), e2 = heightAt(x - tan.x * L / 2, z - tan.z * L / 2);
      const b = makeBridge(L);
      b.position.set(x, Math.max(e1, e2) - 0.75, z);
      b.rotation.y = Math.atan2(tan.x, tan.z);
      scene.add(b);
    }
  }

  // ---- per-frame: glow levels and ruin animations ----
  let mistT = 0;
  function glowTarget(r, local) {
    const base = r.visited ? 0.7 : 0;
    if (!r.active) return base;
    if (local < 0) return base;
    if (local < 0.45) return lerp(base, 1.7, local / 0.45);
    return 1 + 0.7 * Math.exp(-(local - 0.45) * 2.2);
  }

  return {
    ruins, path, loaded, loadedModels, water, forest,
    waterfallFoot: fall.foot,
    wake(i, now) {
      ruins.forEach(r => { r.active = false; });
      const r = ruins[i];
      r.active = true; r.wakeT = now;
    },
    leave(i) {
      const r = ruins[i];
      r.active = false; r.visited = true;
    },
    update(t, dt, fx) {
      windUniform.value = t;
      surfaceUniforms.uGTime.value = t;
      for (const u of shaderUniforms) u.uTime.value = t;
      for (const r of ruins) {
        const local = t - r.wakeT;
        r.level = damp(r.level, glowTarget(r, local), 10, dt);
        for (const gl of r.glows) {
          gl.cur = damp(gl.cur, glowTarget(r, local - gl.delay), 10, dt);
          gl.apply(gl.cur);
        }
        if (r.updates) for (const u of r.updates) u(t, dt, r.level);
      }
      mistT += dt;
      while (mistT > 0.05) { mistT -= 0.05; fx && fx.mist(fall.foot); }
    },
    setNightWater(night) {
      surfaceUniforms.uRimColor.value.setRGB(lerp(1.0, 0.30, night), lerp(0.80, 0.42, night), lerp(0.52, 0.85, night));
      surfaceUniforms.uCaustic.value = lerp(1, 0.55, night);
      shaderUniforms.forEach(u => { if (u.uNight) u.uNight.value = night; if (u.uSky) u.uSky.value.setRGB(lerp(0.81, 0.12, night), lerp(0.91, 0.18, night), lerp(0.88, 0.3, night)); });
    },
    glowColor: i => GLOW[STOPS[i].glow],
  };
}
