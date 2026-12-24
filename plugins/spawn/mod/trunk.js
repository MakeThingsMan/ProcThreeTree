// An unseen post that stops this player at a trunk. trunks.js keeps one at each tree near them.
export const schema = "bool";
export const local = true;
export const pointerEvents = "none";
export function mesh(m) {
  const at = (i, y) => [Math.cos(i * Math.PI / 4) / 2, y, Math.sin(i * Math.PI / 4) / 2];
  for (let i = 0; i < 8; i++) {
    const a = at(i, -.5), b = at(i + 1, -.5), c = at(i, .5), d = at(i + 1, .5);
    for (const p of [a, c, b, b, c, d, [0, .5, 0], d, c, [0, -.5, 0], a, b]) m.vertex(...p);
  }
}
export const shader = `
fn keep(c: VertexOutput) -> bool { return false; }
fn fragment(c: VertexOutput) -> Lit { return Lit(vec3f(0.), c.at, c.normal); }
`;
