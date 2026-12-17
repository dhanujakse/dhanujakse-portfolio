import * as THREE from 'three';
import { runeTexture } from '../util.js';

// Shared stylized materials and small helpers for building placeholder shapes.
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, flatShading: true, ...extra });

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
  dark: std(0x1f1a14, { flatShading: false }),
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

export function mesh(geo, mat, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.rotation.set(...r);
  m.scale.set(...s);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
export const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

// lumpy rock / blob: an icosahedron with jittered vertices
export function lumpy(r, detail, seed, amount = 0.18) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = 1 + Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 + seed * 1.7) * amount + Math.sin(v.y * 4.3 + seed * 0.3) * amount * 0.5;
    v.multiplyScalar(k);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- glowing bits ----------
// Each glow is { delay, apply(level) }. level 0 = asleep, 1 = awake, >1 = burst while waking.

export function glyphPlane(size, color, seed, glows, delay = 0) {
  const mat = new THREE.MeshBasicMaterial({
    map: runeTexture(seed), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    color: new THREE.Color(color), toneMapped: false, side: THREE.DoubleSide,
  });
  const base = new THREE.Color(color);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.renderOrder = 2;
  glows.push({ delay, apply: v => { mat.color.copy(base).multiplyScalar(0.25 + v * 1.6); mat.opacity = 0.25 + Math.min(v, 1) * 0.75; } });
  return m;
}

export function emissiveMat(color, glows, delay = 0, { idle = 0.15, peak = 3.2, baseColor = 0x2a2a22 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: baseColor, emissive: color, emissiveIntensity: idle, roughness: 0.6, flatShading: true });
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
