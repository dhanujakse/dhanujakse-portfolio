import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, canvasTexture, rng } from './util.js';
import { addSurface, patchMaterial } from './world/surface.js';
import { peacockMap } from './world/textures.js';

// The guide: a peacock. Faces +Z, feet at y = 0, about 1.8 units tall.
//   body   one smooth skin pulled along a bendable spine, so the neck can curve, stretch and turn
//   wings  rows of real feather cards that slide open and closed
//   train  about 120 long feathers bent on the graphics card: they trail in flight and open into a fan

// rows of small overlapping feathers, as a height map
function plumage() {
  const t = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
    const n = 8, s = w / n;
    for (let row = n * 2 + 1; row >= -1; row--) for (let i = -1; i <= n; i++) {
      const x = (i + (row % 2 ? 0.5 : 0)) * s + s / 2, y = row * s * 0.5;
      const grd = g.createRadialGradient(x, y - s * 0.3, 0, x, y - s * 0.1, s * 0.72);
      grd.addColorStop(0, '#fff'); grd.addColorStop(0.7, '#bbb'); grd.addColorStop(1, '#333');
      g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, s * 0.52, s * 0.72, 0, 0, Math.PI * 2); g.fill();
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 5); t.anisotropy = 4;
  return t;
}

// feathers get their colour from tiny ridges, not pigment: the hue slides as the angle to the eye changes
function iridescent(material) {
  patchMaterial(material, 'irid', shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', /* glsl */`{
      float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      vec3 c = diffuseColor.rgb;
      float blue = clamp((c.b - max(c.r, c.g)) * 4.0, 0.0, 1.0);
      vec3 face = mix(c * vec3(1.5, 1.35, 0.9), vec3(0.004, 0.16, 0.42), blue), edge = mix(c * vec3(0.4, 1.1, 1.5), vec3(0.055, 0.010, 0.30), blue);
      diffuseColor.rgb = mix(edge, mix(c, face, smoothstep(0.62, 0.98, nv)), smoothstep(0.05, 0.55, nv));
      #ifdef USE_BUMPMAP
        diffuseColor.rgb *= mix(0.45, 1.25, texture2D(bumpMap, vBumpMapUv).x);   // dark gaps between the scales
      #endif
    }
    #include <lights_physical_fragment>`);
  });
  return material;
}

// ---------- body ----------
// spine points: z, y, half width, half height. The first six are the body, then neck, then head.
const STAND = [
  [-0.56, 0.86, 0.03, 0.03], [-0.42, 0.85, 0.13, 0.12], [-0.22, 0.82, 0.215, 0.20], [0.02, 0.81, 0.25, 0.245], [0.21, 0.86, 0.225, 0.235], [0.33, 0.98, 0.155, 0.17],
  [0.375, 1.13, 0.102, 0.115], [0.365, 1.28, 0.074, 0.082], [0.375, 1.42, 0.060, 0.066], [0.425, 1.525, 0.058, 0.064],
  [0.50, 1.575, 0.066, 0.072], [0.575, 1.575, 0.052, 0.056], [0.63, 1.560, 0.020, 0.022],
];
const FLY = STAND.map((p, i) => (i < 5 ? p : [[0.38, 0.92, 0.165, 0.17], [0.54, 0.98, 0.112, 0.115], [0.69, 1.03, 0.080, 0.084], [0.83, 1.07, 0.064, 0.068], [0.94, 1.10, 0.060, 0.064],
  [1.03, 1.115, 0.066, 0.070], [1.11, 1.115, 0.052, 0.056], [1.17, 1.105, 0.020, 0.022]][i - 5]));

function createBody(material) {
  const RINGS = 60, SEG = 22, K = STAND.length - 1;
  const n = (RINGS + 1) * (SEG + 1);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), index = [];
  const c = new THREE.Color(), blue = new THREE.Color(0.006, 0.035, 0.42), green = new THREE.Color(0.030, 0.17, 0.045), dark = new THREE.Color(0.012, 0.030, 0.028);
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SEG; j++) {
    const k = i * (SEG + 1) + j, u = (i / RINGS) * K, top = Math.sin((j / SEG) * Math.PI * 2);
    uv[k * 2] = j / SEG; uv[k * 2 + 1] = 1 - i / RINGS;
    // blue neck and breast, scaly green back, dark belly
    c.copy(dark).lerp(green, smoothstep(-0.1, 0.55, top)).lerp(blue, smoothstep(2.9, 4.6, u + (top < 0 ? 0.7 : -0.5) * Math.min(1, Math.abs(top) * 1.5)));
    c.toArray(col, k * 3);
    if (i < RINGS && j < SEG) index.push(k, k + 1, k + SEG + 1, k + 1, k + SEG + 2, k + SEG + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const P = STAND.map(p => p.slice()), out = [0, 0, 0, 0], d = [0, 0, 0, 0];
  function sample(u) { // smooth curve through the spine points, with its slope
    const i = Math.min(Math.floor(u), K - 1), t = u - i;
    const a = P[Math.max(i - 1, 0)], b = P[i], e = P[i + 1], f = P[Math.min(i + 2, K)];
    for (let q = 0; q < 4; q++) {
      const m0 = (e[q] - a[q]) / 2, m1 = (f[q] - b[q]) / 2, x = b[q], y = e[q];
      out[q] = x + t * (m0 + t * (3 * (y - x) - 2 * m0 - m1 + t * (2 * (x - y) + m0 + m1)));
      d[q] = m0 + t * (2 * (3 * (y - x) - 2 * m0 - m1) + t * 3 * (2 * (x - y) + m0 + m1));
    }
  }
  // stretch: 0 standing .. 1 flying. yaw turns the head, sway moves the neck back and forth
  function pose(stretch, yaw, sway, head) {
    for (let i = 0; i <= K; i++) for (let q = 0; q < 4; q++) P[i][q] = lerp(STAND[i][q], FLY[i][q], stretch);
    for (let i = 6; i <= K; i++) P[i][0] += sway * Math.min(1, (i - 5) / 5);
    const pivot = P[6][0];
    for (let i = 0; i <= RINGS; i++) {
      const u = (i / RINGS) * K;
      sample(u);
      const l = Math.hypot(d[0], d[1]) || 1, tz = d[0] / l, ty = d[1] / l, a = yaw * smoothstep(5.5, 9.5, u), ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j <= SEG; j++) {
        const k = (i * (SEG + 1) + j) * 3, h = (j / SEG) * Math.PI * 2, cx = Math.cos(h), sx = Math.sin(h);
        const x = cx * out[2], y = out[1] + tz * sx * out[3], z = out[0] - ty * sx * out[3] - pivot;
        pos[k] = x * ca + z * sa; pos[k + 1] = y; pos[k + 2] = z * ca - x * sa + pivot;
        const slope = (d[2] + d[3]) / 2 / l;
        let nx = cx * out[3], nn = sx * out[2]; const nl = Math.hypot(nx, nn) || 1; nx /= nl; nn /= nl;
        const ny = tz * nn - ty * slope, nz = -ty * nn - tz * slope, len = Math.hypot(nx, ny, nz);
        nor[k] = (nx * ca + nz * sa) / len; nor[k + 1] = ny / len; nor[k + 2] = (nz * ca - nx * sa) / len;
      }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    const hz = P[10][0] - pivot;
    head.position.set(hz * Math.sin(yaw), P[10][1], hz * Math.cos(yaw) + pivot);
    head.rotation.y = yaw;
  }
  return { mesh, pose };
}

// ---------- wings ----------
// a card with a gentle camber; the tip can be rounded so that solid textures look like a feather too
function featherCard(tile, rounded) {
  const g = new THREE.PlaneGeometry(1, 1, 4, 8), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i); const s = p.getY(i) + 0.5;
    if (rounded) x *= Math.sqrt(clamp(1 - Math.pow(Math.max(0, (s - 0.55) / 0.45), 2), 0.0, 1)) * lerp(0.75, 1, Math.min(1, s * 3));
    p.setXYZ(i, x, s, 0.10 * (0.25 - x * x) - 0.05 * s * s);
    uv.setXY(i, (tile + 0.5 + x * (rounded ? 0.42 : 0.98)) / 4, rounded ? s * 0.13 + 0.35 : s * 0.98 + 0.01);
  }
  g.computeVertexNormals();
  return g;
}

function createWings(parent) {
  const rows = [
    // geometry, feathers per wing, from..to along the arm, length, width, height above the row below
    { tile: 2, n: 19, from: 0.10, to: 1.0, len: [0.58, 0.90], wide: 0.17, lift: 0.0, back: 0.06, rounded: false, color: 0xffffff },
    { tile: 3, n: 11, from: 0.04, to: 0.86, len: [0.44, 0.36], wide: 0.19, lift: 0.022, back: 0.02, rounded: true, color: 0xb8ab98 },
    { tile: 3, n: 10, from: 0.0, to: 0.80, len: [0.30, 0.24], wide: 0.17, lift: 0.040, back: -0.03, rounded: true, color: 0xb8ab98 },
    { tile: 3, n: 9, from: -0.02, to: 0.74, len: [0.18, 0.15], wide: 0.15, lift: 0.052, back: -0.07, rounded: true, color: 0xb8ab98 },
  ];
  const mats = {};
  rows.forEach(r => {
    const m = mats[r.color] ||= addSurface(new THREE.MeshStandardMaterial({ map: peacockMap, color: r.color, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.62 }), { sss: 0.6, sssTint: [1.3, 0.9, 0.6], rim: 0.35 });
    r.mesh = new THREE.InstancedMesh(featherCard(r.tile, r.rounded), m, r.n * 2);
    r.mesh.castShadow = r.mesh.receiveShadow = true;
    r.mesh.frustumCulled = false;
    parent.add(r.mesh);
  });
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), roll = new THREE.Quaternion();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), scale = new THREE.Vector3(), axis = new THREE.Vector3(0, 0, 1);
  const face = (q, dir, normal) => { Y.copy(dir).normalize(); X.crossVectors(Y, normal).normalize(); Z.crossVectors(X, Y); q.setFromRotationMatrix(m.makeBasis(X, Y, Z)); };
  const dir = new THREE.Vector3(), up = new THREE.Vector3();

  // lift: shoulder angle, tip: extra bend towards the wing tip, fold: 0 open .. 1 closed, sweep: pulled back
  return function setWings(lift, tip, fold, sweep) {
    for (const r of rows) {
      let k = 0;
      for (const s of [1, -1]) for (let i = 0; i < r.n; i++) {
        const f = i / (r.n - 1), u = lerp(r.from, r.to, f), len = lerp(r.len[0], r.len[1], f);
        // open: feathers fan from straight back at the body to straight out at the tip
        const a = lerp(0.02, 1.25, Math.pow(Math.max(u, 0), 2.0)) - sweep * u;
        const bend = lift + tip * u;
        pa.set(s * u * 1.05, r.lift, 0.10 * Math.sin(u * 2.6) - r.back - sweep * u * 0.6);
        roll.setFromAxisAngle(axis, s * (lift + tip * u * 0.5));
        pa.applyQuaternion(roll);
        face(qa, dir.set(s * Math.sin(a), -0.04, -Math.cos(a)), up.set(0, 1, 0));
        qa.premultiply(roll.setFromAxisAngle(axis, s * bend));
        // closed: everything slides together along the flank, long feathers underneath
        const v = f, low = r.tile === 2;
        pb.set(s * (0.075 + r.lift * 0.7 - v * 0.02 + (low ? 0.012 * v : 0)), lerp(0.10, low ? -0.17 : -0.20, v) - (low ? 0.05 : 0), -0.02 - r.back * 2.2 - (low ? 0.10 : 0.03) - Math.sin(v * Math.PI) * 0.03);
        face(qb, dir.set(s * -0.10, lerp(-0.02, 0.10, v), -1), up.set(s, lerp(0.85, -0.10, v), 0.0));
        qa.slerp(qb, fold); pa.lerp(pb, fold);
        pa.x += s * 0.16; pa.y += 0.90; pa.z += 0.20;
        const l = len * lerp(1, low ? 0.80 : 0.95, fold);
        r.mesh.setMatrixAt(k++, m.compose(pa, qa, scale.set(r.wide * lerp(1, 0.85, fold) * (s), l, l)));
      }
      r.mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

// ---------- train ----------
const TRAIN = /* glsl */`
  attribute vec4 aFeather;   // place in the fan (radians), length, depth, seed
  attribute vec3 aLook;      // picture, how much of it shows, half width
  uniform float uRaise, uDroop, uSpread, uTime, uShake, uWave, uSwing;
  varying vec2 vFU; varying float vAlong; varying float vSeed;
  void feather(out vec3 p, out vec3 n) {
    float s = position.y, seed = aFeather.w;
    float a = aFeather.x * uSpread + uSwing * s * (1.0 - uSpread) + sin(uTime * 1.1 + seed * 6.28) * 0.012 + sin(uTime * 34.0 + seed * 40.0) * uShake;
    float raise = uRaise + (seed - 0.5) * 0.05 + aFeather.z * mix(0.05, 0.07, uSpread);
    // the feather follows an arc, so a drooping or waving train keeps its length
    float k = uDroop + sin(uTime * 3.2 - 1.2 + seed) * uWave + 0.0013;
    float e = raise + k * s;
    float up = (cos(raise) - cos(e)) / k, back = (sin(e) - sin(raise)) / k;
    float ca = cos(a), sa = sin(a), l = aFeather.y;
    vec3 D = vec3(0.0, sin(e), -cos(e));
    n = vec3(0.0, cos(e), sin(e));
    vec3 W = vec3(ca, 0.0, 0.0) - D * sa;
    p = vec3(0.0, 0.88, -0.36) + vec3(sa * s * l, up * l * ca, -back * l * ca);
    p += W * position.x * aLook.z * mix(0.72, 1.0, uSpread) + n * (aFeather.z * 0.05 - position.x * position.x * 0.03);
    n = normalize(n + W * position.x * 0.5);
    vFU = vec2((aLook.x + 0.5 + position.x * 0.49) / 4.0, 0.992 - (1.0 - s) * aLook.y);
    vAlong = s; vSeed = seed;
  }`;
const COVER = /* glsl */`
  vec4 tx = texture2D(uMap, vFU);
  { // thin barbs keep their density when the bird is small on screen
    vec2 px = vFU * 1024.0; vec2 ax = dFdx(px), ay = dFdy(px);
    tx.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(ax, ax), dot(ay, ay)))) * 0.45;
  }`;

function createTrain() {
  const card = new THREE.PlaneGeometry(2, 1, 2, 14); card.translate(0, 0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = card.index; geo.attributes.position = card.attributes.position;
  const F = [], L = [], r = rng(31), FULL = 2.45;
  const row = (count, half, len, depth, tile, wide, shown = len / FULL) => {
    for (let i = 0; i < count; i++) {
      const f = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
      F.push(f * half + (r() - 0.5) * 0.03, len * (1 - 0.10 * f * f) * (0.975 + r() * 0.05), depth + r() * 0.06, r());
      L.push(tile, shown, wide);
    }
  };
  row(13, 1.35, 1.05, -0.9, 2, 0.13, 0.98);     // short brown tail that holds the fan up from behind
  row(26, 1.80, 2.62, -0.5, 1, 0.27);           // fishtail feathers around the edge
  row(23, 1.78, 2.36, -0.3, 0, 0.27);
  row(22, 1.72, 2.02, -0.1, 0, 0.255);
  row(19, 1.68, 1.68, 0.1, 0, 0.235);
  row(16, 1.60, 1.34, 0.3, 0, 0.21);
  row(13, 1.50, 1.02, 0.5, 0, 0.18);
  const bare = F.length / 4;
  row(17, 1.75, 0.74, 0.7, 0, 0.16);            // plain scale feathers over the roots
  row(13, 1.60, 0.50, 0.9, 0, 0.14);
  geo.setAttribute('aFeather', new THREE.InstancedBufferAttribute(new Float32Array(F), 4));
  const look = new Float32Array(L);
  const uniforms = { uMap: { value: peacockMap }, uRaise: { value: 0 }, uDroop: { value: -0.5 }, uSpread: { value: 0.06 }, uTime: { value: 0 }, uShake: { value: 0 }, uWave: { value: 0 }, uSwing: { value: 0 }, uGlow: { value: 0 }, uPlain: { value: 0 } };
  for (let i = bare; i < F.length / 4; i++) look[i * 3] = 4; // tile 4 = eye picture without its eye, see below
  geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 3));

  const bend = (shader, lit) => {
    Object.assign(shader.uniforms, uniforms);
    const vert = TRAIN.replace('vAlong = s;', 'if (aLook.x > 3.5) vFU = vec2((0.5 + position.x * 0.30) / 4.0, 0.36 + s * 0.30); vAlong = s;');
    shader.vertexShader = vert + '\n' + (lit
      ? shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 fP, objectNormal; feather(fP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = fP;')
      : shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed, fN; feather(transformed, fN);'));
    shader.fragmentShader = 'uniform sampler2D uMap; uniform float uGlow; varying vec2 vFU; varying float vAlong; varying float vSeed;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', COVER + '\n diffuseColor *= tx;');
  };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaTest: 0.38, roughness: 0.42, metalness: 0.15 });
  patchMaterial(mat, 'train', shader => {
    bend(shader, true);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', /* glsl */`{
      vec3 V = normalize(vViewPosition);
      float nv = abs(dot(normal, V));
      vec3 c = diffuseColor.rgb;
      float green = clamp((c.g - max(c.r, c.b)) * 6.0, 0.0, 1.0), blue = clamp((c.b - c.r) * 3.0, 0.0, 1.0);
      // green barbs slide between bronze, emerald and teal
      float hue = 0.5 + 0.5 * sin(nv * 5.0 + vAlong * 3.5 + vSeed * 2.5 + V.x * 3.0);
      c = mix(c, c * mix(vec3(2.6, 0.80, 0.45), vec3(0.55, 0.72, 1.5), hue), green * 0.9);
      c = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 0.86);
      diffuseColor.rgb = c * (0.45 + 0.75 * smoothstep(0.0, 0.7, vAlong)) * 1.25;
      totalEmissiveRadiance += c * (0.10 + 0.05 * green) + c * blue * (0.25 + uGlow * 1.6) + c * uGlow * 0.25;
    }
    #include <lights_physical_fragment>`);
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.38, side: THREE.DoubleSide });
  patchMaterial(mesh.customDepthMaterial, 'trainDepth', shader => bend(shader, false));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.name = 'train';
  return { mesh, uniforms };
}

// ---------- head and legs ----------
function createHead(skin, std) {
  const head = new THREE.Group();
  const white = std(0xf4f1e6, 0.6), black = std(0x050505, 0.08), horn = std(0x8d8372, 0.4), stem = std(0xcfd3c0, 0.6);
  const add = (geo, m, p, s = [1, 1, 1], r = [0, 0, 0], to = head) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; to.add(o); return o; };
  const ball = new THREE.SphereGeometry(1, 20, 14), eyes = [];
  for (const s of [-1, 1]) {
    // bare white skin above and below the eye, split by a dark line
    add(ball, white, [s * 0.047, 0.026, 0.022], [0.017, 0.011, 0.045], [0.25, s * 0.30, 0]);
    add(ball, white, [s * 0.047, -0.022, 0.020], [0.018, 0.018, 0.036], [-0.15, s * 0.30, 0]);
    const eye = new THREE.Group(); eye.position.set(s * 0.0545, 0.004, 0.030); head.add(eye);
    add(ball, black, [0, 0, 0], [0.0125, 0.0145, 0.0145], [0, 0, 0], eye);
    add(ball, new THREE.MeshBasicMaterial({ color: 0xffffff }), [s * 0.010, 0.006, 0.005], [0.0032, 0.0032, 0.0032], [0, 0, 0], eye);
    eyes.push(eye);
  }
  // beak: a cone that curves down
  const beak = new THREE.ConeGeometry(0.027, 0.115, 12, 6); beak.rotateX(Math.PI / 2);
  const bp = beak.attributes.position;
  for (let i = 0; i < bp.count; i++) { const z = (bp.getZ(i) + 0.0575) / 0.115; bp.setY(i, bp.getY(i) * 0.95 - z * z * 0.022); }
  beak.computeVertexNormals();
  add(beak, horn, [0, -0.012, 0.150]);
  // crest: thin shafts, each with a small blue-green fan
  const N = 15, shaft = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 4), shafts = new THREE.InstancedMesh(shaft, stem, N), tips = new THREE.InstancedMesh(ball, skin, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const f = (i / (N - 1)) * 2 - 1, len = 0.185 - 0.035 * f * f;
    q.setFromEuler(e.set(-0.35 + f * 0.75, 0, f * 0.10 * (i % 2 ? 1 : -1)));
    v.set(0, len / 2, 0).applyQuaternion(q).add(new THREE.Vector3(0, 0.055, -0.012));
    shafts.setMatrixAt(i, m.compose(v, q, new THREE.Vector3(1, len, 1)));
    v.set(0, len + 0.012, 0).applyQuaternion(q).add(new THREE.Vector3(0, 0.055, -0.012));
    tips.setMatrixAt(i, m.compose(v, q, new THREE.Vector3(0.010, 0.027, 0.017)));
    tips.setColorAt(i, c.setRGB(0.01, 0.10, 0.42));
  }
  shafts.castShadow = tips.castShadow = true;
  head.add(shafts, tips);
  return { head, eyes };
}

function createLegs(parent, std, thighMat) {
  const skin = std(0x7d7263, 0.6), legs = [];
  const add = (to, geo, m, p, r = [0, 0, 0], s = [1, 1, 1]) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); o.castShadow = true; to.add(o); return o; };
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.115, 0.70, 0.03); parent.add(hip);
    add(hip, new THREE.CapsuleGeometry(0.075, 0.13, 6, 14), thighMat, [0, -0.13, 0.0], [0.15, 0, 0], [0.85, 1, 1.1]);
    const knee = new THREE.Group(); knee.position.set(0, -0.27, -0.02); hip.add(knee);
    add(knee, new THREE.CylinderGeometry(0.018, 0.021, 0.40, 8), skin, [0, -0.20, 0.01], [-0.05, 0, 0]);
    for (const [a, l] of [[-0.45, 0.15], [0, 0.18], [0.45, 0.15], [Math.PI, 0.08]]) {
      add(knee, new THREE.CapsuleGeometry(0.0145, l, 3, 6), skin, [Math.sin(a) * l * 0.55, -0.405, 0.02 + Math.cos(a) * l * 0.55], [Math.PI / 2, 0, -a]);
    }
    legs.push({ hip, knee });
  }
  return legs;
}

export function createBird() {
  const root = new THREE.Group();     // positioned by the flight code
  const body = new THREE.Group();     // bobbing / leaning
  root.add(body);

  const std = (color, roughness) => addSurface(new THREE.MeshStandardMaterial({ color, roughness }), { rim: 0.3 });
  const scales = plumage();
  const skin = iridescent(addSurface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.25, bumpMap: scales, bumpScale: 0.7 }), { rim: 0.9 }));
  const smooth = iridescent(addSurface(new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2 }), { rim: 0.6 }));
  const torso = createBody(skin);
  const { head, eyes } = createHead(smooth, std);
  body.add(torso.mesh, head);
  const setWings = createWings(body);
  const legs = createLegs(body, std, std(0x2a221a, 0.9));
  const train = createTrain(), tu = train.uniforms;
  body.add(train.mesh);

  // ---------- animation state ----------
  const st = {
    mode: 'perched',     // perched | flying
    flapPower: 0,        // 0 glide .. 1 hard flapping
    phase: 0, bank: 0, legsOut: 1, blinkT: 2, idleT: 3, hop: 0,
    stretch: 0, fold: 1, yaw: 0, tilt: 0, swing: 0, droop: -0.75,
    open: 0,             // the fan: 0 closed .. 1 fully open
    show: Infinity,      // seconds until the fan opens or closes
    wantOpen: false, glow: 0,
  };
  let was = 'perched', beat = 0;
  const on = { flap() {}, fan() {} };   // the director listens here to play sounds

  // open the fan with a flash of light through the eyes
  function display() { st.wantOpen = true; st.show = 20; st.glow = 1; on.fan(true); }

  function update(dt, t, ctx = {}) {
    const flying = st.mode === 'flying';
    const p = ctx.progress ?? 0;     // 0..1 through the flight
    const landing = flying ? clamp((p - 0.82) / 0.18, 0, 1) : 0;
    if (was !== st.mode) { was = st.mode; if (!flying) display(); }

    let lift, tip, sweep = 0, wantFold = 0;
    if (flying) {
      // takeoff and landing: strong flaps. Cruise: flap bursts then a long glide.
      const takeoff = 1 - clamp(p / 0.22, 0, 1);
      const burst = Math.pow(Math.max(0, Math.sin(t * 1.5)), 4) * 0.85;
      st.flapPower = damp(st.flapPower, Math.max(takeoff, landing * 0.9, burst, ctx.climb > 0.15 ? 0.7 : 0), 6, dt);
      st.phase += dt * lerp(2.6, 4.4, st.flapPower) * Math.PI * 2 * (0.25 + 0.75 * st.flapPower);
      const beats = Math.floor(st.phase / (Math.PI * 2) + 0.25);   // counts the downstrokes
      if (beats !== beat) { beat = beats; if (st.flapPower > 0.25) on.flap(st.flapPower); }
      const glide = 0.14 + landing * 0.45;
      lift = lerp(glide, Math.sin(st.phase) * 0.85 + 0.18, st.flapPower);
      tip = lerp(0.18, Math.sin(st.phase - 0.9) * 0.55, st.flapPower);   // the tips follow a moment later
      sweep = landing * 0.25 + Math.max(0, -Math.cos(st.phase)) * 0.12 * st.flapPower;
      st.legsOut = damp(st.legsOut, landing > 0.3 || takeoff > 0.6 ? 1 : 0, 7, dt);
    } else {
      st.flapPower = damp(st.flapPower, 0, 4, dt);
      // a small wing ruffle now and then
      st.idleT -= dt;
      if (st.idleT < 0) { st.idleT = 5 + Math.random() * 6; st.ruffleT = 0.7; }
      let ruffle = 0;
      if (st.ruffleT > 0) { st.ruffleT -= dt; ruffle = Math.abs(Math.sin((0.7 - st.ruffleT) * 16)) * 0.12 * (st.ruffleT / 0.7); }
      lift = 0.2; tip = 0; wantFold = 1 - ruffle;
      st.legsOut = damp(st.legsOut, 1, 8, dt);
      // the fan stays open most of the time and closes for a short rest
      st.show -= dt;
      if (st.show < 0) { st.wantOpen = !st.wantOpen; st.show = st.wantOpen ? 20 : 6; on.fan(st.wantOpen); }
    }
    st.fold = damp(st.fold, wantFold, flying ? 12 : 7, dt);
    setWings(lift, tip, smoothstep(0, 1, st.fold), sweep);

    // the train: first it rises, then it spreads
    const wantOpen = !flying && st.wantOpen ? 1 : 0;
    st.open = clamp(st.open + (wantOpen ? dt / 1.5 : -dt / (flying ? 0.55 : 1.6)), 0, 1);
    const rise = smoothstep(0, 0.62, st.open), spread = smoothstep(0.25, 1, st.open), full = smoothstep(0.9, 1, st.open);
    st.glow = damp(st.glow, 0, 0.9, dt);
    st.swing = damp(st.swing, flying ? st.bank * 0.35 : 0, 2.5, dt);
    st.droop = damp(st.droop, flying ? -0.12 - clamp(ctx.climb ?? 0, -0.6, 0.6) * 0.5 - landing * 0.5 : -0.80, 3, dt);
    tu.uTime.value = t;
    tu.uRaise.value = lerp(flying ? 0.02 : -0.12, 1.50, rise);
    tu.uDroop.value = lerp(st.droop, 0.16, rise);
    tu.uSpread.value = lerp(flying ? 0.085 : 0.065, 1, spread) + Math.sin(spread * Math.PI) * 0.03;
    tu.uShake.value = full * 0.0045 * smoothstep(0.35, 1, Math.sin(t * 0.55 + 1.2));   // peacocks rattle their feathers
    tu.uWave.value = flying ? 0.13 : 0.02;
    tu.uSwing.value = st.swing;
    tu.uGlow.value = st.glow * spread;

    // body pose
    const breathe = flying ? 0 : Math.sin(t * 2.0) * 0.006;
    body.position.y = breathe + st.hop + (flying ? -Math.sin(st.phase) * 0.07 * st.flapPower - 0.5 * (1 - st.legsOut) : 0);
    body.rotation.x = damp(body.rotation.x, flying ? lerp(0.04, -0.45, landing) - st.flapPower * 0.06 : -0.06 * spread, 6, dt);
    body.rotation.z = flying ? st.bank : damp(body.rotation.z, 0, 6, dt);
    legs.forEach(l => { l.hip.rotation.x = lerp(1.15, 0, st.legsOut); l.knee.rotation.x = lerp(0.35, 0, st.legsOut); });

    // the head looks around when perched
    if (!flying) {
      st.lookT = (st.lookT ?? 1) - dt;
      if (st.lookT < 0) { st.lookT = 1.6 + Math.random() * 2.6; st.lookTarget = (Math.random() - 0.5) * 1.5; st.tiltTarget = (Math.random() - 0.5) * 0.3; }
    }
    st.yaw = damp(st.yaw, flying ? 0 : st.lookTarget ?? 0, 6, dt);
    st.tilt = damp(st.tilt, flying ? -st.bank * 0.5 : st.tiltTarget ?? 0, 5, dt);
    st.stretch = damp(st.stretch, flying ? 1 - landing * 0.6 : 0, 4, dt);
    torso.pose(st.stretch, st.yaw, flying ? 0 : Math.sin(t * 1.3) * 0.012, head);
    head.rotation.z = st.tilt;

    // blink
    st.blinkT -= dt;
    if (st.blinkT < 0) st.blinkT = 2 + Math.random() * 3.5;
    eyes.forEach(e => { e.scale.y = st.blinkT < 0.12 ? 0.12 : 1; });
  }
  update(0.001, 0);

  return {
    object: root,
    state: st,
    update, display, on,
    // a small hop when landing
    hop(height = 0.25) {
      const start = performance.now();
      const step = () => {
        const u = (performance.now() - start) / 350;
        st.hop = u >= 1 ? 0 : Math.sin(u * Math.PI) * height;
        if (u < 1) requestAnimationFrame(step);
      };
      step();
    },
  };
}
