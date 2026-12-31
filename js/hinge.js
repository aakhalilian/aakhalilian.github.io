// Doors that open. The door is cut out of the car's own bodywork, along the line painted on it, so it always fits and keeps its colour, dents and glass.
// Only the one car you are getting in or out of is drawn this way: a shell with a hole and a cabin behind it, and the door on its hinge.
import * as THREE from '../lib/three.js';
import { corners, shape, split, fan } from './cut.js';
import { TYPES, model, doorway, pit, tint, V } from './models.js';

const DARK = '#1b1d21', LINING = '#34383e', done = {}, work = {};
const col = new THREE.Color(), rgb = hex => { col.set(hex); return [col.r, col.g, col.b]; }, isHue = (c, h) => Math.abs(c[8] - h[0]) + Math.abs(c[9] - h[1]) + Math.abs(c[10] - h[2]) < .004;
// The inside of a skin: the same faces a little further in, turned round
function lining(list, d, hex, keep) { const h = rgb(hex), out = []; for (let i = 0; i < list.length; i += 3) { const T = [list[i], list[i + 2], list[i + 1]]; if (keep && !keep(T.reduce((s, c) => s + c[2], 0) / 3, T)) continue; for (const c of T) out.push([c[0] - c[3] * d, c[1] - c[4] * d, c[2] - c[5] * d, -c[3], -c[4], -c[5], .004, .004, ...h, .85, 0, 0, 0]); } return out; }
// The thickness of the metal along a cut, seen from both sides
function rim(edge, d) { const out = []; for (const [a, b] of edge) { const n = V(a[0] - b[0], a[1] - b[1], a[2] - b[2]).cross(V(a[3], a[4], a[5])).normalize(), at = (c, k, s) => [c[0] - c[3] * k, c[1] - c[4] * k, c[2] - c[5] * k, n.x * s, n.y * s, n.z * s, .004, .004, 1, 1, 1]; for (const s of [1, -1]) { const q = [at(a, 0, s), at(b, 0, s), at(b, d, s), at(a, d, s)]; if (s < 0) q.reverse(); const f = V(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]).cross(V(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2])); if (f.x * n.x * s + f.y * n.y * s + f.z * n.z * s < 0) q.reverse(); fan(q, out); } } return out; }
// Furniture
function solid(g, hex, inward) { const q = corners(tint(g, hex), 'rest'); for (const c of q) c[11] = .8; return inward ? lining(q, 0, hex) : q; }
const box = (w, h, d, x, y, z, hex, rx = 0, inward) => solid(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), hex, inward);
function sheet(P, hex) { const g = new THREE.BufferGeometry(), p = []; for (let i = 1; i < P.length - 1; i++) p.push(...P[0], ...P[i], ...P[i + 1], ...P[0], ...P[i + 1], ...P[i]); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return solid(g, hex); }
const chair = (x, y, z, hex, base) => [...box(.48, .13, .5, x, y - .07, z + .06, hex), ...box(.46, .62, .13, x, y + .28, z - .26, hex, -.2), ...box(.26, .16, .09, x, y + .64, z - .35, hex, -.2), ...(y - .13 > base ? box(.36, y - .13 - base, .4, x, (y - .13 + base) / 2, z + .04, DARK) : [])];
const wheel = (x, y, z) => [...solid(new THREE.TorusGeometry(.18, .018, 6, 20).rotateX(-.45).translate(x, y, z), '#101114'), ...box(.32, .035, .02, x, y, z, '#101114', -.45), ...box(.05, .05, .24, x, y - .05, z + .13, '#101114', .45)];

const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4();
const pivot = (m, x, y, z, turn) => m.makeTranslation(x, y, z).multiply(turn).multiply(A.makeTranslation(-x, -y, -z));
// { shell, leaves: [{ body, rest, set(a, m) }] }. set() puts the door a (0 to 1) of the way open into m. Nothing if there is no door on that side
// Cutting takes a moment the first time. With bit it does one small step per call, so it can be ready before you get there
export function doored(type, side, bit) {
  const t = TYPES[type]; if (t.bike || t.bus && side > 0) return null; const key = t.armour ? type : type + side; if (done[key]) return done[key];
  const w = work[key] ||= t.bus ? coach(type) : t.armour ? canopy(type) : door(type, side); let q; do q = w.next(); while (!q.done && !bit); if (!q.done) return null; delete work[key]; return done[key] = q.value;
}
const pack = (id, g, body, rest) => ({ id, body: shape(body, 'body'), rest: shape(rest, 'rest'), lamp: g?.lamp, wheel: g?.wheel, hubs: g?.hubs });

function* door(type, side) {
  const g = model(type), t = g.t, { a, b, low, sit, seat, floor, back } = doorway(t), F = g.fit, w = t.W / 2, tall = t.glassFrom || t.cargo, isSkin = c => c[6] > .01 || c[7] > .01, sill = t.c + .1, ins = z => F.hw(z) - .1;
  const across = c => c[0] * side - (t.open ? pit(t).w - .023 : t.W * .25), rules = [c => c[2] - a, c => b - c[2], c => Math.hypot(c[2] - t.wb[1], c[1] - t.r) - t.r - .1, c => t.open ? Math.max(.875 + pit(t).y - c[1], (Math.abs(c[0]) - pit(t).w - .085) * 5) : F.line(c[2]) - .035 - c[1]];
  const skin = split(corners(g.body, 'body'), [...rules, c => isSkin(c) ? Math.min(c[7] - .2, low ? c[1] - low : 1) : 1, across, c => isSkin(c) && !t.open ? .718 - c[7] : 1], 5); yield; const whole = corners(g.rest, 'rest'); yield; const rest = split(whole, [...rules, across, c => isHue(c, BLOCK) ? -1 : 1, c => c[1] - Math.max(sill, low)]);
  yield;
  // The shell: no bonnet under the roof any more, no floor block, but a lining, seats, a dashboard and a wheel
  const hull = t.open ? skin.outside : split(skin.outside, [c => isSkin(c) ? c[7] - .718 : -1, c => c[2] - back, c => b - c[2]]).outside; yield; const inner = t.open ? rest.outside : split(rest.outside, [c => c[2] - back, c => b - c[2], c => t.W * .5 - .25 - Math.abs(c[0]), c => c[1] - floor, c => t.belt - .02 - c[1]]).outside;
  yield; const near = (z, T) => z > back - .1 && (!isSkin(T[0]) || z < b + .12) && !T.some(c => Math.hypot(c[2] - t.wb[1], c[1] - t.r) < t.r + .1), top = t.belt, H = t.hyper ? '#4a2f24' : '#5b6068', o = t.W * .2, roof = z => (F.line ? F.line(z) : 0) - .05, up = z => F.hw(z) * F.top(z) - .05;
  if (!t.open) /* the windows are left clear from inside */ inner.push(...lining(hull, .04, DARK, near), ...box(ins((back + b) / 2) * 2, .04, b - back, 0, floor, (back + b) / 2, DARK), ...sheet([[-ins(b), floor, b], [ins(b), floor, b], [ins(b), top, b], [-ins(b), top, b]], DARK), ...sheet([[-ins(back), floor, back], [ins(back), floor, back], [ins(back) - .06, top, back], [-ins(back) + .06, top, back]], DARK));
  const ledge = (s, z0, z1) => box(.1, .13, z1 - z0, s * (Math.min(F.hw(z0), F.hw(z1)) * (tall ? .91 : .87) - .06), t.belt - .02, (z0 + z1) / 2, LINING);
  if (!t.open) { inner.push(...sheet([[-ins(back) + .06, top - .02, back], [ins(back) - .06, top - .02, back], [up(back), roof(back), back], [-up(back), roof(back), back]], DARK), ...ledge(-side, back, b + .1), ...box(ins(b) * 2 - .06, .2, .3, 0, t.belt - .13, b - .1, LINING), ...wheel(o, Math.min(t.belt + .02, seat + .42), b - .36), ...chair(o, seat - .06, sit, H, floor), ...chair(-o, seat - .06, sit, H, floor), ...box(.2, .2, .8, 0, floor + .12, sit + .35, LINING)); }
  if (tall) for (const s of [-1, 1]) inner.push(...box(.02, t.r + .2, t.r * 2 + .2, s * (w - (t.twin ? .36 : .3)), t.r * 1.5 + .1, t.wb[1], DARK)); // the inner side of the wheel arches
  yield;
  // The door: skin, the metal's thickness, a lining with an armrest and a handle
  const x = side * (F.hw((a + b) / 2) - .1), arm = Math.min(t.belt - .2, seat + .12), leaf = pack(type + 'D' + side, null, [...skin.inside, ...rim(skin.edge, .06)], [...rest.inside, ...(t.open ? [] : ledge(side, a + .03, b - .05)), ...lining(skin.inside, .06, LINING), ...lining(rest.inside.filter((c, i, l) => isHue(l[i - i % 3], GLASS)), .02, DARK), ...box(.07, .05, Math.min(.6, (b - a) * .5), x, arm, (a + b) / 2 - .08, DARK), ...box(.02, .03, .13, x - side * .02, arm + .13, (a + b) / 2 + .16, '#aeb6bd')]);
  const wide = Math.asin(Math.min(.93, 1.2 / (b - a))), px = side * (F.hw(b) - .05), E = new THREE.Euler(0, 0, 0, 'ZYX'), lift = t.hyper === 2 ? 'up' : t.hyper === 4 ? 'wing' : '';
  // Most doors swing. On the wedge they tip straight up, and on the orange one up and out
  leaf.set = (k, m) => lift === 'up' ? pivot(m, px, t.belt - .12, b - .06, B.makeRotationFromEuler(E.set(1.08 * k, 0, -side * .1 * k))).premultiply(A.makeTranslation(side * .07 * Math.min(1, k * 4), 0, 0)) : lift === 'wing' ? pivot(m, px, t.belt - .05, b - .06, B.makeRotationFromEuler(E.set(.62 * k, -side * .62 * k, side * .42 * k))) : pivot(m, px, 0, b, B.makeRotationY(-side * wide * k));
  yield; return { shell: pack(type + 'S' + side, g, [...hull, ...rim(skin.edge, .05)], inner), leaves: [leaf] };
}

// The bus: two leaves by the kerb that slide apart
function* coach(type) {
  const g = model(type), w = g.t.W / 2, z0 = 3.58, z1 = 4.66, mid = 4.12, rules = [c => c[2] - z0, c => z1 - c[2], c => c[1] - .68, c => 2.56 - c[1], c => -c[0] - w + .3], shelf = [c => w - .1 - Math.abs(c[0]), c => c[2] - 2.46, c => 5.34 - c[2], c => c[1] - .68, c => 2.64 - c[1]], skin = split(corners(g.body, 'body'), rules, 4), all = corners(g.rest, 'rest'); yield; const rest = split(all, rules, 4); yield; const panes = rest.inside.filter((c, i, l) => isHue(l[i - i % 3], GLASS)), leaves = [-1, 1].map(s => {
    const q = split(panes, [c => (c[2] - mid) * s]).inside, z = mid + s * .27, L = pack(type + 'D' + s, null, box(.01, .01, .01, -w + .1, 1.5, z, '#fff').map(c => c.slice(0, 11)), [...q, ...lining(q, .03, DARK), ...box(.05, 1.86, .04, -w + .02, 1.62, mid + s * .02, '#101216'), ...box(.05, .05, .5, -w + .02, .72, z, '#101216')]); L.set = (k, m) => m.makeTranslation(-.075 * Math.min(1, k * 4), 0, s * .5 * k); return L;
  });
  yield; const inside = split(rest.outside, shelf).outside; yield; const inner = [...inside, ...box(g.t.W - .16, 2.0, 2.9, 0, 1.66, 3.9, '#8d949a', 0, true), ...box(.7, .02, 1.0, -w + .45, .69, mid, '#f2c230'), ...box(.5, .12, .5, .62, 1.12, 4.2, '#2f5fd8'), ...box(.48, .6, .12, .62, 1.42, 3.92, '#2f5fd8', -.12), ...box(.34, .42, .4, .62, .88, 4.2, DARK), ...box(1.5, .5, .3, .35, 1.2, 5.12, LINING), ...wheel(.62, 1.5, 4.84), ...solid(new THREE.CylinderGeometry(.025, .025, 1.9, 8).translate(-.62, 1.62, 3.52), '#f2c230')], T = [];
  for (const e of rest.edge) T.push(...rim([e], .07).map(c => [...c.slice(0, 8), ...rgb('#cfc8b4'), .6, 0, 0, 0])); return { shell: pack(type + 'S', g, [...split(skin.outside, shelf).outside, ...rim(skin.edge, .07)], [...inner, ...T]), leaves };
}

// The Bugmobile: the whole cockpit tips back, feelers and all
function* canopy(type) {
  const g = model(type), far = c => Math.max(0, c[1] - 1.57) * 20, rules = [c => c[2] + .53 + far(c), c => 1.0 - c[2], c => .535 - Math.abs(c[0]) + far(c), c => c[1] - .955], skin = split(corners(g.body, 'body'), rules), rest = split(corners(g.rest, 'rest'), rules), D = rgb('#0c0e11'), dark = (l, yes) => l.filter((c, i) => isHue(l[i - i % 3], D) === yes), lid = dark(rest.inside, false), hole = [c => .43 - Math.abs(c[0]), c => c[2] + .5, c => .72 - c[2], c => c[1] - .52];
  const core = split([...rest.outside, ...dark(rest.inside, true)], hole).outside, L = pack(type + 'D', null, skin.inside, lid); L.set = (k, m) => pivot(m, 0, 1.5, -.52, B.makeRotationX(-.95 * k)); L.body.attributes.position.count || (L.body = pack('', null, box(.01, .01, .01, 0, 1.2, 0, '#fff').map(c => c.slice(0, 11)), []).body);
  return { shell: pack(type + 'S', g, skin.outside, [...core, ...box(.86, .9, 1.22, 0, .97, .11, DARK, 0, true).filter((c, i, l) => l[i - i % 3][4] !== -1), ...chair(0, .66, -.12, '#4a2f24', .52), ...box(.8, .16, .16, 0, .92, .62, LINING), ...wheel(0, .98, .42)]), leaves: [L] };
}
const GLASS = rgb('#1a2b38'), BLOCK = rgb('#0d0f12');
