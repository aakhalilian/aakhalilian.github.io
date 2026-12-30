// Works out what can be in the picture, so the rest of the city is never sent to the graphics card.
// Something counts as seen when it, or the shadow it throws, reaches into the view. Nothing you can see is left out.
import * as THREE from '../lib/three.js';

export class Sight {
  constructor() { this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.p = new Float32Array(30); this.sets = []; this.all = false; this.ready = false; }
  // Call once a frame, after the camera has moved. sun: where the light comes from
  look(cam, sun, shadows) {
    cam.updateMatrixWorld(); this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem); const y = Math.max(sun.y, .09), dx = shadows ? -sun.x / y : 0, dz = shadows ? -sun.z / y : 0, k = shadows ? 1 : 0;
    this.f.planes.forEach(({ normal: n, constant: c }, i) => { this.p.set([n.x, n.y, n.z, c, n.x * dx - n.y * k + n.z * dz], i * 5); }); this.ready = true; // the last number: how fast a shadow heads into the view, per metre of height
  }
  // Is a ball at x, y, z with this radius in view, or the shadow it throws on its way down to the ground?
  sees(x, y, z, r, casts = true) {
    if (this.all || !this.ready) return true; const o = this.also; if (o && Math.hypot(x - o.x, y - o.y, z - o.z) < o.r + r) return true; /* seen in the mirror */ const p = this.p, h = casts ? Math.max(0, y + r + 8) : 0; for (let i = 0; i < 30; i += 5) { const d = p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3]; if (d < -r && d + p[i + 4] * h < -r) return false; } return true;
  }
  // From now on only draw the copies of this mesh that are seen. Moving or colouring one of them works as before.
  keep(m, extra = 0) {
    const n = m.count, all = m.instanceMatrix.array.slice(), tint = m.instanceColor?.array.slice(), ball = new Float32Array(n * 4), v = new THREE.Vector3(), q = new THREE.Matrix4(); if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const S = m.geometry.boundingSphere;
    const s = { m, n, all, tint, ball, map: new Int32Array(n).fill(-1), shown: -1, stale: true }, measure = i => { q.fromArray(all, i * 16); v.copy(S.center).applyMatrix4(q); ball.set([v.x, v.y, v.z, S.radius * q.getMaxScaleOnAxis() + extra], i * 4); };
    for (let i = 0; i < n; i++) measure(i); m.setMatrixAt = (i, a) => { a.toArray(all, i * 16); measure(i); s.stale = true; }; this.sets.push(s);
  }
  cull() {
    for (const s of this.sets) {
      const { m, n, all, tint, ball, map } = s; let k = 0, same = !s.stale; for (let i = 0, b = 0; i < n; i++, b += 4) if (this.sees(ball[b], ball[b + 1], ball[b + 2], ball[b + 3])) { if (map[k] !== i) { map[k] = i; same = false; } k++; }
      if (same && k === s.shown) continue; m.count = k; m.visible = k > 0; s.shown = k; if (same || !k) continue; s.stale = false;
      const M = m.instanceMatrix, a = M.array; for (let j = 0; j < k; j++) for (let c = 0, from = map[j] * 16, to = j * 16; c < 16; c++) a[to + c] = all[from + c]; M.clearUpdateRanges(); M.addUpdateRange(0, k * 16); M.needsUpdate = true;
      if (tint) { const C = m.instanceColor, a = C.array; for (let j = 0; j < k; j++) for (let c = 0, from = map[j] * 3, to = j * 3; c < 3; c++) a[to + c] = tint[from + c]; C.clearUpdateRanges(); C.addUpdateRange(0, k * 3); C.needsUpdate = true; }
    }
  }
}

// Cut one city-sized mesh into squares that three.js can leave out one by one. They still share the same corners.
export function split(mesh, size) {
  const g = mesh.geometry, I = g.index.array, P = g.attributes.position.array, cells = new Map(); for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, k = Math.floor((P[a] + P[b] + P[c]) / 3 / size) * 4096 + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 3 / size); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(I[i], I[i + 1], I[i + 2]);
  }
  const lo = new THREE.Vector3(), hi = new THREE.Vector3(), v = new THREE.Vector3(); return [...cells.values()].map(l => {
    const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(l); lo.setScalar(1e9); hi.setScalar(-1e9); for (const i of l) { v.fromArray(P, i * 3); lo.min(v); hi.max(v); }
    q.boundingBox = new THREE.Box3(lo.clone(), hi.clone()); q.boundingSphere = q.boundingBox.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.renderOrder = mesh.renderOrder; return m;
  });
}
