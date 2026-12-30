// Shadows are drawn on a grid that faces the sun. Three.js lines that grid up with the centre of the map, so as the sun
// moves, the grid slides under everything far from the centre and shadow edges shiver. Here it is lined up with a point
// near the camera instead. The point moves along in whole grid steps, so nothing jumps when it does. The size of the
// grid follows how wide the view is, and that widens with speed, so it goes up in a few steps instead of all the time.
import * as THREE from '../lib/three.js';

const REACH = 12, STEPS = [16, 62, 72, 82, 92, 104, 120];
export function steady(shadow) {
  const own = shadow.updateMatrices.bind(shadow), pins = [], u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), at = new THREE.Vector3(), d = new THREE.Vector3(), eye = new THREE.PerspectiveCamera(); let step = 1;
  shadow.updateMatrices = (light, view) => {
    if (!view) return own(light, view); while (step < STEPS.length - 1 && view.fov > STEPS[step]) step++; while (step && view.fov < STEPS[step - 1] - 2) step--;
    if (eye.fov !== STEPS[step] || eye.aspect !== view.aspect || eye.near !== view.near || eye.far !== view.far) { eye.fov = STEPS[step]; eye.aspect = view.aspect; eye.near = view.near; eye.far = view.far; eye.coordinateSystem = view.coordinateSystem; eye.updateProjectionMatrix(); }
    eye.matrixWorld.copy(view.matrixWorld); own(light, eye); at.setFromMatrixPosition(view.matrixWorld); w.setFromMatrixColumn(view.matrixWorld, 2); at.addScaledVector(w, -8); at.y = 0; // a spot on the ground just ahead
    const edge = Math.min(.25, (Math.ceil(shadow.radius) + 1) / shadow.mapSize.x), cells = shadow.mapSize.x * (1 - 2 * edge), snap = (x, s) => Math.round(x / s) * s;
    for (let i = 0; i < shadow.getViewportCount(); i++) {
      const cam = shadow.getCamera(i), s = (cam.right - cam.left) / cells; u.setFromMatrixColumn(cam.matrixWorld, 0); v.setFromMatrixColumn(cam.matrixWorld, 1); w.setFromMatrixColumn(cam.matrixWorld, 2);
      const pin = pins[i] ||= at.clone(); d.copy(at).sub(pin);
      if (d.length() > REACH) { const a = snap(d.dot(u), s), b = snap(d.dot(v), s), c = d.dot(w); pin.addScaledVector(u, a).addScaledVector(v, b).addScaledVector(w, c); }
      d.copy(cam.position).sub(pin); const a = d.dot(u), b = d.dot(v); cam.position.addScaledVector(u, snap(a, s) - a).addScaledVector(v, snap(b, s) - b); cam.updateMatrixWorld();
      shadow._updateMatrix(cam, shadow.getMatrix(i), shadow.getFrustum(i), shadow.getViewport(i));
    }
  };
}
