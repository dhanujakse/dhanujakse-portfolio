import * as THREE from 'three';
import { heightAt } from './world/terrain.js';
import { WORLD } from './config.js';

// A closed curve through every perch. For each stop there are 5 control points:
// approach, perch, depart, mid1, mid2 (mid points are halfway to the next stop, above the old road).
const PER_STOP = 5;
const DIV_PER_POINT = 64;

export class FlightPath {
  constructor(stops, perches) {
    const n = stops.length;
    this.n = n;
    const pts = [];
    for (let k = 0; k < n; k++) {
      const P = perches[k];
      const prev = perches[(k - 1 + n) % n], next = perches[(k + 1) % n];
      const toPrev = new THREE.Vector3(prev.x - P.x, 0, prev.z - P.z).normalize();
      const toNext = new THREE.Vector3(next.x - P.x, 0, next.z - P.z).normalize();
      pts.push(P.clone().addScaledVector(toPrev, 2.4).add(new THREE.Vector3(0, 1.4, 0)));
      pts.push(P.clone());
      pts.push(P.clone().addScaledVector(toNext, 2.4).add(new THREE.Vector3(0, 1.4, 0)));

      const a0 = stops[k].angle, a1raw = stops[(k + 1) % n].angle;
      const a1 = a1raw > a0 ? a1raw : a1raw + 360;
      [1 / 3, 2 / 3].forEach((t, j) => {
        const ang = THREE.MathUtils.degToRad(a0 + (a1 - a0) * t);
        const rad = stops[k].radius + (stops[(k + 1) % n].radius - stops[k].radius) * t + (j === 0 ? 2.2 : -2.2) * (k % 2 ? 1 : -1);
        const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
        const ground = heightAt(x, z);
        const y = Math.max(ground + WORLD.flightHeight + (j ? 0.8 : -0.4), P.y + (next.y - P.y) * t + 1.5);
        pts.push(new THREE.Vector3(x, y, z));
      });
    }
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    this.curve.arcLengthDivisions = pts.length * DIV_PER_POINT;
    const lengths = this.curve.getLengths();
    this.total = lengths[lengths.length - 1];
    this.stopS = [];
    for (let k = 0; k < n; k++) this.stopS.push(lengths[(k * PER_STOP + 1) * DIV_PER_POINT] / this.total);
  }

  wrap(s) { return ((s % 1) + 1) % 1; }
  point(s, target = new THREE.Vector3()) { return this.curve.getPointAt(this.wrap(s), target); }
  tangent(s, target = new THREE.Vector3()) { return this.curve.getTangentAt(this.wrap(s), target); }

  // travel plan from stop a to stop b: direction and distance (as arc fraction)
  route(a, b, preferDir = 0) {
    const sa = this.stopS[a], sb = this.stopS[b];
    const fwd = this.wrap(sb - sa), back = this.wrap(sa - sb);
    let dir = preferDir || (fwd <= back ? 1 : -1);
    const delta = dir > 0 ? fwd : back;
    return { s0: sa, dir, delta, length: delta * this.total };
  }

  // halfway between stop k and the next, for arches
  midS(k) {
    const a = this.stopS[k], b = this.stopS[(k + 1) % this.n];
    return this.wrap(a + this.wrap(b - a) / 2);
  }
}
