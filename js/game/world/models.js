import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Loads GLB models from assets/models/. A missing file is not an error:
// the caller falls back to a placeholder made in code.

const MODEL_DIR = 'assets/models/';
let loader;
const cache = new Map();
export const loadedModels = [];

function getLoader() {
  if (loader) return loader;
  const draco = new DRACOLoader();
  draco.setDecoderPath('vendor/three/addons/libs/draco/');
  loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

async function exists(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
    return res.ok;
  } catch {
    return false;
  }
}

// returns the gltf or null
export function tryLoadModel(name) {
  if (!name) return Promise.resolve(null);
  if (cache.has(name)) return cache.get(name);
  const url = MODEL_DIR + name + '.glb';
  const p = (async () => {
    if (!(await exists(url))) return null;
    try {
      const gltf = await getLoader().loadAsync(url);
      loadedModels.push(name);
      return gltf;
    } catch (err) {
      console.warn(`[models] could not read ${url}:`, err);
      return null;
    }
  })();
  cache.set(name, p);
  return p;
}

// Wraps a model so that: bottom sits on y=0, centred on x/z, scaled to the given height
// (or max width). Returns a Group whose own transform is identity.
export function normalizeModel(object, { height = 1, maxWidth = Infinity } = {}) {
  const wrapper = new THREE.Group();
  wrapper.add(object);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  let s = height / Math.max(size.y, 1e-6);
  if (size.x * s > maxWidth || size.z * s > maxWidth) s = maxWidth / Math.max(size.x, size.z, 1e-6);
  const center = box.getCenter(new THREE.Vector3());
  object.scale.multiplyScalar(s);
  object.position.x -= center.x * s;
  object.position.z -= center.z * s;
  object.position.y -= box.min.y * s;
  object.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m && m.map) m.map.anisotropy = 4;
    }
  });
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

// Find a spot on top of a model where the bird can stand (ray cast straight down).
export function findPerch(object, offset = new THREE.Vector2(0, 0)) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const ray = new THREE.Raycaster(
    new THREE.Vector3(offset.x, box.max.y + 5, offset.y),
    new THREE.Vector3(0, -1, 0),
  );
  const hits = ray.intersectObject(object, true);
  if (hits.length) return hits[0].point.clone();
  return new THREE.Vector3(0, box.max.y, 0);
}

// Turn one object into InstancedMeshes, so hundreds of copies cost a few draw calls.
// Parts that share a material are merged, and copies are grouped into square chunks of the valley
// so that chunks outside the view (or the shadow, or the reflection) are skipped entirely.
// The object must have an identity transform (normalizeModel output works).
export function instance(object, matrices, { castShadow = true, receiveShadow = true, chunk = 60, families = {} } = {}) {
  object.updateMatrixWorld(true);
  const group = new THREE.Group();
  const byMaterial = new Map();
  object.traverse(m => {
    if (!m.isMesh || m.isSkinnedMesh) return;
    const g = m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    const family = !Array.isArray(m.material) && families[m.material.userData.family];
    if (family) {
      const { r, g: gr, b } = m.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([r, gr, b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const material = family || m.material;
    const key = Array.isArray(material) ? m.uuid : material.uuid;
    if (!byMaterial.has(key)) byMaterial.set(key, { material, parts: [] });
    byMaterial.get(key).parts.push(g);
  });

  const chunks = new Map();
  for (const m of matrices) {
    const k = Math.round(m.elements[12] / chunk) + ',' + Math.round(m.elements[14] / chunk);
    if (!chunks.has(k)) chunks.set(k, []);
    chunks.get(k).push(m);
  }

  for (const { material, parts } of byMaterial.values()) {
    for (const g of mergeParts(parts)) {
      for (const list of chunks.values()) {
        const im = new THREE.InstancedMesh(g, material, list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = castShadow;
        im.receiveShadow = receiveShadow;
        im.computeBoundingSphere();
        // measured from the plants themselves, so near and far versions always agree
        const centre = new THREE.Vector3(), at = new THREE.Vector3(); let reach = 0;
        list.forEach(m => centre.add(at.setFromMatrixPosition(m))); centre.divideScalar(list.length);
        list.forEach(m => { reach = Math.max(reach, at.setFromMatrixPosition(m).distanceTo(centre)); });
        im.userData.centre = centre; im.userData.reach = reach * 0.75;
        group.add(im);
      }
    }
  }
  return group;
}

// merged when the parts have the same attributes, otherwise returned as they are
function mergeParts(parts) {
  if (parts.length < 2) return parts;
  const shape = g => Object.keys(g.attributes).sort().map(k => { const a = g.attributes[k]; return `${k}:${a.array && a.array.constructor.name}:${a.itemSize}:${a.normalized}:${!!a.isInterleavedBufferAttribute}`; }).join();
  const plain = parts.every(g => !Object.keys(g.morphAttributes).length && shape(g) === shape(parts[0]) && !shape(g).includes(':true,') && !shape(g).endsWith(':true'));
  if (!plain) return parts;
  const flat = parts.map(g => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat);
  return merged ? [merged] : parts;
}
