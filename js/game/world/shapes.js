import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm } from '../util.js';
import { iconTexture } from '../icons.js';
import { addSurface, addWind, surfaceUniforms } from './surface.js';
import { foliageMap } from './textures.js';
import { ivy as ivyGeometry, shrub } from './trees.js';

// Shared stylized materials and small helpers for building placeholder shapes.
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...extra });

export const M = {
  stone: std(0xbba582),
  stoneLight: std(0xcbb894),
  stoneDark: std(0x8c7a5d),
  stoneGrey: std(0x8f8a7c),
  moss: std(0x5d8038),
  mossDark: std(0x3f6230),
  bark: std(0x5b4330),
  wood: std(0x7a5636),
  twig: std(0x8a6a43),
  leaf1: std(0x4f8a34),
  leaf2: std(0x3d7a2e),
  leaf3: std(0x6ba244),
  leaf4: std(0x2f5e2a),
  palm: std(0x5f9a3a),
  dark: std(0x1f1a14),
  cream: std(0xefe2c0),
  cloth: std(0xa33b2c),
  roofA: std(0xa65a3a),
  roofB: std(0x4f6e5a),
  roofC: std(0x5d6670),
  roofD: std(0xb88a4a),
  roofE: std(0x3f7b78),
  metal: std(0x5e5f63, { metalness: 0.6, roughness: 0.5 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe3b545, metalness: 0.8, roughness: 0.28 }),
};

// one material for every leaf, blade and frond: the scanned foliage atlas
export const leafCard = new THREE.MeshStandardMaterial({ map: foliageMap, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.62 });

// Instanced stones carry their colour per vertex, so all of them share one material and one draw call.
export const FAMILY = { stone: std(0xffffff, { vertexColors: true }) };
['stone', 'stoneLight', 'stoneDark', 'stoneGrey', 'dark'].forEach(k => { M[k].userData.family = 'stone'; });

// which photo each material wears, and how
export function dressMaterials() {
  const stone = { layer: 'stone', repeat: 0.24, keep: 0.42, bump: 1.1, tint: 0.24, moss: 0.95 };
  ['stone', 'stoneLight', 'stoneDark'].forEach(k => addSurface(M[k], stone));
  addSurface(FAMILY.stone, stone);
  addSurface(M.stoneGrey, { layer: 'rock', repeat: 0.3, keep: 0.25, bump: 1.2, moss: 0.8 });
  ['moss', 'mossDark'].forEach(k => addSurface(M[k], { layer: 'ground', repeat: 0.5, keep: 0.6, bump: 1.4, sss: 0.3 }));
  ['bark', 'wood', 'twig'].forEach((k, i) => addSurface(M[k], { layer: 'bark', repeat: i ? 0.6 : 0.42, keep: i ? 0.5 : 0.25, bump: 1.3, moss: i ? 0 : 0.7 }));
  ['roofA', 'roofB', 'roofC', 'roofD', 'roofE'].forEach(k => addSurface(M[k], { layer: 'stone', repeat: 0.5, keep: 0.8, bump: 0.8, moss: 0.75 }));
  addSurface(M.metal, { layer: 'rock', repeat: 0.8, keep: 0.8, bump: 0.35, rough: -0.35, rim: 0.4 });
  addSurface(M.cloth, { sss: 0.7, sssTint: [1.3, 0.9, 0.8], rim: 0.4 });
  addSurface(M.cream, { rim: 0.3 });
  addSurface(M.gold, { rim: 0.8 });
  addSurface(leafCard, { card: true, sss: 1, rim: 0.12 });
  addWind(leafCard, 0.010);
}

// hanging ivy and small shrubs, to grow over the ruins
export function ivy(x, y, z, { length = 2, width = 1, size = 0.7, ry = 0, seed = 1 } = {}) {
  return mesh(ivyGeometry(seed, { length, width, size }), leafCard, { p: [x, y, z], r: [0, ry, 0] });
}
export function shrubPatch(x, y, z, r, seed) {
  return mesh(shrub(seed, { radius: r, n: 9, size: 0.55 + r * 0.35 }).leaves, leafCard, { p: [x, y, z] });
}

export function mesh(geo, mat, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.rotation.set(...r);
  m.scale.set(...s);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

// ---------- weathered shapes ----------
const bumps = (x, y, z) => fbm(x * 0.9 + z * 0.37 + 11, y * 0.9 - z * 0.61, 3);

// A block with worn, rounded edges and a slightly uneven face
export function box(w, h, d) {
  const half = [w / 2, h / 2, d / 2], small = Math.min(w, h, d);
  const r = Math.min(0.13, small * 0.16), rough = Math.min(0.10, small * 0.07);
  const cuts = half.map(a => Math.max(1, Math.min(7, Math.round((a * 2) / 0.9))) + 2);
  const g = new THREE.BoxGeometry(w, h, d, ...cuts);
  const pos = g.attributes.position, nrm = g.attributes.normal, p = new THREE.Vector3(), q = new THREE.Vector3();
  // squeeze the outer row of cuts into the rounded edge
  const place = (v, a, n) => { const k = Math.round(((v / a + 1) / 2) * n); return k === 0 ? -a : k === n ? a : -a + r + ((k - 1) / Math.max(n - 2, 1)) * 2 * (a - r); };
  for (let i = 0; i < pos.count; i++) {
    p.set(place(pos.getX(i), half[0], cuts[0]), place(pos.getY(i), half[1], cuts[1]), place(pos.getZ(i), half[2], cuts[2]));
    q.set(Math.max(-half[0] + r, Math.min(half[0] - r, p.x)), Math.max(-half[1] + r, Math.min(half[1] - r, p.y)), Math.max(-half[2] + r, Math.min(half[2] - r, p.z)));
    p.sub(q).normalize();
    nrm.setXYZ(i, p.x, p.y, p.z);
    const k = r + bumps(q.x * 1.3 + w, q.y * 1.3 + h, q.z * 1.3 + d) * rough - rough * 0.3;
    pos.setXYZ(i, q.x + p.x * k, q.y + p.y * k, q.z + p.z * k);
  }
  return g;
}

// round things get enough sides to look round; things meant to have corners keep them
export function cyl(rt, rb, h, seg = 8) {
  if (seg >= 6 && Math.max(rt, rb) < 1.6) {
    const g = new THREE.CylinderGeometry(rt, rb, h, Math.max(rb, rt) > 0.3 ? 20 : 10, h > 1.5 ? 6 : 1);
    if (Math.max(rt, rb) > 0.3) {
      const pos = g.attributes.position, nrm = g.attributes.normal;
      for (let i = 0; i < pos.count; i++) if (Math.abs(nrm.getY(i)) < 0.9) {
        const k = 1 + bumps(pos.getX(i) * 2, pos.getY(i) * 1.6 + h, pos.getZ(i) * 2) * 0.09;
        pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
      }
    }
    return g;
  }
  return corners(new THREE.CylinderGeometry(rt, rb, h, seg));
}
export const cone = (r, h, seg = 8) => (seg <= 5 ? corners(new THREE.ConeGeometry(r, h, seg)) : new THREE.ConeGeometry(r, h, 16, 4));
export const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
function corners(g) { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }

// a natural rock: big lumps, then cracks and dents
export function lumpy(r, detail, seed, amount = 0.18) {
  let g = new THREE.IcosahedronGeometry(1, detail + 2);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const big = fbm(v.x * 1.3 + seed * 3.7 + v.z * 0.6, v.y * 1.3 - v.z * 1.1 + seed, 2);
    const fine = Math.abs(fbm(v.x * 3.3 - seed, v.z * 3.3 + v.y * 2.4, 2));
    v.multiplyScalar(r * (1 + big * amount * 2.6 - fine * amount * 1.1));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- glowing bits ----------
// Each glow is { delay, apply(level) }. level 0 = asleep, 1 = awake, >1 = burst while waking.

export function iconPlane(size, color, icon, glows, delay = 0) {
  const mat = new THREE.MeshBasicMaterial({
    map: iconTexture(icon), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    color: new THREE.Color(color), toneMapped: false, side: THREE.DoubleSide,
  });
  const base = new THREE.Color(color);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.renderOrder = 2;
  glows.push({ delay, apply: v => { mat.color.copy(base).multiplyScalar(0.25 + v * 1.6); mat.opacity = 0.25 + Math.min(v, 1) * 0.75; } });
  return m;
}

export function emissiveMat(color, glows, delay = 0, { idle = 0.15, peak = 3.2, baseColor = 0x2a2a22 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: baseColor, emissive: color, emissiveIntensity: idle, roughness: 0.6 });
  glows.push({ delay, apply: v => { mat.emissiveIntensity = idle + v * peak; } });
  return mat;
}

// soft additive halo sprite around lights
let haloTex;
export function halo(color, size, glows, delay = 0) {
  if (!haloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    haloTex = new THREE.CanvasTexture(c);
  }
  const mat = new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  glows.push({ delay, apply: v => { mat.opacity = Math.min(v, 1.3) * 0.45; } });
  return s;
}

// a real-looking flame: a plane that always faces the camera, eaten away by rising noise
export function flame(w, h, glows, delay = 0, idle = 0.35) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: surfaceUniforms.uGTime, tNoise: surfaceUniforms.uDetail, uLevel: { value: idle } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.0);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - o));
        gl_Position = projectionMatrix * viewMatrix * vec4(o + side * position.x * s.x + vec3(0.0, position.y * s.y, 0.0), 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform sampler2D tNoise; uniform float uLevel; varying vec2 vUv;
      void main() {
        float n = texture2D(tNoise, vec2(vUv.x * 0.35, vUv.y * 0.28 - uTime * 0.42)).z * 0.6 + texture2D(tNoise, vec2(vUv.x * 0.8 + 0.4, vUv.y * 0.55 - uTime * 0.75)).z * 0.4;
        float x = (vUv.x - 0.5) * 2.0 + (n - 0.5) * 0.9 * vUv.y;
        float width = 0.78 * pow(1.0 - vUv.y, 0.55) * smoothstep(-0.05, 0.16, vUv.y);
        float body = 1.0 - smoothstep(width * 0.35, width, abs(x));
        float f = clamp(body * 1.25 - vUv.y * 0.75 - (1.0 - n) * 1.05 + 0.22, 0.0, 1.0);
        vec3 col = mix(vec3(0.9, 0.10, 0.01), vec3(1.0, 0.45, 0.06), smoothstep(0.05, 0.4, f));
        col = mix(col, vec3(1.0, 0.86, 0.45), smoothstep(0.5, 1.0, f));
        gl_FragColor = vec4(col * f * (0.55 + uLevel * 0.35), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 2;
  glows.push({ delay, apply: v => { mat.uniforms.uLevel.value = idle + v * 0.8; } });
  return m;
}
