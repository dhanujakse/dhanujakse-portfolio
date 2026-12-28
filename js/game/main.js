import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { STOPS } from './config.js';
import { createEnvironment } from './world/environment.js';
import { createWorld } from './world/world.js';
import { createBird } from './bird.js';
import { createFX } from './fx.js';
import { createDirector } from './director.js';
import { createUI, loader } from './ui.js?v=4';
import { createAudio } from './audio.js';
import { damp, prefersReducedMotion, isMobile } from './util.js';

function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

async function boot() {
  if (!webglOK()) { location.replace('classic.html'); return; }
  const ld = loader();
  const reduced = prefersReducedMotion();
  const mobile = isMobile();
  const params = new URLSearchParams(location.search);
  let quality = params.has('low') ? 0.5 : mobile ? 0.6 : 1;

  // ---- renderer ----
  const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
  const maxPR = mobile ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPR));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = quality >= 0.6;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('scene').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 58 : 50, window.innerWidth / window.innerHeight, 0.1, 900);

  ld.progress(0.05, 'Growing the forest…');
  await new Promise(r => setTimeout(r, 30));
  const env = createEnvironment(scene, renderer);
  const world = await createWorld(scene, p => ld.progress(0.1 + p * 0.6, 'Looking for ancient relics…'), quality);
  ld.progress(0.75, 'Waking the bird…');

  const bird = createBird();
  scene.add(bird.object);
  const fx = createFX(scene, env, { quality });
  const audio = createAudio();

  let nightTarget = params.has('night') ? 1 : 0, night = nightTarget;
  env.setNight(night);

  // ---- post-processing: soft glow on runes, fire and crystals ----
  let composer = null;
  if (quality >= 0.9 && !params.has('nobloom')) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.5, 0.92));
    composer.addPass(new OutputPass());
  }

  // ---- UI + director ----
  let director;
  const ui = createUI({
    stops: STOPS,
    isMobile,
    onFly: i => director && director.flyTo(i),
    onNext: () => director && director.next(),
    onPrev: () => director && director.prev(),
    onClose: () => director && director.closePanel(),
    onSound: () => audio.toggle(),
    onNight: () => { nightTarget = nightTarget ? 0 : 1; return !!nightTarget; },
    onSkillPick: null,
  });

  // warm up shaders so the first frames do not stutter
  ld.progress(0.9, 'Lighting the runes…');
  camera.position.set(10, 95, 150); camera.lookAt(0, 0, 0);
  renderer.compile(scene, camera);
  composer ? composer.render() : renderer.render(scene, camera);
  ld.progress(1);

  // expose for debugging in the console
  window.__grove = { scene, camera, renderer, world, bird };

  await ld.ready();

  director = createDirector({ camera, bird, world, fx, env, ui, audio, reduced, isMobile });
  scene.add(director.light);
  window.__grove.director = director;
  window.__grove.ui = ui;
  const hudEl = document.getElementById('hud');
  hudEl.classList.add('show');

  // ---- input ----
  window.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    director.skipIntro();
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { director.next(); ui.hideHint(); }
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { director.prev(); ui.hideHint(); }
    else if (e.key === 'Escape') { if (ui.lightboxOpen()) ui.closeLightbox(); else director.closePanel(); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target === document.body) { e.preventDefault(); director.togglePanel(); }
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickTargets = world.ruins.map(r => r.group);
  function pick(clientX, clientY) {
    ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickTargets, true).find(h => h.object.visible && !h.object.isSprite && h.object.material && h.object.material.blending !== THREE.AdditiveBlending);
    if (!hit) return null;
    const ud = hit.object.userData;
    const i = STOPS.findIndex(s => s.key === ud.stopKey);
    return i < 0 ? null : { i, ud };
  }
  const canvas = renderer.domElement;
  canvas.addEventListener('pointermove', e => {
    director.state.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1).multiplyScalar(0.6);
  });
  let hoverT = 0;
  canvas.addEventListener('pointermove', e => {
    const now = performance.now();
    if (now - hoverT < 120) return;
    hoverT = now;
    canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : '';
  });
  let downAt = null;
  canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!downAt) return;
    const dx = e.clientX - downAt.x, dy = e.clientY - downAt.y, dt = performance.now() - downAt.t;
    downAt = null;
    director.skipIntro();
    // swipe to fly
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 700) { dx < 0 ? director.next() : director.prev(); ui.hideHint(); return; }
    if (Math.hypot(dx, dy) > 8) return;
    const p = pick(e.clientX, e.clientY);
    if (!p) return;
    const cur = director.state.current;
    if (p.i === cur && director.state.mode === 'perched') {
      director.openPanel();
      if (p.ud.skillGroup !== undefined) ui.focusSkill(p.ud.skillGroup);
      if (p.ud.shrine !== undefined) ui.focusExperience(p.ud.shrine);
    } else {
      director.flyTo(p.i);
      ui.hideHint();
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer && composer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---- loop with automatic quality drop on slow devices ----
  let t = 0, frames = 0, step = 0, last = performance.now(), windowStart = last;
  function tick(dt) {
    t += dt;
    night = damp(night, nightTarget, 1.6, dt);
    env.setNight(night);
    world.setNightWater(night);
    world.update(t, dt, fx);
    director.update(dt, t);
    fx.update(dt, t, bird.object.position, night);
    ui.updateMap(bird.object.position);
  }
  const render = () => (composer ? composer.render() : renderer.render(scene, camera));
  // test helper: fast-forward the world without waiting for real time
  window.__grove.advance = (seconds, fps = 30) => { for (let i = 0; i < seconds * fps; i++) tick(1 / fps); render(); };

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    tick(dt);
    render();

    frames++;
    if (now - windowStart > 2500) {
      const fps = (frames * 1000) / (now - windowStart);
      frames = 0; windowStart = now;
      if (fps < 42 && step < 3 && !document.hidden && !params.has('noadapt')) {
        step++;
        if (step === 1 && composer) { composer = null; }
        else if (step <= 2 && renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => (m.needsUpdate = true)); }); }
        else { renderer.setPixelRatio(1); }
        console.info('[grove] lowering quality, step', step, 'fps', fps.toFixed(0));
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot().catch(err => {
  console.error(err);
  const s = document.querySelector('.load-status');
  if (s) s.innerHTML = 'Something went wrong loading the 3D world. <a href="classic.html">Open the classic portfolio</a>.';
});
