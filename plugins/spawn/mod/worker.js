// Paints each model's bark, leaves and cut wood away from the game's own thread, so play never waits for a tree.
import { createModel, recipeOf, paint, look } from "./generator.js";
// Three opaque pictures a material: color; the normal's two parts and the cutout; shade, roughness and height.
function pictures(maps) {
  const a = maps.albedo.image, n = maps.normal.image.data, o = maps.orm.image.data, k = a.width * a.height * 4;
  const color = new Uint8ClampedArray(k), bump = new Uint8ClampedArray(k), rest = new Uint8ClampedArray(k), s = a.data;
  for (let i = 0; i < k; i += 4) {
    color[i] = s[i]; color[i + 1] = s[i + 1]; color[i + 2] = s[i + 2]; color[i + 3] = 255;
    bump[i] = n[i]; bump[i + 1] = n[i + 1]; bump[i + 2] = s[i + 3]; bump[i + 3] = 255;
    rest[i] = o[i]; rest[i + 1] = o[i + 1]; rest[i + 2] = o[i + 3]; rest[i + 3] = 255;
  }
  return { size: a.width, color, bump, rest };
}
self.onmessage = ({ data: ask }) => {
  try {
    const recipe = recipeOf(ask.model, ask.variant, ask.seed);
    if (!recipe) throw new Error("no TreeGen model has the number " + ask.model);
    const model = createModel(recipe), maps = paint(model), art = {}, move = [];
    for (const [kind, m] of Object.entries(maps)) if (m.albedo.image.width > 1) { art[kind] = pictures(m); move.push(art[kind].color.buffer, art[kind].bump.buffer, art[kind].rest.buffer); }
    self.postMessage({ key: ask.key, art, look: look(model) }, move);
  } catch (e) { self.postMessage({ key: ask.key, error: String(e?.message ?? e) }); }
};
