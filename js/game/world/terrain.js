import * as THREE from 'three';
import { fbm, lerp, smoothstep } from '../util.js';
import { STOPS, WORLD, stopPosition } from '../config.js';
import { lumpy } from './shapes.js';
import { addSurface, surfaceUniforms } from './surface.js';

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
  const colors = new Float32Array(pos.count * 3), pave = new Float32Array(pos.count);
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
    let paved = roadAmt;
    // courtyards
    for (const p of PADS) {
      const d = Math.hypot(x - p.x, z - p.z);
      const amt = 1 - smoothstep(p.radius * 0.55, p.radius * 0.95, d + fbm(x * 0.3, z * 0.3, 2) * 2.5);
      if (amt > 0) { c.lerp(court, amt * 0.75); paved = Math.max(paved, amt); }
    }
    // river banks
    const ra = riverAmount(x, z);
    pave[i] = paved * (1 - smoothstep(0.02, 0.2, ra));
    c.lerp(sand, smoothstep(0.05, 0.35, ra) * 0.8).lerp(mud, smoothstep(0.5, 0.9, ra));
    // cliffs
    c.lerp(rock, smoothstep(0.78, 0.6, ny) * 0.9);
    if (y > 30) c.lerp(forest, 0.3);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  geo.setAttribute('aPave', new THREE.BufferAttribute(pave, 1));

  const mat = addSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }),
    { bump: 1.0, tint: 0.22, rim: 0.06, ground: true });
  // one set of vertices, drawn as 6 x 6 tiles so tiles outside the view are skipped
  const mesh = new THREE.Group();
  mesh.name = 'terrain';
  const tiles = 6, step = seg / tiles, v = new THREE.Vector3();
  for (let tz = 0; tz < tiles; tz++) for (let tx = 0; tx < tiles; tx++) {
    const index = [], bounds = new THREE.Box3();
    for (let j = tz * step; j < (tz + 1) * step; j++) for (let i = tx * step; i < (tx + 1) * step; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
      bounds.expandByPoint(v.fromBufferAttribute(pos, a)).expandByPoint(v.fromBufferAttribute(pos, b + 1));
    }
    const g = new THREE.BufferGeometry();
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(index);
    g.boundingBox = bounds.expandByScalar(1);
    g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    const tile = new THREE.Mesh(g, mat);
    tile.receiveShadow = true;
    mesh.add(tile);
  }

  // the same heights as a texture, so the water knows how deep it is and where the shore runs
  const n = seg + 1, half = new Uint16Array(n * n);
  for (let i = 0; i < pos.count; i++) half[i] = THREE.DataUtils.toHalfFloat(pos.getY(i));
  const heights = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType);
  heights.magFilter = heights.minFilter = THREE.LinearFilter;
  heights.needsUpdate = true;
  mesh.userData.heights = heights;
  return mesh;
}

export function createWater(uniforms, heights) {
  const geo = new THREE.CircleGeometry(86, 72);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x0b2f2b) },
      uShallow: { value: new THREE.Color(0x2f8a80) },
      uSky: { value: new THREE.Color(0xcfe8e0) },
      uNight: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.55, 0.72, 0.42).normalize() },
      uReflect: { value: 0 },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uRefract: { value: 0 }, tScene: { value: null }, tSceneDepth: { value: null }, uScreen: { value: new THREE.Vector2(1, 1) }, uProjInv: { value: new THREE.Matrix4() },
      tReflect: { value: null }, tDetail: { value: null }, tHeights: { value: null },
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
      uniform float uTime; uniform float uNight; uniform float uReflect; uniform mat4 uReflectMatrix;
      uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uSunDir;
      uniform sampler2D tReflect; uniform sampler2D tDetail; uniform sampler2D tHeights;
      uniform float uRefract; uniform sampler2D tScene; uniform sampler2D tSceneDepth; uniform vec2 uScreen; uniform mat4 uProjInv;
      varying vec3 vWorld;
      // distance from the eye to whatever is behind the water at this spot on screen
      float behind(vec2 uv) {
        vec4 v = uProjInv * vec4(vec3(uv, texture2D(tSceneDepth, uv).x) * 2.0 - 1.0, 1.0);
        return length(v.xyz / v.w);
      }
      void main() {
        vec2 p = vWorld.xz;
        float ground = texture2D(tHeights, (p + 150.0) / 300.0 * (240.0 / 241.0) + 0.5 / 241.0).r;
        float depth = vWorld.y - ground;
        if (depth < -0.3) discard;

        // glassy surface: long slow swells with a fine, faint ripple on top
        vec2 a = texture2D(tDetail, p * 0.022 + vec2(0.006, -0.022) * uTime).xy * 2.0 - 1.0;
        vec2 b = texture2D(tDetail, p.yx * 0.06 + vec2(0.022, 0.010) * uTime).xy * 2.0 - 1.0;
        vec2 c = texture2D(tDetail, p * 0.17 + vec2(-0.03, -0.06) * uTime).xy * 2.0 - 1.0;
        vec2 slope = a * 0.45 + b * 0.38 + c * 0.17;
        float dist = length(cameraPosition - vWorld);
        float calm = smoothstep(120.0, 10.0, dist);
        vec3 N = normalize(vec3(-slope.x * 0.16 * calm, 1.0, -slope.y * 0.16 * calm));
        vec3 V = (cameraPosition - vWorld) / dist;
        float fresnel = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);

        vec3 mirror = uSky * 0.75;
        if (uReflect > 0.5) {
          vec4 r = uReflectMatrix * vec4(vWorld, 1.0);
          vec2 uv = r.xy / r.w + slope * vec2(0.030, 0.045) * calm;
          mirror = min(texture2D(tReflect, clamp(uv, 0.002, 0.998)).rgb, vec3(5.0));
        }

        vec3 deep = uDeep * mix(1.0, 0.16, uNight);
        float shine = clamp(fresnel * 1.1 + 0.035, 0.0, 0.96);
        vec3 col; float alpha;
        if (uRefract > 0.5) {
          // look through the water: the scene behind is bent by the ripples and slowly
          // loses red, then green, the further light travels through the water
          vec2 uv0 = gl_FragCoord.xy / uScreen;
          float reach = clamp(depth * 1.2, 0.0, 1.0) * clamp(14.0 / dist, 0.12, 1.0);
          vec2 uv = uv0 + slope * 0.055 * reach;
          float z = behind(uv);
          if (z < dist) { uv = uv0; z = behind(uv0); }     // do not bend things that stand in front
          float path = max(z - dist, 0.0);
          vec2 split = slope * 0.0035 * reach;             // a trace of colour splitting, like thick glass
          vec3 seen = vec3(texture2D(tScene, uv + split).r, texture2D(tScene, uv).g, texture2D(tScene, uv - split).b);
          vec3 through = exp(-path * vec3(0.52, 0.16, 0.19));
          vec3 body = seen * through + deep * (1.0 - through);
          col = mix(body, mirror, shine);
          alpha = smoothstep(-0.02, 0.06, depth);
        } else {
          float clearness = exp(-max(depth, 0.0) * 1.1);
          col = mix(mix(deep, uShallow * mix(1.0, 0.22, uNight), clearness), mirror, shine);
          alpha = max(mix(0.90, 0.22, clearness), shine) * smoothstep(-0.02, 0.10, depth);
        }

        // sun or moon glitter
        vec3 H = normalize(V + uSunDir);
        float spec = pow(max(dot(normalize(vec3(-slope.x * 0.42, 1.0, -slope.y * 0.42)), H), 0.0), 700.0);
        col += spec * mix(vec3(1.0, 0.92, 0.76) * 5.0, vec3(0.6, 0.75, 1.0) * 1.6, uNight);

        // a thin film of foam exactly where water meets land
        float foam = smoothstep(0.10, 0.0, depth + slope.x * 0.05) * smoothstep(0.45, 0.75, texture2D(tDetail, p * 0.35 - uTime * 0.02).z);
        col = mix(col, vec3(0.75, 0.80, 0.78) * mix(0.8, 0.15, uNight), foam * 0.35);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.tDetail = surfaceUniforms.uDetail;
  mat.uniforms.tHeights.value = heights;
  uniforms.push(mat.uniforms);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WORLD.waterLevel;
  mesh.renderOrder = -1; // before sparks, mist and halos, which float above it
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
      uniform float uTime; uniform sampler2D tDetail; varying vec2 vUv;
      void main() {
        float y = 1.0 - vUv.y, fall = y * y * 0.55 + y * 0.45;       // water speeds up as it drops
        float a = texture2D(tDetail, vec2(vUv.x * 0.9, -fall * 0.35 + uTime * 0.16)).z;
        float b = texture2D(tDetail, vec2(vUv.x * 2.3 + 0.3, -fall * 0.8 + uTime * 0.31)).z;
        float streak = smoothstep(0.30, 0.85, a * 0.55 + b * 0.45 + y * 0.16);
        vec3 col = mix(vec3(0.16, 0.27, 0.27), vec3(0.88, 0.93, 0.94), streak);
        col = mix(col, vec3(0.95), smoothstep(0.16, 0.0, vUv.y) * 0.8);
        float edge = smoothstep(0.0, 0.16, vUv.x + (b - 0.5) * 0.22) * smoothstep(1.0, 0.84, vUv.x + (a - 0.5) * 0.22);
        gl_FragColor = vec4(col, (0.35 + streak * 0.6) * edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  uniforms.push(mat.uniforms);
  const mesh = new THREE.Mesh(geo, mat);
  mat.uniforms.tDetail = surfaceUniforms.uDetail;
  const base = dir.clone().multiplyScalar(80.5);
  mesh.position.set(base.x, bottom + H / 2, base.z);
  mesh.lookAt(0, bottom + H / 2, 0);
  mesh.name = 'waterfall';

  // rocky cliff behind and around the falling water
  const group = new THREE.Group();
  group.add(mesh);
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const rockMat = addSurface(new THREE.MeshStandardMaterial({ color: 0x8f8a7c }), { layer: 'rock', repeat: 0.16, keep: 0.2, bump: 1.4, moss: 0.8 });
  const rocks = [
    [-7.5, 0.25, 4.6], [7.5, 0.25, 4.6], [-6, 0.62, 4.2], [6.2, 0.6, 4.4], [-3.2, 1.0, 3.6], [3.4, 0.98, 3.6],
    [0, 0.0, 3.5], [-4, 0.0, 4.0], [4, 0.0, 4.0], [0, 1.08, 3.2], [-9.5, 0.7, 3.4], [9.5, 0.7, 3.4],
  ];
  rocks.forEach(([sx, hy, r], i) => {
    const m = new THREE.Mesh(lumpy(r * 1.1, 4, i * 5 + 2, 0.3), rockMat);
    m.scale.y = 1.25;
    const depth = Math.abs(sx) < 2 ? 3.2 : 1.6;
    m.position.copy(base).addScaledVector(side, sx).addScaledVector(dir, depth);
    m.position.y = bottom + hy * H;
    m.rotation.set(i, i * 1.3, 0);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  });
  return { mesh: group, waterMesh: mesh, foot: new THREE.Vector3(base.x, WORLD.waterLevel, base.z).addScaledVector(dir, -1.5) };
}
