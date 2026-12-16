import { size } from './sheets.js'
import { interpolate } from './brush.js'

const tools = ['Brush', 'Airbrush', 'Mixer', 'Smudge', 'Blur', 'Eraser']
const vertex = `#version 300 es
void main(){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D paint, mask;
uniform bool projected, display;
uniform int tool;
uniform vec2 center, scale, movement;
uniform vec3 pigment;
uniform float strength, hardness, radius;
out vec4 result;
bool valid(ivec2 p){
  return all(greaterThanEqual(p,ivec2(0)))&&all(lessThan(p,textureSize(paint,0)))&&
    (!projected||any(greaterThan(texelFetch(mask,p,0).rg,vec2(0.))));
}
vec4 wet(vec4 c){return vec4(c.rgb*c.a,c.a);}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  if(display){
    result=texelFetch(paint,ivec2(p.x,textureSize(paint,0).y-1-p.y),0);
    return;
  }
  vec4 base=texelFetch(paint,p,0);
  result=base;
  float d=length(gl_FragCoord.xy*scale-center)/radius;
  if(d>=1.||!valid(p))return;
  float a=strength*(1.-smoothstep(min(hardness,.99999),1.,d));
  if(tool==5){result.a*=1.-a;return;}
  vec4 ink=vec4(pigment,1.);
  if(tool==2){
    ivec2 q=ivec2(center/scale);
    if(valid(q)){
      vec4 pickup=texelFetch(paint,q,0);
      ink.rgb=mix(pigment,pickup.rgb,.4*pickup.a);
    }
  }else if(tool==3){
    ivec2 q=p+ivec2(round(movement/scale));
    if(!valid(q))return;
    ink=wet(texelFetch(paint,q,0));
  }else if(tool==4){
    int stepSize=max(1,int(round(radius*.08/max(scale.x,scale.y))));
    ink=vec4(0.);
    float n=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      ivec2 q=p+ivec2(x,y)*stepSize;
      if(valid(q)){ink+=wet(texelFetch(paint,q,0));n++;}
    }
    ink/=n;
  }
  result=mix(wet(base),ink,a);
  if(result.a>0.)result.rgb/=result.a;
}`

// Keep a read-only copy of the last dab for wet tools. Only copy the tip's
// rectangle between dabs; read back the layer once, at pointer release.
export function gpuBrush(renderer) {
  if (renderer) {
    const context = renderer.getContext()
    const info = context.getExtension('WEBGL_debug_renderer_info')
    if (
      info &&
      /swiftshader|llvmpipe|software rasterizer/i.test(
        context.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    )
      return
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: !!renderer,
  })
  if (!gl) return
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)
  gl.disable(gl.DITHER)
  const loc = (name) => gl.getUniformLocation(program, name)
  gl.uniform1i(loc('mask'), 1)
  const center = loc('center'),
    movement = loc('movement'),
    strength = loc('strength'),
    radius = loc('radius'),
    display = loc('display')
  function texture(format) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, size, size)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    return t
  }
  const fb = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  const output = texture(gl.RGBA8)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, output, 0)
  const input = texture(gl.RGBA8)
  gl.activeTexture(gl.TEXTURE1)
  texture(gl.RG8)
  gl.activeTexture(gl.TEXTURE0)
  function start(layer, brush, width, height) {
    if (gl.isContextLost()) return
    if (layer.depth) {
      gl.activeTexture(gl.TEXTURE1)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RG, gl.UNSIGNED_BYTE, layer.depth)
      gl.activeTexture(gl.TEXTURE0)
    }
    const bytes = new Uint8Array(layer.ink.buffer)
    for (const t of [output, input]) {
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    }
    const sx = size / width,
      sy = size / height,
      air = brush.tool === 'Airbrush'
    gl.uniform1i(loc('tool'), tools.indexOf(brush.tool))
    gl.uniform1i(loc('projected'), !!layer.depth)
    gl.uniform2f(loc('scale'), 1 / sx, 1 / sy)
    gl.uniform1f(loc('hardness'), air ? 0 : brush.hardness)
    gl.uniform3fv(
      loc('pigment'),
      brush.colour.map((x) => x / 255),
    )
    let last
    function dab(x, y, pressure) {
      const r = brush.radius * Math.sqrt(pressure)
      const left = Math.max(0, Math.floor((x - r) * sx)),
        top = Math.max(0, Math.floor((y - r) * sy))
      const w = Math.min(size, Math.ceil((x + r) * sx)) - left,
        h = Math.min(size, Math.ceil((y + r) * sy)) - top
      gl.uniform2f(movement, (last?.x ?? x) - x, (last?.y ?? y) - y)
      last = { x, y }
      if (w <= 0 || h <= 0) return
      gl.uniform2f(center, x, y)
      gl.uniform1f(radius, r)
      gl.uniform1f(strength, brush.flow * pressure * (air ? 0.09 : 1))
      gl.scissor(left, top, w, h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, left, top, left, top, w, h)
    }
    return {
      draw: interpolate(brush.radius, dab),
      preview() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.disable(gl.SCISSOR_TEST)
        gl.uniform1i(display, 1)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.uniform1i(display, 0)
        gl.enable(gl.SCISSOR_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
        return canvas
      },
      finish() {
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      },
    }
  }
  gl.enable(gl.SCISSOR_TEST)
  return { start }
}
