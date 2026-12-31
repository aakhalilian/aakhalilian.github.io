// People. Four bodies (man, woman, older man, older woman), each carrying a wardrobe of hair, clothes and things to hold.
// One draw call per body: the vertex shader picks what each person wears and swings their arms and legs.
import * as THREE from '../lib/three.js';
import { manner } from './gait.js';

const SKIN = 1, TOP = 2, LOW = 3, HAIR = 4, HAIRDO = 0, FACE = 1, CARRY = 2, OUTFIT = 3;
const on = (...ids) => ids.reduce((m, i) => m + 2 ** i, 0), tmp = new THREE.Color();

/* ---------- shapes ---------- */
// A soft tube through rings of [height, half width, half depth, forward, sideways]
function rings(list, seg) {
  const p = [], ix = [], n = list.length; list.forEach(([y, a, b, z = 0, x = 0]) => { for (let i = 0; i < seg; i++) { const t = i / seg * Math.PI * 2; p.push(x + Math.sin(t) * a, y, z + Math.cos(t) * b); } });
  for (const r of [list[0], list[n - 1]]) p.push(r[4] || 0, r[0], r[3] || 0); const up = list[0][0] < list[n - 1][0];
  const tri = (a, b, c) => (up ? ix.push(a, b, c) : ix.push(a, c, b));
  for (let r = 0; r < n - 1; r++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = r * seg + i, b = r * seg + j, c = a + seg, d = b + seg; tri(a, b, d); tri(a, d, c); }
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; tri(n * seg, j, i); tri(n * seg + 1, (n - 1) * seg + i, (n - 1) * seg + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

function build(female, old, lo) {
  const out = [], S = (a, b) => (lo ? b : a);
  // slot: which of the person's colours. tone: a tint on top. o.g, o.m: which choice shows it. o.l: 1 leg, 2 arm, 3 skirt; o.s side, o.p joint, o.k knee or elbow
  const add = (g, slot, tone, o = {}) => {
    g.deleteAttribute('uv'); const n = g.attributes.position.count, c = tmp.set(tone), t = new Float32Array(n * 3), a = new Float32Array(n * 4), b = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { t.set([c.r, c.g, c.b], i * 3); a.set([slot, o.g ?? -1, o.m ?? 0, o.l ?? 0], i * 4); b.set([o.s ?? 0, o.p ?? 0, o.k ?? 0], i * 3); }
    g.setAttribute('tone', new THREE.BufferAttribute(t, 3)); g.setAttribute('pa', new THREE.BufferAttribute(a, 4)); g.setAttribute('pb', new THREE.BufferAttribute(b, 3)); out.push(g);
  };
  const egg = (a, b, c, x, y, z, q = 1) => new THREE.SphereGeometry(1, S(Math.round(14 * q), 6), S(Math.round(10 * q), 4)).scale(a, b, c).translate(x, y, z), box = (a, b, c, x, y, z, rz = 0) => new THREE.BoxGeometry(a, b, c).rotateZ(rz).translate(x, y, z);
  const stick = (a, b, r, r2 = r, seg = 6) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r2, r, d.length(), S(seg, 3)); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
  const F = female, W = '#fff', seg = S(16, 8), lseg = S(10, 5);

  /* head and face */
  add(rings([[1.43, .062, .058, -.01], [1.5, F ? .045 : .055, .05, -.008], [1.6, F ? .045 : .055, .05, 0]], S(10, 6)), SKIN, '#f0e6e0');
  add(egg(.116, .146, .129, 0, 1.666, 0, 1.3), SKIN, '#f6ece6'); add(egg(F ? .08 : .092, .09, .098, 0, 1.594, .018), SKIN, '#f6ece6');
  if (!lo) {
    for (const s of [-1, 1]) {
      add(egg(.018, .032, .02, s * .117, 1.652, -.006, .6), SKIN, '#f3dcd2'); // ears
      add(egg(.025, F ? .0195 : .0165, .011, s * .045, 1.672, .112, .8), 0, '#fbfaf6'); add(egg(.0125, F ? .0165 : .0145, .008, s * .044, 1.671, .1195, .6), 0, '#2a1c14'); add(egg(.004, .0045, .003, s * .044 + .004, 1.677, .1275, .4), 0, W); // eyes
      add(box(.05, F ? .008 : .006, .012, s * .046, F ? 1.691 : 1.688, .1165, s * -.06), 0, F ? '#1d1310' : '#5a3a2c'); add(box(.05, F ? .008 : .014, .014, s * .048, F ? 1.717 : 1.711, .113, s * (old ? -.1 : F ? -.09 : -.02)), HAIR, '#b0a8a0'); // lids and brows
      if (old) for (const [dy, r] of [[0, .45]]) add(box(.004, .034, .004, s * (.05 + dy), 1.605 + dy, .105 - dy * .55, s * r), SKIN, '#d2b0a2'); // smile lines
    }
    add(egg(F ? .0125 : .0165, .026, .02, 0, 1.64, .126, .7), SKIN, '#f6dcd0'); add(egg(F ? .026 : .029, F ? .0085 : .006, .009, 0, 1.584, .1115, .7), SKIN, F && !old ? '#ff6b72' : '#d08a80'); add(box(.028, .003, .006, 0, 1.584, .1195), SKIN, '#8a4a44'); for (const s of [-1, 1]) add(box(.018, .003, .006, s * .0215, 1.587, .1165, s * .42), SKIN, '#8a4a44'); // a hint of a smile
  }

  /* hair */
  const cap = (a, b, c, tilt = -.42, th = 1.76, y = 1.678, z = -.002) => new THREE.SphereGeometry(1, S(18, 8), S(9, 4), 0, 6.2832, 0, th).scale(a, b, c).rotateX(tilt).translate(0, y, z), hd = (g, ...m) => add(g, HAIR, W, { g: HAIRDO, m: on(...m) });
  if (F) { hd(egg(.072, .04, .035, -.045, 1.768, .1), 0, 1, 2, 3, 4); hd(egg(.058, .034, .034, .064, 1.766, .094), 0, 1, 2, 3); } // a soft parting
  if (F && !old) {
    hd(cap(.13, .166, .149), 0, 1, 2, 3); hd(cap(.13, .15, .147), 4); for (const s of [-1, 1]) hd(rings([[1.77, .02, .05, .05, s * .085], [1.7, .024, .05, .045, s * .112], [1.6, .02, .035, .03, s * .118], [1.5, .008, .012, .03, s * .112]], S(7, 4)), 0, 2, 4);
    hd(rings([[1.74, .1, .05, -.09], [1.6, .125, .055, -.085], [1.46, .13, .045, -.105], [1.33, .1, .035, -.125], [1.27, .04, .02, -.125]], S(12, 6)), 0, 4); // long
    { const k = { g: HAIRDO, m: on(4) }; add(rings([[1.742, .1, .11, .0], [1.738, .25, .262, .012], [1.748, .262, .275, .012], [1.758, .2, .21, .004], [1.765, .137, .152, -.004]], S(22, 10)), 0, '#e8d3a2', k); add(rings([[1.76, .137, .153, -.004], [1.79, .137, .152, -.004]], S(16, 8)), LOW, '#e8e0d8', k); add(rings([[1.788, .136, .151, -.004], [1.84, .124, .138, -.006], [1.868, .09, .1, -.006], [1.874, .03, .03, -.006]], S(16, 8)), 0, '#e8d3a2', k); } // a straw hat
    hd(egg(.035, .035, .035, 0, 1.76, -.135, .7), 1); hd(rings([[1.77, .025, .025, -.15], [1.68, .045, .04, -.19], [1.54, .038, .034, -.2], [1.42, .01, .01, -.18]], S(8, 4)), 1); // ponytail
    hd(rings([[1.74, .11, .06, -.07], [1.62, .135, .085, -.05], [1.54, .128, .075, -.045], [1.525, .06, .04, -.045]], S(12, 6)), 2); // bob
    hd(egg(.06, .055, .06, 0, 1.815, -.07), 3); // top bun
  } else if (F) {
    hd(cap(.13, .164, .149), 0, 1, 2, 3); hd(egg(.055, .05, .05, 0, 1.73, -.15), 0); // bun
    for (let i = 0; i < S(16, 6); i++) { const a = i * 2.4, q = .35 + (i / 16) * 1.25; hd(egg(.045, .042, .045, Math.sin(a) * Math.sin(q) * .115, 1.68 + Math.cos(q) * .135, Math.cos(a) * Math.sin(q) * .11 - .035, .5), 1, 3); } // set curls
    hd(rings([[1.74, .11, .06, -.07], [1.64, .134, .085, -.05], [1.575, .12, .07, -.045], [1.56, .06, .04, -.045]], S(12, 6)), 2);
  } else if (old) {
    hd(cap(.126, .152, .14, -1.25, 1.35, 1.665, -.012), 0); hd(cap(.128, .162, .147), 1, 3); hd(cap(.127, .16, .146), 2);
    add(rings([[1.735, .137, .15, .0], [1.775, .14, .155, .005], [1.815, .11, .12, -.005], [1.83, .03, .03, 0]], S(16, 8)), LOW, '#d8d0c4', { g: HAIRDO, m: on(2) }); add(egg(.085, .012, .06, 0, 1.752, .135, .8), LOW, '#c4bcb0', { g: HAIRDO, m: on(2) }); // flat cap
  } else {
    hd(cap(.126, .148, .143, -.5, 1.62), 4); { const k = { g: HAIRDO, m: on(4) }; add(rings([[1.732, .132, .146, .002], [1.77, .134, .149, .002], [1.812, .118, .132, -.004], [1.836, .075, .085, -.008], [1.842, .02, .02, -.008]], S(16, 8)), TOP, '#e6e0da', k); add(egg(.088, .009, .09, 0, 1.742, .165, .8), TOP, '#cfc8c0', k); } // a cap
    hd(cap(.128, .162, .147), 0, 1, 3); for (let i = 0; i < 6; i++) { const x = -.075 + i * .03; hd(new THREE.SphereGeometry(1, S(8, 5), S(6, 4)).scale(.027, .026 + i * .002, .075).rotateX(-.35).rotateY(-.25).translate(x, 1.812 - x * x * 4.5, .045), 1); } // short, quiff
    hd(cap(.123, .155, .14, -.42, 1.7), 2); for (let i = 0; i < S(12, 5); i++) { const a = i * 2.4, q = .25 + (i / 12) * 1.0; hd(egg(.04, .036, .04, Math.sin(a) * Math.sin(q) * .105, 1.69 + Math.cos(q) * .125, Math.cos(a) * Math.sin(q) * .1 - .012, .5), 3); } // cropped, curly
  }

  /* on the face */
  if (!lo) {
    for (const s of [-1, 1]) { add(new THREE.TorusGeometry(.027, .0032, 4, 14).translate(s * .046, 1.67, .131), 0, old ? '#7a5a32' : '#22252b', { g: FACE, m: on(1) }); add(egg(.031, F ? .028 : .023, .008, s * .046, 1.671, .129, .8), 0, '#14161c', { g: FACE, m: on(2) }); add(box(.004, .006, .12, s * .108, 1.678, .066), 0, '#22252b', { g: FACE, m: on(1, 2) }); if (F) add(egg(.008, .014, .008, s * .121, 1.61, .002, .5), 0, '#e6b84a', { g: FACE, m: on(3) }); }
    add(box(.03, .005, .006, 0, 1.678, .134), 0, '#22252b', { g: FACE, m: on(1, 2) });
  }
  if (!F) { add(new THREE.SphereGeometry(1, S(14, 6), S(6, 3), 0, 6.2832, 1.75, 1.39).scale(.101, .099, .106).rotateX(-.22).translate(0, 1.6, .017), HAIR, '#cfc8c0', { g: FACE, m: on(3) }); add(egg(.036, .011, .011, 0, 1.606, .117, .7), HAIR, '#dcd4cc', { g: FACE, m: old ? on(1, 3) : on(3) }); } // beard and moustache

  /* body */
  // Outfits 0 to 3 are for town, 4 and up for the water. Women: 4 vest and shorts, 5 bikini, 6 bikini top, shorts and sandals, 7 swimsuit with a sarong, 8 linen and sandals. Men: 4 vest and shorts, 5 trunks, 6 vest, shorts and sandals, 7 trunks and an open shirt, 8 a light shirt, shorts and sandals. Older people: 5 swimwear, 6 as 4 with sandals
  const strap = old ? F ? on(5) : 0 : F ? on(1, 2, 4, 7) : on(2, 4, 6), cover = old ? 31 + on(6) : 31 - on(1, 2, 4) * F - on(2, 4) * !F + (F ? on(8) : on(7, 8)), bare0 = old ? F ? 0 : on(5) : F ? on(5, 6) : on(5), belly = old ? .028 : 0, sh = F ? .158 : .198;
  const chest = F ? [[.9, .15, .112], [.97, .152, .11], [1.06, old ? .138 : .116, old ? .108 : .09], [1.14, old ? .138 : .122, .098 + belly * .5, .006], [1.25, .143, .118, .012], [1.33, .15, .108, .008], [1.385, .156, .092]] : [[.9, .152, .108], [.98, .152, .112 + belly, belly * .6], [1.08, .153, .112 + belly * 1.3, belly * .8], [1.2, .173, .122 + belly * .5, .004], [1.32, .188, .122, .004], [1.385, .196, .106]];
  const yoke = [[1.425, sh * .96, .082], [1.452, sh * .74, .072, -.004], [1.485, .066, .062, -.006], [1.505, .052, .052, -.006]], skinny = [...chest, ...yoke], at = y => { let i = 0; while (i < skinny.length - 2 && y > skinny[i + 1][0]) i++; const [a, b] = [skinny[i], skinny[i + 1]], t = Math.min(1.25, (y - a[0]) / (b[0] - a[0])), m = q => (a[q] || 0) + ((b[q] || 0) - (a[q] || 0)) * t; return m(3) + m(2); };
  add(rings([...chest, ...yoke], seg), TOP, W, { g: OUTFIT, m: cover });
  if (strap) { const k = { g: OUTFIT, m: strap }; add(rings([...chest.slice(0, -1), [1.36, chest.at(-1)[1] * .985, chest.at(-1)[2] * 1.03, .004], [1.365, .1, .06]], seg), TOP, W, k); add(rings([[1.3, chest.at(-1)[1] * .9, .09], [1.385, chest.at(-1)[1] * .97, .092], ...yoke], seg), SKIN, W, k); for (const s of [-1, 1]) add(rings([[1.34, .024, .112, .004, s * sh * .56], [1.4, .021, .096, 0, s * sh * .55], [1.44, .019, .08, -.003, s * sh * .5], [1.462, .017, .05, -.005, s * sh * .47]], S(8, 4)), TOP, W, k); }
  if (bare0) { const k = { g: OUTFIT, m: bare0 }; add(rings([...chest, ...yoke], seg), SKIN, '#faeee8', k); if (F) { const b = (y, q) => { let i = 0; while (i < chest.length - 2 && y > chest[i + 1][0]) i++; const [a, c] = [chest[i], chest[i + 1]], t = (y - a[0]) / (c[0] - a[0]), m = n => (a[n] || 0) + ((c[n] || 0) - (a[n] || 0)) * t; return [y, m(1) + q, m(2) + q, m(3)]; }; add(rings([b(1.165, .001), b(1.172, .006), b(1.21, .008), b(1.26, .008), b(1.3, .007), b(1.325, .005), b(1.33, .001)], seg), TOP, W, k); for (const s of [-1, 1]) add(rings([[1.31, .012, .118, .006, s * sh * .5], [1.38, .011, .098, .002, s * sh * .48], [1.44, .01, .078, -.003, s * sh * .43], [1.468, .009, .046, -.005, s * sh * .4]], S(8, 4)), TOP, W, k); } }
  const front = (w, d, ys) => rings(ys.map((y, q) => [y, w(q / (ys.length - 1)), .012, at(y) - .009 + d]), S(8, 5)); // cloth lying on the chest
  const skirts = old ? on(0) : on(1), hem = old ? .3 : .5, own = old ? on(5) : on(7); if (F) { add(rings([[.77, .04, .04], [.8, .1, .085], [.88, .167, .125, -.008], [.96, .151, .115 + belly * .8, belly * .5], [.985, .15, .113]], seg), TOP, W, { g: OUTFIT, m: own }); if (!old) add(rings([[.42, .2, .18], [.6, .195, .17], [.86, .176, .138], [.975, .157, .121], [.985, .145, .11]], seg), LOW, W, { g: OUTFIT, m: on(7), l: 3 }); } /* a swimsuit in one piece, and the sarong round it */ // skirts and dresses
  if (F) { const k = { g: OUTFIT, m: skirts, l: 3 }; add(rings([[hem, old ? .2 : .235, old ? .175 : .21], [hem + .12, old ? .19 : .215, .18], [.86, .172, .135], [.99, old ? .15 : .128, .1]], seg), old ? LOW : TOP, old ? W : '#f4f0f0', k); if (!old) add(rings([[1.03, .124, .1], [1.055, .123, .098]], seg), 0, '#f4ead8', { g: OUTFIT, m: on(1) }); }
  add(rings([[.77, .04, .04], [.8, .1, .085], [.88, F ? .166 : .164, F ? .124 : .116, F ? -.008 : 0], [.96, F ? .15 : .151, .114 + belly * .8, belly * .5]], seg), LOW, W, F ? { g: OUTFIT, m: 31 - skirts + (old ? on(6) : on(5, 6, 8)) } : {});
  const suit = old ? on(0) : F ? on(3) : on(1); // open jacket or cardigan over a light shirt
  const V = F ? [1.17, 1.2, 1.24, 1.28, 1.32, 1.36, 1.4, 1.44, 1.47] : [1.1, 1.14, 1.18, 1.22, 1.26, 1.3, 1.34, 1.38, 1.42, 1.46]; add(front(t => .006 + t * (F ? .042 : .05), 0, V), 0, '#f3f1ea', { g: OUTFIT, m: suit });
  if (!F && !old) add(front(t => .045 + t * .03, .004, [.93, .98, 1.04, 1.1, 1.18, 1.26, 1.34, 1.4, 1.45]), SKIN, '#faeee8', { g: OUTFIT, m: on(7) }); // the shirt is open
  if (!F && !old) add(front(t => (t < .15 ? .008 + t * .08 : .021 - t * .009), .008, V), 0, '#a8322c', { g: OUTFIT, m: on(1) });
  if (!F || old) add(box(.034, .03, .012, 0, .955, .118 + belly * 1.6), 0, '#c9b27a', { g: OUTFIT, m: F ? 0 : on(0, 3) });
  if (!F && !old) { // a hood, down: cloth lying along the back, gathered round the neck
    const k = { g: OUTFIT, m: on(3) }, back = y => { let i = 0; while (i < skinny.length - 2 && y > skinny[i + 1][0]) i++; const [a, b] = [skinny[i], skinny[i + 1]], t = (y - a[0]) / (b[0] - a[0]), m = q => (a[q] || 0) + ((b[q] || 0) - (a[q] || 0)) * t; return m(3) - m(2); };
    add(rings([[1.262, .014, .01], [1.275, .045, .017], [1.305, .074, .024], [1.35, .096, .031], [1.4, .108, .038], [1.44, .106, .042], [1.475, .09, .036]].map(([y, w, d]) => [y, w, d, back(y) + .012]), S(14, 8)), TOP, '#e9e2dc', k);
    add(rings([[1.44, .098, .07, -.022], [1.468, .1, .082, -.024], [1.49, .088, .078, -.02], [1.502, .066, .062, -.012]], S(14, 8)), TOP, '#f3eee9', k);
  }
  if (F && old) add(rings([[1.42, .09, .085], [1.47, .085, .08], [1.5, .062, .06]], 12), 0, '#d98fa6', { g: OUTFIT, m: on(1) }); // scarf

  /* arms and hands, legs and shoes */
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const A = { l: 2, s: i, p: 1.415, k: 1.15 }, x0 = s * (sh - .018), x1 = s * (sh + .016), x2 = s * (sh + .028), r = F ? .8 : old ? .92 : 1, arm = q => [[1.446, .014 * q, .02 * q, 0, x0 - s * .012], [1.436, .036 * r * q, .042 * r * q, 0, x0 - s * .006], [1.405, .05 * r * q, .056 * r * q, 0, x0], [1.32, .05 * r * q, .054 * r * q, 0, (x0 + x1) / 2], [1.2, .043 * r * q, .046 * r * q, 0, x1], [1.15, .04 * r * q, .042 * r * q, 0, x1], [1.1, .041 * r * q, .042 * r * q, 0, x1], [.98, .034 * r * q, .035 * r * q, 0, x2]];
    const long = old ? 15 : F ? on(3) : on(1, 3), short = (old ? 0 : 31 - long) + (old ? on(5, 6) : on(5, 6, 7, 8)); add(rings([...arm(1.12), [.875, .034 * r, .036 * r, 0, x2], [.87, .02, .02, 0, x2]], lseg), TOP, '#f2eeec', { ...A, g: OUTFIT, m: long });
    if (short) { add(rings([...arm(1), [.875, .023 * r, .027 * r, 0, x2], [.86, .02, .024, 0, x2]], lseg), SKIN, W, { ...A, g: OUTFIT, m: short }); const sl = old ? on(6) : F ? short - (short & strap) - on(5, 6) : short - (short & strap) - on(5); if (sl) add(rings([...arm(1.2).slice(0, 4), [1.245, .053 * r, .057 * r, 0, x1]], lseg), TOP, '#f4f0ee', { ...A, g: OUTFIT, m: sl }); }
    add(egg(.019, .042, .033, x2, .832, .004), SKIN, '#f6e4da', A); if (!lo) { [-.021, -.007, .007, .021].forEach((z, q) => { const e = [.728, .716, .72, .736][q]; add(stick([x2, .806, z + .004], [x2 - s * .012, e, z * 1.05 + .01], .0085, .0065, 5), SKIN, '#f6e4da', A); }); add(stick([x2, .85, .028], [x2 - s * .012, .784, .05], .0105, .008, 5), SKIN, '#f6e4da', A); }
    const L = { l: 1, s: i, p: .9, k: .49 }, lx = s * (F ? .078 : .084), t = F ? .94 : 1, leg = q => [[.95, .03 * q, .04 * q, 0, lx], [.92, .056 * q, .072 * q, 0, lx], [.86, .076 * t * q, .092 * q, 0, lx], [.7, .07 * t * q, .078 * t * q, 0, lx], [.56, .054 * t * q, .06 * t * q, 0, lx], [.49, .05 * t * q, .055 * t * q, .003, lx], [.42, .049 * t * q, .054 * t * q, -.004, lx], [.32, .05 * t * q, .056 * t * q, -.012, lx], [.16, .034 * t * q, .038 * t * q, -.006, lx], [.08, .032 * t * q, .038 * q, 0, lx]];
    const legs = F ? on(old ? 0 : 1, 4) : old ? on(4) : on(2, 4), bare = legs + (old ? on(5, 6) : F ? on(5, 6, 7) : on(5, 6, 7, 8)), hems = (F || old ? on(4) : on(2, 4)) + (old ? F ? on(6) : on(5, 6) : F ? on(6) : on(6, 8)), short5 = F || old ? 0 : on(5, 7), tight = F && !old ? on(2) : 0, trousers = 31 - legs - tight + (F && !old ? on(8) : 0);
    add(rings([...leg(1.13).slice(0, 8), [.16, .054, .06, -.004, lx], [.075, .055, .062, 0, lx], [.07, .03, .03, 0, lx]], lseg), LOW, '#f4f1ee', { ...L, g: OUTFIT, m: trousers }); if (tight) add(rings(leg(1.02), lseg), LOW, W, { ...L, g: OUTFIT, m: tight });
    if (bare) { add(rings(leg(1), lseg), SKIN, '#faeee8', { ...L, g: OUTFIT, m: bare }); add(rings([...leg(1.18).slice(0, 4), [.56, .082, .09, 0, lx], [.555, .05, .05, 0, lx]], lseg), LOW, '#f4f1ee', { ...L, g: OUTFIT, m: hems }); if (short5) { add(rings([...leg(1.17).slice(0, 3), [.7, .087, .094, 0, lx], [.655, .092, .099, 0, lx], [.65, .05, .05, 0, lx]], lseg), LOW, '#f4f1ee', { ...L, g: OUTFIT, m: short5 }); if (!lo) add(box(.006, .05, .006, s * .012, .91, .124), 0, '#f4f1ea', { g: OUTFIT, m: short5 }); } } /* swimming trunks end above the knee */
    const foot = (h, w) => rings([[0, w, .135, .045, lx], [.03, w * 1.04, .138, .045, lx], [h, w * .85, .09, .01, lx], [h + .025, .034, .042, -.005, lx]], S(12, 6)), dress = old ? 15 : F ? on(1, 3) : on(1);
    add(foot(.07, .045), 0, F && !old ? '#7a3b34' : '#2a221e', { ...L, g: OUTFIT, m: dress }); if (15 - dress) { add(foot(.075, .05), 0, '#efeeea', { ...L, g: OUTFIT, m: 15 - dress }); add(rings([[0, .053, .14, .045, lx], [.022, .054, .142, .045, lx], [.024, .03, .1, .045, lx]], S(12, 6)), 0, '#8f959c', { ...L, g: OUTFIT, m: 15 - dress }); }
    add(rings([[0, .036, .118, .042, lx], [.03, .04, .12, .042, lx], [.062, .034, .07, .004, lx], [.09, .032, .038, -.004, lx]], S(12, 6)), SKIN, '#faeee8', { ...L, g: OUTFIT, m: old ? on(4, 5, 6) : on(4, 5, 6, 7, 8) }); // barefoot, for the beach
    { const k = { ...L, g: OUTFIT, m: old ? on(6) : on(6, 7, 8) }, c = F ? '#d8ab6c' : '#b98d5e'; add(rings([[0, .048, .137, .044, lx], [.02, .05, .139, .044, lx], [.0205, .02, .1, .044, lx]], S(12, 6)), 0, c, k); for (const e of [-1, 1]) add(stick([lx + e * .04, .012, .05], [lx, .058, .098], .0085, .0075, 5), 0, c, k); if (F) add(rings([[.088, .037, .043, -.004, lx], [.1, .037, .043, -.004, lx]], S(10, 5)), 0, c, k); } // sandals
    if (!i && !F) { const H = { ...A, g: CARRY, m: on(2) }; add(box(.07, .25, .34, x2, .6, .01), 0, old ? '#c9a06a' : '#4a3222', H); add(box(.012, .012, .12, x2, .742, .01), 0, '#2a1c14', H); } // briefcase
    if (i) { // things in the right hand
      const H = { ...A, g: CARRY }; if (old) { add(stick([x2, .78, .03], [x2, .02, .07], .011, .011), 0, '#5a3a24', { ...H, m: on(3) }); add(stick([x2, .785, -.045], [x2, .785, .06], .013, .013), 0, '#5a3a24', { ...H, m: on(3) }); }
      else { add(box(.012, .075, .14, x2 - .012, .77, .03), 0, '#16181d', { ...H, m: on(3) }); add(box(.004, .066, .125, x2 - .02, .77, .03), 0, '#9fd0ff', { ...H, m: on(3) }); }
    }
  }
  if (F) { add(egg(.045, .085, .115, sh + .052, .93, -.01), 0, '#8a4b32', { g: CARRY, m: on(2) }); add(new THREE.TorusGeometry(.27, .007, 4, S(22, 8)).scale(.42, 1, 1).rotateY(1.45).translate(sh - .012, 1.2, 0), 0, '#6b3826', { g: CARRY, m: on(2) }); }
  if (!old) { add(rings([[1.02, .125, .055, -.165], [1.05, .135, .075, -.175], [1.28, .13, .075, -.175], [1.4, .1, .05, -.155], [1.42, .04, .02, -.15]], S(12, 6)), 0, F ? '#c96a4a' : '#33404f', { g: CARRY, m: on(1) }); for (const s of [-1, 1]) add(rings([[1.1, .014, .012, .1, s * .09], [1.3, .015, .013, .128, s * .095], [1.44, .016, .014, .07, s * .092], [1.47, .016, .05, -.02, s * .092]], S(6, 4)), 0, F ? '#a8543a' : '#27313d', { g: CARRY, m: on(1) }); }
  return THREE.mergeGeometries(out);
}

/* ---------- drawing ---------- */
const HEAD = `attribute vec3 tone; attribute vec4 pa; attribute vec3 pb; attribute vec4 pose; attribute vec4 look; attribute vec4 cols; attribute vec4 more; attribute vec4 gait; attribute vec4 aux;
vec3 unpackHex(float v){ vec3 c=vec3(floor(v/65536.),floor(mod(v,65536.)/256.),mod(v,256.))/255.; return pow(c,vec3(2.2)); }
void turn(inout vec3 p,inout vec3 n,float y,float a){ float s=sin(a),c=cos(a); p.y-=y; p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); p.y+=y; n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c); }
void figure(inout vec3 p,inout vec3 n){
  if(pa.y>-.5){ float v=pa.y<.5?look.x:pa.y<1.5?look.y:pa.y<2.5?look.z:look.w; if(mod(floor(pa.z/exp2(v)+.001),2.)<.5){ p=vec3(0.,.9,0.); return; } }
  float l=pa.w,up=smoothstep(.92,1.12,p.y),hd=l<.5?smoothstep(1.47,1.55,p.y):0.;
  if(l>.5&&l<2.5){ bool leg=l<1.5; if(leg){ turn(p,n,.075,mix(gait.x,gait.y,pb.x)*(1.-smoothstep(.08,.15,p.y))); p.x+=(2.*pb.x-1.)*mix(aux.z,aux.w,pb.x)*clamp((.9-p.y)/.41,0.,1.); } else p.x+=(1.-2.*pb.x)*aux.y*clamp((1.13-p.y)/.35,0.,1.); float a=leg?mix(pose.x,pose.y,pb.x):mix(pose.z,pose.w,pb.x),k=leg?mix(more.x,more.y,pb.x):mix(gait.z,gait.w,pb.x); turn(p,n,pb.z,k*(1.-smoothstep(pb.z-.08,pb.z+.08,p.y))); turn(p,n,pb.y,a); up=leg?0.:1.; }
  else if(l>2.5) p.z+=(p.z>0.?max(0.,-sin(min(pose.x,pose.y))):-max(0.,sin(max(pose.x,pose.y))))*.36*clamp((.95-p.y)/.45,0.,1.); // a skirt goes with the leg in front and the leg behind
  float tw=more.w*up*(1.-hd),ts=sin(tw),tc=cos(tw); p.xz=vec2(p.x*tc+p.z*ts,p.z*tc-p.x*ts); n.xz=vec2(n.x*tc+n.z*ts,n.z*tc-n.x*ts);
  turn(p,n,1.5,-more.z*.75*hd); p.x+=aux.x*(smoothstep(0.,.9,p.y)-.6*smoothstep(1.,1.5,p.y)); turn(p,n,.95,more.z*up);
}\n`;
const patch = (s, colour) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD + (colour ? 'varying vec3 vHue;' : ''));
  if (colour) {
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 fp=position; figure(fp,objectNormal); float sl=pa.x; vHue=tone*(sl<.5?vec3(1.):unpackHex(sl<1.5?cols.x:sl<2.5?cols.y:sl<3.5?cols.z:cols.w));').replace('#include <begin_vertex>', 'vec3 transformed=fp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHue;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vHue;');
  } else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,fn=vec3(0.,1.,0.); figure(transformed,fn);');
};
let mat, depth; const geos = {};
export const KINDS = ['man', 'woman', 'oldman', 'oldwoman'];
const geometry = (kind, lo) => (geos[kind + lo] ||= build(/woman/.test(kind), /old/.test(kind), lo));

// A pool of identical bodies. put() one person per call, then send()
export class Figures {
  constructor(parent, kind, lo, cap) {
    mat ||= Object.assign(new THREE.MeshStandardMaterial({ roughness: .78 }), { onBeforeCompile: s => patch(s, true), customProgramCacheKey: () => 'figure' }); depth ||= Object.assign(new THREE.MeshDepthMaterial(), { onBeforeCompile: s => patch(s, false), customProgramCacheKey: () => 'figure-depth' });
    const g = new THREE.BufferGeometry(), src = geometry(kind, lo); g.setIndex(src.index); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); this.a = ['pose', 'look', 'cols', 'more', 'gait', 'aux'].map((k, i) => { const n = 4, a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
    const m = this.mesh = new THREE.InstancedMesh(g, mat, cap); m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(m); this.n = 0; this.cap = cap;
  }
  // The numbers are in the order of POSE in gait.js; leave the later ones out for a simple pose
  put(matrix, who, legL, legR, armL, armR, kneeL, kneeR, ankL = 0, ankR = 0, elbL = -.2 - Math.max(0, -armL) * .8, elbR = -.2 - Math.max(0, -armR) * .8, twist = 0, sway = 0, hands = 0, lean = 0, wideL = 0, wideR = 0) { if (this.n >= this.cap) return; const i = this.n++, [p, l, c, m, g, x] = this.a; this.mesh.setMatrixAt(i, matrix); p.setXYZW(i, legL, legR, armL, armR); l.setXYZW(i, ...who.look); c.setXYZW(i, ...who.cols); m.setXYZW(i, kneeL, kneeR, who.bend + lean, twist); g.setXYZW(i, ankL, ankR, elbL, elbR); x.setXYZW(i, sway, hands, wideL, wideR); }
  send() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; for (const a of this.a) a.needsUpdate = true; } this.n = 0; }
}

/* ---------- casting ---------- */
const hex = c => parseInt(c.slice(1), 16), pick = a => a[(Math.random() * a.length) | 0], odds = o => { let k = Math.random() * Object.values(o).reduce((a, b) => a + b, 0); for (const i in o) if ((k -= o[i]) < 0) return +i; return 0; };
const SKINS = ['#ecc4a6', '#e2b18c', '#d6a077', '#c98f68', '#b27a50', '#8d5a3c', '#6d4430', '#4f3022'], HAIRS = ['#17120f', '#17120f', '#2e1d14', '#4a2e1c', '#6d4526', '#a8743a', '#d9b56a', '#8f3b20'], GREYS = ['#e9e6e0', '#cfcac2', '#a9a49d', '#8a8580'];
const TOPS = ['#d8513c', '#2f7f93', '#f1c453', '#f2f2ee', '#5a4b8a', '#2c3440', '#e58fb0', '#6d9a5b', '#3f6fb0', '#e0803a', '#9fc4d6'], JEANS = ['#2c3a55', '#3d5a80', '#1f2226', '#6b7f99', '#8a7a5c', '#4a4a4e'], SUITS = ['#23293a', '#3b3f46', '#5a4a3e', '#1b1d22', '#4a5a72'], DRESSES = ['#e0402f', '#f1c453', '#2f8f8a', '#e58fb0', '#f4efe2', '#3f6fb0', '#8a4b8a', '#e0803a'], SOFT = ['#a8896a', '#7d8f78', '#8a7a94', '#b56f5e', '#5f7486', '#c9b99a'];
export const dress = (look, skin, top, low, hair, bend = 0) => ({ look, cols: [skin, top, low, hair].map(hex), bend });
// What people wear by the water. boat: on the docks and on board, where fewer are in swimwear
const SWIM = ['#e0402f', '#12a5ae', '#f3c13a', '#1d2a44', '#e87aa6', '#54b88a', '#f4f1ea', '#ff8a5c', '#5a4b8a', '#16181d'], LINEN = ['#f4f1ea', '#e6d9c0', '#cfe0e6', '#f2c9b8', '#b9cdb4'], PALE = ['#2c3a55', '#e6d9c0', '#8a7a5c', '#f4f1ea', '#5f7f9a'];
export function summer(p, boat) {
  const { kind, who } = p, l = [...who.look], old = kind[0] === 'o', w = /woman/.test(kind), at = Math.random, hue = pick(SWIM); let o, top = hue, low = at() < .6 ? hue : pick(SWIM);
  if (old) { o = odds(boat ? { 6: 1 } : { 4: 2, 5: w ? 4 : 5, 6: 3 }); if (o !== 5) { top = pick(LINEN); low = pick(PALE); } }
  else if (w) { o = odds(boat ? { 1: 20, 5: 8, 6: 26, 7: 16, 8: 30 } : { 4: 8, 5: 46, 6: 18, 7: 20, 8: 8 }); if (o === 6) low = pick(['#6b8fb8', '#3d5a80', '#f4f1ea', '#e6d9c0']); if (o === 8) { top = pick([...LINEN, '#12a5ae', '#e87aa6']); low = pick(LINEN); } if (o === 1) top = pick([...LINEN, '#f3c13a', '#12a5ae', '#e0402f']); }
  else { o = odds(boat ? { 5: 6, 6: 18, 7: 24, 8: 52 } : { 4: 8, 5: 46, 6: 16, 7: 20, 8: 10 }); if (o === 7) top = pick([...LINEN, '#12a5ae', '#ff8a5c']); if (o === 8) { top = pick([...LINEN, '#9fc4d6', '#1d2a44']); low = pick(PALE); } }
  if (!old && at() < .24) l[0] = 4; l[1] = l[1] === 0 && at() < .5 ? 2 : l[1]; l[2] = 0; l[3] = o; const hx = c => parseInt(c.slice(1), 16); return { ...p, who: { look: l, cols: [who.cols[0], hx(top), hx(low), who.cols[3]], bend: who.bend * .6 } };
}
// Everyone in town is an adult
export function someone() {
  const kind = KINDS[odds({ 0: 38, 1: 42, 2: 10, 3: 10 })], skin = pick(SKINS), hair = pick(HAIRS); let who, v = 1.15 + Math.random() * .6, size = 1;
  if (kind === 'man') { const o = odds({ 0: 36, 1: 20, 2: 20, 3: 24 }), c = o === 1 ? pick(SUITS) : pick(TOPS); who = dress([odds({ 0: 3, 1: 4, 2: 2, 3: 2 }), odds({ 0: 45, 1: 12, 2: o === 2 ? 40 : 18, 3: 26 }), odds({ 0: 55, 1: o === 1 ? 0 : 20, 2: 12, 3: 13 }), o], skin, c, o === 1 ? c : pick(JEANS), hair); size = .955 + Math.random() * .085; }
  else if (kind === 'woman') { const o = odds({ 0: 30, 1: 30, 2: 20, 3: 20 }), c = o === 1 ? pick(DRESSES) : o === 3 ? pick([...SUITS, '#c9b99a', '#b5414a']) : pick(TOPS); who = dress([odds({ 0: 5, 1: o === 2 ? 9 : 3, 2: 3, 3: 2 }), odds({ 0: 35, 1: 10, 2: 28, 3: 27 }), odds({ 0: 42, 1: 12, 2: o === 2 ? 0 : 32, 3: 14 }), o], skin, c, o === 2 ? pick(['#1f2226', '#2c3a55', '#5a4b8a', '#2f5d56']) : o === 3 ? c : pick(JEANS), hair); size = .9 + Math.random() * .075; }
  else { const w = kind === 'oldwoman'; who = dress([odds({ 0: 3, 1: 3, 2: 3, 3: w ? 2 : 0 }), odds(w ? { 0: 35, 1: 45, 3: 20 } : { 0: 25, 1: 45, 3: 30 }), odds({ 0: 45, 2: w ? 30 : 8, 3: 30 }), odds({ 0: 1, 1: 1 })], skin, pick(SOFT), pick(['#4a4a4e', '#6b5f52', '#3b4658', '#7a6a72']), pick(GREYS), .1 + Math.random() * .16); size = (w ? .87 : .92) + Math.random() * .05; v = .62 + Math.random() * .3; }
  return { kind, who, v, size, st: Math.random(), walk: manner(kind[0] === 'o', /woman/.test(kind)) };
}
