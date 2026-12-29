import * as THREE from 'three';
import { rng } from '../util.js';
import { WORLD } from '../config.js';
import { LAYER, MEAN, surfaceMaps } from './textures.js';

// Surface detail shared by every standard material in the grove.
// The shapes have no useful UVs, so photo textures are projected from three sides in object
// space: they stick to moving parts and never stretch.
//   photo     -> colour, normal, roughness noise     -> hides the tiling
//   moss      -> grows on faces that look up
//   sss       -> leaves glow against sun   rim       -> fresnel edge light
//   ground    -> paving, wet banks and water caustics (terrain only)

const SIZE = 256;

// Tileable noise packed as: RG = slope, B = height, A = distance to the nearest crack.
function detailTexture() {
  const N = SIZE, h = new Float32Array(N * N), cell = new Float32Array(N * N);
  const r = rng(4242);
  let amp = 0.5, total = 0;
  for (let period = 4; period <= 128; period *= 2) {
    const g = Float32Array.from({ length: period * period }, () => r());
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * period, fy = (y / N) * period;
      const xi = Math.floor(fx), yi = Math.floor(fy);
      let u = fx - xi, v = fy - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const x1 = (xi + 1) % period, y1 = (yi + 1) % period;
      const a = g[yi * period + xi], b = g[yi * period + x1], c = g[y1 * period + xi], d = g[y1 * period + x1];
      h[y * N + x] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
    }
    total += amp; amp *= 0.6;
  }
  const C = 6, px = [], py = [];
  for (let i = 0; i < C * C; i++) { px.push((i % C) + 0.15 + r() * 0.7); py.push(Math.floor(i / C) + 0.15 + r() * 0.7); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = (x / N) * C, fy = (y / N) * C, xi = Math.floor(fx), yi = Math.floor(fy);
    let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j, k = ((cy + C) % C) * C + ((cx + C) % C);
      const d = Math.hypot(px[k] + Math.floor(cx / C) * C - fx, py[k] + Math.floor(cy / C) * C - fy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    cell[y * N + x] = Math.min(1, (d2 - d1) * 2.2);
  }
  const data = new Uint8Array(N * N * 4);
  const enc = v => Math.max(0, Math.min(255, Math.round(v * 127 + 128)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, xm = (x + N - 1) % N, xp = (x + 1) % N, ym = (y + N - 1) % N, yp = (y + 1) % N;
    data[i * 4] = enc(((h[y * N + xp] - h[y * N + xm]) / total) * 7);
    data[i * 4 + 1] = enc(((h[yp * N + x] - h[ym * N + x]) / total) * 7);
    data[i * 4 + 2] = Math.max(0, Math.min(255, ((h[i] / total - 0.5) * 1.7 + 0.5) * 255));
    data[i * 4 + 3] = cell[i] * 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export const surfaceUniforms = {
  uDetail: { value: detailTexture() },
  uGTime: { value: 0 },
  uRimColor: { value: new THREE.Color(0xffe2b0) },
  uCaustic: { value: 1 },
};

// Several patches can sit on one material (detail + wind), so they are kept in a list.
export function patchMaterial(material, key, fn) {
  const list = (material.userData.patches ||= []);
  if (list.some(p => p.key === key)) return;
  list.push({ key, fn });
  material.onBeforeCompile = shader => { for (const p of list) p.fn(shader); };
  material.customProgramCacheKey = () => list.map(p => p.key).join('|');
  material.needsUpdate = true;
}

export const windUniform = { value: 0 };

export function addWind(material, strength = 0.012) {
  patchMaterial(material, 'wind' + strength, shader => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float wPhase = 0.0;
      #ifdef USE_INSTANCING
        wPhase = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
      #endif
      float wAmt = max(position.y - 0.5, 0.0) * ${strength.toFixed(4)};
      #ifdef G_CARD
        // leaves also flutter on their own
        wAmt += 0.018 * sin(uWindTime * 3.1 + position.x * 2.3 + position.z * 1.9 + wPhase * 7.0);
      #endif
      transformed.x += sin(uWindTime * 1.3 + wPhase) * wAmt;
      transformed.z += cos(uWindTime * 1.05 + wPhase * 1.3) * wAmt * 0.6;`);
  });
}

let rich = true; // phones use one noise layer instead of two
export function setSurfaceQuality(quality) { rich = quality >= 0.9; }

const VERT_PARS = /* glsl */`
  varying vec4 vGP; varying vec3 vGX; varying vec3 vGY; varying vec3 vGZ; varying float vGSeed;
  #ifdef G_GROUND
    attribute float aPave; varying float vPave;
  #endif
`;
const VERT = /* glsl */`#include <begin_vertex>
  {
    mat4 gm = modelMatrix; vec3 gOff = vec3(0.0); vGSeed = 0.5;
    #ifdef USE_INSTANCING
      gm = modelMatrix * instanceMatrix;
      gOff = instanceMatrix[3].xyz * 0.37;
      vGSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    #endif
    vec3 gs = vec3(length(gm[0].xyz), length(gm[1].xyz), length(gm[2].xyz));
    vGP = vec4(position * gs + gOff, position.y * gs.y);
    vGX = (viewMatrix * vec4(gm[0].xyz / gs.x, 0.0)).xyz;
    vGY = (viewMatrix * vec4(gm[1].xyz / gs.y, 0.0)).xyz;
    vGZ = (viewMatrix * vec4(gm[2].xyz / gs.z, 0.0)).xyz;
    #ifdef G_GROUND
      vPave = aPave;
    #endif
  }`;

const FRAG_PARS = /* glsl */`
  precision highp sampler2DArray;
  uniform sampler2D uDetail; uniform float uGTime; uniform float uCaustic; uniform vec3 uRimColor;
  uniform vec4 uSurfA; // noise scale, normal strength, colour variation, roughness offset
  uniform vec3 uSssTint;
  uniform vec4 uSurfB; // moss, sss, rim, how far the photo is tinted by the material colour
  varying vec4 vGP; varying vec3 vGX; varying vec3 vGY; varying vec3 vGZ; varying float vGSeed;
  #ifdef G_DETAIL
    uniform sampler2DArray uAlbedo; uniform sampler2DArray uNormals; uniform float uRepeat; uniform float uLayer; uniform vec3 uMean;
    // One photo projected on one plane. The gradients are passed in, so it is safe inside a branch.
    void gPlane(float layer, vec2 uv, vec2 dx, vec2 dy, float w, inout vec3 col, inout vec2 slope, inout float rgh) {
      col += w * textureGrad(uAlbedo, vec3(uv, layer), dx, dy).rgb;
      slope = vec2(0.0);
      if (vViewPosition.z > 70.0) { rgh += w * 0.85; return; }   // too far away to see the relief
      vec3 n = textureGrad(uNormals, vec3(uv, layer), dx, dy).xyz;
      slope = w * vec2(1.0 - n.x * 2.0, n.y * 2.0 - 1.0);
      rgh += w * n.z;
    }
    // Photo projected from three sides. Sides that would hardly show are skipped.
    void gTri(float layer, vec3 p, vec3 dx, vec3 dy, vec3 w, inout vec3 col, inout vec3 g, inout float rgh) {
      vec2 s;
      if (w.x > 0.03) { gPlane(layer, p.zy, dx.zy, dy.zy, w.x, col, s, rgh); g += vec3(0.0, s.y, s.x); }
      if (w.y > 0.03) { gPlane(layer, p.xz, dx.xz, dy.xz, w.y, col, s, rgh); g += vec3(s.x, 0.0, s.y); }
      if (w.z > 0.03) { gPlane(layer, p.xy, dx.xy, dy.xy, w.z, col, s, rgh); g += vec3(s.x, s.y, 0.0); }
    }
  #endif
  #ifdef G_GROUND
    varying float vPave;
    float gCaustics(vec2 p, float t) {
      const float TAU = 6.2831853;
      p = mod(p * TAU * 0.16, TAU) - 250.0;
      vec2 i = p; float c = 1.0;
      for (int n = 0; n < G_CAUSTIC_STEPS; n++) {
        float tt = t * (1.0 - 3.5 / float(n + 1));
        i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
        c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005)));
      }
      c = 1.17 - pow(c / float(G_CAUSTIC_STEPS), 1.4);
      return min(pow(abs(c), 8.0), 1.6);
    }
  #endif
`;

const FRAG = /* glsl */`#include <normal_fragment_maps>
  vec3 gUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  float gUpness = dot(normal, gUp);
  #ifdef G_DETAIL
  {
    vec3 on = vec3(dot(normal, vGX), dot(normal, vGY), dot(normal, vGZ));
    vec3 w = pow(abs(on), vec3(8.0)); w /= (w.x + w.y + w.z + 1e-5);
    vec3 pdx = dFdx(vGP.xyz), pdy = dFdy(vGP.xyz);
    vec3 g = vec3(0.0), tex = vec3(0.0); float rgh = 0.0;
    // slow noise that breaks up repetition; read from the side that faces us most
    #ifdef G_GROUND
      float height = texture2D(uDetail, vGP.xz * uSurfA.x).z;
    #else
    vec2 nuv = (w.y > 0.5 ? vGP.xz : (w.x > w.z ? vGP.zy : vGP.xy)) * uSurfA.x;
    vec2 ndx = (w.y > 0.5 ? pdx.xz : (w.x > w.z ? pdx.zy : pdx.xy)) * uSurfA.x, ndy = (w.y > 0.5 ? pdy.xz : (w.x > w.z ? pdy.zy : pdy.xy)) * uSurfA.x;
    float height = textureGrad(uDetail, nuv, ndx, ndy).z;
    #endif

    #ifdef G_GROUND
      float slope = smoothstep(0.86, 0.70, gUpness + (height - 0.5) * 0.12);
      float shore = smoothstep(0.75, 0.15, vGP.w - G_WATER + (height - 0.5) * 0.9);
      float pave = smoothstep(0.30, 0.62, vPave + (height - 0.5) * 0.5) * (1.0 - shore);
      float wr = slope, wb = (1.0 - wr) * shore, wp = (1.0 - wr - wb) * pave, wg = max(1.0 - wr - wb - wp, 0.0);
      vec2 s, sl = vec2(0.0); vec3 c = vec3(0.0), tint = vColor.rgb;
      {
        // grass covers most of the screen, so it is always read (faster than branching).
        // two sizes of the same photo hide the tiling
        vec2 u = vGP.xz * 0.23;
        vec3 near = texture(uAlbedo, vec3(u, L_GROUND)).rgb, big = texture(uAlbedo, vec3(vGP.zx * 0.061 + 0.4, L_GROUND)).rgb;
        vec3 n = texture(uNormals, vec3(u, L_GROUND)).xyz;
        sl += wg * vec2(1.0 - n.x * 2.0, n.y * 2.0 - 1.0); rgh += wg * n.z;
        tex += wg * near * mix(vec3(1.0), big / MEAN_GROUND, 0.45) / MEAN_GROUND * mix(MEAN_GROUND * 1.25, tint * vec3(0.62, 0.64, 0.52), 0.66);
      }
      if (wp > 0.02) { c = vec3(0.0); gPlane(L_PAVING, vGP.xz * 0.17, pdx.xz * 0.17, pdy.xz * 0.17, wp, c, s, rgh); sl += s * 1.2; tex += c * vec3(1.55, 1.62, 1.6); }
      if (wb > 0.02) { c = vec3(0.0); gPlane(L_PEBBLES, vGP.xz * 0.30, pdx.xz * 0.30, pdy.xz * 0.30, wb, c, s, rgh); sl += s; tex += c * 1.05; }
      g = vec3(sl.x, 0.0, sl.y);
      if (wr > 0.02) { c = vec3(0.0); vec3 gr = vec3(0.0); gTri(L_ROCK, vGP.xyz * 0.13, pdx * 0.13, pdy * 0.13, w, c, gr, rgh); tex += c * wr * 1.15; g = mix(g, gr, wr); rgh = mix(rgh, 0.85, wr); }
      diffuseColor.rgb = tex;
    #else
      gTri(uLayer, vGP.xyz * uRepeat, pdx * uRepeat, pdy * uRepeat, w, tex, g, rgh);
      diffuseColor.rgb = tex / uMean * mix(uMean * 1.8, diffuseColor.rgb, uSurfB.w);
    #endif
    diffuseColor.rgb *= 1.0 + (height - 0.5) * 2.0 * uSurfA.z + (vGSeed - 0.5) * 0.25;
    roughnessFactor = clamp(rgh + uSurfA.w, 0.12, 1.0);

    #ifdef G_GROUND
      // the bank is dark and glossy where the river has soaked it
      float wet = 1.0 - smoothstep(0.02, 0.55, vGP.w - G_WATER + (height - 0.5) * 0.5);
      diffuseColor.rgb *= 1.0 - wet * 0.45;
      roughnessFactor = mix(roughnessFactor, 0.22, wet * 0.8);
      float under = G_WATER - vGP.w;
      if (under > 0.0) {
        float cs = gCaustics(vGP.xz + vec2(0.0, -uGTime * 0.35), uGTime * 0.7 + 23.0);
        diffuseColor.rgb *= 1.0 + cs * uCaustic * smoothstep(0.0, 0.25, under) * exp(-under * 0.5) * 4.0;
      }
    #endif
    // moss settles on faces that look at the sky, broken up by the same noise
    if (uSurfB.x > 0.0) {
      float moss = uSurfB.x * smoothstep(0.40, 0.62, height * 0.55 + clamp(gUpness, 0.0, 1.0) * 0.34 + (dot(tex, vec3(0.33)) < 0.06 ? 0.08 : 0.0));
      vec3 mc = vec3(0.0); vec2 ms; float mr = 0.0;
      if (moss > 0.03) {
        gPlane(L_GROUND, vGP.xz * 0.6, pdx.xz * 0.6, pdy.xz * 0.6, 1.0, mc, ms, mr);
        diffuseColor.rgb = mix(diffuseColor.rgb, mc / MEAN_GROUND * vec3(0.060, 0.095, 0.022), moss * 0.9);
        g = mix(g, vec3(ms.x, 0.0, ms.y) * 1.3, moss * 0.7);
        roughnessFactor = mix(roughnessFactor, 1.0, moss);
      }
    }
    g -= on * dot(g, on);
    float fade = smoothstep(68.0, 25.0, vViewPosition.z);
    normal = normalize(normal - uSurfA.y * fade * (vGX * g.x + vGY * g.y + vGZ * g.z));
  }
  #endif
  #ifdef G_CARD
    // every plant is a slightly different green, a few turn yellow
    diffuseColor.rgb *= mix(vec3(1.05, 1.18, 1.10), vec3(1.55, 1.36, 1.05), vGSeed);
  #elif defined(USE_INSTANCING) || defined(G_FOOT)
    // contact darkening near the ground, so nothing looks like it floats
    diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(-0.1, 1.2, vGP.w));
  #endif
  {
    float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
    totalEmissiveRadiance += uRimColor * (diffuseColor.rgb * 0.75 + 0.02) * fr * uSurfB.z * (0.55 + 0.45 * gUpness);
  }
`;

const SSS = /* glsl */`#include <lights_fragment_end>
  #if defined(G_SSS) && NUM_DIR_LIGHTS > 0
  {
    // light that enters the far side of a thin leaf and leaves towards the eye
    vec3 sL = directionalLights[0].direction;
    float through = pow(clamp(dot(normalize(vViewPosition), -normalize(sL + normal * 0.45)), 0.0, 1.0), 3.0);
    float wrap = clamp((dot(normal, sL) + 0.6) / 1.6, 0.0, 1.0) - clamp(dot(normal, sL), 0.0, 1.0);
    vec3 warm = diffuseColor.rgb * uSssTint;
    reflectedLight.directDiffuse += directionalLights[0].color * warm * (through * 0.55 + wrap * 0.12) * uSurfB.y;
  }
  #endif`;

const vec = a => `vec3(${a.map(v => v.toFixed(4)).join(',')})`;

// layer: which photo to use (see textures.js), repeat: copies per unit, keep: how far the material colour tints it
export function addSurface(material, {
  layer, repeat = 0.3, keep = 0.4, scale = 0.09, bump = 1, tint = 0.18, rough = 0, moss = 0, sss = 0, rim = 0.2,
  sssTint = [1.25, 1.35, 0.45], ground = false, foot = false, card = false,
} = {}) {
  const defs = [];
  const photo = ground || layer !== undefined;
  if (photo) defs.push('#define G_DETAIL', `#define L_ROCK ${LAYER.rock}.0`, `#define L_GROUND ${LAYER.ground}.0`, `#define L_PAVING ${LAYER.paving}.0`, `#define L_PEBBLES ${LAYER.pebbles}.0`, `#define MEAN_GROUND ${vec(MEAN[LAYER.ground])}`);
  if (ground) defs.push('#define G_GROUND', `#define G_WATER ${WORLD.waterLevel.toFixed(3)}`, `#define G_CAUSTIC_STEPS ${rich ? 4 : 3}`);
  if (sss) defs.push('#define G_SSS');
  if (foot) defs.push('#define G_FOOT');
  if (card) defs.push('#define G_CARD');
  const head = defs.join('\n') + '\n';
  const own = {
    uSurfA: { value: new THREE.Vector4(scale, bump, tint, rough) },
    uSurfB: { value: new THREE.Vector4(moss, sss, rim, keep) },
    uRepeat: { value: repeat }, uSssTint: { value: new THREE.Vector3(...sssTint) },
    uLayer: { value: layer === undefined ? 0 : LAYER[layer] }, uMean: { value: new THREE.Vector3(...MEAN[layer === undefined ? 0 : LAYER[layer]]) },
  };
  patchMaterial(material, 'surface:' + defs.join(','), shader => {
    Object.assign(shader.uniforms, surfaceUniforms, surfaceMaps, own);
    shader.vertexShader = head + VERT_PARS + shader.vertexShader.replace('#include <begin_vertex>', VERT);
    let f = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <normal_fragment_maps>', FRAG)
      .replace('#include <lights_fragment_end>', SSS);
    if (ground) f = f.replace('#include <color_fragment>', '');
    if (card) {
      f = f
        // cards use the crown normal on both sides, and keep their density when they get small
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
        .replace('#include <alphatest_fragment>', `{
          vec2 px = vMapUv * vec2(2048.0, 1024.0); vec2 dx = dFdx(px), dy = dFdy(px);
          // a flat card seen from its edge would smear, so it fades out instead
          vec3 face = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
          diffuseColor.a *= smoothstep(0.06, 0.30, abs(dot(face, normalize(vViewPosition))));
          diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.28;
        }
        #include <alphatest_fragment>`);
    }
    shader.fragmentShader = head + f;
  });
  return material;
}

// ---------- soft shadows ----------
// Shadows stay crisp where an object touches the ground and blur as the caster gets further away.
// Must run before any material is compiled.
export function installSoftShadows() {
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  const start = src.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;');
  const end = src.indexOf(') * 0.2;', start);
  if (start < 0 || end < 0) { console.warn('[grove] soft shadows not installed'); return false; }
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, start) + /* glsl */`
    vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
    #ifdef G_CARD
      // leaves are small and busy: three samples are plenty
      shadow = 0.0;
      for ( int i = 0; i < 3; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 3, phi ) * texelSize * 3.0, shadowCoord.z ) );
      shadow /= 3.0;
    #else
      // four wide samples first: when they agree we are fully lit or fully shaded and can stop
      shadow = 0.0;
      for ( int i = 0; i < 4; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 4, phi ) * texelSize * 5.0, shadowCoord.z ) );
      shadow *= 0.25;
      if ( shadow > 0.01 && shadow < 0.99 ) {
        float farCaster = 0.0;
        for ( int i = 0; i < 3; i ++ ) farCaster += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 3, phi ) * texelSize * 5.0, shadowCoord.z - 0.020 ) );
        vec2 radius = shadowRadius * texelSize * mix( 0.8, 4.2, farCaster / 3.0 );
        shadow = 0.0;
        for ( int i = 0; i < 8; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 8, phi ) * radius, shadowCoord.z ) );
        shadow *= 0.125;
      }
    #endif` + src.slice(end + ') * 0.2;'.length);
  return true;
}
