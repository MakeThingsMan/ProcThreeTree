// Trees let bodies through, so nobody is caught in branches. This stands an unseen post in each trunk near the player's view.
import { trunkOf } from "./grower.js";
const posts = new Map(); // tree -> post
let wait = 0;
export function step(dt) {
  if ((wait -= dt) > 0) return;
  wait = .2;
  const my = mainCamera?.at; if (!my) return;
  const seen = new Set();
  for (const t of having("mods/treegen/tree", "at")) {
    if (t["mods/treegen/ghost"] || !t.passable || t.at.space !== my.space) continue;
    if (Math.abs(t.at.x - my.x) > 14 || Math.abs(t.at.z - my.z) > 14) continue;
    const scale = t.size?.y ?? 1, r = trunkOf(t["mods/treegen/tree"]) * scale; if (r < .04) continue;
    seen.add(t);
    if (!posts.has(t)) posts.set(t, spawn({ at: [t.at.space, t.at.x, t.at.y + 1.4, t.at.z], size: [1.6 * r, 2.8, 1.6 * r], passable: false, "mods/treegen/trunk": true }));
  }
  for (const [t, post] of posts) if (!seen.has(t)) { destroy(post); posts.delete(t); }
}
