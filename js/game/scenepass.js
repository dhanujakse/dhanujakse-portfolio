import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { surfaceUniforms } from './world/surface.js';
import { WORLD } from './config.js';

// Draws the solid scene first. Water, glow, mist and sparks (layer 1) come second in their own
// target, so the water can look through itself at the finished picture and bend it.
// Then it works out two things from its depth at half size:
//   ambient occlusion: creases and contact points get darker
//   volumetric fog: a ray is marched through low mist, testing the sun's shadow map at each
//   step, so real shafts of light appear between the trees
// The result is blended back in linear HDR, before bloom and ACES tone mapping.

const vert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const NOISE = /* glsl */`float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

export class ScenePass extends Pass {
  constructor(scene, camera, env, water, { samples = 2 } = {}) {
    super();
    this.scene = scene; this.camera = camera; this.env = env;
    this.effects = true;
    this.airScale = 2;
    this.water = water.material.uniforms;
    this.night = 0;
    // small HDR format: half the memory traffic of half floats, and no alpha is needed here
    const hdr = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat };
    this.main = new THREE.WebGLRenderTarget(16, 16, { ...hdr, samples });
    this.main.depthTexture = new THREE.DepthTexture(16, 16, THREE.UnsignedIntType);
    this.air = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false });

    this.full = new THREE.WebGLRenderTarget(16, 16, hdr);
    this.copyMat = new THREE.ShaderMaterial({
      vertexShader: vert, depthFunc: THREE.AlwaysDepth,
      uniforms: { tColor: { value: this.main.texture }, tDepth: { value: this.main.depthTexture } },
      fragmentShader: /* glsl */`uniform sampler2D tColor; uniform sampler2D tDepth; varying vec2 vUv;
        void main() { gl_FragColor = texture2D(tColor, vUv); gl_FragDepth = texture2D(tDepth, vUv).x; }`,
    });

    this.airMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: vert,
      uniforms: {
        tDepth: { value: this.main.depthTexture }, tNoise: surfaceUniforms.uDetail,
        tShadow: { value: null }, uShadowOn: { value: 0 }, uShadowMatrix: { value: new THREE.Matrix4() },
        uProjInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uViewInv: { value: new THREE.Matrix4() },
        uSunDir: { value: env.sunDir }, uTime: surfaceUniforms.uGTime,
        uTexel: { value: new THREE.Vector2() }, uDensity: { value: 0.03 },
      },
      fragmentShader: /* glsl */`
        uniform sampler2D tDepth; uniform sampler2D tNoise; uniform sampler2DShadow tShadow;
        uniform float uShadowOn; uniform mat4 uShadowMatrix; uniform mat4 uProjInv; uniform mat4 uProj; uniform mat4 uViewInv;
        uniform vec3 uSunDir; uniform float uTime; uniform vec2 uTexel; uniform float uDensity;
        varying vec2 vUv;
        ${NOISE}
        vec3 viewPos(vec2 uv) {
          vec4 p = uProjInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0);
          return p.xyz / p.w;
        }
        float occlusion(vec3 P, float jitter) {
          vec3 r = viewPos(vUv + vec2(uTexel.x, 0.0)) - P, l = P - viewPos(vUv - vec2(uTexel.x, 0.0));
          vec3 u = viewPos(vUv + vec2(0.0, uTexel.y)) - P, d = P - viewPos(vUv - vec2(0.0, uTexel.y));
          vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
          const float R = 1.3;
          vec2 reach = min(vec2(uProj[0][0], uProj[1][1]) * 0.5 * R / -P.z, vec2(0.12));
          float sum = 0.0;
          for (int i = 0; i < 10; i++) {
            float k = (float(i) + 0.5) / 10.0, a = float(i) * 2.399963 + jitter * 6.2831853;
            vec3 v = viewPos(vUv + vec2(cos(a), sin(a)) * k * reach) - P;
            float vv = dot(v, v), f = max(1.0 - vv / (R * R), 0.0);
            sum += f * max(dot(v, N) - 0.03 - 0.0015 * -P.z, 0.0) / (sqrt(vv) + 0.05);
          }
          return clamp(1.0 - sum / 10.0 * 2.6, 0.0, 1.0);
        }
        void main() {
          float raw = texture2D(tDepth, vUv).x;
          vec3 P = viewPos(vUv);
          float jitter = ign(gl_FragCoord.xy);
          float dist = min(length(P), 110.0);
          float ao = raw < 0.99999 && -P.z < 90.0 ? mix(1.0, occlusion(P, jitter), exp(P.z * 0.018)) : 1.0;

          vec3 eye = uViewInv[3].xyz, ray = normalize((uViewInv * vec4(P, 0.0)).xyz);
          const int STEPS = 14;
          float T = 1.0, lit = 0.0, prev = 0.0;
          for (int i = 0; i < STEPS; i++) {
            float k = (float(i) + jitter) / float(STEPS), t = dist * k * (0.35 + 0.65 * k);
            float dt = t - prev; prev = t;
            vec3 p = eye + ray * t;
            float h = p.y - ${WORLD.waterLevel.toFixed(2)};
            float n = texture2D(tNoise, p.xz * 0.012 + vec2(uTime * 0.006, uTime * 0.003) + p.y * 0.01).z;
            float dens = uDensity * exp(-max(h, 0.0) * 0.13) * smoothstep(0.25, 0.75, n) * 1.6 + uDensity * 0.10 * exp(-max(h, 0.0) * 0.04);
            float sun = 0.55;
            if (uShadowOn > 0.5) {
              vec4 s = uShadowMatrix * vec4(p, 1.0);
              vec2 e = abs(s.xy - 0.5);
              float inside = smoothstep(0.5, 0.42, max(e.x, e.y));
              if (inside > 0.0 && s.z < 1.0) sun = mix(sun, texture(tShadow, vec3(s.xy, s.z - 0.0005)), inside);
            }
            dens *= smoothstep(4.0, 26.0, t);   // keep the bird and the ruin in front of us clear
            float a = 1.0 - exp(-dens * dt);
            lit += T * a * sun;
            T *= 1.0 - a;
          }
          gl_FragColor = vec4(lit, T, ao, -P.z);
        }`,
    });

    this.mixMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: vert,
      uniforms: {
        tColor: { value: this.full.texture }, tDepth: { value: this.main.depthTexture }, tAir: { value: this.air.texture },
        uAirTexel: { value: new THREE.Vector2() }, uProjInv: { value: new THREE.Matrix4() }, uViewInv: { value: new THREE.Matrix4() },
        uSunDir: { value: env.sunDir }, uSunColor: { value: new THREE.Color() }, uFogColor: { value: new THREE.Color() },
        uEffects: { value: 1 }, uAO: { value: 1 }, uNight: { value: 0 },
      },
      fragmentShader: /* glsl */`
        uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tAir; uniform vec2 uAirTexel;
        uniform mat4 uProjInv; uniform mat4 uViewInv; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uFogColor;
        uniform float uEffects; uniform float uAO; uniform float uNight;
        varying vec2 vUv;
        ${NOISE}
        void main() {
          vec3 col = texture2D(tColor, vUv).rgb;
          if (uEffects > 0.5) {
            vec4 v = uProjInv * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0);
            vec3 P = v.xyz / v.w;
            // blur the half-size result, but never across a depth edge
            vec3 air = vec3(0.0); float sum = 0.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec4 s = texture2D(tAir, vUv + vec2(float(x), float(y)) * uAirTexel * 1.15);
              float w = 1.0 / (0.02 + abs(s.a + P.z) / max(-P.z * 0.04, 0.05));
              air += s.rgb * w; sum += w;
            }
            air /= sum;
            float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
            float ao = mix(1.0, air.b, uAO * (1.0 - smoothstep(0.9, 2.0, lum)));   // glowing things are not occluded
            col *= mix(vec3(0.10, 0.09, 0.13), vec3(1.0), ao);
            vec3 ray = normalize((uViewInv * vec4(P, 0.0)).xyz);
            float mu = max(dot(ray, uSunDir), 0.0);
            float phase = 0.30 + 0.40 * mu + 1.6 * pow(mu, 6.0);
            col = col * air.g + uSunColor * air.r * phase + uFogColor * (1.0 - air.g) * 0.62;
          }
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = max(mix(vec3(l), col, 1.08), 0.0);
          vec2 c = vUv - 0.5;
          col *= 1.0 - dot(c, c) * 0.42;
          col += (ign(gl_FragCoord.xy) - 0.5) / 255.0 * (0.2 + sqrt(l));   // hides banding in the fog
          gl_FragColor = vec4(max(col, 0.0), 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(this.airMat);
  }

  setAirScale(k) { this.airScale = k; this.setSize(this.main.width, this.main.height); }

  setSize(w, h) {
    this.main.setSize(w, h);
    this.full.setSize(w, h);
    this.water.uScreen.value.set(w, h);
    const aw = Math.max(1, Math.round(w / this.airScale)), ah = Math.max(1, Math.round(h / this.airScale));
    this.air.setSize(aw, ah);
    this.airMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.mixMat.uniforms.uAirTexel.value.set(1 / aw, 1 / ah);
  }

  render(renderer, writeBuffer) {
    const { camera, env } = this, a = this.airMat.uniforms, m = this.mixMat.uniforms;
    renderer.setRenderTarget(this.main);
    renderer.clear();
    camera.layers.set(0);
    renderer.render(this.scene, camera);

    const w = this.water;
    w.uRefract.value = 1; w.tScene.value = this.main.texture; w.tSceneDepth.value = this.main.depthTexture;
    w.uProjInv.value.copy(camera.projectionMatrixInverse);
    renderer.setRenderTarget(this.full);
    renderer.clear();
    this.quad.material = this.copyMat;
    this.quad.render(renderer);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    camera.layers.set(1);
    renderer.render(this.scene, camera);
    renderer.autoClear = auto;
    camera.layers.enable(0);

    m.uEffects.value = this.effects ? 1 : 0;
    if (this.effects) {
      const map = env.sun.shadow.map, on = renderer.shadowMap.enabled && map && map.depthTexture;
      a.tShadow.value = on ? map.depthTexture : null;
      a.uShadowOn.value = on ? 1 : 0;
      a.uShadowMatrix.value.copy(env.sun.shadow.matrix);
      a.uProj.value.copy(camera.projectionMatrix);
      a.uProjInv.value.copy(camera.projectionMatrixInverse);
      a.uViewInv.value.copy(camera.matrixWorld);
      a.uDensity.value = 0.009 + 0.006 * env.night;
      m.uProjInv.value.copy(camera.projectionMatrixInverse);
      m.uViewInv.value.copy(camera.matrixWorld);
      m.uSunColor.value.copy(env.sun.color).multiplyScalar(1.15 - 0.7 * env.night);
      m.uFogColor.value.copy(this.scene.fog.color);
      renderer.setRenderTarget(this.air);
      this.quad.material = this.airMat;
      this.quad.render(renderer);
    }
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.material = this.mixMat;
    this.quad.render(renderer);
  }

  dispose() { this.water.uRefract.value = 0; this.water.tScene.value = this.water.tSceneDepth.value = null; this.main.dispose(); this.full.dispose(); this.copyMat.dispose(); this.air.dispose(); this.airMat.dispose(); this.mixMat.dispose(); this.quad.dispose(); }
}
