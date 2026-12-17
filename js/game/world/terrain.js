import * as THREE from 'three';
import { fbm, lerp, smoothstep } from '../util.js';
import { STOPS, WORLD, stopPosition } from '../config.js';

// ---------- shape of the valley ----------
export const riverX = z => 18 * Math.sin(z * 0.028) + 6 * Math.sin(z * 0.07 + 1);
export const riverDist = (x, z) => Math.abs(x - riverX(z));

function baseHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = fbm(x * 0.022, z * 0.022) * 4.0 + fbm(x * 0.09 + 31, z * 0.09 - 17, 3) * 0.7;
  const rim = smoothstep(WORLD.valleyRadius - 4, WORLD.rimRadius, r);
  h += rim * rim * 44 + rim * fbm(x * 0.05 + 5, z * 0.05 + 9) * 10;
  return h + 1.2;
}

function riverAmount(x, z) {
  const r = Math.hypot(x, z);
  const along = 1 - smoothstep(78, 82, r);
  return (1 - smoothstep(3.0, 8.5, riverDist(x, z))) * along;
}

// flat courtyards for the ruins
const PADS = STOPS.map(s => {
  const p = stopPosition(s);
  const radius = s.key === 'experience' ? 14 : s.key === 'nest' ? 10 : 9;
  return { x: p.x, z: p.z, radius, h: baseHeight(p.x, p.z) };
});

export function heightAt(x, z) {
  let h = baseHeight(x, z);
  h = lerp(h, -2.4, riverAmount(x, z));
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.radius + 7) h = lerp(h, p.h, 1 - smoothstep(p.radius, p.radius + 7, d));
  }
  return h;
}

// the old stone road that links the ruins
export function loopRadius(theta) {
  const deg = ((theta * 180) / Math.PI + 360) % 360;
  const n = STOPS.length;
  for (let i = 0; i < n; i++) {
    const a = STOPS[i], b = STOPS[(i + 1) % n];
    const a0 = a.angle, a1 = b.angle > a.angle ? b.angle : b.angle + 360;
    const d = deg < a0 ? deg + 360 : deg;
    if (d >= a0 && d <= a1) {
      const t = (d - a0) / (a1 - a0);
      return lerp(a.radius, b.radius, (1 - Math.cos(t * Math.PI)) / 2);
    }
  }
  return 44;
}
export function roadDist(x, z) {
  return Math.abs(Math.hypot(x, z) - loopRadius(Math.atan2(z, x)));
}

// ---------- meshes ----------
export function createTerrain() {
  const size = 300, seg = 240;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const C = hex => new THREE.Color(hex);
  const grassA = C(0x5f8f36), grassB = C(0x86aa45), moss = C(0x47702f), forest = C(0x34522a),
    rock = C(0x777160), sand = C(0xb39d6b), mud = C(0x5e5036), road = C(0xa49373), court = C(0xb5a582);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), ny = nrm.getY(i);
    const r = Math.hypot(x, z);
    const n1 = fbm(x * 0.07, z * 0.07, 3) * 0.5 + 0.5;
    c.copy(grassA).lerp(grassB, n1).lerp(moss, smoothstep(0.55, 0.9, fbm(x * 0.03 + 9, z * 0.03, 3) + 0.5) * 0.6);
    c.lerp(forest, smoothstep(58, 80, r) * 0.8);
    // ancient road
    const rd = roadDist(x, z);
    const roadAmt = (1 - smoothstep(1.4, 2.6, rd + fbm(x * 0.4, z * 0.4, 2) * 1.2)) * (1 - smoothstep(70, 75, r));
    c.lerp(road, roadAmt * 0.85);
    // courtyards
    for (const p of PADS) {
      const d = Math.hypot(x - p.x, z - p.z);
      const amt = 1 - smoothstep(p.radius * 0.55, p.radius * 0.95, d + fbm(x * 0.3, z * 0.3, 2) * 2.5);
      if (amt > 0) c.lerp(court, amt * 0.75);
    }
    // river banks
    const ra = riverAmount(x, z);
    c.lerp(sand, smoothstep(0.05, 0.35, ra) * 0.8).lerp(mud, smoothstep(0.5, 0.9, ra));
    // cliffs
    c.lerp(rock, smoothstep(0.78, 0.6, ny) * 0.9);
    if (y > 30) c.lerp(forest, 0.3);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

export function createWater(uniforms) {
  const geo = new THREE.CircleGeometry(86, 72);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    fog: true,
    depthWrite: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x1d5f66) },
      uShallow: { value: new THREE.Color(0x3fa39a) },
      uSky: { value: new THREE.Color(0xcfe8e0) },
      uNight: { value: 0 },
    }]),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform float uTime; uniform float uNight;
      uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float t = uTime;
        float n = sin(p.x * 0.8 + t * 1.3) * sin(p.y * 0.6 - t * 1.1) + sin((p.x + p.y) * 1.7 - t * 2.0) * 0.5;
        vec3 col = mix(uDeep, uShallow, 0.5 + 0.25 * n);
        float spark = smoothstep(1.15, 1.45, n + sin(p.x * 3.1 + t * 3.0) * 0.35);
        col += spark * mix(vec3(1.0, 0.95, 0.8), vec3(0.6, 0.8, 1.0), uNight) * 0.6;
        vec3 V = normalize(cameraPosition - vWorld);
        float f = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
        col = mix(col, uSky, f * 0.55);
        gl_FragColor = vec4(col, 0.86);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  uniforms.push(mat.uniforms);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WORLD.waterLevel;
  mesh.renderOrder = 1;
  mesh.name = 'water';
  return mesh;
}

export function createWaterfall(uniforms) {
  // where the river enters the valley
  let z0 = 70;
  while (Math.hypot(riverX(z0), z0) < 80) z0 += 0.25;
  const x0 = riverX(z0);
  const dir = new THREE.Vector3(x0, 0, z0).normalize();
  const topPt = dir.clone().multiplyScalar(90);
  const top = heightAt(topPt.x, topPt.z) + 0.5;
  const bottom = WORLD.waterLevel - 0.2;
  const H = top - bottom;

  const geo = new THREE.PlaneGeometry(7.5, H, 1, 24);
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(uv.y * 3.14159) * -1.2; // slight bulge outward
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform float uTime; varying vec2 vUv;
      void main() {
        float s = sin(vUv.x * 46.0 + sin(vUv.x * 9.0) * 3.0) * 0.5 + 0.5;
        float flow = fract(vUv.y * 2.5 + uTime * 1.25 + s * 0.35);
        float streak = smoothstep(0.55, 1.0, flow) * (0.6 + 0.4 * s);
        vec3 col = mix(vec3(0.33, 0.66, 0.68), vec3(0.95, 0.99, 1.0), streak);
        float foam = smoothstep(0.12, 0.0, vUv.y);
        col = mix(col, vec3(1.0), foam);
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(col, (0.72 + streak * 0.25) * edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  uniforms.push(mat.uniforms);
  const mesh = new THREE.Mesh(geo, mat);
  const base = dir.clone().multiplyScalar(80.5);
  mesh.position.set(base.x, bottom + H / 2, base.z);
  mesh.lookAt(0, bottom + H / 2, 0);
  mesh.name = 'waterfall';

  // rocky cliff behind and around the falling water
  const group = new THREE.Group();
  group.add(mesh);
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f6a5a, roughness: 0.95, flatShading: true });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x4a6e33, roughness: 0.95, flatShading: true });
  const rocks = [
    [-7.5, 0.25, 4.6], [7.5, 0.25, 4.6], [-6, 0.62, 4.2], [6.2, 0.6, 4.4], [-3.2, 1.0, 3.6], [3.4, 0.98, 3.6],
    [0, 0.0, 3.5], [-4, 0.0, 4.0], [4, 0.0, 4.0], [0, 1.08, 3.2], [-9.5, 0.7, 3.4], [9.5, 0.7, 3.4],
  ];
  rocks.forEach(([sx, hy, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const s = 1 + Math.sin(p.getX(k) * 2.1 + i) * Math.cos(p.getY(k) * 1.7 + i * 2) * 0.18;
      p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 1.25, p.getZ(k) * s);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, i % 4 === 3 ? mossMat : rockMat);
    const depth = Math.abs(sx) < 2 ? 3.2 : 1.6;
    m.position.copy(base).addScaledVector(side, sx).addScaledVector(dir, depth);
    m.position.y = bottom + hy * H;
    m.rotation.set(i, i * 1.3, 0);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  });
  return { mesh: group, waterMesh: mesh, foot: new THREE.Vector3(base.x, WORLD.waterLevel, base.z).addScaledVector(dir, -1.5) };
}
