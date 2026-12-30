import * as THREE from 'three';

// Photo surfaces (CC0, see assets/textures/CREDITS.md). All of them live in two texture arrays,
// so every material can reach every surface while using only two texture slots.
//   albedo: colour with baked occlusion     normal: RG = normal, B = roughness
export const LAYERS = ['bark', 'stone', 'rock', 'ground', 'paving', 'pebbles'];
export const LAYER = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
// average linear colour of each photo, used to tint without changing brightness
export const MEAN = [
  [0.0763, 0.0631, 0.0393], [0.1215, 0.1003, 0.0628], [0.1335, 0.1278, 0.0840],
  [0.1309, 0.1104, 0.0576], [0.1441, 0.1009, 0.0649], [0.1713, 0.1445, 0.1153],
];
const DIR = 'assets/textures/';

function arrayTexture(size, srgb) {
  const t = new THREE.DataArrayTexture(new Uint8Array(size * size * 4 * LAYERS.length), size, size, LAYERS.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 2;
  return t;
}

export const surfaceMaps = { uAlbedo: { value: null }, uNormals: { value: null } };
export const foliageMap = new THREE.Texture();
export const peacockMap = new THREE.Texture(); // eye feather, fishtail feather, flight feather, barred wing feathers

async function image(name, tries = 2) {
  for (let i = 0; i < tries; i++) {
    const img = new Image();
    img.src = DIR + name + '.webp';
    try { await img.decode(); return img; } catch { /* try once more */ }
  }
  console.warn('[grove] missing texture', name);
  return null;
}

export async function loadTextures(quality, onProgress = () => {}) {
  const size = quality >= 0.9 ? 1024 : 512;
  const albedo = arrayTexture(size, true), normals = arrayTexture(size, false);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let done = 0;
  const total = LAYERS.length * 2 + 2, step = v => { onProgress(++done / total); return v; };
  const put = (tex, i, img, fallback) => {
    if (img) ctx.drawImage(img, 0, 0, size, size);
    else { ctx.fillStyle = fallback; ctx.fillRect(0, 0, size, size); }
    tex.image.data.set(ctx.getImageData(0, 0, size, size).data, i * size * size * 4);
  };
  const leaves = image('foliage').then(step), plumes = image('peacock').then(step);
  await Promise.all(LAYERS.map(async (n, i) => {
    const [a, b] = await Promise.all([image(n).then(step), image(n + '_n').then(step)]);
    put(albedo, i, a, '#' + new THREE.Color(...MEAN[i]).getHexString());
    put(normals, i, b, 'rgb(128,128,220)');
  }));
  albedo.needsUpdate = normals.needsUpdate = true;
  surfaceMaps.uAlbedo.value = albedo; surfaceMaps.uNormals.value = normals;

  for (const [map, img] of [[foliageMap, await leaves], [peacockMap, await plumes]]) {
    map.image = img || canvas;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;
  }
}
