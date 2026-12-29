import * as THREE from 'three';
import { WORLD } from './config.js';
import { riverX } from './world/terrain.js';

// Planar reflection for the river: the scene is drawn again from a camera mirrored in the
// water surface, at reduced size, and only when the river is in view.
export function createReflection(renderer, scene, camera, water, { scale = 0.32, hide = [], before = () => {}, after = () => {} } = {}) {
  const Y = WORLD.waterLevel;
  const target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat });
  const mirror = new THREE.PerspectiveCamera();
  mirror.layers.enable(1);
  const u = water.material.uniforms;
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const pos = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), look = new THREE.Vector3();
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4(), ball = new THREE.Sphere();
  const samples = [];
  for (let z = -78; z <= 78; z += 6) samples.push(new THREE.Vector3(riverX(z), Y, z));
  let enabled = true;

  function riverInView() {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    return samples.some(s => s.distanceToSquared(pos) < 95 * 95 && frustum.intersectsSphere(ball.set(s, 6)));
  }

  function resize(w, h) { target.setSize(Math.max(16, Math.round(w * scale)), Math.max(16, Math.round(h * scale))); }

  return {
    target, resize,
    get enabled() { return enabled; },
    set enabled(v) { enabled = v; if (!v) u.uReflect.value = 0; },
    update() {
      if (!enabled) return;
      camera.updateMatrixWorld();
      pos.setFromMatrixPosition(camera.matrixWorld);
      if (pos.y <= Y + 0.05 || !riverInView()) return;

      // mirror the camera in the plane y = Y
      camera.getWorldDirection(dir);
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      mirror.position.set(pos.x, 2 * Y - pos.y, pos.z);
      mirror.up.set(up.x, -up.y, up.z);
      look.set(mirror.position.x + dir.x, mirror.position.y - dir.y, mirror.position.z + dir.z);
      mirror.lookAt(look);
      mirror.near = camera.near; mirror.far = camera.far;
      mirror.updateMatrixWorld();
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      u.uReflectMatrix.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

      // oblique near plane: cut away everything below the water
      plane.set(up.set(0, 1, 0), -(Y - 0.05)).applyMatrix4(mirror.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = mirror.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();

      const seen = hide.map(o => o.visible);
      hide.forEach(o => { o.visible = false; });
      water.visible = false;
      before(pos);
      const auto = renderer.shadowMap.autoUpdate, prev = renderer.getRenderTarget();
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, mirror);
      renderer.setRenderTarget(prev);
      renderer.shadowMap.autoUpdate = auto;
      water.visible = true;
      after(pos);
      hide.forEach((o, i) => { o.visible = seen[i]; });
      u.tReflect.value = target.texture;
      u.uReflect.value = 1;
    },
  };
}
