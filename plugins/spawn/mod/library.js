// The TreeGen menu: find a model, set its form, seed, height and turn, place it, save the garden.
import { catalog, sheets, kinds } from "./catalog.js";
import { growing, crowded } from "./grower.js";
import { everyone, most } from "./settings.js";
import { art } from "lib/boxes/fit";
import { row } from "lib/boxes/listed";
const GROUPS = [["All", null], ["Trees", ["tree", "plantation"]], ["Shrubs", ["shrub", "scrub", "climber", "berry", "landscaping"]], ["Flowers", ["flower", "ornamental", "epiphyte", "carnivorous"]], ["Grass and ferns", ["grass", "fern", "bamboo", "herb", "marsh", "moss", "liverwort", "lichen"]], ["Desert", ["cactus", "succulent"]], ["Tropical", ["tropical"]], ["Crops", ["crop"]], ["Rocks and ground", ["rock", "debris", "fungus", "shore"]], ["Water", ["aquatic", "marine", "reef"]]];
const INK = "color:#eef5ea;font:500 14px/1.25 system-ui,sans-serif;", KEY = "background:#ffffff14;border-radius:8px;border:1px solid #ffffff1f;&:hover{background:#ffffff26}&:active{background:#ffffff3a}", MAIN = "background:#6fae4b;color:#0c1608;font-weight:700;border-radius:8px;&:hover{background:#83c35d}&:active{background:#5d963d}";
const button = (text, style = "", kind = KEY) => spawn({ text, press: {}, style: INK + kind + "display:flex;align-items:center;justify-content:center;text-align:center;min-height:36px;padding:0 12px;cursor:pointer;user-select:none;" + style });
const label = (text, style = "") => spawn({ text, style: INK + style });
const group = (style, children) => spawn({ style, children });

let open = false, ui = null, group_ = 0, words = "", list = catalog, chosen = null, ghost = null, note = "", noteUntil = 0;
const set = { variant: 0, seed: 1, scale: 1, turn: 0 };
const cards = new Map();
const say = (text, seconds = 4) => { note = text; noteUntil = performance.now() + seconds * 1000; };
const typing = () => !!ui?.search.textInput.focused;
const builds = () => !!(me && (me.builds || me.mods));
const allowed = () => everyone ? !!me : builds();

function card(m, wide) {
  const b = spawn({ press: {}, style: `${INK}flex:1 1 0;min-width:0;display:flex;flex-direction:column;border-radius:10px;overflow:hidden;background:#0e1710;border:1px solid #ffffff17;cursor:pointer;&:hover{border-color:#8fd066}&:active{border-color:#fff}`, children: [
    { style: `width:100%;height:${wide}px;pointer-events:none;${art(sheets[Math.floor(m.i / 144)], m.i % 144, 12, 12)}` },
    { text: m.name, style: "padding:6px 8px 7px;font:600 12px/1.2 system-ui,sans-serif;color:#eef5ea;height:43px;overflow:hidden;pointer-events:none;" }] });
  cards.set(b, m); return b;
}
function filter() {
  const own = GROUPS[group_][1], ask = words.toLowerCase().split(/\s+/).filter(Boolean);
  list = catalog.filter((m) => (!own || own.includes(m.kind)) && ask.every((w) => m.find.includes(w)));
  if (ask.length) { const q = ask.join(" "); list.sort((a, b) => rank(a, q) - rank(b, q) || (a.kind !== "tree") - (b.kind !== "tree") || a.i - b.i); }
  ui.count.text = list.length === 1 ? "1 model" : list.length.toLocaleString("en") + " models";
  for (const [i, g] of ui.groups.entries()) g.style = chip(i === group_);
  cards.clear();
  const wide = Math.floor((ui.width - 24 - 16) / 3);
  ui.list.scroll.rows = Math.ceil(list.length / 3); ui.list.scroll.y = 0;
  row(ui.list, (r) => spawn({ style: "display:flex;gap:8px;padding-bottom:8px;", children: [0, 1, 2].map((k) => list[3 * r + k] ? card(list[3 * r + k], wide) : spawn({ style: "flex:1 1 0;" })) }));
}
const rank = (m, q) => { const n = m.name.toLowerCase(); return n === q ? 0 : n.startsWith(q + " ") || n.endsWith(" " + q) ? 1 : n.includes(q) ? 2 : 3; };
const chip = (on) => INK + "padding:6px 11px;border-radius:99px;white-space:nowrap;cursor:pointer;font-size:13px;" + (on ? "background:#6fae4b;color:#0c1608;font-weight:700;" : "background:#ffffff14;&:hover{background:#ffffff28}");

function build() {
  const width = Math.min(430, canvas.width), phone = canvas.width < 700;
  const close = button("Close", "min-height:34px;"), search = spawn({ text: words, textInput: {}, style: INK + "height:40px;padding:0 12px;border-radius:8px;background:#ffffff14;border:1px solid #ffffff2b;font-size:16px;display:flex;align-items:center;" });
  const hint = label("Search 2,137 models", "position:absolute;left:13px;top:11px;opacity:.55;pointer-events:none;font-size:16px;");
  const groups = GROUPS.map(([name]) => spawn({ text: name, press: {}, style: chip(false) })), count = label("", "opacity:.65;font-size:12px;");
  const scroller = spawn({ scroll: { rows: 0 }, style: "flex:1 1 0;min-height:0;overflow-y:auto;padding-right:2px;" });
  const save = builds() ? button("Save to game", "flex:1;", MAIN) : null, clear = button("Remove a model", "flex:1;");
  const look = `position:absolute;z-index:900;left:0;top:0;bottom:0;width:${width}px;${phone ? "height:62%;top:auto;" : ""}display:flex;flex-direction:column;gap:9px;padding:calc(12px + env(safe-area-inset-top)) 12px calc(12px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left));background:#0a120bf2;`;
  const panel = group(look, [
    group("display:flex;align-items:center;justify-content:space-between;", [label("TreeGen", "font-weight:750;font-size:20px;"), count, close]),
    group("position:relative;", [search, hint]), group("display:flex;flex-wrap:wrap;gap:6px;", groups), scroller, group("display:flex;gap:8px;", builds() ? [save, clear] : [clear])]);
  ui = { panel, look, aside: false, close, search, hint, groups, count, list: scroller, save, clear, width };
  filter();
}
// The bar for the model in hand
let aimed = false, bar = null, removing = false;
function hold(m) {
  chosen = m; removing = false; set.variant = 0; set.seed = 1 + Math.floor(Math.random() * 9); set.scale = 1; set.turn = Math.random() * 6.28;
  if (bar) destroy(bar.box);
  const name = label("", "font-weight:700;font-size:15px;text-align:center;"), info = label("", "opacity:.7;font-size:12px;text-align:center;");
  const step = (word) => { const less = button("−", "width:38px;padding:0;"), value = label("", "min-width:74px;text-align:center;font-size:13px;"), more = button("+", "width:38px;padding:0;"); return { less, value, more, box: group("display:flex;flex-direction:column;align-items:center;gap:3px;", [label(word, "opacity:.6;font-size:11px;"), group("display:flex;align-items:center;gap:3px;", [less, value, more])]) }; };
  const form = step("Form"), seed = step("Seed"), size = step("Height"), turn = step("Turn"), place = button("Place", "min-width:92px;", MAIN), stop = button("Done", "min-width:72px;");
  const left = ui && canvas.width >= 700 ? ui.width : 0;
  const hud = spawn({ hover: {}, style: "pointer-events:auto;max-width:96%;padding:10px 14px;border-radius:14px;background:#0a120bf2;display:flex;flex-direction:column;gap:8px;", children: [name, info, group("display:flex;flex-wrap:wrap;gap:12px;justify-content:center;align-items:flex-end;", [...(m.forms.length > 1 ? [form.box] : []), seed.box, size.box, turn.box, place, stop])] });
  bar = { name, info, form, seed, size, turn, place, stop, hud, box: group(`position:absolute;z-index:910;left:${left}px;right:0;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;justify-content:center;pointer-events:none;`, [hud]) };
  if (ghost) destroy(ghost);
  ghost = spawn({ at: [1, 0, -1000, 0], size: [1, 1, 1], rotation: [0, 0, 0], passable: true, "mods/treegen/ghost": true, "mods/treegen/tree": { model: m.id, variant: 0, seed: set.seed } });
  words_();
}
function words_() {
  if (!bar) return;
  const f = chosen.forms[set.variant] ?? "natural", tall = chosen.height * set.scale;
  bar.name.text = chosen.name; bar.info.text = chosen.latin;
  bar.form.value.text = f[0].toUpperCase() + f.slice(1); bar.seed.value.text = String(set.seed);
  bar.size.value.text = tall >= 1 ? tall.toFixed(1) + " m" : Math.round(tall * 100) + " cm"; bar.turn.value.text = Math.round(set.turn * 180 / Math.PI) % 360 + "°";
}
// The field that turns the player's view with the mouse, wherever this game keeps it on its camera
function aim() {
  for (const a of ["eye", "look", "aim", "view", "camera", "cam", "orbit", "follow", "walk"]) for (const b of ["look", "aim", "view", "turn"]) { const f = mainCamera?.[a]?.[b]; if (f && typeof f === "object" && "locked" in f) return f; }
  return null;
}
let freed = false; // the menu let the mouse go, and gives it back when it closes
function drop() { if (ghost) destroy(ghost); if (bar) destroy(bar.box); ghost = bar = chosen = rest = last = null; paused = false; furthest = 0; }
function shut() { drop(); note = ""; if (foot) { destroy(foot); foot = null; } if (finish) destroy(finish); finish = null; removing = false; if (ui) destroy(ui.panel); ui = null; open = false; if (freed) { const look = aim(); if (look) look.locked = true; freed = false; } }
const spot = () => { const at = pointer.at; return at && Math.hypot(at.x - pointer.origin.x, at.z - pointer.origin.z) < 400 ? [at.space, at.x, at.y, at.z] : null; };
const over = () => pointer.x < (ui && canvas.width >= 700 ? ui.width : 0) || (canvas.width < 700 && ui && pointer.y > (ui.aside ? canvas.height - 240 : canvas.height * .38));
// The settings bar is under the pointer
const onBar = () => !!bar?.hud.hover?.on;
const set_ = (at) => { const p = ghost.at; if (p.x === at[1] && p.y === at[2] && p.z === at[3]) return; p.space = at[0]; p.x = at[1]; p.y = at[2]; p.z = at[3]; };
let rest = null, paused = false, furthest = 0, still = { x: -99, y: -99, held: 0 }, last = null; // where the pointer paused, and where the last model went
function place() {
  const p = ghost.at; if (p.y < -900 || (!aimed && !pointer.touch)) return say("Point at the ground first");
  if (last && Math.hypot(p.x - last.x, p.z - last.z) < .05) return say("There is one here already. Point at a new spot.");
  let count = 0; for (const t of having("mods/treegen/placed")) count++;
  if (count >= most) return say("This world is full. Remove a model to place another.");
  if (crowded()) return say("This world has as many different kinds as it can hold. Place more of the ones here, or remove a kind.", 6);
  const solid = chosen.kind === "rock";
  spawn({ at: [p.space, p.x, p.y, p.z], size: [set.scale, set.scale, set.scale], rotation: [0, set.turn, 0], ...(solid ? {} : { passable: true }), "mods/treegen/tree": { model: chosen.id, variant: set.variant, seed: set.seed }, "mods/treegen/placed": { id: Math.floor(Math.random() * 4294967295) } });
  last = { x: p.x, z: p.z };
  set.seed = 1 + set.seed % 9; set.turn = Math.random() * 6.28; ghost["mods/treegen/tree"].seed = set.seed; words_();
}
// The nearest placed model to where the player points
function pointed() {
  const at = spot(); if (!at) return null;
  let best = null, least = 3;
  for (const t of having("mods/treegen/placed", "at")) { const d = Math.hypot(t.at.x - at[1], t.at.z - at[3]); if (d < least) { least = d; best = t; } }
  return best;
}
const round = (v) => +v.toFixed(3);
async function save() {
  const path = "treegen-garden.yml", bytes = await files.bytes("treegen-garden.yml").catch(() => null), was = bytes ? new TextDecoder().decode(bytes) : null, live = [];
  let text = '# Models placed with the TreeGen menu. "Save to game" writes this file.\n';
  for (const t of having("mods/treegen/placed", "mods/treegen/tree", "at")) {
    const id = t["mods/treegen/placed"].id, f = t["mods/treegen/tree"], key = "model" + id, r = t.rotation?.y ?? 0, s = t.size?.y ?? 1;
    text += `${key}: { at: [${t.at.space}, ${round(t.at.x)}, ${round(t.at.y)}, ${round(t.at.z)}], size: [${round(s)}, ${round(s)}, ${round(s)}], rotation: [0, ${round(r)}, 0], ${t.passable ? "passable: true, " : ""}mods/treegen/tree: { model: ${f.model}, variant: ${f.variant}, seed: ${f.seed} }, mods/treegen/placed: { id: ${id} } }\n`;
    if (!was?.includes(key + ":")) live.push(t);
  }
  if (text === was) return say("Nothing new to save");
  await files.save([{ path, text, was }], "Save the TreeGen garden");
  for (const t of live) destroy(t);
  say("Saved to the game. Publish the game to show it to players.", 6);
}
addEventListener("keydown", (e) => {
  if (typing() || !allowed() || e.repeat) return;
  if (e.code === "KeyT") { if (open) shut(); else open = true; }
  if (e.code === "Escape" && open) { if (chosen) drop(); else shut(); }
});
let finish = null, tab = null, foot = null, held = null;
export function step(dt) {
  if (!allowed()) { if (tab) { destroy(tab); tab = null; } return; }
  if (!open) {
    tab ??= button(pointer.touch ? "Trees" : "Trees (T)", "position:absolute;z-index:890;left:calc(12px + env(safe-area-inset-left));top:calc(12px + env(safe-area-inset-top));background:#0a120bd9;");
    if (tab.press.pressed) open = true; else return;
  }
  if (tab) { destroy(tab); tab = null; }
  if (!ui) build();
  const look = aim(); if (look?.locked) { look.locked = false; freed = true; }
  if (ui.close.press.pressed) return shut();
  const typed = ui.search.text ?? ""; if (typed !== words) { words = typed; filter(); }
  const see = words || typing() ? "position:absolute;opacity:0;pointer-events:none;" : INK + "position:absolute;left:13px;top:11px;opacity:.55;pointer-events:none;font-size:16px;"; if (ui.hint.style !== see) ui.hint.style = see;
  for (const [i, g] of ui.groups.entries()) if (g.press.pressed) { group_ = i; filter(); }
  for (const [b, m] of cards) { if (b.press === undefined) cards.delete(b); else if (b.press.pressed) { hold(m); break; } }
  if (ui.save?.press.pressed) save().catch((e) => say(e?.moved ? "Someone else changed the garden. Press save again." : "Could not save: " + (e?.refused ?? e?.message ?? e), 8));
  if (ui.clear.press.pressed) { drop(); removing = !removing; if (removing) say("Click a model to remove it. Press the button again when done.", 60); else note = ""; }
  // A click is a press let go in the same place; a drag turns the view.
  if (pointer.down && !held) held = { x: pointer.x, y: pointer.y, out: over() };
  const pressed = !pointer.down && !!held && !held.out && Math.hypot(pointer.x - held.x, pointer.y - held.y) < 6; if (!pointer.down) held = null;
  if (chosen) {
    const turns = [[bar.form, () => { set.variant = 0; }, 0]];
    const by = (s) => (s.more.press.pressed ? 1 : 0) - (s.less.press.pressed ? 1 : 0), n = chosen.forms.length || 1;
    const a = n > 1 ? by(bar.form) : 0, b = by(bar.seed), c = by(bar.size), d = by(bar.turn);
    if (a || b || c || d) { set.variant = (set.variant + a + n) % n; set.seed = Math.max(1, Math.min(999, set.seed + b)); set.scale = Math.max(.1, Math.min(6, set.scale * 1.1 ** c)); set.turn = (set.turn + d * Math.PI / 12 + 6.2832) % 6.2832; words_(); }
    const f = ghost["mods/treegen/tree"]; if (f.seed !== set.seed) f.seed = set.seed; if (f.variant !== set.variant) f.variant = set.variant;
    if (!over() && !onBar() && !(pointer.touch && !pointer.down)) {
      const at = spot(); aimed = !!at; if (at) { set_(at); }
      // While the bar is used the model waits where the pointer last paused, or at the furthest near spot it passed
      if (at && !paused) { const away = Math.hypot(at[1] - pointer.origin.x, at[3] - pointer.origin.z); if (away < 40 && away > furthest) { furthest = away; rest = at; } }
      if (Math.hypot(pointer.x - still.x, pointer.y - still.y) > 4) still = { x: pointer.x, y: pointer.y, held: 0 };
      else if (at && (still.held += Math.min(dt, .034)) > .15) { rest = at; paused = true; }
    } else if (!pointer.touch && onBar()) { aimed = !!rest; set_(rest ?? [ghost.at.space, 0, -1000, 0]); }
    ghost.rotation.y = set.turn; ghost.size.x = ghost.size.y = ghost.size.z = set.scale;
    if (bar.place.press.pressed || (pressed && !pointer.touch && !over())) place();
    if (bar.stop.press.pressed) drop();
  } else if (removing && pressed && !over()) { const t = pointed(); if (t) destroy(t); else say("Click closer to a model you placed", 3); }
  const aside = canvas.width < 700 && !!(chosen || removing); if (ui.aside !== aside) { ui.aside = aside; ui.panel.style = aside ? "display:none;" : ui.look; }
  if (removing && aside) { finish ??= button("Done removing", "position:absolute;z-index:910;left:50%;translate:-50% 0;min-height:48px;bottom:calc(18px + env(safe-area-inset-bottom));", MAIN); if (finish.press.pressed) { removing = false; note = ""; } }
  else if (finish) { destroy(finish); finish = null; }
  const line = performance.now() < noteUntil ? note : chosen && growing() ? "Growing " + chosen.name + "…" : "";
  if (line) { foot ??= label("", ""); foot.text = line; foot.style = INK + `position:absolute;z-index:920;right:16px;top:calc(16px + env(safe-area-inset-top));padding:9px 14px;border-radius:10px;background:#0a120bf2;max-width:60%;`; }
  else if (foot) { destroy(foot); foot = null; }
}
