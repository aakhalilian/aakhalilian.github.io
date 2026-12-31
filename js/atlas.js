// The map, drawn from the same data as the city and not from a picture, so it is sharp at any size.
// It looks like the maps people have on their phones: pale land, grey-blue streets, green parks, and dark at night.
import { nodeX, nodeZ, COLS, ROWS, zone, STREETS, RAMPS } from './world.js';
import { EDGES, COASTS, FLOORS, FIELD } from './land.js';
import { GROUND, RUN, TAXI, PLANES, TOWER } from './airport.js';
import { SHAPES } from './planes.js';
import { stream, trackX, hillHeight, MILL } from './nature.js';

const DAY = { water: '#90d8ec', land: '#f5f6f8', shop: '#fcf7e8', park: '#c0f0d4', wood: '#aee6c6', sand: '#f8e8d0', deck: '#eadfce', deckLine: '#d6c6ae', road: '#c6d5e2', main: '#8ba6c2', edge: '#ffffff', build: '#e4e5ea', wall: '#cfd2da', path: '#ffffff', pathLine: '#8fcfa9', boat: '#ffffff',
  text: '#4c5660', halo: '#ffffff', area: '#5f6b76', sea: '#2b7f99', name: '#46525e', nature: '#1e8a4c', sight: '#0b7f8c', route: '#2f6bff', casing: '#1440b8', dot: '#1a66e8' };
const NIGHT = { water: '#17263c', land: '#242f3e', shop: '#2a3445', park: '#22403c', wood: '#1f4a40', sand: '#3d3d42', deck: '#43454c', deckLine: '#565a63', road: '#46536a', main: '#7d6d58', edge: '#1c2634', build: '#303c4e', wall: '#3f4d62', path: '#3a5a52', pathLine: '#4f7a6c', boat: '#8d9bb0',
  text: '#d3dae4', halo: '#1a2330', area: '#d59f6b', sea: '#6f9cc4', name: '#c3ccd8', nature: '#7fc79a', sight: '#6cc7d1', route: '#5b8cff', casing: '#0d2a80', dot: '#4d8dff' };
export const theme = night => night ? NIGHT : DAY;
export const BOUNDS = { x0: -1010, z0: -700, x1: 860, z1: 530 };
const MAIN = new Set(['Ocean Blvd', 'Null St', 'Main Ave', 'Harbor Ave', 'Async St', 'Breakpoint Bridge', 'Breakpoint Blvd', 'Port Forward Dr', 'Shoreline Dr', 'Root Access Dr', 'Superuser Dr']); // the bigger streets, drawn darker
const AREAS = [['Downtown Main', 108, -108], ['Upstream Harbor', -652, 64], ['Root Access Estates', 400, -500], ['The Greenfield', -20, -372], ['Legacy District', -180, -72], ['Merge Heights', 36, -204], ['Middleware', -200, 108], ['Port 8080', 216, 108], ['CD International', 470, 112]];
const WATERS = [['The Mainstream', -394, 20, -Math.PI / 2], ['Port Forward Marina', -958, 60, -Math.PI / 2], ['Null Beach', -190, 291, 0], ['Sandbox Bay', 520, -234, 0]];
const SIGHTS = [['Runtime Square', 72, -38, 'eye'], ['Fork Park', -36, 72, 'tree'], ['Heartbeat Lighthouse', -917, -577, 'eye'], ['Windmill', MILL.x, MILL.z, 'eye'], ['Shell Script Plaza', 321, -231, 'eye'], ['Memory Pool', 470, -462, 'tree'], ['Deprecated Pier', 28, 352, 'eye'], ['Cherry Pick Park', -603, -114, 'tree'], ['Shipping Containers', -757, 245, 'boat'], ['Main Terminal', 418, 36, 'eye'], ['Flow Control Tower', TOWER[0], TOWER[1], 'eye'], ['Hello World Flying Club', 545, 214, 'eye']];
const HILL_SIGN = ['AAKHALILIAN', -90, -436];
const FONT = 'Overpass, sans-serif', wrapUp = a => { a = Math.atan2(Math.sin(a), Math.cos(a)); return a > 1.5708 ? a - Math.PI : a <= -1.5708 ? a + Math.PI : a; }; // turned so nobody has to read upside down

export class Atlas {
  constructor(world) {
    const poly = (p, P) => { P.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](q[0], q[1])); p.closePath(); }, turned = (p, [x, z, w, d, a = 0]) => { const c = Math.cos(a), s = Math.sin(a); poly(p, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const l = u * w / 2, f = v * d / 2; return [x + l * c + f * s, z - l * s + f * c]; })); };
    const P = this.P = {}; for (const k of ['hills', 'estates', 'land', 'yards', 'city', 'shop', 'park', 'sand', 'deck', 'road', 'main', 'lane', 'track', 'pool', 'boats', 'sight', 'field', 'apron', 'run', 'lines', 'jets']) P[k] = new Path2D();
    // The hills: from the river to the far side, as far north as they go
    const west = [], east = []; for (let z = -262; z >= -900; z -= 5) { let a = -300, b = 330; while (a > -760 && hillHeight(a, z) > -1.5) a -= 4; while (b < 620 && hillHeight(b, z) > -1.5) b += 4; west.push([Math.max(a, stream(z) + 12), z]); east.push([b, z]); } poly(P.hills, [...west, ...east.reverse()]);
    poly(P.land, COASTS.harbor); poly(P.estates, COASTS.estates); for (const t of world.plots) turned(P.yards, [t.x, t.z, t.w + 3, t.d + 3, t.a]); P.city.rect(-344, -274, 688, 540);
    P.sand.moveTo(-344, 257); P.sand.lineTo(-344, 279); P.sand.quadraticCurveTo(-318, 308, -288, 309); P.sand.lineTo(288, 309); P.sand.quadraticCurveTo(318, 308, 344, 279); P.sand.lineTo(344, 257); P.sand.closePath();
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { const k = { park: P.park, downtown: P.shop }[zone(i, j)]; k?.rect(nodeX(i) + 8, nodeZ(j) + 8, 56, 56); } P.park.rect(-644, -154, 81, 80); P.park.rect(296, -274, 48, 82); P.park.rect(-334, -243, 34, 503);
    for (const [x, z, r, p] of [[-36, 72, 13, P.pool], [470, -462, 17, P.pool], [321, -231, 15, P.sight], [-917, -577, 8, P.sight], [MILL.x, MILL.z, 8, P.sight]]) { p.moveTo(x + r, z); p.arc(x, z, r, 0, 7); }
    for (const t of world.plots) if (t.pool) turned(P.pool, [...t.P(-t.side * 3.7, -14.2), 10, 4.6, t.a]);
    for (const o of FLOORS) if (o.x0 < -859 || o.z0 > 226) P.deck.rect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0); P.deck.rect(-9, 258, 18, 134); P.deck.rect(9, 326, 37, 52); for (const r of RAMPS) turned(P.deck, [r.x, r.z, r.w, r.l, r.h]);
    for (const b of world.boatList) if (!b.roam) turned(P.boats, [b.x, b.z, 3, 9, b.a]); for (let z = -262; z > -600; z -= 5) P.track[z === -262 ? 'moveTo' : 'lineTo'](trackX(z), z);
    // The airport: grass, concrete, taxiways and the runway, and the planes seen from above
    P.field.rect(296, -184, 48, 444); P.field.rect(FIELD.x0, FIELD.z0, FIELD.x1 - FIELD.x0, FIELD.z1 - FIELD.z0); P.field.rect(FIELD.x1, FIELD.n, FIELD.x2 - FIELD.x1, FIELD.s - FIELD.n); for (const [k, a, b, c, d] of GROUND) if (k !== 'grass') P[k === 'slab' ? 'apron' : 'run'].rect(a, c, b - a, d - c);
    for (let z = RUN.n + 40; z < RUN.s - 30; z += 34) { P.lines.moveTo(RUN.x, z); P.lines.lineTo(RUN.x, z + 18); } for (const p of PLANES) { const S = SHAPES[p.kind], s = Math.sin(p.a), c = Math.cos(p.a), H = S.L / 2, W = S.span / 2, r = S.w * 1.15, k = S.wing.at(-2); poly(P.jets, [[0, H], [r, H - r * 2], [r, S.wing[1][2]], [W, k[2]], [W, k[2] - k[3]], [r, S.wing[1][2] - S.wing[1][3]], [r * .7, -H * .72], [S.flat[1][0], -H * .9], [S.flat[1][0], -H * .98], [0, -H * .92], [-S.flat[1][0], -H * .98], [-S.flat[1][0], -H * .9], [-r * .7, -H * .72], [-r, S.wing[1][2] - S.wing[1][3]], [-W, k[2] - k[3]], [-W, k[2]], [-r, S.wing[1][2]], [-r, H - r * 2]].map(([l, f]) => [p.x + c * l + s * f, p.z - s * l + c * f])); }
    // Streets, and where their names go
    this.names = []; const long = (n, x0, z0, x1, z1) => { const big = MAIN.has(n), p = big ? P.main : P.road, s = big ? 4 : 0, u = x1 > x0 ? s : 0, v = z1 > z0 ? s : 0; p.moveTo(x0 + u, z0 + v); p.lineTo(x1 - u, z1 - v); }; for (let i = 0; i <= COLS; i++) { long(STREETS[i], nodeX(i), nodeZ(0), nodeX(i), nodeZ(ROWS)); for (let j = 0; j < ROWS; j++) this.names.push({ t: STREETS[i], x: nodeX(i), z: nodeZ(j) + 36, a: -Math.PI / 2, L: 400, odd: i + j & 1 }); } for (let j = 0; j <= ROWS; j++) { long(STREETS[COLS + 1 + j], nodeX(0), nodeZ(j), nodeX(COLS), nodeZ(j)); for (let i = 0; i < COLS; i++) this.names.push({ t: STREETS[COLS + 1 + j], x: nodeX(i) + 36, z: nodeZ(j), a: 0, L: 400, odd: i + j & 1 }); }
    EDGES.forEach(e => { const p = MAIN.has(e.name) ? P.main : e.w < 5 ? P.lane : P.road; for (let i = 0; i < e.n; i++) p[i ? 'lineTo' : 'moveTo'](e.x[i], e.z[i]); if (e.b.end) { p.moveTo(e.b.x + e.b.end * .5, e.b.z); p.arc(e.b.x, e.b.z, e.b.end * .5, 0, 7); } let k = 1; for (let i = 1; i < e.n - 1; i++) if (Math.abs(e.s[i] - e.L / 2) < Math.abs(e.s[k] - e.L / 2)) k = i; this.names.push({ t: e.name, x: e.x[k], z: e.z[k], a: Math.atan2(e.tz[k], e.tx[k]), L: e.L, odd: 0 }); });
    // Buildings go into squares, so a small piece of map only draws its own
    this.blocks = new Map(); for (const f of world.footprints) { const k = `${Math.floor(f[0] / 160)},${Math.floor(f[1] / 160)}`; if (!this.blocks.has(k)) this.blocks.set(k, new Path2D()); turned(this.blocks.get(k), f); }
    this.tiles = new Map(); this.spots = [];
  }
  // Everything without letters. The canvas is already set to metres, px is how many of its pixels a metre gets, and u how many make one on the screen
  ground(c, px, T, u, x0, z0, x1, z1) {
    const P = this.P, fill = (p, col) => { c.fillStyle = col; c.fill(p); }, line = (p, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(p); }, one = u / px, wide = (m, least) => Math.max(m, least * one); c.lineJoin = c.lineCap = 'round'; fill1(c, T.water, x0, z0, x1, z1);
    line(P.hills, T.sand, 4); line(P.estates, T.sand, 4); fill(P.hills, T.park); fill(P.estates, T.park); fill(P.yards, T.land); line(P.land, T.sand, 5); fill(P.land, T.land); fill(P.city, T.land); line(P.field, T.sand, 3); fill(P.field, T.park); fill(P.apron, T.land); fill(P.run, T.road); line(P.lines, T.edge, wide(1.6, .8)); fill(P.sand, T.sand); fill(P.shop, T.shop); fill(P.park, T.park); line(P.track, T.pathLine, wide(6, 2.6)); line(P.track, T.path, wide(4.4, 1.4)); line(P.deck, T.deckLine, one); fill(P.deck, T.deck);
    const R = [[P.lane, T.road, 8.6, 1.6], [P.road, T.road, 12.6, 2], [P.main, T.main, 13.6, 3]]; for (const [p, , w, m] of R) line(p, T.edge, wide(w, m) + 2 * one); for (const [p, col, w, m] of R) line(p, col, wide(w, m)); fill(P.pool, T.water); fill(P.sight, T.wall); if (px / u > .9) fill(P.boats, T.boat); fill(P.jets, T.boat); line(P.jets, T.wall, one);
    if (px / u > .4) { const L = []; for (let a = Math.floor((x0 - 40) / 160); a <= Math.floor((x1 + 40) / 160); a++) for (let b = Math.floor((z0 - 40) / 160); b <= Math.floor((z1 + 40) / 160); b++) { const p = this.blocks.get(`${a},${b}`); if (p) L.push(p); } c.lineJoin = 'miter'; for (const p of L) line(p, T.wall, 2 * one); for (const p of L) fill(p, T.build); }
  }
  // The small map turns all the time, so its ground is kept in square pieces, drawn once. One more is made ready each time while nothing is missing
  tile(i, j, night) {
    const k = `${i},${j},${night}`, had = this.tiles.get(k); if (had) { this.tiles.delete(k); this.tiles.set(k, had); return had; } const S = 160, Q = 3, c = document.createElement('canvas'), g = c.getContext('2d'), m = 1 / Q; c.width = c.height = S * Q + 2; g.setTransform(Q, 0, 0, Q, 1 - i * S * Q, 1 - j * S * Q); this.ground(g, Q, theme(night), 1.6, i * S - m, j * S - m, i * S + S + m, j * S + S + m);
    this.tiles.set(k, c); if (this.tiles.size > 26) this.tiles.delete(this.tiles.keys().next().value); return c;
  }
  near(c, x, z, R, night) {
    const S = 160, m = 1 / 3, need = r => { const l = []; for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) if (Math.hypot(Math.max(i * S - x, 0, x - i * S - S), Math.max(j * S - z, 0, z - j * S - S)) < r) l.push([i, j]); return l; }; for (const [i, j] of need(R)) c.drawImage(this.tile(i, j, night), i * S - m, j * S - m, S + 2 * m, S + 2 * m);
    const next = need(R + 45).find(([i, j]) => !this.tiles.has(`${i},${j},${night}`)); if (next) this.tile(...next, night);
  }
// The way there. The last bit to a pin of your own can be away from any street, and that is dotted
  route(c, way, w, T) {
    const pts = way?.points; if (!pts?.length) return; const n = pts.length, walk = way.pin && n > 1 && Math.hypot(pts[n - 1][0] - pts[n - 2][0], pts[n - 1][1] - pts[n - 2][1]) > 14, road = walk ? pts.slice(0, -1) : pts, draw = P => { c.beginPath(); P.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](x, z)); c.stroke(); }; c.lineJoin = c.lineCap = 'round';
    for (const [col, k] of [[T.casing, 1.5], [T.route, 1]]) { c.strokeStyle = col; c.lineWidth = w * k; if (road.length > 1) draw(road); if (walk) { c.setLineDash([.01, w * 1.9]); draw(pts.slice(-2)); c.setLineDash([]); } }
  }
  words(c, t, x, y, col, halo, w = 4) { c.lineJoin = 'round'; c.strokeStyle = halo; c.lineWidth = w; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
  // Street names on the small map, always the same ones, so they do not jump about
  streets(c, at, turn, z, R, x, y, T, size) {
    c.font = `700 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const n of this.names) { if (n.odd || Math.abs(n.x - x) > R || Math.abs(n.z - y) > R) continue; const wide = n.w ||= c.measureText(n.t).width / size; if (wide * size > n.L * z * .9) continue; const [X, Y] = at(n.x, n.z); c.save(); c.translate(X, Y); c.rotate(wrapUp(n.a + turn)); this.words(c, n.t, 0, 1, T.text, T.halo, size * .24); c.restore(); }
  }
  // The names on the big map. The important ones first; whatever would touch another name stays away. All sizes in screen pixels
  labels(c, at, s, W, H, T, taken) {
    this.spots = []; // the landmarks that are showing, to tap on
    const free = (x, y, w, h) => { if (x + w < 0 || x > W || y + h < 0 || y > H) return false; for (const b of taken) if (x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]) return false; taken.push([x, y, w, h]); return true; }; c.textBaseline = 'middle';
    c.textAlign = 'center'; const big = Math.min(17, 11 + s * 5); for (const [t, x, z] of AREAS) if (s < 2.4) { c.font = `800 ${big}px ${FONT}`; const [X, Y] = at(x, z), w = c.measureText(t).width; const o = [[0, 0], [0, 20], [0, -20], [80, 0], [-80, 0], [80, 20], [-80, 20]].map(q => q.map(v => v * Math.max(s, .7) * 1.4)).find(q => free(X + q[0] - w / 2 - 4, Y + q[1] - big * .7, w + 8, big * 1.4)); if (o) this.words(c, t, X + o[0], Y + o[1], T.area, T.halo); }
    if (s > .3) { const [t, x, z] = HILL_SIGN, [X, Y] = at(x, z); c.font = `900 ${big}px ${FONT}`; c.letterSpacing = '3px'; const w = c.measureText(t).width; if (free(X - w / 2, Y - big * .7, w, big * 1.4)) this.words(c, t, X, Y, T.nature, T.halo); c.letterSpacing = '0px'; }
    for (const [t, x, z, a] of WATERS) if (s > .3) { c.font = `italic 700 ${big - 1}px ${FONT}`; const [X, Y] = at(x, z), w = c.measureText(t).width + 8, h = big * 1.4; if (free(X - (a ? h : w) / 2, Y - (a ? w : h) / 2, a ? h : w, a ? w : h)) { c.save(); c.translate(X, Y); c.rotate(a); c.fillStyle = t === 'Null Beach' ? T.area : T.sea; c.fillText(t, 0, 1); c.restore(); } }
    if (s > .32) for (const [t, x, z, kind] of SIGHTS) { const [X, Y] = at(x, z), col = kind === 'tree' ? T.nature : T.sight; c.font = `700 12.5px ${FONT}`; c.textAlign = 'left'; const w = c.measureText(t).width; if (!free(X - 9, Y - 9, 18, 18)) continue; const hit = { sight: t, wx: x, wz: z, x: X - 9, y: Y - 9, w: 18, h: 18, px: X, py: Y }; this.spots.push(hit); this.badge(c, X, Y, col, kind, T); const x0 = [X + 12, X - 12 - w].find(q => free(q - 1, Y - 8, w + 4, 16)); if (x0 !== undefined) { this.words(c, t, x0, Y + 1, col, T.halo, 3.5); hit.x = Math.min(hit.x, x0); hit.w = w + 21; } }
    if (s > .5) { c.textAlign = 'center'; const seen = []; for (const n of this.names) { const f = Math.min(14, 9 + s * 2.2); c.font = `700 ${f}px ${FONT}`; const w = (n.w2 ||= c.measureText(n.t).width / f) * f; if (w > n.L * s * .92) continue; const [X, Y] = at(n.x, n.z); if (seen.some(q => q[0] === n.t && Math.hypot(q[1] - X, q[2] - Y) < 260)) continue; const a = wrapUp(n.a), bw = Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * f, bh = Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * f; if (!free(X - bw / 2 - 1, Y - bh / 2 - 1, bw + 2, bh + 2)) continue; seen.push([n.t, X, Y]); c.save(); c.translate(X, Y); c.rotate(a); this.words(c, n.t, 0, 1, T.name, T.halo, 3); c.restore(); } }
  }
  badge(c, x, y, col, kind, T) {
    c.beginPath(); c.arc(x, y, 8.5, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 1.6; c.strokeStyle = T.halo; c.stroke(); c.fillStyle = T.halo; c.beginPath();
    if (kind === 'tree') { c.moveTo(x, y - 5.4); c.lineTo(x + 4.2, y + 1.8); c.lineTo(x - 4.2, y + 1.8); c.rect(x - .9, y + 1.4, 1.8, 3.2); } else if (kind === 'boat') { c.moveTo(x - 5, y + .8); c.lineTo(x + 5, y + .8); c.lineTo(x + 3, y + 4); c.lineTo(x - 3, y + 4); c.closePath(); c.rect(x - 2.6, y - 3.6, 5.2, 3.4); } else { c.roundRect(x - 5, y - 2.8, 10, 7, 1.4); c.rect(x - 1.8, y - 4.4, 3.6, 2); } c.fill(); if (kind === 'eye') { c.beginPath(); c.arc(x, y + .8, 2, 0, 7); c.fillStyle = col; c.fill(); }
  }
  // Where you are, and which way you look
  // An arrow in a disc that points where something is heading: you in blue on white, a patrol car in white on its lights
  you(c, x, y, turn, k, T) { this.arrow(c, x, y, turn, k, '#fff', T.dot); }
  arrow(c, x, y, turn, k, disc, tip) {
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(k, k); c.beginPath(); c.arc(0, 0, 12.5, 0, 7); c.fillStyle = disc; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 6; c.fill(); c.shadowBlur = 0; c.beginPath(); c.moveTo(0, -8.8); c.lineTo(6.6, 6.6); c.lineTo(0, 3.3); c.lineTo(-6.6, 6.6); c.closePath(); c.fillStyle = tip; c.fill(); if (tip === '#fff') { c.beginPath(); c.arc(0, 0, 11.7, 0, 7); c.lineWidth = 1.7; c.strokeStyle = '#fff'; c.stroke(); } c.restore();
  }
  // N, E, S and W go round the edge of the small map, each on the side it really is. [cx, cy] is where you are on it
  compass(c, turn, W, H, cx, cy, k, T) {
    const s = Math.sin(turn), q = Math.cos(turn), m = 17 * k, edge = (x, z) => { const X = x * q - z * s, Y = x * s + z * q, t = Math.min(X > 0 ? (W - m - cx) / X : X < 0 ? (cx - m) / -X : 1e9, Y > 0 ? (H - m - cy) / Y : Y < 0 ? (cy - m) / -Y : 1e9); return [cx + X * t, cy + Y * t]; };
    c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 24; i++) if (i % 6) { const a = i * Math.PI / 12, [x, y] = edge(Math.sin(a), -Math.cos(a)); c.beginPath(); c.arc(x, y, (i % 3 ? 1.6 : 2.8) * k, 0, 7); c.fillStyle = T.text; c.globalAlpha = .55; c.fill(); c.globalAlpha = 1; }
    for (const [t, x, z] of [['W', -1, 0], ['S', 0, 1], ['E', 1, 0], ['N', 0, -1]]) { const [X, Y] = edge(x, z); c.beginPath(); c.arc(X, Y, 15.5 * k, 0, 7); c.fillStyle = t === 'N' ? '#d93025' : '#ffffff'; c.fill(); c.lineWidth = 1.6 * k; c.strokeStyle = t === 'N' ? '#ffffff' : '#aab4be'; c.stroke(); c.fillStyle = t === 'N' ? '#ffffff' : '#2b333a'; c.font = `900 ${21 * k}px ${FONT}`; c.fillText(t, X, Y + 1.5 * k); }
  }
  // A pin that stands on its place. Returns the middle of its head
  // A round badge with a car from the front, for the garages of the super cars. r: its radius
  car(c, x, y, r, col) { c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = r * .17; c.strokeStyle = '#fff'; c.stroke(); c.translate(x, y); c.scale(r * .84, r * .84); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-.38, -.42); c.lineTo(.38, -.42); c.lineTo(.56, -.04); c.lineTo(.7, .08); c.lineTo(.7, .5); c.lineTo(.4, .5); c.lineTo(.4, .34); c.lineTo(-.4, .34); c.lineTo(-.4, .5); c.lineTo(-.7, .5); c.lineTo(-.7, .08); c.lineTo(-.56, -.04); c.closePath(); c.moveTo(-.27, -.27); c.lineTo(-.38, -.04); c.lineTo(.38, -.04); c.lineTo(.27, -.27); c.closePath(); c.fill('evenodd'); c.restore(); }
  pin(c, x, y, r, col, label) {
    const h = r * 1.5; c.save(); c.translate(x, y); c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 0, r * .5, r * .2, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-r * .25, -r * .5, -r, -h + r * .45, -r, -h); c.arc(0, -h, r, Math.PI, 0); c.bezierCurveTo(r, -h + r * .45, r * .25, -r * .5, 0, 0); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = Math.max(1.6, r * .13); c.strokeStyle = '#fff'; c.stroke();
    c.fillStyle = '#fff'; c.font = `900 ${r * 1.2}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, -h + r * .1); c.restore(); return [x, y - h];
  }
}
const fill1 = (c, col, x0, z0, x1, z1) => { c.fillStyle = col; c.fillRect(x0, z0, x1 - x0, z1 - z0); };
