import * as THREE from 'three';
import { M, mesh, box, cyl, cone, ico, lumpy, glyphPlane, emissiveMat, halo } from './shapes.js';
import { normalizeModel, findPerch } from './models.js';
import { GLOW } from '../config.js';
import { runeRingTexture, rng } from '../util.js';

// Each builder returns { group, perch, focusY, glows, update, clickables }.
// perch: local position where the bird stands. glows: things that light up when the ruin wakes.

function moss(parent, x, y, z, r, seed) {
  parent.add(mesh(lumpy(r, 1, seed, 0.25), seed % 2 ? M.moss : M.mossDark, { p: [x, y, z], s: [1, 0.35, 1] }));
}

// ---------- 0. Elder Tree ----------
function elderTree(stop, gltf, glows) {
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  let perch;
  const updates = [];

  if (gltf) {
    const model = normalizeModel(gltf.scene, { height: stop.height, maxWidth: stop.height * 1.3 });
    g.add(model);
    // find the trunk surface at ~45% height on the front side and hang a nest there
    const y = stop.height * 0.42;
    const ray = new THREE.Raycaster(new THREE.Vector3(0, y, 60), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(model, true)[0];
    const front = hit ? hit.point.z : 2.5;
    const nest = makeNest();
    nest.position.set(0.6, y, front + 0.9);
    g.add(nest);
    g.add(mesh(cyl(0.22, 0.32, 3, 6), M.bark, { p: [0.3, y - 0.3, front - 0.3], r: [Math.PI / 2 - 0.25, 0, 0] }));
    perch = new THREE.Vector3(0.6, y + 0.25, front + 0.9);
  } else {
    // gnarled trunk
    const trunkGeo = new THREE.CylinderGeometry(2.0, 3.4, 15, 14, 8);
    const pos = trunkGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = Math.atan2(z, x), tw = (y + 7.5) * 0.05;
      const r = Math.hypot(x, z) * (1 + Math.sin(a * 5 + y * 0.6) * 0.08);
      pos.setXYZ(i, Math.cos(a + tw) * r, y, Math.sin(a + tw) * r);
    }
    trunkGeo.computeVertexNormals();
    g.add(mesh(trunkGeo, M.bark, { p: [0, 7.5, 0] }));
    // roots
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const rg = new THREE.Group(); rg.rotation.y = -a;
      rg.add(mesh(cone(1.0, 6.5, 6), M.bark, { p: [4.6, 1.0, 0], r: [0, 0, -1.98] }));
      g.add(rg);
    }
    // big branches
    [[-1, 0.7], [1, -0.5], [0.3, 2.4]].forEach(([dx, ry], i) => {
      const bg = new THREE.Group(); bg.rotation.y = ry; bg.position.y = 12.5 + i;
      bg.add(mesh(cyl(0.35, 0.8, 7, 6), M.bark, { p: [2.6 * Math.sign(dx || 1), 1.6, 0], r: [0, 0, -1.0 * Math.sign(dx || 1)] }));
      g.add(bg);
    });
    // canopy
    const r = rng(5);
    const leaves = [M.leaf1, M.leaf2, M.leaf3, M.leaf4];
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = 2 + r() * 5;
      g.add(mesh(lumpy(3.8 + r() * 2.6, 1, i * 3, 0.15), leaves[i % 4], { p: [Math.cos(a) * d, 16 + r() * 5, Math.sin(a) * d], s: [1, 0.75, 1] }));
    }
    // carved face: glowing eyes and a hollow
    g.add(mesh(new THREE.CircleGeometry(1.0, 16), M.dark, { p: [0, 4.2, 2.97], s: [0.9, 1.4, 1], shadow: false }));
    const eyeMat = emissiveMat(glow, glows, 0.1, { idle: 0.25, peak: 3.5, baseColor: 0x3a2a14 });
    [-0.75, 0.75].forEach(x => {
      g.add(mesh(new THREE.SphereGeometry(0.28, 12, 8), eyeMat, { p: [x, 7.0, 2.62], s: [1, 0.6, 0.5] }));
      const h = halo(glow, 2.2, glows, 0.1); h.position.set(x, 7.0, 3.0); g.add(h);
    });
    // nest on a branch in front
    g.add(mesh(cyl(0.25, 0.4, 4.2, 6), M.bark, { p: [0.9, 9.4, 3.2], r: [Math.PI / 2 - 0.15, 0, -0.25] }));
    const nest = makeNest();
    nest.position.set(1.4, 9.75, 4.8);
    g.add(nest);
    perch = new THREE.Vector3(1.4, 10.0, 4.8);
  }
  // runes around the trunk
  for (let i = 0; i < 3; i++) {
    const gp = glyphPlane(1.3, glow, 40 + i, glows, 0.2 + i * 0.15);
    const a = -0.7 + i * 0.7;
    gp.position.set(Math.sin(a) * 3.05, 2.6 + i * 0.2, Math.cos(a) * 3.05);
    gp.rotation.y = a;
    g.add(gp);
  }
  return { group: g, perch, focusY: stop.cam.focusY, updates };
}

function makeNest() {
  const n = new THREE.Group();
  n.add(mesh(new THREE.TorusGeometry(0.85, 0.38, 8, 18), M.twig, { r: [Math.PI / 2, 0, 0] }));
  n.add(mesh(new THREE.CircleGeometry(0.75, 14), M.wood, { p: [0, -0.1, 0], r: [-Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    n.add(mesh(cyl(0.04, 0.04, 0.9, 4), M.twig, { p: [Math.cos(a) * 0.95, 0.05, Math.sin(a) * 0.95], r: [0.4, -a, 1.3] }));
  }
  return n;
}

// ---------- 1. Temple of Learning ----------
function temple(stop, gltf, glows) {
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  if (gltf) return genericModel(stop, gltf, glows);

  g.add(mesh(box(13, 1.4, 13), M.stoneDark, { p: [0, 0.7, 0] }));
  g.add(mesh(box(10, 1.4, 10), M.stone, { p: [0, 2.1, -0.5] }));
  g.add(mesh(box(7.5, 1.4, 7.5), M.stoneLight, { p: [0, 3.5, -1] }));
  // stairs
  for (let i = 0; i < 5; i++) {
    const h = 0.84 * (i + 1);
    g.add(mesh(box(3, h, 0.85), M.stoneLight, { p: [0, h / 2, 7.9 - i * 0.85] }));
  }
  // shrine house
  g.add(mesh(box(5.2, 3.6, 4.2), M.stone, { p: [0, 6.0, -1.2] }));
  g.add(mesh(box(1.7, 2.5, 0.3), M.dark, { p: [0, 5.45, 0.92], shadow: false }));
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  doorGlow.position.set(0, 5.4, 1.09);
  g.add(doorGlow);
  glows.push({ delay: 0.3, apply: v => { doorGlow.material.opacity = Math.min(v, 1.2) * 0.75; doorGlow.material.color.setHex(glow).multiplyScalar(0.5 + v * 0.9); } });
  const roof = mesh(cone(4.0, 2.6, 4), M.stoneDark, { p: [0, 9.1, -1.2], r: [0, Math.PI / 4, 0], s: [1.05, 1, 0.85] });
  g.add(roof);
  // pillars (one broken)
  [-4.4, -2.6, 2.6, 4.4].forEach((x, i) => {
    const h = i === 3 ? 1.6 : 3.4;
    g.add(mesh(cyl(0.38, 0.45, h, 8), M.stoneLight, { p: [x, 1.4 + h / 2, 5.6] }));
    g.add(mesh(box(1.0, 0.3, 1.0), M.stoneDark, { p: [x, 1.4 + h + 0.15, 5.6] }));
  });
  g.add(mesh(cyl(0.38, 0.38, 1.6, 8), M.stoneLight, { p: [5.6, 0.4, 7.4], r: [0, 0.4, Math.PI / 2] }));
  // runes above the door
  [-1.6, 0, 1.6].forEach((x, i) => { const gp = glyphPlane(0.9, glow, 10 + i, glows, 0.1 + i * 0.12); gp.position.set(x, 7.25, 0.92); g.add(gp); });
  moss(g, -5.2, 1.45, 4.5, 1.2, 1); moss(g, 4.6, 2.85, 3.4, 1.0, 2); moss(g, -3, 4.25, 1.8, 1.1, 3); moss(g, 2.5, 7.8, -1, 0.9, 4);
  const h = halo(glow, 4, glows, 0.3); h.position.set(0, 5.4, 1.6); g.add(h);
  return { group: g, perch: new THREE.Vector3(0, 10.35, -1.2), focusY: stop.cam.focusY };
}

// ---------- 2. Rune Stones ----------
function runeStones(stop, gltf, glows) {
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  const clickables = [];
  const R = 4.4;
  const angles = [-2.3, -0.8, 0.8, 2.3]; // spread across the front half and sides
  angles.forEach((a, i) => {
    const sg = new THREE.Group();
    sg.position.set(Math.sin(a) * R, 0, Math.cos(a) * R - 1.2);
    let stone;
    if (gltf) {
      stone = normalizeModel(gltf.scene.clone(true), { height: stop.height, maxWidth: 3 });
    } else {
      stone = new THREE.Group();
      stone.add(mesh(cyl(0.55, 0.9, 5, 4), i % 2 ? M.stoneGrey : M.stone, { p: [0, 2.5, 0], r: [0.04 * (i - 1.5), Math.PI / 4, 0.05 * (i - 1.5)], s: [1, 1, 0.55] }));
      moss(stone, 0.1, 4.95, 0, 0.55, i + 7);
    }
    sg.add(stone);
    const gp = glyphPlane(1.4, glow, 70 + i * 13, glows, 0.15 + i * 0.25);
    gp.position.set(0, 2.9, 0.6);
    sg.add(gp);
    const hl = halo(glow, 3, glows, 0.15 + i * 0.25); hl.position.set(0, 2.9, 0.9); sg.add(hl);
    sg.traverse(o => { if (o.isMesh) o.userData.skillGroup = i; });
    clickables.push(sg);
    g.add(sg);
  });
  // central altar + floating orb
  g.add(mesh(cyl(1.2, 1.5, 1.1, 8), M.stoneDark, { p: [0, 0.55, -1.2] }));
  const orbMat = emissiveMat(glow, glows, 0, { idle: 0.4, peak: 3, baseColor: 0x1b3a36 });
  const orb = mesh(new THREE.SphereGeometry(0.42, 18, 12), orbMat, { p: [0, 2.0, -1.2] });
  g.add(orb);
  const oh = halo(glow, 3.5, glows, 0); oh.position.copy(orb.position); g.add(oh);
  const updates = [(t, dt, level) => { orb.position.y = 2.0 + Math.sin(t * 1.6) * 0.15; oh.position.y = orb.position.y; orb.rotation.y += dt * (0.4 + level); }];
  return { group: g, perch: new THREE.Vector3(0, 1.12, -0.25), focusY: stop.cam.focusY, clickables, updates };
}

// ---------- 3. Five Shrines ----------
function fiveShrines(stop, gltfs, glows) {
  const g = new THREE.Group();
  const roofs = [M.roofA, M.roofB, M.roofC, M.roofD, M.roofE];
  const clickables = [];
  let perch = new THREE.Vector3(0, 4.45, 0);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 4.6, z = -Math.abs(i - 2) * 1.3;
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = -(i - 2) * 0.12;
    const gltf = gltfs && (gltfs[i] || gltfs[0]);
    if (gltf) {
      const m = normalizeModel(gltf.scene.clone(true), { height: stop.height, maxWidth: 4 });
      sg.add(m);
      if (i === 2) { const p = findPerch(m); perch = new THREE.Vector3(x + p.x, p.y, z + p.z); }
      // lantern post in front
      sg.add(mesh(cyl(0.08, 0.1, 2.2, 6), M.wood, { p: [1.6, 1.1, 1.8] }));
      const lm = emissiveMat(GLOW.amber, glows, 0.2 + i * 0.35, { idle: 0.05, peak: 2.2, baseColor: 0x3a2410 });
      sg.add(mesh(new THREE.SphereGeometry(0.28, 12, 8), lm, { p: [1.6, 2.35, 1.8] }));
      const h = halo(GLOW.amber, 2.0, glows, 0.2 + i * 0.35); h.position.set(1.6, 2.35, 1.8); sg.add(h);
    } else {
      sg.add(mesh(box(2.6, 0.5, 2.6), M.stoneDark, { p: [0, 0.25, 0] }));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => sg.add(mesh(cyl(0.16, 0.2, 2.4, 6), M.stone, { p: [a * 0.95, 1.7, b * 0.95] })));
      sg.add(mesh(box(2.4, 0.25, 2.4), M.stone, { p: [0, 2.98, 0] }));
      sg.add(mesh(cone(2.1, 1.5, 4), roofs[i], { p: [0, 3.85, 0], r: [0, Math.PI / 4, 0] }));
      sg.add(mesh(cyl(0.02, 0.02, 0.6, 4), M.metal, { p: [0, 2.55, 0], shadow: false }));
      const lm = emissiveMat(GLOW.amber, glows, 0.2 + i * 0.35, { idle: 0.05, peak: 2.2, baseColor: 0x3a2410 });
      sg.add(mesh(new THREE.SphereGeometry(0.3, 12, 8), lm, { p: [0, 2.1, 0] }));
      const h = halo(GLOW.amber, 2.0, glows, 0.2 + i * 0.35); h.position.set(0, 2.1, 0); sg.add(h);
      moss(sg, -0.9, 0.5, 1.0, 0.5, i + 20);
    }
    // stepping stone in front of each shrine
    sg.add(mesh(cyl(0.7, 0.75, 0.2, 7), M.stoneLight, { p: [0, 0.1, 2.2] }));
    sg.traverse(o => { if (o.isMesh) o.userData.shrine = i; });
    clickables.push(sg);
    g.add(sg);
  }
  return { group: g, perch, focusY: stop.cam.focusY, clickables };
}

// ---------- 4. Ancient Forge ----------
function forge(stop, gltf, glows) {
  if (gltf) return genericModel(stop, gltf, glows);
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  g.add(mesh(box(9.5, 0.4, 7.5), M.stoneDark, { p: [0, 0.2, 0] }));
  g.add(mesh(box(9, 5, 0.8), M.stone, { p: [0, 2.9, -3.1] }));
  g.add(mesh(box(0.8, 4, 6), M.stone, { p: [-4.1, 2.4, 0] }));
  g.add(mesh(box(0.8, 1.6, 2.5), M.stone, { p: [-4.1, 5.2, -1.6] }));
  g.add(mesh(box(0.8, 2.2, 3), M.stone, { p: [4.1, 1.5, -1.5] }));
  g.add(mesh(box(6, 0.35, 4.5), M.stoneDark, { p: [-1.6, 5.3, -1.2], r: [0.05, 0, 0.22] }));
  // chimney
  g.add(mesh(box(1.4, 8, 1.4), M.stoneDark, { p: [3.0, 4.2, -2.6] }));
  // hearth with fire
  g.add(mesh(box(2.6, 1.2, 1.7), M.stoneGrey, { p: [-1.6, 1.0, -1.9] }));
  const fireMat = emissiveMat(GLOW.amber, glows, 0.1, { idle: 0.6, peak: 2.6, baseColor: 0x401a08 });
  const fire = mesh(cone(0.7, 1.3, 6), fireMat, { p: [-1.6, 2.2, -1.9], shadow: false });
  g.add(fire);
  const fh = halo(GLOW.amber, 3, glows, 0.1); fh.position.set(-1.6, 2.3, -1.6); g.add(fh);
  // anvil
  g.add(mesh(box(1.1, 0.7, 0.6), M.metal, { p: [1.2, 0.75, 0.6] }));
  g.add(mesh(box(1.6, 0.35, 0.7), M.metal, { p: [1.2, 1.25, 0.6] }));
  // gear on the back wall
  const gear = new THREE.Group();
  gear.position.set(1.2, 3.4, -2.6);
  gear.add(mesh(new THREE.TorusGeometry(1.4, 0.32, 6, 18), M.gold));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    gear.add(mesh(box(0.45, 0.5, 0.5), M.gold, { p: [Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0], r: [0, 0, a] }));
  }
  gear.add(mesh(cyl(0.4, 0.4, 0.5, 8), M.metal, { r: [Math.PI / 2, 0, 0] }));
  g.add(gear);
  // crystals
  const cr = rng(11);
  const crystals = [];
  for (let i = 0; i < 6; i++) {
    const cm = emissiveMat(i % 2 ? GLOW.teal : glow, glows, 0.2 + i * 0.1, { idle: 0.3, peak: 2.8, baseColor: 0x10302c });
    const side = i < 3 ? -1 : 1;
    const c = mesh(new THREE.OctahedronGeometry(0.45 + cr() * 0.4, 0), cm, { p: [side * (4.8 + cr() * 1.2), 0.7 + cr() * 0.4, 1 + cr() * 2.5], s: [0.6, 1.8, 0.6], r: [cr() * 0.4, cr(), cr() * 0.4] });
    crystals.push(c);
    g.add(c);
  }
  moss(g, -3.6, 4.4, 1.5, 0.9, 31); moss(g, 2.5, 5.4, -3.1, 1.0, 32);
  const updates = [(t, dt, level) => {
    gear.rotation.z -= dt * (0.05 + level * 0.6);
    fire.scale.set(1 + Math.sin(t * 13) * 0.08, 1 + Math.sin(t * 9.3) * 0.15 + level * 0.25, 1 + Math.cos(t * 11) * 0.08);
    crystals.forEach((c, i) => { c.position.y += Math.sin(t * 1.5 + i) * 0.0015 * level; });
  }];
  return { group: g, perch: new THREE.Vector3(3.0, 8.2, -2.6), focusY: stop.cam.focusY, updates };
}

// ---------- 5. Star Observatory ----------
function observatory(stop, gltf, glows) {
  if (gltf) return genericModel(stop, gltf, glows);
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  g.add(mesh(cyl(4.6, 5.0, 0.8, 12), M.stoneDark, { p: [0, 0.4, 0] }));
  g.add(mesh(cyl(2.4, 2.75, 7, 12), M.stone, { p: [0, 4.3, 0] }));
  g.add(mesh(cyl(2.65, 2.65, 0.4, 12), M.stoneDark, { p: [0, 7.9, 0] }));
  g.add(mesh(new THREE.SphereGeometry(2.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.stoneGrey, { p: [0, 8.1, 0] }));
  g.add(mesh(box(0.6, 2.4, 5.2), M.dark, { p: [0, 9.2, 0.2], r: [0.3, 0, 0], s: [1, 1, 0.5], shadow: false }));
  g.add(mesh(box(1.1, 2, 0.3), M.dark, { p: [0, 1.8, 2.68], shadow: false }));
  // star runes around the tower
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    const gp = glyphPlane(0.9, glow, 90 + i, glows, 0.1 + i * 0.1);
    gp.position.set(Math.sin(a) * 2.62, 5.6, Math.cos(a) * 2.62); gp.rotation.y = a;
    g.add(gp);
  }
  // armillary sphere
  g.add(mesh(cyl(0.45, 0.7, 2.4, 8), M.stoneDark, { p: [4.0, 2.0, 2.2] }));
  const arm = new THREE.Group(); arm.position.set(4.0, 4.4, 2.2); g.add(arm);
  const rings = [0, 1, 2].map(i => { const r = mesh(new THREE.TorusGeometry(1.35 - i * 0.18, 0.07, 6, 40), M.gold); arm.add(r); return r; });
  rings[1].rotation.x = Math.PI / 2; rings[2].rotation.y = Math.PI / 2;
  const core = mesh(new THREE.SphereGeometry(0.35, 16, 10), emissiveMat(glow, glows, 0, { idle: 0.4, peak: 3.5, baseColor: 0x123333 }));
  arm.add(core);
  const ah = halo(glow, 3, glows, 0); arm.add(ah);
  moss(g, -3.5, 0.85, 1.8, 1.0, 41);
  const updates = [(t, dt, level) => {
    const s = 0.15 + level * 0.9;
    rings[0].rotation.y += dt * s; rings[1].rotation.z += dt * s * 0.7; rings[2].rotation.x += dt * s * 1.2;
  }];
  return { group: g, perch: new THREE.Vector3(0, 10.62, -0.6), focusY: stop.cam.focusY, updates };
}

// ---------- 6. Watchtower ----------
function watchtower(stop, gltf, glows) {
  const g = new THREE.Group();
  let top;
  if (gltf) {
    const m = normalizeModel(gltf.scene, { height: stop.height - 1.5, maxWidth: 10 });
    g.add(m);
    top = findPerch(m);
  } else {
    g.add(mesh(box(5.4, 1, 5.4), M.stoneDark, { p: [0, 0.5, 0] }));
    g.add(mesh(box(4.2, 6, 4.2), M.stone, { p: [0, 4, 0] }));
    g.add(mesh(box(3.7, 5, 3.7), M.stoneLight, { p: [0, 9.5, 0], r: [0, 0.04, 0] }));
    g.add(mesh(box(3.3, 3.8, 3.3), M.stone, { p: [0, 13.9, 0] }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      if (i === 3) continue; // a broken crenel
      g.add(mesh(box(0.7, 0.8, 0.7), M.stoneDark, { p: [Math.cos(a) * 1.45, 16.2, Math.sin(a) * 1.45] }));
    }
    [[0, 4.5], [0, 9.8], [0, 13.6]].forEach(([x, y]) => g.add(mesh(box(0.7, 1.3, 0.2), M.dark, { p: [x, y, 2.12 - (y > 9 ? 0.26 : 0) - (y > 13 ? 0.2 : 0)], shadow: false })));
    // fallen blocks
    g.add(mesh(box(1, 0.8, 0.8), M.stone, { p: [3.6, 0.4, 1.8], r: [0, 0.6, 0.2] }));
    g.add(mesh(box(0.8, 0.7, 0.9), M.stoneDark, { p: [-3.2, 0.35, 2.6], r: [0.2, 1.1, 0] }));
    // vines
    for (let i = 0; i < 5; i++) g.add(mesh(box(0.18, 3 + i % 3, 0.12), M.leaf2, { p: [-1.6 + i * 0.8, 8 + (i % 2) * 2, 1.9 + (i > 2 ? 0 : 0.0) + 0.02], shadow: false }));
    moss(g, 1.4, 15.8, 1.2, 0.6, 51);
    top = new THREE.Vector3(0, 15.8, 0);
  }
  // beacon
  const b = new THREE.Group(); b.position.copy(top); g.add(b);
  b.add(mesh(cyl(0.95, 0.55, 0.8, 8), M.metal, { p: [0, 0.4, 0] }));
  const fireMat = emissiveMat(GLOW.amber, glows, 0.2, { idle: 0.15, peak: 3, baseColor: 0x3a1606 });
  const fire = mesh(cone(0.65, 1.7, 7), fireMat, { p: [0, 1.5, 0], shadow: false });
  b.add(fire);
  const fh = halo(GLOW.amber, 4.5, glows, 0.2); fh.position.set(0, 1.6, 0); b.add(fh);
  const updates = [(t, dt, level) => {
    const k = 0.25 + Math.min(level, 1.4) * 0.75;
    fire.scale.set(k * (1 + Math.sin(t * 12) * 0.08), k * (1 + Math.sin(t * 8.7) * 0.18), k * (1 + Math.cos(t * 10) * 0.08));
  }];
  return { group: g, perch: new THREE.Vector3(top.x + 0.95, top.y + 0.85, top.z + 0.15), focusY: stop.cam.focusY, updates };
}

// ---------- 7. Relic Vault ----------
function vault(stop, gltf, glows) {
  if (gltf) return genericModel(stop, gltf, glows);
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  g.add(mesh(new THREE.SphereGeometry(6.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.mossDark, { p: [0, 0, -3.2], s: [1, 0.75, 1] }));
  [-2.3, 2.3].forEach(x => g.add(mesh(box(1.3, 5.6, 1.3), M.stone, { p: [x, 2.8, 2.6] })));
  g.add(mesh(box(6.4, 1.2, 1.6), M.stoneLight, { p: [0, 6.2, 2.6] }));
  g.add(mesh(box(3.3, 4.9, 0.4), M.dark, { p: [0, 2.45, 2.2], shadow: false }));
  [-1.8, 0, 1.8].forEach((x, i) => { const gp = glyphPlane(0.85, glow, 120 + i, glows, 0.1 + i * 0.12); gp.position.set(x, 6.2, 3.42); g.add(gp); });
  // altar + golden idol
  g.add(mesh(box(2.2, 1.0, 1.3), M.stoneDark, { p: [0, 0.5, 5.3] }));
  const idol = new THREE.Group(); idol.position.set(0, 1.0, 5.3); g.add(idol);
  idol.add(mesh(cyl(0.3, 0.45, 0.9, 8), M.gold, { p: [0, 0.45, 0] }));
  idol.add(mesh(new THREE.SphereGeometry(0.32, 14, 10), M.gold, { p: [0, 1.15, 0] }));
  const ih = halo(glow, 3, glows, 0.3); ih.position.set(0, 1.9, 5.3); g.add(ih);
  // chests
  const lids = [];
  [-3.4, 3.4].forEach((x, i) => {
    const c = new THREE.Group(); c.position.set(x, 0, 4.6); c.rotation.y = -Math.sign(x) * 0.4; g.add(c);
    c.add(mesh(box(1.3, 0.75, 0.85), M.wood, { p: [0, 0.38, 0] }));
    c.add(mesh(box(1.34, 0.12, 0.89), M.gold, { p: [0, 0.6, 0] }));
    const inside = mesh(box(1.1, 0.1, 0.65), emissiveMat(GLOW.amber, glows, 0.4 + i * 0.2, { idle: 0, peak: 3, baseColor: 0x6a4a10 }), { p: [0, 0.74, 0], shadow: false });
    c.add(inside);
    const hinge = new THREE.Group(); hinge.position.set(0, 0.76, -0.42); c.add(hinge);
    const lid = mesh(new THREE.CylinderGeometry(0.43, 0.43, 1.3, 10, 1, false, 0, Math.PI), M.wood, { p: [0, 0, 0.42], r: [0, 0, Math.PI / 2] });
    hinge.add(lid);
    lids.push(hinge);
  });
  // coins
  const cr = rng(17);
  for (let i = 0; i < 24; i++) {
    g.add(mesh(cyl(0.16, 0.16, 0.05, 10), M.gold, { p: [(cr() - 0.5) * 8, 0.05 + cr() * 0.04, 4 + cr() * 3], r: [cr() * 0.3, 0, cr() * 0.3], shadow: false }));
  }
  const updates = [(t, dt, level) => {
    lids.forEach(l => { l.rotation.x = -Math.min(level, 1) * 1.1; });
    idol.rotation.y += dt * 0.3 * level;
  }];
  return { group: g, perch: new THREE.Vector3(0, 6.8, 2.6), focusY: stop.cam.focusY, updates };
}

// ---------- 8. Messenger Shrine ----------
function messenger(stop, gltf, glows) {
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  if (gltf) {
    g.add(normalizeModel(gltf.scene, { height: stop.height, maxWidth: 7 }));
  } else {
    g.add(mesh(cyl(2.4, 2.6, 0.6, 10), M.stoneDark, { p: [0, 0.3, 0] }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      g.add(mesh(cyl(0.18, 0.22, 3, 6), M.stone, { p: [Math.cos(a) * 1.8, 2.1, Math.sin(a) * 1.8] }));
    }
    g.add(mesh(cyl(2.2, 2.2, 0.3, 10), M.stone, { p: [0, 3.7, 0] }));
    g.add(mesh(new THREE.SphereGeometry(2.1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), M.roofE, { p: [0, 3.85, 0] }));
    g.add(mesh(cone(0.3, 1, 6), M.gold, { p: [0, 6.3, 0] }));
    const orb = mesh(new THREE.SphereGeometry(0.4, 14, 10), emissiveMat(glow, glows, 0, { idle: 0.4, peak: 3, baseColor: 0x123333 }), { p: [0, 1.6, 0] });
    g.add(orb);
    const oh = halo(glow, 3, glows, 0); oh.position.copy(orb.position); g.add(oh);
  }
  // perch post
  g.add(mesh(cyl(0.14, 0.18, 3.3, 6), M.wood, { p: [3.4, 1.65, 1.4] }));
  g.add(mesh(cyl(0.08, 0.08, 1.7, 6), M.wood, { p: [3.4, 3.25, 1.4], r: [0, 0, Math.PI / 2] }));
  // scroll table
  g.add(mesh(box(1.6, 0.9, 0.9), M.stone, { p: [-3.4, 0.45, 1.3] }));
  for (let i = 0; i < 3; i++) {
    g.add(mesh(cyl(0.13, 0.13, 0.9, 8), M.cream, { p: [-3.85 + i * 0.45, 1.03, 1.3], r: [Math.PI / 2, 0, 0.1 * i] }));
    g.add(mesh(cyl(0.14, 0.14, 0.12, 8), M.cloth, { p: [-3.85 + i * 0.45, 1.03, 1.3], r: [Math.PI / 2, 0, 0.1 * i] }));
  }
  // little messenger birds that take off when the shrine wakes
  const birds = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group();
    b.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), M.cream, { s: [1, 0.9, 1.3] }));
    const wl = mesh(new THREE.PlaneGeometry(0.4, 0.16), M.cream, { p: [0.2, 0.02, 0], shadow: false });
    const wr = mesh(new THREE.PlaneGeometry(0.4, 0.16), M.cream, { p: [-0.2, 0.02, 0], shadow: false });
    wl.material = wr.material = new THREE.MeshStandardMaterial({ color: 0xf3ead2, side: THREE.DoubleSide, flatShading: true });
    b.add(wl, wr);
    b.userData = { wl, wr, a0: (i / 4) * Math.PI * 2, home: new THREE.Vector3(Math.cos(i * 1.6) * 1.2, 6.0, Math.sin(i * 1.6) * 1.2) };
    b.position.copy(b.userData.home);
    g.add(b);
    birds.push(b);
  }
  const updates = [(t, dt, level) => {
    const fly = Math.min(level, 1);
    birds.forEach((b, i) => {
      const u = b.userData;
      const a = u.a0 + t * (0.8 + i * 0.1);
      const target = new THREE.Vector3(Math.cos(a) * (4 + i * 0.6), 7.5 + Math.sin(t * 1.3 + i) * 1.2 + i * 0.5, Math.sin(a) * (4 + i * 0.6));
      b.position.lerpVectors(u.home, target, fly);
      if (fly > 0.05) b.rotation.y = -a; // tangent of the circle
      const flap = Math.sin(t * 18 + i) * 0.9 * fly;
      u.wl.rotation.z = flap; u.wr.rotation.z = -flap;
    });
  }];
  return { group: g, perch: new THREE.Vector3(3.4, 3.35, 1.4), focusY: stop.cam.focusY, updates };
}

// ---------- any downloaded model without special handling ----------
function genericModel(stop, gltf, glows) {
  const g = new THREE.Group();
  const glow = GLOW[stop.glow];
  const m = normalizeModel(gltf.scene, { height: stop.height, maxWidth: stop.height * 1.6 });
  g.add(m);
  const box3 = new THREE.Box3().setFromObject(m);
  const r = Math.max(box3.max.x, box3.max.z, 2) + 0.8;
  // floating glyphs circle the model when it wakes
  const ring = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const gp = glyphPlane(1.0, glow, 200 + i, glows, 0.1 + i * 0.1);
    const a = (i / 6) * Math.PI * 2;
    gp.position.set(Math.cos(a) * r, stop.height * 0.45, Math.sin(a) * r);
    gp.rotation.y = -a + Math.PI / 2;
    ring.add(gp);
  }
  g.add(ring);
  const perch = findPerch(m).add(new THREE.Vector3(0, 0.05, 0));
  const updates = [(t, dt, level) => { ring.rotation.y += dt * (0.05 + level * 0.25); }];
  return { group: g, perch, focusY: stop.cam.focusY, updates };
}

const BUILDERS = {
  nest: elderTree, education: temple, skills: runeStones, experience: fiveShrines, projects: forge,
  research: observatory, leadership: watchtower, achievements: vault, contact: messenger,
};

export function buildRuin(stop, gltf) {
  const glows = [];
  const built = BUILDERS[stop.key](stop, gltf, glows);
  // glowing rune circle on the ground
  const radius = stop.key === 'experience' ? 13 : stop.key === 'nest' ? 9 : 8;
  const ringMat = new THREE.MeshBasicMaterial({
    map: runeRingTexture(stop.angle), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    color: new THREE.Color(GLOW[stop.glow]), toneMapped: false, opacity: 0.12,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.renderOrder = 2;
  built.group.add(ring);
  const ringBase = new THREE.Color(GLOW[stop.glow]);
  glows.push({ delay: 0, apply: v => { ringMat.opacity = 0.1 + Math.min(v, 1.3) * 0.5; ringMat.color.copy(ringBase).multiplyScalar(0.5 + v * 0.9); } });
  built.updates = built.updates || [];
  built.updates.push((t, dt) => { ring.rotation.z += dt * 0.03; });
  built.glows = glows;
  built.clickables = built.clickables || [built.group];
  built.group.traverse(o => { if (o.isMesh && o.userData.stopKey === undefined) o.userData.stopKey = stop.key; });
  return built;
}

// a model is used for skills/experience in several copies: these names are tried
export function modelNamesFor(stop) {
  if (stop.key === 'experience') return ['shrine', 'shrine_1', 'shrine_2', 'shrine_3', 'shrine_4', 'shrine_5'];
  return [stop.model];
}

export function pickGltf(stop, loaded) {
  if (stop.key === 'experience') {
    const list = [1, 2, 3, 4, 5].map(i => loaded['shrine_' + i]).map(x => x || loaded.shrine || null);
    return list.some(Boolean) ? list : null;
  }
  return loaded[stop.model] || null;
}
