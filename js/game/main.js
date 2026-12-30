import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { STOPS } from './config.js';
import { createEnvironment } from './world/environment.js';
import { createWorld } from './world/world.js';
import { createBird } from './bird.js';
import { createFX } from './fx.js';
import { ScenePass } from './scenepass.js';
import { createReflection } from './reflection.js';
import { installSoftShadows } from './world/surface.js';
import { createDirector } from './director.js';
import { createUI, loader } from './ui.js?v=6';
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
  const renderer = new THREE.WebGLRenderer({ antialias: quality < 0.9 && !mobile, powerPreference: 'high-performance' });
  const maxPR = mobile ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPR));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = quality >= 0.6;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  if (quality >= 0.9) installSoftShadows();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('scene').appendChild(renderer.domElement);

  // if the graphics driver gives up and does not come back, start again in the light version
  let lost = 0;
  renderer.domElement.addEventListener('webglcontextlost', () => {
    lost = setTimeout(() => {
      if (document.hidden) return;
      if (params.has('low')) { location.replace('classic.html'); return; }
      params.set('low', '1'); location.search = params.toString();
    }, 5000);
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => clearTimeout(lost));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(mobile ? 58 : 50, window.innerWidth / window.innerHeight, 0.1, 900);

  ld.progress(0.05, 'Growing the forest…');
  await new Promise(r => setTimeout(r, 30));
  const env = createEnvironment(scene, renderer);
  const world = await createWorld(scene, p => ld.progress(0.1 + p * 0.6, 'Looking for ancient relics…'), quality);
  ld.progress(0.75, 'Waking the peacock…');

  const bird = createBird();
  scene.add(bird.object);
  const fx = createFX(scene, env, { quality });
  const audio = createAudio();

  // see-through things live on layer 1 and are drawn after everything solid (see scenepass.js)
  const layerOf = o => { if (o.material && !Array.isArray(o.material) && o.material.transparent && (!o.material.depthWrite || o === world.water)) o.layers.set(1); if (o.isLight) o.layers.enableAll(); };
  scene.traverse(layerOf);
  camera.layers.enable(1);

  let nightTarget = params.has('night') ? 1 : 0, night = nightTarget;
  env.setNight(night);

  let director = null;
  // ---- river reflection, then: scene -> AO + volumetric fog -> bloom -> ACES ----
  let composer = null, scenePass = null, reflection = null;
  const drawSize = () => renderer.getDrawingBufferSize(new THREE.Vector2());
  if (quality >= 0.9 && !params.has('noreflect')) {
    reflection = createReflection(renderer, scene, camera, world.water, {
      hide: ['statues'].map(n => scene.getObjectByName(n)).filter(Boolean),
      before: eye => world.forest.userData.updateDetail(eye, true),
      after: eye => world.forest.userData.updateDetail(eye),
    });
    reflection.resize(...drawSize());
  }
  if (quality >= 0.9 && !params.has('nobloom')) {
    composer = new EffectComposer(renderer);
    scenePass = new ScenePass(scene, camera, env, world.water);
    composer.addPass(scenePass);
    fx.shaftLevel = 0;
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.55, 1.0);
    const sizeBloom = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => sizeBloom(w / 2, h / 2); // glow is soft anyway, half size looks the same
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // ---- UI + director ----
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

  // shadows and the reflection take turns, so no single frame pays for both
  let drawn = 0, pace = 3;
  renderer.shadowMap.autoUpdate = false;
  const render = () => {
    world.forest.userData.updateDetail(camera.position);
    // while the bird sits still almost nothing casts a new shadow, so they refresh less often
    const still = director && director.state.mode === 'perched';
    const turn = drawn++ % (still ? pace * 3 : pace);
    if (turn === 0) renderer.shadowMap.needsUpdate = true;
    else if (turn % pace === 1 && reflection) reflection.update();
    composer ? composer.render() : renderer.render(scene, camera);
  };
  const setPixelRatio = pr => {
    renderer.setPixelRatio(pr);
    composer && composer.setPixelRatio(pr);
    reflection && reflection.resize(...drawSize());
  };
  // each step gives up the most expensive thing that is still on
  const slower = [
    () => renderer.getPixelRatio() > 1.3 && (setPixelRatio(1.25), true),
    () => renderer.getPixelRatio() > 1.05 && (setPixelRatio(1), true),
    () => scenePass && window.innerWidth * window.innerHeight > 9e5 && (setPixelRatio(0.8), true),
    () => scenePass && (scenePass.setAirScale(3), pace = 5, true),
    () => scenePass && window.innerWidth * window.innerHeight > 9e5 && (setPixelRatio(0.7), true),
    () => scenePass && scenePass.effects && (scenePass.effects = false, fx.shaftLevel = 1, true),
    () => reflection && reflection.enabled && (reflection.enabled = false, true),
    () => composer && (composer.dispose(), scenePass.dispose(), composer = scenePass = null, true),
    () => renderer.shadowMap.enabled && (renderer.shadowMap.enabled = false, scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => (m.needsUpdate = true)); }), true),
  ];

  const fitWindow = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer && composer.setSize(window.innerWidth, window.innerHeight);
    reflection && reflection.resize(...drawSize());
  };
  window.addEventListener('resize', fitWindow);
  fitWindow(); // the window may have changed while the world was loading

  // warm up shaders so the first frames do not stutter
  ld.progress(0.9, 'Lighting the ruins…');
  camera.position.set(10, 95, 150); camera.lookAt(0, 0, 0);
  env.focus(new THREE.Vector3());
  // compile in the background for the target we really draw to, so nothing is built twice
  if (scenePass) renderer.setRenderTarget(scenePass.main);
  await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  render(); render(); render();

  // time a few frames of a typical view and start at a quality this device can hold
  if (quality >= 0.9 && !params.has('noadapt')) {
    ld.progress(0.95, 'Tuning the light to your device…');
    const home = world.ruins[1];
    camera.position.copy(home.base).addScaledVector(home.front, 20).add(new THREE.Vector3(0, 7, 0));
    camera.lookAt(home.focus); env.focus(home.focus);
    const gl = renderer.getContext(), px = new Uint8Array(4);
    const frameMs = () => {
      const run = n => { for (let i = 0; i < n; i++) render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      run(3);
      const from = performance.now();
      run(6);
      return (performance.now() - from) / 6;
    };
    const until = performance.now() + 3500;
    let ms = frameMs();
    while (ms > 30 && slower.length && performance.now() < until) {
      while (slower.length && !slower.shift()());
      await new Promise(r => setTimeout(r, 0));
      ms = frameMs();
    }
    console.info('[grove] start quality:', slower.length, 'steps left,', ms.toFixed(1), 'ms per frame');
  }
  ld.progress(1);

  // expose for debugging in the console
  window.__grove = { scene, camera, renderer, world, bird, fx, get scenePass() { return scenePass; }, get composer() { return composer; }, setPixelRatio: pr => setPixelRatio(pr), reflection, slower };

  await ld.ready();

  director = createDirector({ camera, bird, world, fx, env, ui, audio, reduced, isMobile });
  scene.add(director.light);
  director.light.layers.enableAll();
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


  // ---- loop with automatic quality drop on slow devices ----
  const fires = world.ruins.filter(r => r.stop.key === 'projects' || r.stop.key === 'leadership');
  let t = 0, frames = 0, slow = 0, last = performance.now(), windowStart = last;
  function tick(dt) {
    t += dt;
    night = damp(night, nightTarget, 1.6, dt);
    env.setNight(night);
    world.setNightWater(night);
    world.update(t, dt, fx);
    director.update(dt, t);
    fx.update(dt, t, bird.object.position, night);
    audio.listen(camera.position.distanceTo(world.waterfallFoot), Math.min(...fires.map(r => camera.position.distanceTo(r.focus))));
    ui.updateMap(bird.object.position);
  }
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
      // only react when it stays slow, one busy moment is not a reason to lose quality
      slow = fps < 30 && !document.hidden && director.state.mode !== 'intro' ? slow + 1 : 0;
      if (slow >= 2 && slower.length && !params.has('noadapt')) {
        slow = 0;
        while (slower.length && !slower.shift()());
        console.info('[grove] lowering quality,', slower.length, 'steps left, fps', fps.toFixed(0));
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
