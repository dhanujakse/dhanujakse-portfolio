import * as THREE from 'three';
import { fbm, lerp, rng, smoothstep } from '../util.js';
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

// where the river enters the valley: a cliff with a waterfall and a round pool below it
export const FALL = (() => {
  let z = 70;
  while (Math.hypot(riverX(z), z) < 80) z += 0.25;
  const dir = new THREE.Vector3(riverX(z), 0, z).normalize();
  const p = dir.clone().multiplyScalar(80);
  return { x: p.x, z: p.z, dir, side: new THREE.Vector3(-dir.z, 0, dir.x), top: 25 };
})();
function carveFall(h, x, z) {
  const out = (x - FALL.x) * FALL.dir.x + (z - FALL.z) * FALL.dir.z, along = (x - FALL.x) * FALL.side.x + (z - FALL.z) * FALL.side.z;
  if (out < -26 || out > 30 || Math.abs(along) > 34) return h;
  // the cliff behind stands tall and steep, and carries the stream to its lip
  const wall = smoothstep(0.5, 4.5, out) * (1 - smoothstep(14, 32, Math.abs(along))) * (1 - smoothstep(16, 30, out));
  h = lerp(h, Math.max(h, FALL.top + 1.2), wall);
  h = lerp(h, FALL.top - 0.6, (1 - smoothstep(4.5, 7.5, Math.abs(along))) * smoothstep(1.5, 4.5, out) * (1 - smoothstep(16, 28, out)));
  const pool = Math.hypot(along * 0.92, out + 7);
  return lerp(h, Math.min(h, -2.7), (1 - smoothstep(8.5, 14.5, pool)) * (1 - smoothstep(0.5, 2.5, out)));
}

// flat courtyards for the ruins
const PADS = STOPS.map(s => {
  const p = stopPosition(s);
  const radius = s.key === 'experience' ? 14 : s.key === 'nest' ? 10 : 9;
  return { x: p.x, z: p.z, radius, h: baseHeight(p.x, p.z) };
});

export function heightAt(x, z) {
  let h = baseHeight(x, z);
  h = carveFall(lerp(h, -2.4, riverAmount(x, z)), x, z);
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
  const { dir, side, top, x, z } = FALL, bottom = WORLD.waterLevel - 0.3, H = top - bottom;
  const group = new THREE.Group();
  group.name = 'waterfall';
  // local space: x = along the cliff, y = up, z = out towards the valley
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(-dir.x, -dir.z);

  const noise = { value: surfaceUniforms.uDetail.value }, all = [];
  const make = (opts, vertex, fragment) => {
    const u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uNight: { value: 0 }, tDetail: noise, ...opts };
    uniforms.push(u); all.push(u);
    return new THREE.ShaderMaterial({
      transparent: true, fog: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
      vertexShader: '#include <fog_pars_vertex>\nuniform float uTime; varying vec2 vUv; varying float vSeed;\n' + vertex,
      fragmentShader: '#include <fog_pars_fragment>\nuniform float uTime; uniform float uNight; uniform sampler2D tDetail; varying vec2 vUv; varying float vSeed;\n' + fragment + /* glsl */`
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // bright water shines through the haze better than the forest does
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, (1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth)) * 0.35);
      }`,
    });
  };

  // ---- the falling water: over the lip, onto a ledge, then down into the pool ----
  const LEDGE = 0.46;
  const profile = [[-7, 1.01], [-2.5, 1.0], [-0.6, 0.985], [0.3, 0.93], [0.7, 0.82], [0.95, 0.66], [1.05, LEDGE + 0.03], [1.9, LEDGE], [2.6, LEDGE - 0.035], [3.1, 0.34], [3.35, 0.18], [3.45, 0.0]];
  const curve = new THREE.CatmullRomCurve3(profile.map(([out, h]) => new THREE.Vector3(0, bottom + h * H, out)), false, 'centripetal');
  const sheet = (wTop, wBottom, push) => {
    const NX = 28, NY = 72, g = new THREE.PlaneGeometry(1, 1, NX, NY), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, s = 1 - (p.getY(i) + 0.5), c = curve.getPoint(s);
      const w = lerp(wTop, wBottom, smoothstep(0.15, 0.75, s));
      const bulge = Math.sin(u * 9 + 1) * 0.35 + Math.sin(u * 23) * 0.14;
      p.setXYZ(i, (u - 0.5) * w, c.y, c.z + push + bulge * smoothstep(0.1, 0.4, s));
      g.attributes.uv.setXY(i, u, 1 - s);
    }
    return g;
  };
  const water = (scale, solid, speed) => make({ uLook: { value: new THREE.Vector3(scale, solid, speed) } }, /* glsl */`
    void main() {
      vUv = uv; vSeed = 0.0;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>`+ '\n}', /* glsl */`
      uniform vec3 uLook;
      void main() {
        float y = 1.0 - vUv.y, fall = y * 0.55 + y * y * 0.55;                 // speeds up as it drops
        float t = uTime * uLook.z;
        float a = texture2D(tDetail, vec2(vUv.x * 1.6 * uLook.x, -fall * 0.55 + t * 0.20)).z;
        float b = texture2D(tDetail, vec2(vUv.x * 4.6 * uLook.x + 0.3, -fall * 0.9 + t * 0.34)).z;
        float c = texture2D(tDetail, vec2(vUv.x * 11.0 * uLook.x + 0.7, -fall * 1.5 + t * 0.55)).z;
        float n = a * 0.42 + b * 0.36 + c * 0.22;
        float hit = exp(-pow((vUv.y - ${LEDGE.toFixed(2)} + 0.10) * 9.0, 2.0)) + smoothstep(0.24, 0.0, vUv.y);   // white where it strikes rock or pool
        float streak = smoothstep(0.45, 0.74, n + hit * 0.13 + y * 0.03);
        vec3 col = mix(vec3(0.05, 0.15, 0.17), vec3(0.24, 0.42, 0.45), smoothstep(0.22, 0.5, n));
        col = mix(col, vec3(0.74, 0.80, 0.82) * (0.80 + 0.35 * c), streak);
        float edge = smoothstep(0.0, 0.10, vUv.x + (b - 0.5) * 0.16) * smoothstep(1.0, 0.90, vUv.x + (a - 0.5) * 0.16);
        float alpha = mix(uLook.y, 1.0, streak) * edge * smoothstep(0.0, 0.12, y);
        alpha *= mix(1.0, smoothstep(0.30, 0.52, n + hit * 0.25), 1.0 - uLook.y);
        col *= mix(vec3(1.0), vec3(0.16, 0.23, 0.36), uNight);
        gl_FragColor = vec4(col, alpha);`);
  const back = new THREE.Mesh(sheet(12, 15.5, 0), water(1, 0.86, 1));
  const front = new THREE.Mesh(sheet(11, 15, 0.55), water(1.37, 0.0, 1.35));   // loose strands in front give it depth
  back.renderOrder = 1; front.renderOrder = 2;
  group.add(back, front);

  // ---- foam spreading over the pool ----
  const pool = new THREE.Mesh(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), make({}, /* glsl */`
    void main() {
      vUv = position.xz; vSeed = 0.0;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`
      void main() {
        float d = length(vec2(max(abs(vUv.x) - 6.0, 0.0), vUv.y));             // distance from the line where the water lands
        vec2 flow = vec2(vUv.x * 0.10, vUv.y * 0.10 - uTime * 0.09);
        float n = texture2D(tDetail, flow).z * 0.6 + texture2D(tDetail, flow * 2.7 + 0.4).z * 0.4;
        float rings = 0.5 + 0.5 * sin(d * 3.2 - uTime * 4.0 + n * 5.0);
        float foam = smoothstep(0.80, 0.42, d / 9.0 + (1.0 - n) * 0.85) + rings * 0.10 * smoothstep(9.0, 3.0, d);
        gl_FragColor = vec4(vec3(0.66, 0.73, 0.73) * mix(vec3(1.0), vec3(0.16, 0.23, 0.36), uNight), clamp(foam, 0.0, 0.94) * smoothstep(11.5, 7.0, length(vUv)));`));
  pool.position.set(0, WORLD.waterLevel + 0.05, 3.4);
  group.add(pool);

  // ---- drifting spray: soft cards that always face the eye ----
  const quad = new THREE.PlaneGeometry(1, 1), cloud = new THREE.InstancedBufferGeometry(), r = rng(9), seeds = [];
  cloud.index = quad.index; cloud.attributes.position = quad.attributes.position; cloud.attributes.uv = quad.attributes.uv;
  const N = 34;
  for (let i = 0; i < N; i++) { const high = i % 4 === 3; seeds.push((r() - 0.5) * (high ? 11 : 16), high ? bottom + LEDGE * H : WORLD.waterLevel, (high ? 2.2 : 3.6) + r() * (high ? 1 : 3.4), r()); }
  cloud.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  const spray = new THREE.Mesh(cloud, make({}, /* glsl */`
    attribute vec4 aSpot;
    void main() {
      float life = fract(uTime * (0.10 + aSpot.w * 0.06) + aSpot.w * 7.0);
      vUv = uv; vSeed = life;
      vec4 mvPosition = modelViewMatrix * vec4(aSpot.xyz + vec3(sin(aSpot.w * 40.0 + uTime * 0.3) * 0.8, life * 4.6 - 0.2, life * 3.0), 1.0);
      mvPosition.xy += position.xy * mix(2.6, 7.5, life);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float n = texture2D(tDetail, vUv * 0.35 + vec2(vSeed * 0.2, -uTime * 0.03)).z;
        float a = smoothstep(1.0, 0.0, d + (0.5 - n) * 0.7) * sin(vSeed * 3.1416) * 0.13;
        gl_FragColor = vec4(vec3(0.62, 0.67, 0.68) * mix(vec3(1.0), vec3(0.17, 0.24, 0.38), uNight), a);`));
  spray.frustumCulled = false; spray.renderOrder = 3;
  group.add(spray);

  // ---- a faint rainbow in the spray, by day ----
  const bow = new THREE.Mesh(new THREE.RingGeometry(6.4, 7.8, 64, 1, 0, Math.PI), make({}, /* glsl */`
    void main() {
      vUv = position.xy; vSeed = 0.0;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`, /* glsl */`
      void main() {
        float k = (length(vUv) - 6.4) / 1.4;                                   // violet inside, red outside
        vec3 col = clamp(abs(fract(vec3(0.80 - k * 0.80) + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
        float a = smoothstep(0.0, 0.25, k) * smoothstep(1.0, 0.75, k) * smoothstep(0.0, 3.0, vUv.y) * 0.15 * (1.0 - uNight);
        gl_FragColor = vec4(mix(col, vec3(1.0), 0.25), a);`));
  bow.position.set(2.5, WORLD.waterLevel - 0.5, 7.5); bow.renderOrder = 4;
  group.add(bow);

  // ---- cliff rocks that frame the water without standing in front of it ----
  const rockMat = addSurface(new THREE.MeshStandardMaterial({ color: 0x8f8a7c }), { layer: 'rock', repeat: 0.16, keep: 0.2, bump: 1.4, moss: 0.8 });
  const rocks = [ // along, height (0 pool .. 1 lip), out, size
    [-10.2, 0.05, 1.5, 4.2], [10.4, 0.05, 1.3, 4.4], [-10.6, 0.36, 0.2, 4.4], [10.8, 0.34, 0.2, 4.6], [-9.4, 0.68, -0.8, 4.0], [9.6, 0.70, -0.9, 4.2],
    [-8.4, 0.98, -2.2, 3.2], [8.6, 0.97, -2.2, 3.4], [-14.5, 0.22, 0.0, 5.2], [14.8, 0.25, -0.2, 5.4], [-14.2, 0.66, -1.6, 5.0], [14.2, 0.64, -1.4, 5.0],
    [0, 0.58, -5.6, 5.2], [-5, 0.60, -5.0, 4.6], [5, 0.60, -5.0, 4.6], [-4.6, 0.20, -3.6, 4.6], [4.6, 0.20, -3.6, 4.6], [0, 0.14, -3.6, 4.6],
    [-8.6, -0.02, 6.6, 1.7], [9.0, -0.02, 6.2, 1.9], [-3.6, 0.45, 2.0, 1.25], [-2.3, 0.445, 2.3, 0.6],
  ];
  rocks.forEach(([a, h, out, size], i) => {
    const m = new THREE.Mesh(lumpy(size, size > 3 ? 4 : 3, i * 5 + 2, 0.3), rockMat);
    m.scale.y = 1.2;
    m.position.set(a, bottom + h * H, out);
    m.rotation.set(i, i * 1.3, 0);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  });
  group.updateMatrixWorld(true);
  return { mesh: group, waterMesh: back, foot: group.localToWorld(new THREE.Vector3(0, WORLD.waterLevel, 4.2)), side: side.clone() };
}
