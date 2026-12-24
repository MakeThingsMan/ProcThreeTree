// Keeps the pictures of every bark and leaf in use, one texture for all, and how each material behaves.
// All trees of one model and form share them.
export const LAYERS = 56, ROWS = 64;
const blank = (color) => Array.from({ length: LAYERS }, () => { const c = new OffscreenCanvas(512, 512), g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 512, 512); return c; });
// Layer 0 stays plain, for parts with no picture.
export const pictures = { color: blank("#fff"), bump: blank("rgb(128,128,255)"), rest: blank("rgb(255,225,128)") };
// Phones hold smaller pictures.
let SIZE = 512;
function shrink() {
  SIZE = 256;
  for (const [list, color] of [[pictures.color, "#fff"], [pictures.bump, "rgb(128,128,255)"], [pictures.rest, "rgb(255,225,128)"]]) for (const c of list) { c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 256, 256); }
}
if (pointer.touch) shrink();
// Row 0 is the wind and the pictures' size. A row: [bark, leaf and cut layers, transmission] [underside, its share] [height, wind, tufts and panel, petals]
export const styles = new Float32Array(ROWS * 12);
const materials = new Map(); // "model|form" -> { row, layers, used, height }
const free = Array.from({ length: LAYERS - 1 }, (_, i) => LAYERS - 1 - i), rows = Array.from({ length: ROWS - 1 }, (_, i) => ROWS - 1 - i);
const waiting = [], asked = new Set(), failed = new Set();
let worker = null, busy = null, full = false;
export const crowded = () => full; // no room for another kind of bark and leaf
export const growing = () => waiting.length + (busy ? 1 : 0);
export const keyOf = (f) => f.model + "|" + f.variant;
let plain = null;
function draw(canvas, data, size) {
  const g = canvas.getContext("2d"), image = new ImageData(data, size, size);
  if (size === SIZE) return g.putImageData(image, 0, 0);
  if (plain?.width !== size) plain = new OffscreenCanvas(size, size);
  plain.getContext("2d").putImageData(image, 0, 0); g.imageSmoothingQuality = "high"; g.drawImage(plain, 0, 0, SIZE, SIZE);
}
function layer(art) {
  if (!art) return 0;
  if (!free.length) { if (!full) console.warn(`TreeGen: this place holds more than ${LAYERS - 1} different barks and leaves. The newest are drawn plain until others are removed.`); full = true; return 0; }
  const i = free.pop();
  draw(pictures.color[i], art.color, art.size); draw(pictures.bump[i], art.bump, art.size); draw(pictures.rest[i], art.rest, art.size);
  return i;
}
function arrived({ data: made }) {
  busy = null; asked.delete(made.key);
  if (made.error) { failed.add(made.key); console.warn("TreeGen: " + made.error); return next(); }
  const row = rows.pop() ?? 1, bark = layer(made.art.bark), leaf = layer(made.art.leaf), cut = layer(made.art.cut), l = made.look;
  styles.set([bark, leaf, cut, l.transmission, ...l.under, l.height, l.wind, l.tufts + 8 * l.panel, l.petals], 12 * row);
  if (gpuReady) gpu.writeBuffer(styles, 12 * row, 12);
  materials.set(made.key, { row, layers: [bark, leaf, cut].filter(Boolean), used: 0, height: l.height, trunk: l.trunk });
  next();
}
function next() {
  if (busy || !waiting.length) return;
  busy = waiting.shift();
  if (!worker) { worker = new Worker("mods/treegen/worker.js"); worker.onmessage = arrived; worker.onerror = (e) => { console.warn("TreeGen worker: " + e.message); busy = null; }; }
  const [model, variant] = busy.split("|").map(Number);
  worker.postMessage({ key: busy, model, variant, seed: 1 });
}
let gpuReady = false;
on("gpu", () => { gpuReady = true; gpu.writeBuffer(styles); });
// want: the material for a key, or null while it is painted. first: ahead of the others, for what the player is choosing.
export function want(key, first = false) {
  const is = materials.get(key);
  if (is) return is;
  if (!asked.has(key) && !failed.has(key)) { asked.add(key); if (first) waiting.unshift(key); else waiting.push(key); next(); }
  return null;
}
export const trunkOf = (f) => materials.get(keyOf(f))?.trunk ?? 0;
// tidy: lets go of what no tree has worn for a while.
export function tidy(live) {
  for (const [key, m] of materials) if (live.has(key)) m.used = 0; else if (++m.used > 20) { free.push(...m.layers); rows.push(m.row); materials.delete(key); full = false; }
}
let breeze = "";
export function wind(x, z, force) {
  const is = x + "," + z + "," + force; if (is === breeze) return; breeze = is;
  styles.set([x, z, force, SIZE], 0); if (gpuReady) gpu.writeBuffer(styles, 0, 4);
}
