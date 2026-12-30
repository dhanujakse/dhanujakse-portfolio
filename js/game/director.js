import * as THREE from 'three';
import { clamp, damp, dampV3, smoothstep, easeInOutCubic, easeInOutSine, lerp } from './util.js';
import { heightAt } from './world/terrain.js';

// Moves the peacock between ruins and drives the camera.
export function createDirector({ camera, bird, world, fx, env, ui, audio, reduced, isMobile }) {
  const { path, ruins } = world;
  const n = ruins.length;
  const up = new THREE.Vector3(0, 1, 0);

  const state = {
    mode: 'intro',     // intro | perched | flying
    current: 0,
    flight: null,
    queued: null,
    panelOpen: false,
    pointer: new THREE.Vector2(),
    introT: 0,
    heading: 0,
    t: 0,
  };

  const camPos = new THREE.Vector3(-4, 30, -30); // the opening shot looks across the valley at the waterfall
  const camLook = new THREE.Vector3(14, 7, 74);
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  bird.on.flap = audio.wing;
  bird.on.fan = audio.fan;

  // the glow light that sits at the active ruin
  const light = new THREE.PointLight(0xffffff, 0, 24, 1.8);
  light.castShadow = false;

  // ---------- camera views ----------
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3();

  function showcase(i, outPos, outLook, withPanel = state.panelOpen) {
    const r = ruins[i];
    const c = r.stop.cam;
    const dir = r.front.clone().applyAxisAngle(up, c.yaw);
    const dist = isMobile() ? c.dist * 1.25 : c.dist;
    outLook.copy(r.focus);
    outPos.copy(r.focus).addScaledVector(dir, dist);
    outPos.y = r.base.y + c.focusY + c.height;
    // keep the ruin clear of the panel
    if (withPanel) {
      if (isMobile()) {
        outLook.y -= dist * 0.34;
      } else {
        const fwd = tmpD.subVectors(outLook, outPos).setY(0).normalize();
        const right = fwd.cross(up).normalize();
        outLook.addScaledVector(right, dist * 0.24);
      }
    }
    // gentle parallax from the mouse + slow idle drift
    const fwd2 = tmpD.subVectors(outLook, outPos).setY(0).normalize();
    const right2 = new THREE.Vector3().crossVectors(fwd2, up);
    outPos.addScaledVector(right2, state.pointer.x * 1.4 + Math.sin(state.t * 0.13) * 0.8);
    outPos.y += state.pointer.y * 0.8 + Math.sin(state.t * 0.21) * 0.3;
  }

  function chase(outPos, outLook) {
    const p = bird.object.position;
    const f = state.flight;
    const t = path.tangent(f.s, tmpC).multiplyScalar(f.dir);
    const flat = tmpD.set(t.x, 0, t.z).normalize();
    // three-quarter view from above and to the side, so the wings and face read clearly
    const sideV = tmpA.set(flat.z, 0, -flat.x).multiplyScalar(f.side);
    outPos.copy(p).addScaledVector(flat, -6.6).addScaledVector(sideV, 4.0).addScaledVector(up, 3.3);
    outLook.copy(p).addScaledVector(t, 3.5).addScaledVector(up, 0.2);
  }

  // ---------- flight ----------
  function flyTo(to, preferDir = 0) {
    to = ((to % n) + n) % n;
    // pressing a travel button during the opening shot skips it and then flies
    if (state.mode === 'intro') { state.queued = to; state.introT = 99; return; }
    if (state.mode === 'flying') { state.queued = to; return; }
    if (to === state.current) { openPanel(); return; }
    const route = path.route(state.current, to, preferDir);
    const dur = reduced ? 0.9 : clamp(route.length / 15, 2.6, 7.5);
    closePanel();
    world.leave(state.current);
    state.flight = { from: state.current, to, s0: route.s0, dir: route.dir, delta: route.delta, dur, p: 0, s: route.s0, prevHeading: null, side: state.current % 2 ? 1 : -1 };
    state.mode = 'flying';
    bird.state.mode = 'flying';
    fx.puff(bird.object.position, 18);
    audio.call();
    ui.setStatus({ current: state.current, target: to, flying: true });
    if (reduced) ui.fade(true);
  }

  function land() {
    const f = state.flight;
    state.current = f.to;
    state.mode = 'perched';
    bird.state.mode = 'perched';
    state.flight = null;
    const r = ruins[state.current];
    bird.object.position.copy(r.perchWorld);
    world.wake(state.current, state.t);
    fx.wake(r.base, r.stop.key === 'experience' ? 11 : 6.5, world.glowColor(state.current));
    fx.puff(r.perchWorld, 22);
    bird.hop(0.18);
    audio.arrive(state.current);
    ui.setStatus({ current: state.current, flying: false });
    if (reduced) ui.fade(false);
    if (state.queued !== null && state.queued !== state.current) {
      const q = state.queued; state.queued = null;
      setTimeout(() => flyTo(q), 250);
      return;
    }
    state.queued = null;
    setTimeout(() => { if (state.mode === 'perched') openPanel(); }, reduced ? 50 : 520);
  }

  function openPanel() {
    state.panelOpen = true;
    ui.openPanel(state.current);
  }
  function closePanel() {
    state.panelOpen = false;
    ui.closePanel();
  }

  function startIntro() {
    const r = ruins[0];
    bird.object.position.copy(r.perchWorld);
    state.mode = 'intro';
    state.introT = 0;
  }
  startIntro();

  // ---------- per frame ----------
  const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  const introFrom = new THREE.Vector3(-4, 30, -30), introLookFrom = new THREE.Vector3(14, 7, 74);

  function update(dt, t) {
    state.t = t;
    const birdObj = bird.object;

    if (state.mode === 'intro') {
      state.introT += dt;
      const k = reduced ? 1 : easeInOutCubic(clamp(state.introT / 5.5, 0, 1));
      showcase(0, tmpA, tmpB, false);
      wantPos.lerpVectors(introFrom, tmpA, k);
      wantPos.y += Math.sin(k * Math.PI) * 12;
      wantLook.lerpVectors(introLookFrom, tmpB, k);
      faceCamera(dt);
      bird.update(dt, t, {});
      if (k >= 1) {
        state.mode = 'perched';
        world.wake(0, t);
        bird.display();
        fx.wake(ruins[0].base, 6.5, world.glowColor(0));
        audio.arrive(0);
        ui.setStatus({ current: 0, flying: false });
        if (state.queued !== null && state.queued !== 0) {
          const q = state.queued; state.queued = null;
          setTimeout(() => flyTo(q), 150);
        } else {
          state.queued = null;
          setTimeout(() => { if (state.mode === 'perched' && !state.panelOpen) openPanel(); }, 400);
        }
      }
    } else if (state.mode === 'flying') {
      const f = state.flight;
      f.p = Math.min(1, f.p + dt / f.dur);
      const u = lerp(easeInOutSine(f.p), easeInOutCubic(f.p), 0.5);
      const prevS = f.s;
      f.s = path.wrap(f.s0 + f.dir * f.delta * u);
      const pos = path.point(f.s, tmpA);
      birdObj.position.copy(pos);
      const tan = path.tangent(f.s, tmpB).multiplyScalar(f.dir);
      // orientation: look along the path, flatten steep climbs a little
      const look = tmpC.copy(tan); look.y *= 0.6; look.normalize();
      const heading = Math.atan2(look.x, look.z);
      if (f.prevHeading === null) f.prevHeading = heading;
      let dh = heading - f.prevHeading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      f.prevHeading = heading;
      const yawRate = dt > 0 ? dh / dt : 0;
      bird.state.bank = damp(bird.state.bank, clamp(-yawRate * 0.45, -0.75, 0.75), 4, dt);
      const m = new THREE.Matrix4().lookAt(pos.clone().add(look), pos, up);
      const q = new THREE.Quaternion().setFromRotationMatrix(m);
      birdObj.quaternion.slerp(q, 1 - Math.exp(-12 * dt));
      const speed = path.wrap(f.dir * (f.s - prevS)) * path.total / Math.max(dt, 1e-4);
      bird.update(dt, t, { progress: f.p, speed: Math.min(speed, 40) / 15, climb: tan.y });

      // camera blends: showcase(from) -> chase -> showcase(to)
      const a = smoothstep(0.0, 0.22, f.p), b = smoothstep(0.76, 1.0, f.p);
      const fromPos = new THREE.Vector3(), fromLook = new THREE.Vector3(); showcase(f.from, fromPos, fromLook, false);
      const toPos = new THREE.Vector3(), toLook = new THREE.Vector3(); showcase(f.to, toPos, toLook, false);
      const chPos = new THREE.Vector3(), chLook = new THREE.Vector3(); chase(chPos, chLook);
      wantPos.lerpVectors(fromPos, chPos, a).lerp(toPos, b);
      wantLook.lerpVectors(fromLook, chLook, a).lerp(toLook, b);
      if (f.p >= 1) land();
    } else {
      showcase(state.current, wantPos, wantLook);
      faceCamera(dt);
      bird.update(dt, t, {});
    }

    // keep camera above the ground
    const g = heightAt(wantPos.x, wantPos.z) + 1.6;
    if (wantPos.y < g) wantPos.y = g;
    const posLambda = state.mode === 'flying' ? 3.2 : state.mode === 'intro' ? 6 : 2.4;
    dampV3(camPos, wantPos, posLambda, dt);
    dampV3(camLook, wantLook, posLambda * 1.6, dt);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    env.focus(camLook);

    // glow light at the active ruin
    const r = ruins[state.current];
    light.position.copy(r.focus).addScaledVector(r.front, r.stop.key === 'nest' ? 7 : 2.5); // clear of the thick trunk
    light.color.setHex(world.glowColor(state.current));
    light.intensity = state.mode === 'flying' ? damp(light.intensity, 0, 3, dt) : damp(light.intensity, r.level * 22, 3, dt);
  }

  // the perched bird turns to face the camera
  function faceCamera(dt) {
    const p = bird.object.position;
    const yaw = Math.atan2(camPos.x - p.x, camPos.z - p.z);
    const q = new THREE.Quaternion().setFromAxisAngle(up, yaw);
    bird.object.quaternion.slerp(q, 1 - Math.exp(-5 * dt));
  }

  return {
    state, light, update, flyTo,
    next: () => flyTo(state.current + 1, 1),
    prev: () => flyTo(state.current - 1, -1),
    openPanel, closePanel,
    togglePanel: () => (state.panelOpen ? closePanel() : state.mode === 'perched' && openPanel()),
    skipIntro() { if (state.mode === 'intro') state.introT = 99; },
  };
}
