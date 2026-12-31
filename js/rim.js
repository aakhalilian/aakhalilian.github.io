// The outer side of the streets round the old city. A street has two sides: pavement, parking and lamps here too, a park along the canal, a walk along the beach.
// Only the numbers are used by world.js to know how high the ground is; the rest are extra methods for World.
import * as THREE from '../lib/three.js';
import { rng } from './textures.js';

const KERB = .15, OUT = 296, WIDE = 300, N = -242.6, S = 260, WALK = -334, QUAY = -343.6; // the canal park runs from the bridge to the beach, WALK: where its lawn ends and the walk along the water begins
// Pavements: [x0, x1, z0, z1]. In the east it is open where a street runs into the car park and where the airport's own road begins
export const RIM = [[-WIDE, -OUT, N, 264], [-OUT, -9.2, S, 264], [9.2, OUT, S, 264], [-OUT, 279.8, -264, -260], ...[[-171.8, -117.4], [-98.6, -44], [-28, 28], [44, 100], [116, 170.6], [189.4, 264]].map(([a, b]) => [OUT, WIDE, a, b])];
const PATHS = [-180, -108, -36, 36, 108, 180], JUMP = { x: -322, z: -40 };
export const onRim = (x, z) => { if (x > -OUT && x < OUT && z > -260 && z < S) return false; if (x < -WIDE) return x >= -344 && z > N && z <= S; for (const [a, b, c, d] of RIM) if (x >= a && x <= b && z >= c && z <= d) return true; return false; };
export const Rim = {
  rim() {
    const keep = this.r, { pave, roof } = this.B, lawn = (x0, x1, z0, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), m = new THREE.Mesh(g, this.meadowMat); m.receiveShadow = true; this.scene.add(m); };
    const r = this.r = rng(4711); lawn(-344, 344, -274, -260, 0); lawn(-344, -OUT, -260, N, 0); { let z = N; for (const p of [...PATHS, S + 2.2]) { lawn(WALK, -WIDE, z, p - 2.2, KERB); z = p + 2.2; } } // the same grass as on the hill, with gaps for the paths: two sheets at one height flicker
    for (const [a, b, c, d] of RIM) { pave.walls((a + b) / 2, -.05, (c + d) / 2, b - a, KERB + .05, d - c, '#a9a8a2', l => [0, 0, l * .125, .02]); pave.top((a + b) / 2, KERB, (c + d) / 2, b - a, d - c, '#b9b8b2'); }
    const mid = i => -216 + i * 72; for (let j = 0; j < 7; j++) { this.street(-324, mid(j), 1, 0, 'legacy', false, 0, -1, j); if (j) this.street(324, mid(j), -1, 0, 'port', false, 0, 8, j); } for (let i = 0; i < 8; i++) { const x = -252 + i * 72; this.street(x, -288, 0, 1, 'heights', false, 0, i, -1); this.street(x, 288, 0, -1, 'beach', false, 0, i, 7); }
    this.canalPark(r, pave, roof); this.r = keep;
  },
  canalPark(r, pave, roof) {
    const flat = (x0, x1, z0, z1, c, y = KERB + .012) => pave.top((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, z1 - z0, c), clear = z => PATHS.every(p => Math.abs(p - z) > 5.2) && Math.abs(z - JUMP.z) > 25, stone = '#b7b0a3';
    flat(QUAY, WALK, N + 1, S, '#c4bba8'); roof.box(WALK, KERB, (N + S) / 2, .3, .09, S - N, stone); roof.box((WALK - WIDE) / 2, KERB - .6, N, WIDE + WALK + 44, .66, .3, stone); for (const z of PATHS) flat(WALK, -WIDE, z - 2.2, z + 2.2, '#c9bfae');
    flat(-331, -313, JUMP.z - 21, JUMP.z + 21, '#a9a59b', KERB + .04); // room to run up to the ramp
    for (let z = -232, i = 0; z < 254; z += 11, i++) for (const [x, s] of [[-307, .8], [-317.5, 1], [-328, .85]]) { const X = x + (r() - .5) * 4, Z = z + (r() - .5) * 5 + (x === -317.5 ? 5 : 0); if (!clear(Z) || r() < (x === -317.5 ? .55 : .22)) continue; this.trees.push({ x: X, z: Z, y: KERB - .05, s: s + r() * .4, street: true }); }
    for (const z of PATHS) for (const f of [-1, 1]) { this.planter(-311, z + f * 4.6, .5, 2.6); this.props.push({ t: 'bench', x: -320, z: z + f * 3.1, a: f > 0 ? Math.PI : 0 }); }
    for (let z = -230, i = 0; z < 252; z += 12, i++) {
      if (i % 2) this.props.push({ t: 'bench', x: -336.2, z, a: -Math.PI / 2 }); else if (i % 4 === 0) this.lamps.push({ x: -335, z, y: KERB, a: -Math.PI / 2, zn: '' }); else this.props.push({ t: ['scope', 'cafe', 'bin', 'cafeb', 'cart'][(i / 2 | 0) % 5], x: i % 8 === 2 ? -342 : -337.5, z, a: -Math.PI / 2 });
      roof.geo(new THREE.CylinderGeometry(.2, .26, .62, 10).translate(-343.1, KERB + .31, z + 5), '#33373b'); roof.geo(new THREE.CylinderGeometry(.31, .31, .12, 10).translate(-343.1, KERB + .64, z + 5), '#33373b'); this.col.round(-343.1, z + 5, .3, .9);
    }
  },
};
