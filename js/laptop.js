// What a developer does on a bench. A small laptop that opens on your lap and gets typed on; the code on it writes itself.
import * as THREE from '../lib/three.js';
import { Builder } from './world.js';

const CODE = [['#8fd18a', '// it works, nobody touch it'], ['#7fb8ff', 'async function ship() {'], ['#e8e6df', '  await tests();   // green'], ['#e8e6df', '  if (friday) return later;'], ['#e8e6df', '  deploy({ to: "prod" });'], ['#7fb8ff', '}'], ['#8fd18a', '// TODO: remove this TODO'], ['#ffc27a', 'const bugs = features.map(f =>'], ['#e8e6df', '  f.rename("by design"));'], ['#7fb8ff', 'while (coffee > 0) {'], ['#e8e6df', '  write(code);'], ['#e8e6df', '  coffee--;'], ['#7fb8ff', '}'], ['#ff9f9f', 'throw new Party("it compiles");'], ['#e8e6df', 'git.commit("final_v2_really");']];
const W = 320, H = 200, ROW = 17, SHOWN = 10;
export class Laptop {
  constructor(parent) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; this.c = c.getContext('2d'); this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.line = SHOWN - 2; this.col = 0; this.wait = 0; this.hands = [0, 0]; this.jab = [0, 0];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25 }), g = this.g = new THREE.Group(), base = new Builder(), lid = new Builder();
    base.box(0, 0, 0, .33, .016, .225, '#aeb4ba'); base.box(0, .0162, .022, .295, .002, .115, '#23272d'); for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) base.box(-.129 + k * .0258, .0182, -.02 + r * .027, .021, .003, .021, '#3a4048'); base.box(0, .0162, -.072, .1, .0015, .055, '#9aa0a7');
    lid.box(0, 0, 0, .33, .22, .009, '#aeb4ba'); lid.box(0, .004, -.0052, .318, .208, .002, '#14171b'); for (const s of [-1, 1]) for (const q of [-1, 1]) lid.geo(new THREE.BoxGeometry(.007, .034, .002).rotateZ(s * q * .6).translate(s * .026, .11 + q * .0135, .0055), '#f4f1ea'); // < > on the back
    this.lid = new THREE.Group(); this.lid.position.set(0, .014, .11); const screen = new THREE.Mesh(new THREE.PlaneGeometry(.305, .19).rotateY(Math.PI).translate(0, .11, -.0068), new THREE.MeshBasicMaterial({ map: this.map }));
    const add = (b, to) => { const m = b.mesh(mat); m.castShadow = m.receiveShadow = true; to.add(m); }; add(base, g); add(lid, this.lid); this.lid.add(screen); g.add(this.lid); g.visible = false; parent.add(g); this.draw();
  }
  hide() { this.g.visible = false; }
  draw() {
    const x = this.c; x.fillStyle = '#10141c'; x.fillRect(0, 0, W, H); x.fillStyle = '#1b2130'; x.fillRect(0, 0, W, 18); ['#ff6b5f', '#ffc247', '#4fd27a'].forEach((q, i) => { x.fillStyle = q; x.beginPath(); x.arc(12 + i * 13, 9, 4, 0, 7); x.fill(); }); x.font = '13px ui-monospace, Consolas, monospace'; x.textBaseline = 'top';
    for (let i = 0; i < SHOWN; i++) { const n = this.line - SHOWN + 1 + i; if (n < 0) continue; const [c, t] = CODE[n % CODE.length], y = 24 + i * ROW, last = i === SHOWN - 1, s = last ? t.slice(0, this.col) : t; x.fillStyle = '#465066'; x.fillText(String(n % 90 + 10), 6, y); x.fillStyle = c; x.fillText(s, 32, y); if (last) { x.fillStyle = '#ffb01f'; x.fillRect(33 + x.measureText(s).width, y, 7, 13); } } this.map.needsUpdate = true;
  }
  // open: 0 put away to 1 working, P: a pose from CODING. Returns how far each forearm dips to hit a key
  update(dt, open, P) {
    if (open < .35) { this.hide(); return this.hands; } this.g.visible = true; const e = Math.min(1, (open - .35) / .6); this.g.position.set(0, P[10], P[11]); this.lid.rotation.x = -1.5 + e * 1.83; this.g.scale.setScalar(.6 + .4 * Math.min(1, e * 2));
    if (e >= 1 && (this.wait -= dt) <= 0) { const t = CODE[this.line % CODE.length][1]; if (this.col < t.length) { this.col++; this.jab[Math.random() * 2 | 0] = 1; this.wait = Math.random() < .04 ? .5 + Math.random() * .8 : .05 + Math.random() * .09; } else { this.line++; this.col = 0; this.wait = .35 + Math.random() * .7; } this.draw(); } // a pause to think now and then
    for (const i of [0, 1]) { this.jab[i] = Math.max(0, this.jab[i] - dt * 9); this.hands[i] = this.jab[i] * .045; } return this.hands;
  }
}
