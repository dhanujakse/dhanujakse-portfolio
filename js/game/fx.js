import * as THREE from 'three';
import { heightAt } from './world/terrain.js';
import { rng, dotTexture } from './util.js';
import { foliageMap } from './world/textures.js';
import { STOPS, stopPosition } from './config.js';

export function createFX(scene, env, { quality = 1 } = {}) {
  const dot = dotTexture();
  const updates = [];
  let shaftLevel = 1; // the real volumetric fog takes over most of this on fast devices

  // ---------- fireflies (golden motes by day, glowing fireflies at night) ----------
  {
    const N = Math.round(650 * quality);
    const r = rng(77);
    const pos = new Float32Array(N * 3), phase = new Float32Array(N), speed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 90;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      pos.set([x, heightAt(x, z) + 0.6 + r() * 5, z], i * 3);
      phase[i] = r() * 100; speed[i] = 0.3 + r() * 0.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uPR: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: /* glsl */`
        attribute float aPhase; attribute float aSpeed;
        uniform float uTime; uniform float uPR; uniform float uNight;
        varying float vA;
        void main() {
          float t = uTime * aSpeed;
          vec3 p = position + vec3(sin(t + aPhase) * 1.4, sin(t * 0.7 + aPhase * 2.0) * 0.7, cos(t * 0.8 + aPhase) * 1.4);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = mix(5.0, 9.0, uNight) * uPR * (24.0 / max(-mv.z, 1.0));
          float tw = 0.5 + 0.5 * sin(uTime * (1.5 + aSpeed * 3.0) + aPhase * 5.0);
          vA = mix(0.25 + tw * 0.25, tw, uNight) * smoothstep(90.0, 30.0, -mv.z);
        }`,
      fragmentShader: /* glsl */`
        uniform float uNight; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          vec3 day = vec3(1.0, 0.9, 0.6);
          vec3 night = vec3(0.75, 1.0, 0.45) * 2.4;
          gl_FragColor = vec4(mix(day, night, uNight) * a * vA, 1.0);
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    updates.push((dt, t, focus, night) => { mat.uniforms.uTime.value = t; mat.uniforms.uNight.value = night; });
  }

  // ---------- sun shafts through the canopy ----------
  {
    const r = rng(31);
    const up = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(up, env.sunDir);
    const mats = [], cones = [];
    const spots = STOPS.map(s => { const p = stopPosition(s); return [p.x * 0.85 + (r() - 0.5) * 6, p.z * 0.85 + (r() - 0.5) * 6]; });
    for (let i = 0; i < 10; i++) { const a = r() * Math.PI * 2, d = 10 + r() * 55; spots.push([Math.cos(a) * d, Math.sin(a) * d]); }
    spots.forEach(([x, z], i) => {
      const len = 34;
      const geo = new THREE.CylinderGeometry(1.4 + r() * 1.2, 3 + r() * 2.5, len, 16, 1, true);
      geo.translate(0, len / 2, 0);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uSeed: { value: r() * 10 }, uI: { value: 0.16 }, uColor: { value: new THREE.Color(1.0, 0.86, 0.55) } },
        vertexShader: /* glsl */`
          varying vec3 vN; varying vec3 vV; varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */`
          uniform float uTime; uniform float uSeed; uniform float uI; uniform vec3 uColor;
          varying vec3 vN; varying vec3 vV; varying vec2 vUv;
          void main() {
            float edge = pow(abs(dot(vN, vV)), 2.0);
            float fade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
            float flick = 0.7 + 0.3 * sin(uTime * 0.5 + uSeed * 7.0) * sin(uTime * 0.31 + uSeed);
            float a = edge * fade * flick * uI;
            gl_FragColor = vec4(uColor * a, 1.0);
          }`,
      });
      mats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, heightAt(x, z) - 0.5, z);
      m.quaternion.copy(q);
      m.renderOrder = 3;
      cones.push(m);
      scene.add(m);
    });
    updates.push((dt, t, focus, night) => {
      for (const m of cones) m.visible = shaftLevel > 0.01;
      for (const m of mats) {
        m.uniforms.uTime.value = t;
        m.uniforms.uI.value = (0.17 * (1 - night) + 0.05 * night) * shaftLevel;
        m.uniforms.uColor.value.setRGB(1.0 - night * 0.45, 0.86 - night * 0.1, 0.55 + night * 0.45);
      }
    });
  }

  // ---------- falling leaves around the camera focus ----------
  {
    const N = Math.round(110 * quality);
    const r = Math.random;
    const geo = new THREE.PlaneGeometry(0.24, 0.24);
    { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.752 + uv.getX(i) * 0.246, 0.002 + uv.getY(i) * 0.496); }
    const mat = new THREE.MeshStandardMaterial({ map: foliageMap, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, emissive: 0x555555, emissiveMap: foliageMap });
    const leaves = new THREE.InstancedMesh(geo, mat, N);
    const palette = [0xffffff, 0xffc860, 0xe88a40, 0xd8ffb0].map(c => new THREE.Color(c));
    const data = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1);
    const spawn = (d, focus, anyHeight) => {
      const a = r() * Math.PI * 2, rad = 4 + r() * 26;
      d.p.set(focus.x + Math.cos(a) * rad, 0, focus.z + Math.sin(a) * rad);
      const g = heightAt(d.p.x, d.p.z);
      d.p.y = g + (anyHeight ? r() * 14 : 10 + r() * 8);
      d.v.set((r() - 0.5) * 0.6, -(0.5 + r() * 0.6), (r() - 0.5) * 0.6);
      d.spin.set(r() * 3, r() * 3, r() * 3);
    };
    for (let i = 0; i < N; i++) {
      const d = { p: new THREE.Vector3(), v: new THREE.Vector3(), rot: new THREE.Euler(r() * 6, r() * 6, r() * 6), spin: new THREE.Vector3(), ph: r() * 10 };
      data.push(d);
      leaves.setColorAt(i, palette[i % palette.length]);
    }
    leaves.frustumCulled = false;
    leaves.castShadow = false;
    scene.add(leaves);
    let init = false;
    updates.push((dt, t, focus) => {
      if (!init) { data.forEach(d => spawn(d, focus, true)); init = true; }
      for (let i = 0; i < N; i++) {
        const d = data[i];
        d.p.x += (d.v.x + Math.sin(t * 1.3 + d.ph) * 0.5) * dt;
        d.p.z += (d.v.z + Math.cos(t * 1.1 + d.ph) * 0.5) * dt;
        d.p.y += d.v.y * dt;
        d.rot.x += d.spin.x * dt; d.rot.y += d.spin.y * dt; d.rot.z += d.spin.z * dt;
        if (d.p.y < heightAt(d.p.x, d.p.z) + 0.05 || Math.hypot(d.p.x - focus.x, d.p.z - focus.z) > 36) spawn(d, focus, false);
        m4.compose(d.p, q.setFromEuler(d.rot), s);
        leaves.setMatrixAt(i, m4);
      }
      leaves.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- particle bursts (rune sparks, landing puffs, waterfall mist) ----------
  const CAP = 700;
  const pPos = new Float32Array(CAP * 3), pCol = new Float32Array(CAP * 3);
  const parts = [];
  for (let i = 0; i < CAP; i++) { parts.push({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), swirl: 0, grav: 0 }); pPos[i * 3 + 1] = -999; }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({ size: 0.45, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  scene.add(points);
  let cursor = 0;
  function emit(p, v, color, life, { swirl = 0, grav = 0 } = {}) {
    const o = parts[cursor]; cursor = (cursor + 1) % CAP;
    o.p.copy(p); o.v.copy(v); o.c.set(color); o.life = life; o.max = life; o.swirl = swirl; o.grav = grav; o.center = p.clone();
  }
  updates.push(dt => {
    for (let i = 0; i < CAP; i++) {
      const o = parts[i];
      if (o.life <= 0) { pPos[i * 3 + 1] = -999; continue; }
      o.life -= dt;
      if (o.swirl) { const dx = o.p.x - o.center.x, dz = o.p.z - o.center.z; o.v.x += -dz * o.swirl * dt; o.v.z += dx * o.swirl * dt; }
      o.v.y -= o.grav * dt;
      o.v.multiplyScalar(1 - dt * 0.6);
      o.p.addScaledVector(o.v, dt);
      const k = Math.max(o.life / o.max, 0);
      const fade = Math.min(1, (1 - k) * 6) * k;
      pPos.set([o.p.x, o.p.y, o.p.z], i * 3);
      pCol.set([o.c.r * fade * 1.6, o.c.g * fade * 1.6, o.c.b * fade * 1.6], i * 3);
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
  });

  const tmpV = new THREE.Vector3();
  return {
    set shaftLevel(v) { shaftLevel = v; },
    update(dt, t, focus, night) { for (const u of updates) u(dt, t, focus, night); },
    // rising rune sparks around a woken ruin
    wake(center, radius, color) {
      for (let i = 0; i < 110; i++) {
        const a = Math.random() * Math.PI * 2, d = radius * (0.5 + Math.random() * 0.6);
        const p = tmpV.set(center.x + Math.cos(a) * d, center.y + 0.2 + Math.random() * 0.5, center.z + Math.sin(a) * d);
        emit(p, new THREE.Vector3(-Math.sin(a) * 1.5, 1.2 + Math.random() * 2.8, Math.cos(a) * 1.5), color, 1.6 + Math.random() * 1.4, { swirl: 0.8 });
      }
    },
    // leaves and feathers when the bird lands or takes off
    puff(p, n = 26) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        emit(p, new THREE.Vector3(Math.cos(a) * (1 + Math.random() * 2), 0.5 + Math.random() * 1.6, Math.sin(a) * (1 + Math.random() * 2)),
          i % 3 ? 0xcfe8a0 : 0xffffff, 0.7 + Math.random() * 0.6, { grav: 1.6 });
      }
    },
    mist(p) {
      const a = Math.random() * Math.PI * 2;
      const d = 1 + Math.random() * 5;
      emit(tmpV.set(p.x + Math.cos(a) * d, p.y + 0.3, p.z + Math.sin(a) * d), new THREE.Vector3(Math.cos(a) * 0.9, 1.6 + Math.random() * 2.4, Math.sin(a) * 0.9), 0x5a6c6e, 2.0, { grav: 1.4 });
    },
  };
}
