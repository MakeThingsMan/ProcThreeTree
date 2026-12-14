import { strToU8, zipSync } from 'fflate'
import { shaderGraph } from '../../src/shader/schema.js'
import { shaderGLSL } from '../../src/shader/compiler.js'

export function shaderFiles(input) {
  if (!input) return {}
  const graph = shaderGraph(input)
  const gl = shaderGLSL(graph)
  return {
    'shader/graph.json': strToU8(JSON.stringify(graph, null, 2)),
    'shader/vertex.glsl': strToU8(gl.common + '\n' + gl.vertex),
    'shader/surface.glsl': strToU8(gl.common + '\n' + gl.bark + '\n' + gl.leaf),
    'shader/README.txt': strToU8(`TreeGen shader graph 1

Open graph.json in TreeGen Studio → Shader graph → Open.
Model exports already contain the baked deformation, vertex tints and materials.
Apply these functions only to the original unstyled inputs, before wind or skinning.

GLSL ES 3.00 includes. Set highp float precision and supply your own main().

Vertex shader
  // Call shaderAttributes(graph, barkGeometry, leafGeometry, span)
  // before uploading. Use the returned position and field per mesh.
  // An absent field is vec4(0.). Pass the original normal and vertex tint.
  float span = max(0.001, originalMaximumY);
  vec3 tint = tgTint(position, normal, vertexColor, isLeaf ? 1.0 : 0.0, span, field);
  vec3 n = tgNormal(position, normal, span);
  vec3 p = tgPosition(position, span);

Fragment shader
  vec4 texel = texture(albedo, uv);
  vec4 orm = texture(packedORM, uv);  // AO, roughness, metallic, height
  vec3 normalRGB = texture(normalMap, uv).xyz;
  float relief;
  tgLeaf(albedo, uv, texel, orm, normalRGB, relief);
  // Use tgBark in the other material slot.
  vec3 N = normalRGB * 2.0 - 1.0;
  N = normalize(vec3(N.xy * relief, N.z));

Use original sRGB colour bytes (encode again if the sampler linearises),
linear alpha and ORM. Keep the original cutout threshold. Convert the resulting
albedo to linear before multiplying by the linear tint. Height is measured
from the local origin along +Y. Vertex positions and normals are object space.
For output.unlit, display linear base colour times tint without relighting.
For exact export filtering, apply the surface function at source texel centres
before generating mipmaps. The preview evaluates it per fragment.
`),
  }
}
export function graphArchive(input) {
  return zipSync(shaderFiles(input), { level: 5 })
}
