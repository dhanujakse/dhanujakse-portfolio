import * as THREE from 'three';
import { rng } from '../util.js';
import { surfaceUniforms } from './surface.js';
import { M } from './shapes.js';

// Sky dome, sun / moon light, fog and day-night blending.
const DAY = {
  top: 0x3f7fb5, horizon: 0xdfe6e0, fog: 0xc4d6d2, fogDensity: 0.0050,
  sun: 0xffe6c0, sunI: 5.6, hemiSky: 0xcfe2f2, hemiGround: 0x4a4a30, hemiI: 1.9, exposure: 1.22,
};
const NIGHT = {
  top: 0x070d22, horizon: 0x1f3352, fog: 0x15233a, fogDensity: 0.011,
  sun: 0x9fb2ff, sunI: 1.5, hemiSky: 0x5a74b8, hemiGround: 0x13221a, hemiI: 1.5, exposure: 1.4,
};

export function createEnvironment(scene, renderer) {
  const sunDir = new THREE.Vector3(-0.55, 0.72, 0.42).normalize();

  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(DAY.top) },
      uHorizon: { value: new THREE.Color(DAY.horizon) },
      uSunDir: { value: sunDir.clone() },
      uNight: { value: 0 },
      tNoise: surfaceUniforms.uDetail, uTime: surfaceUniforms.uGTime,
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform float uNight; uniform sampler2D tNoise; uniform float uTime;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(smoothstep(-0.05, 0.75, h), 0.8));
        float sun = max(dot(normalize(vDir), uSunDir), 0.0);
        col += mix(vec3(1.0, 0.85, 0.55), vec3(0.5, 0.6, 1.0), uNight) * (pow(sun, 64.0) * 1.2 + pow(sun, 6.0) * 0.18);
        if (vDir.y > 0.02) {
          vec2 q = vDir.xz / (vDir.y + 0.18) * 0.10 + uTime * 0.0006;
          float n = texture2D(tNoise, q).z * 0.62 + texture2D(tNoise, q * 3.1 + 0.3).z * 0.38;
          float cloud = smoothstep(0.50, 0.78, n) * smoothstep(0.02, 0.25, vDir.y);
          vec3 lit = mix(vec3(0.98, 0.97, 0.95), vec3(0.10, 0.13, 0.22), uNight) * (0.75 + 0.5 * pow(sun, 4.0) + 0.35 * (0.78 - n));
          col = mix(col, lit, cloud * 0.85);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // polished metal needs something to reflect: a small blurred copy of the sky
  {
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), dome = sky.clone();
    dome.scale.setScalar(0.1); s.add(dome);
    const env = pm.fromScene(s, 0.02).texture;
    [M.gold, M.metal].forEach(m => { m.envMap = env; m.envMapIntensity = 0.45; });
    pm.dispose();
  }

  // stars (fade in at night)
  const r = rng(99);
  const starPos = [];
  for (let i = 0; i < 900; i++) {
    const u = r(), v = r() * 0.85 + 0.15;
    const th = u * Math.PI * 2, ph = Math.acos(v);
    starPos.push(Math.sin(ph) * Math.cos(th) * 420, Math.cos(ph) * 420, Math.sin(ph) * Math.sin(th) * 420);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // moon
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1dc, fog: false, transparent: true, opacity: 0 }));
  moon.position.copy(sunDir).multiplyScalar(400);
  scene.add(moon);

  // lights
  const hemi = new THREE.HemisphereLight(DAY.hemiSky, DAY.hemiGround, DAY.hemiI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(DAY.sun, DAY.sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  const sc = sun.shadow.camera;
  sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 1; sc.far = 220;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 1.5;
  sun.shadow.intensity = 0.94;
  scene.add(sun, sun.target);

  scene.fog = new THREE.FogExp2(DAY.fog, DAY.fogDensity);

  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  const mix = (a, b, t) => tmpA.setHex(a).lerp(tmpB.setHex(b), t).clone();

  let night = 0;
  // move the shadow camera in whole shadow-map pixels, otherwise edges crawl as the bird flies
  const right = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), upL = new THREE.Vector3().crossVectors(sunDir, right);
  const texel = (sc.right - sc.left) / sun.shadow.mapSize.x, snapped = new THREE.Vector3();
  const snap = (v, axis) => { const d = v.dot(axis); v.addScaledVector(axis, Math.round(d / texel) * texel - d); };
  return {
    sunDir, sun, hemi, sky,
    get night() { return night; },
    // follow the area the camera looks at so shadows stay sharp
    focus(target) {
      snapped.copy(target); snap(snapped, right); snap(snapped, upL);
      sun.target.position.copy(snapped);
      sun.position.copy(snapped).addScaledVector(sunDir, 110);
    },
    setNight(t) {
      night = t;
      skyMat.uniforms.uTop.value.copy(mix(DAY.top, NIGHT.top, t));
      skyMat.uniforms.uHorizon.value.copy(mix(DAY.horizon, NIGHT.horizon, t));
      skyMat.uniforms.uNight.value = t;
      scene.fog.color.copy(mix(DAY.fog, NIGHT.fog, t));
      scene.fog.density = DAY.fogDensity + (NIGHT.fogDensity - DAY.fogDensity) * t;
      sun.color.copy(mix(DAY.sun, NIGHT.sun, t));
      sun.intensity = DAY.sunI + (NIGHT.sunI - DAY.sunI) * t;
      hemi.color.copy(mix(DAY.hemiSky, NIGHT.hemiSky, t));
      hemi.groundColor.copy(mix(DAY.hemiGround, NIGHT.hemiGround, t));
      hemi.intensity = DAY.hemiI + (NIGHT.hemiI - DAY.hemiI) * t;
      starMat.opacity = Math.max(0, t * 1.2 - 0.2);
      moon.material.opacity = t;
      renderer.toneMappingExposure = DAY.exposure + (NIGHT.exposure - DAY.exposure) * t;
    },
  };
}
