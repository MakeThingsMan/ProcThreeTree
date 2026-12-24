// A TreeGen model: a tree, plant, flower or rock, grown from its number, form and seed. models.md lists the numbers.
// Bark, leaves and wind are TreeGen's own, written for Spawn's renderer.
import { createModel, createMeshLOD, recipeOf } from "./generator.js";
import { pictures, styles, want, tidy, wind, keyOf } from "./grower.js";
export const schema = { model: "u16", variant: "u8", seed: "u16", grown: "u16" };
export const starts = { seed: 1 };
export const local = ["grown"]; // this device's material row, 0 while its bark and leaves are painted
export const pointerEvents = "none"; // the pointer goes through to the ground, so models can be placed under and behind each other
export const attributes = { normal: "snorm8x4", paint: "unorm8x4", wind: "unorm8x4", uv: "float32x2", joint: "float32x3" };
export const textures = {
  treegenColor: { source: pictures.color, format: "rgba8unorm-srgb" },
  treegenBump: { source: pictures.bump, format: "rgba8unorm" },
  treegenRest: { source: pictures.rest, format: "rgba8unorm" },
};
export const buffers = { treegenStyles: styles };
// Each detail level's share of the full model. The last ones are for the far side of a forest.
const SHARES = [.32, .1, .03, .008, .002];
const grown = new Map(); // the last few whole models, while their levels are made
export function mesh(m, lod, thing) {
  const f = thing["mods/treegen/tree"], model = f.model, variant = f.variant, seed = f.seed, key = model + "|" + variant + "|" + seed;
  let tree = grown.get(key);
  if (tree === undefined) {
    const recipe = recipeOf(model, variant, seed); tree = recipe && createModel(recipe);
    if (grown.size > 5) grown.delete(grown.keys().next().value);
    grown.set(key, tree);
  }
  if (!tree) return;
  // Flowers, grasses, ferns and crops have no steps between the full plant and its card. As in TreeGen, the nearest level
  // is the plant itself. Phones keep the card.
  const level = Math.max(0, Math.min(SHARES.length, lod) - 1), whole = level === 0 && tree.recipe.planes && !pointer.touch;
  (whole ? tree : createMeshLOD(tree, SHARES[level])).children.forEach(({ geometry: g }, leaf) => {
    const ix = g.index.array, { position, normal, color, uv, wind, joint, youngSkin } = g.attributes;
    const p = position.array, n = normal.array, c = color?.array, cs = color?.itemSize, u = uv.array, w = wind?.array, j = joint?.array, y = youngSkin?.array;
    for (let k = 0; k < g.index.count; k++) {
      const i = ix[k], a = 3 * i, b = 4 * i, e = 2 * i, q = cs * i;
      m.vertex(p[a], p[a + 1], p[a + 2], n[a], n[a + 1], n[a + 2], leaf, c ? c[q] : 1, c ? c[q + 1] : 1, c ? c[q + 2] : 1, y ? y[i] : 0,
        w ? w[b] / 255 : 0, w ? w[b + 1] / 255 : 0, w ? w[b + 2] / 255 : 0, w ? w[b + 3] / 255 : 0, u[e], u[e + 1], j ? j[a] : 0, j ? j[a + 1] : 0, j ? j[a + 2] : 0);
    }
  });
}
let turn = 0;
on("frame", () => {
  if (turn++ % 6) return;
  const live = new Set();
  for (const t of having("mods/treegen/tree")) {
    const f = t["mods/treegen/tree"], key = keyOf(f); live.add(key);
    const row = want(key)?.row ?? 0; if (f.grown !== row) f.grown = row;
  }
  if (turn % 60 === 1) tidy(live);
  let set = false;
  for (const t of having("wind")) { const x = t.wind.x, z = t.wind.z, speed = Math.hypot(x, z); wind(speed ? x / speed : 1, speed ? z / speed : 0, Math.min(1.4, speed / 9)); set = true; break; }
  if (!set) wind(.8, .6, .5);
});
export const shader = `
struct TreegenStyle { layers: vec4f, under: vec4f, body: vec4f }
var<storage, read> treegenStyles: array<TreegenStyle>;
struct VertexOutput { at: vec3f, normal: vec3f, paint: vec4f, uv: vec2f, joint: vec3f, leaf: f32, row: f32 }
fn vertex(v: VertexInput, k: Thing) -> VertexOutput {
  var c: VertexOutput;
  let row = mods_treegen_tree_grown(k);
  let style = treegenStyles[u32(row)];
  // This shader repeats src/wind.js. test/spawn-plugin.test.js compares the two.
  let air = treegenStyles[0].layers;
  // The wind keeps its heading in the world however the model is turned.
  let breeze = vec2f(dot(air.xy, normalize(rotate(vec3f(1., 0., 0.), k)).xz), dot(air.xy, normalize(rotate(vec3f(0., 0., 1.), k)).xz));
  let top = max(style.body.x, .001);
  let force = air.z * style.body.y;
  let t = camera.time;
  var p = v.at;
  let offset = dot(toWorld(vec3f(0.), k).xz, vec2f(.21, .33));
  let gust = sin(t * 1.72 + offset + dot(p.xz, vec2f(.35, .22)));
  let w = clamp(p.y / top, 0., 1.);
  let sway = force * w * w * min(1., top * .55) * (.084 + gust * .112 + sin(t * 2.45 + p.y + offset) * .047);
  p.x += breeze.x * sway; p.z += breeze.y * sway;
  if (v.normal.w > .5) {
    let phase = v.wind.y * 6.2831853 + offset;
    let rate = 8. + v.wind.z * 7.;
    let tip = v.wind.x * v.wind.x * v.wind.w * force * (.055 + v.wind.z * .13);
    let wave = sin(t * rate + phase) + sin(t * rate * 1.71 + phase * 2.71) * .34;
    p += (v.normal.xyz * wave + vec3f(breeze.x, .35, breeze.y) * cos(t * rate + phase) * .48) * tip * (.78 + gust * .27);
  }
  if (row < .5) { p = vec3f(0.); } // unpainted yet: unseen
  c.at = toWorld(p, k);
  c.normal = worldNormal(v.normal.xyz, k);
  c.paint = v.paint; c.uv = v.uv; c.joint = v.joint; c.leaf = v.normal.w; c.row = row;
  return c;
}
fn keep(c: VertexOutput) -> bool {
  let dx = dpdx(c.uv); let dy = dpdy(c.uv);
  if (c.leaf < .5) { return true; }
  // Small pictures of thin leaves lose cover: take more of them the further off they are.
  let far = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)) * treegenStyles[0].layers.w * treegenStyles[0].layers.w + 1e-9));
  let layer = i32(treegenStyles[u32(c.row + .5)].layers.y);
  return textureSampleGrad(treegenBump, linearSampler, c.uv, layer, dx, dy).b * (1. + .22 * far) > .43;
}
fn treegenRegion(kind: i32, uv: vec2f) -> bool {
  switch kind {
    case 1: { return true; }
    case 2: { return uv.x > .5 || uv.y > .5; }
    case 3: { return uv.x > .5; }
    case 4: { return uv.x > .5 && uv.y < .5; }
    default: { return false; }
  }
}
fn treegenBent(n: vec3f, map: vec3f, dpx: vec3f, dpy: vec3f, dx: vec2f, dy: vec2f) -> vec3f {
  let a = cross(dpy, n); let b = cross(n, dpx);
  let x = a * dx.x + b * dy.x; let y = a * dx.y + b * dy.y;
  let s = inverseSqrt(max(max(dot(x, x), dot(y, y)), 1e-20));
  return normalize(x * s * map.x + y * s * map.y + n * map.z);
}
fn treegenMap(two: vec2f) -> vec3f { let m = two * 2. - 1.; return vec3f(m, sqrt(max(0., 1. - dot(m, m)))); }
fn fragment(c: VertexOutput) -> Lit {
  let style = treegenStyles[u32(c.row + .5)];
  let leaf = c.leaf > .5;
  let dx = dpdx(c.uv); let dy = dpdy(c.uv); let jx = dpdx(c.joint.xy); let jy = dpdy(c.joint.xy); let px = dpdx(c.at); let py = dpdy(c.at);
  var n = normalize(c.normal);
  let view = normalize(camera.at - c.at);
  if (leaf) {
    let layer = i32(style.layers.y);
    var color = textureSampleGrad(treegenColor, linearSampler, c.uv, layer, dx, dy).rgb;
    let bump = treegenMap(textureSampleGrad(treegenBump, linearSampler, c.uv, layer, dx, dy).xy);
    let rest = textureSampleGrad(treegenRest, linearSampler, c.uv, layer, dx, dy);
    let code = i32(style.body.z + .5); let tufts = code % 8; let panel = code / 8; let petals = i32(style.body.w + .5);
    let tuft = treegenRegion(tufts, c.uv);
    if (!c.frontFacing) {
      if (!tuft) { n = -n; }
      let petal = petals > 0 && (c.uv.y < .5 || (petals == 2 && c.uv.x < .5));
      if (style.under.w > 0. && !petal) {
        let bright = dot(color, vec3f(.2126, .7152, .0722)); let share = style.under.w;
        color = mix(color, style.under.rgb * pow(max(bright, 1e-5), .5 - .24 * share * share), share);
      }
      if (panel == 1 || (panel == 2 && (c.uv.y < .5 || c.uv.x < .5)) || (panel == 3 && c.uv.x > .5 && c.uv.x < .75 && c.uv.y > .525 && c.uv.y < .75)) { color = color * vec3f(1.27, 1.19, 1.32) + vec3f(.026, .029, .015); }
    }
    color *= c.paint.rgb;
    var bent = treegenBent(n, bump, px, py, dx, dy);
    if (tuft) { bent = normalize(bent - 2. * min(0., dot(bent, view)) * view); }
    let sun = sunDirection();
    let through = style.layers.w * sunColor() * sunReach(c.at) * mix(color, sqrt(max(color, vec3f(0.))), .33) * (.098 * max(0., -dot(n, sun)) + .024 * pow(max(0., -dot(view, sun)), 4.)) * 3.14159;
    return Lit(color, c.at, bent, max(rest.g, .82), 0., through);
  }
  let layer = i32(style.layers.x);
  var color = textureSampleGrad(treegenColor, repeatSampler, c.uv, layer, dx, dy).rgb;
  var bump = treegenMap(textureSampleGrad(treegenBump, repeatSampler, c.uv, layer, dx, dy).xy);
  var rest = textureSampleGrad(treegenRest, repeatSampler, c.uv, layer, dx, dy);
  if (c.joint.z < -.5) {
    let cut = i32(style.layers.z);
    color = textureSampleGrad(treegenColor, linearSampler, c.joint.xy, cut, jx, jy).rgb;
    bump = treegenMap(textureSampleGrad(treegenBump, linearSampler, c.joint.xy, cut, jx, jy).xy);
    rest = textureSampleGrad(treegenRest, linearSampler, c.joint.xy, cut, jx, jy);
  } else if (c.joint.z > 0.) {
    let z = c.joint.z;
    let share = smoothstep(0., 1., z + (rest.b - .5) * z * (1. - z) * 2.5);
    color = mix(color, textureSampleGrad(treegenColor, repeatSampler, c.joint.xy, layer, jx, jy).rgb, share);
    rest = mix(rest, textureSampleGrad(treegenRest, repeatSampler, c.joint.xy, layer, jx, jy), share);
  }
  let skin = c.paint.a;
  if (skin > 0.) {
    color = mix(color, textureSampleGrad(treegenColor, repeatSampler, c.uv, layer, dx * 12., dy * 12.).rgb, skin);
    bump = mix(bump, vec3f(0., 0., 1.), .93 * skin);
    rest = vec4f(mix(rest.rg, vec2f(.97, .58), .8 * skin), rest.ba);
  }
  if (!c.frontFacing) { n = -n; }
  return Lit(color * c.paint.rgb * mix(1., rest.r, .7), c.at, treegenBent(n, bump, px, py, dx, dy), rest.g, 0., vec3f(0.));
}
`;
