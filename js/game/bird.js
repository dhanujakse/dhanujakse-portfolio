import * as THREE from 'three';
import { clamp, damp, lerp, canvasTexture } from './util.js';
import { addSurface } from './world/surface.js';

// The guide bird, built from simple shapes to match the reference sheet:
// round blue body, white face, peach belly, orange beak and feet, crest on top.
// Faces +Z. About 1 unit tall.

// fine feather noise, a little light through the wings and a bright fresnel edge so it reads against the forest
const mat = (color, rough = 0.55, emissive = 0x000000, look = {}) => addSurface(
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, emissive, emissiveIntensity: 0.35 }),
  { sss: 0.5, sssTint: [1.1, 1.05, 1.1], rim: 0.9, ...look });

// rows of small overlapping feathers, as a height map
let plumage;
function feathers() {
  if (plumage) return plumage;
  plumage = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
    const n = 8, s = w / n;
    for (let row = -1; row <= n * 2 + 1; row++) for (let i = -1; i <= n; i++) {
      const x = (i + (row % 2 ? 0.5 : 0)) * s + s / 2, y = row * s * 0.5;
      const grd = g.createRadialGradient(x, y - s * 0.3, 0, x, y - s * 0.1, s * 0.72);
      grd.addColorStop(0, '#444'); grd.addColorStop(0.8, '#ddd'); grd.addColorStop(1, '#fff');
      g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, s * 0.52, s * 0.72, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - s * 0.5); g.lineTo(x, y + s * 0.6); g.stroke();
    }
  });
  plumage.colorSpace = THREE.NoColorSpace;
  plumage.wrapS = plumage.wrapT = THREE.RepeatWrapping;
  plumage.repeat.set(4, 2.5); plumage.anisotropy = 4;
  return plumage;
}

export function createBird() {
  const blue = mat(0x3a6fe6, 0.55, 0x0c2a7a), blueDark = mat(0x2d5fd0, 0.55, 0x0a2066), white = mat(0xfbfaf4), peach = mat(0xf5bf8c),
    orange = mat(0xf29a2c, 0.5), black = mat(0x121212, 0.25, 0x000000, { sss: 0, rim: 0.3 }), shine = new THREE.MeshBasicMaterial({ color: 0xffffff });

  [blue, blueDark, white, peach].forEach(m => { m.bumpMap = feathers(); m.bumpScale = 0.45; });

  const root = new THREE.Group();     // positioned by the flight code
  const body = new THREE.Group();     // bobbing / leaning
  root.add(body);

  const add = (parent, geo, m, p, s = [1, 1, 1], r = [0, 0, 0]) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...p); o.scale.set(...s); o.rotation.set(...r);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  const sphere = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);

  // body (head and body are one round shape, like the sheet)
  add(body, sphere(0.5), blue, [0, 0.55, 0], [1, 1.02, 0.98]);
  add(body, sphere(0.36), white, [0, 0.68, 0.22], [1.08, 0.8, 0.75]);   // face patch
  add(body, sphere(0.36), peach, [0, 0.36, 0.2], [1.05, 0.9, 0.78]);    // belly

  // eyes
  const head = new THREE.Group(); head.position.set(0, 0.55, 0); body.add(head);
  const eyes = [];
  [-1, 1].forEach(sx => {
    const e = new THREE.Group(); e.position.set(sx * 0.15, 0.17, 0.43); head.add(e);
    add(e, sphere(0.085, 16, 12), black, [0, 0, 0], [1, 1.15, 0.6]);
    add(e, sphere(0.026, 8, 6), shine, [sx * -0.025, 0.035, 0.045]);
    eyes.push(e);
  });
  // beak
  add(head, new THREE.ConeGeometry(0.075, 0.16, 10), orange, [0, 0.07, 0.53], [1, 1, 0.8], [Math.PI / 2, 0, 0]);
  // crest
  [[-0.06, 0.3, -0.25], [0.05, 0.35, 0.05], [0.13, 0.28, 0.3]].forEach(([x, rz, rx], i) => {
    add(head, new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), blue, [x, 0.5, -0.04 - i * 0.03], [1, 1, 0.7], [rx - 0.2, 0, rz * (x < 0 ? 1 : -1)]);
  });

  // wings: shoulder pivot -> inner wing -> elbow pivot -> outer wing (feathers)
  const wingGeo = sphere(0.5, 18, 12);
  function makeWing(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.4, 0.6, -0.02);
    body.add(shoulder);
    const inner = add(shoulder, wingGeo, blue, [side * 0.24, 0, 0], [0.5, 0.09, 0.34]);
    inner.castShadow = true;
    const elbow = new THREE.Group(); elbow.position.set(side * 0.46, 0, -0.02); shoulder.add(elbow);
    add(elbow, wingGeo, blueDark, [side * 0.22, 0, -0.04], [0.48, 0.07, 0.28]);
    // feather tips
    for (let i = 0; i < 3; i++) add(elbow, wingGeo, blue, [side * (0.38 + i * 0.05), 0, -0.12 - i * 0.07], [0.2, 0.05, 0.11], [0, side * (0.3 + i * 0.25), 0]);
    return { shoulder, elbow, side };
  }
  const wingL = makeWing(1), wingR = makeWing(-1);

  // tail fan
  const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.42); body.add(tail);
  [-0.35, 0, 0.35].forEach((a, i) => add(tail, sphere(0.2, 12, 8), i === 1 ? blue : blueDark, [Math.sin(a) * 0.12, 0, -0.14], [0.45, 0.12, 1], [0.25, a, 0]));

  // legs
  const legs = [];
  [-1, 1].forEach(sx => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.15, 0.15, 0.05); body.add(hip);
    add(hip, new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6), orange, [0, -0.08, 0]);
    [-0.4, 0, 0.4].forEach(a => add(hip, new THREE.CapsuleGeometry(0.025, 0.08, 3, 6), orange, [Math.sin(a) * 0.05, -0.16, 0.05], [1, 1, 1], [Math.PI / 2, 0, -a]));
    legs.push(hip);
  });

  // ---------- animation state ----------
  const st = {
    mode: 'perched',     // perched | flying
    flapPower: 0,        // 0 glide .. 1 hard flapping
    phase: 0,
    bank: 0,
    legsOut: 1,
    blinkT: 2,
    idleT: 0,
    hop: 0,
    lookYaw: 0,
  };

  function setWing(w, up, fold, sweep) {
    // up: rotation of the shoulder (+ = wing up). fold: 0 open .. 1 folded against body
    const s = w.side;
    const openUp = up;
    const foldedDown = -1.35;
    w.shoulder.rotation.z = s * lerp(openUp, foldedDown, fold);
    w.shoulder.rotation.y = s * lerp(sweep, -0.25, fold);
    w.shoulder.rotation.x = lerp(0, 0.25, fold);
    w.shoulder.scale.x = lerp(1, 0.62, fold);
    w.elbow.rotation.z = s * lerp(up * 0.55, 0.12, fold);
  }

  return {
    object: root,
    state: st,
    // called every frame
    update(dt, t, ctx = {}) {
      const flying = st.mode === 'flying';
      const p = ctx.progress ?? 0;     // 0..1 through the flight
      const speed = ctx.speed ?? 0;

      let fold, up, sweep = 0;
      if (flying) {
        // takeoff and landing: strong flaps. Cruise: flap bursts then glide.
        const takeoff = 1 - clamp(p / 0.22, 0, 1);
        const landing = clamp((p - 0.82) / 0.18, 0, 1);
        const burst = Math.pow(Math.max(0, Math.sin(t * 1.7)), 6) * 0.9;
        const target = Math.max(takeoff, landing * 0.9, burst, ctx.climb > 0.15 ? 0.7 : 0);
        st.flapPower = damp(st.flapPower, target, 6, dt);
        const freq = lerp(5.5, 9, st.flapPower);
        st.phase += dt * freq * Math.PI * 2 * (0.25 + st.flapPower);
        const glideUp = 0.12 + landing * 0.6; // wings held slightly up when gliding, raised to flare when landing
        up = lerp(glideUp, Math.sin(st.phase) * 1.05 + 0.15, st.flapPower);
        sweep = landing * 0.35;
        fold = 0;
        st.legsOut = damp(st.legsOut, landing > 0.3 || takeoff > 0.6 ? 1 : 0, 8, dt);
      } else {
        st.flapPower = damp(st.flapPower, 0, 4, dt);
        // little wing ruffle now and then
        st.idleT -= dt;
        let ruffle = 0;
        if (st.idleT < 0) { st.idleT = 3 + Math.random() * 4; st.ruffleT = 0.6; }
        if (st.ruffleT > 0) { st.ruffleT -= dt; ruffle = Math.sin((0.6 - st.ruffleT) * 18) * 0.35 * (st.ruffleT / 0.6); }
        up = 0.2 + ruffle;
        fold = clamp(1 - Math.abs(ruffle) * 1.5 - st.flapPower, 0, 1);
        st.legsOut = damp(st.legsOut, 1, 8, dt);
      }
      setWing(wingL, up, fold, sweep);
      setWing(wingR, up, fold, sweep);

      // body pose
      const breathe = flying ? 0 : Math.sin(t * 2.4) * 0.012;
      const flapBob = flying ? -Math.sin(st.phase) * 0.05 * st.flapPower : 0;
      body.position.y = breathe + flapBob + st.hop;
      body.scale.set(1 - breathe * 0.6, 1 + breathe, 1 - breathe * 0.6);
      body.rotation.x = flying ? lerp(0.35, 0.05, clamp((p - 0.82) / 0.18, 0, 1)) * (speed > 0.5 ? 1 : 0.5) : 0;
      body.rotation.z = flying ? st.bank : 0;
      tail.rotation.x = flying ? -0.2 + Math.sin(st.phase) * 0.05 : 0.15 + Math.sin(t * 1.3) * 0.04;
      legs.forEach(l => { l.rotation.x = lerp(1.3, 0, st.legsOut); });

      // head looks around when perched
      if (!flying) {
        st.lookT = (st.lookT ?? 1) - dt;
        if (st.lookT < 0) { st.lookT = 1.5 + Math.random() * 2.5; st.lookTarget = (Math.random() - 0.5) * 1.2; st.tilt = (Math.random() - 0.5) * 0.5; }
        head.rotation.y = damp(head.rotation.y, st.lookTarget ?? 0, 6, dt);
        head.rotation.z = damp(head.rotation.z, st.tilt ?? 0, 5, dt);
      } else {
        head.rotation.y = damp(head.rotation.y, 0, 6, dt);
        head.rotation.z = damp(head.rotation.z, -st.bank * 0.5, 6, dt);
      }

      // blink
      st.blinkT -= dt;
      if (st.blinkT < 0) st.blinkT = 2 + Math.random() * 3.5;
      const blink = st.blinkT < 0.12 ? 0.12 : 1;
      eyes.forEach(e => { e.scale.y = blink; });
    },
    // a small happy hop when landing / tapping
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
