// Painted grass looks the same in Studio and in an exported page. This file is copied
// verbatim into the ZIP, so keep it independent of the Studio.
import * as T from 'three'

// How quickly cards thin out beyond the distance with full detail.
export const fade = 1.4

export function grassUniforms() {
  const vectors = () => ({ value: Array.from({ length: 8 }, () => new T.Vector4()) })
  return { grassTime: { value: 0 }, zoneCount: { value: 0 }, zones: vectors(), gusts: vectors() }
}

export function grassWind(uniforms, time, fields) {
  uniforms.grassTime.value = time
  uniforms.zoneCount.value = fields.length
  fields.forEach((field, i) => {
    uniforms.zones.value[i].fromArray(field)
    uniforms.gusts.value[i].fromArray(field, 4)
  })
}

export function shadeGrass(material, uniforms) {
  material.customProgramCacheKey = () => 'painted-grass'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    const varying = `varying vec3 vSoil; varying float vRise;\n`
    shader.vertexShader =
      varying +
      `
      attribute vec3 soil;
      attribute vec2 rise;
      uniform float grassTime;
      uniform int zoneCount;
      uniform vec4 zones[8], gusts[8];
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vSoil=soil;
      vRise=rise.x;
      for(int i=0;i<zoneCount;i++){
        vec4 zone=zones[i], gust=gusts[i];
        vec3 offset=position-zone.xyz;
        float weight=zone.w>0.?max(0.,1.-length(offset)/zone.w):1.;
        vec2 wind=zone.w>0.?normalize(offset.xz+vec2(.0001))*length(gust.xy):gust.xy;
        float pulse=sin(dot(position.xz,vec2(.83,.41))+grassTime*gust.w*2.);
        float flutter=sin(7.*grassTime+position.z*12.)*gust.z;
        transformed.xz+=wind*weight*rise.y*(.11+.06*pulse+.016*flutter);
      }
    `,
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal=normalize(mix(normalize(vNormal),normalize(vViewPosition),.23));
      `,
        )
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        // Blades grow out of the colour of the ground and melt back into it with distance.
        // Multisampling can read just past the edge of a card, where a power has no value.
        float rise=clamp(vRise,0.,1.);
        float far=smoothstep(14.,90.,length(vViewPosition));
        diffuseColor.rgb=mix(diffuseColor.rgb,vSoil*.8,.82*pow(1.-rise,1.5)*(1.-far));
        diffuseColor.rgb=mix(diffuseColor.rgb,vSoil*mix(.62,1.02,rise),.34*far);
      `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float through=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);
          reflectedLight.directDiffuse*=1.+vec3(.72,.53,.22)*clamp(vRise,0.,1.)*through;
        #endif
      `,
        )
  }
  return material
}

// Expand one quad per card in the vertex shader. Same cards as the baked geometry, plus a
// fade: cards shrink away one by one and the rest widen to keep the ground covered.
export function instanceGrass(material, uniforms) {
  shadeGrass(material, uniforms)
  const shade = material.onBeforeCompile
  material.customProgramCacheKey = () => 'painted-grass-cards'
  material.onBeforeCompile = (shader) => {
    shade(shader)
    const swap = (a, b) => (shader.vertexShader = shader.vertexShader.replace(a, b))
    swap('attribute vec3 soil;', 'attribute vec4 place, shape, look, soilColor;')
    swap('attribute vec2 rise;', '')
    swap(
      '#include <uv_vertex>',
      `
      float far=distance((modelMatrix*vec4(place.xyz,1.)).xyz,cameraPosition);
      float reach=soilColor.a*255.;
      float part=far<reach?1.:pow(reach/far,${fade.toFixed(2)});
      float grow=part>=1.?1.:clamp((part-look.w)/(.3*part),0.,1.);
      float widen=min(2.7,pow(part,-.34));
      float edge=position.x, top=position.y;
      float c=cos(place.w), s=sin(place.w);
      float lean=shape.z*grow, wide=shape.x*widen*grow, tall=shape.y*grow*mix(1.,widen,.45);
      vec3 soil=soilColor.rgb;
      vec2 rise=vec2(top,top*tall);
      vec3 grassPoint=vec3(
        place.x+edge*c*wide-s*lean*top,
        place.y+edge*shape.w*widen*grow+tall*(top-.035),
        place.z+edge*s*wide+c*lean*top);
      #include <uv_vertex>
      float panel=floor(look.z*.5), mirror=mod(look.z,2.)*2.-1.;
      vMapUv=vec2(mod(panel,2.)+.5-mirror*edge*.497,floor(panel*.5)+.003+.994*top)*.5;
    `,
    )
    swap(
      '#include <color_vertex>',
      `
      #include <color_vertex>
      float value=look.x*mix(.6,1.42,top);
      vColor.rgb=min(vec3(1.),value*vec3(.9+look.y,1.,1.05-.76*look.y));
    `,
    )
    swap(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      objectNormal=normalize(vec3(edge*c*.53-s*.23,1.,edge*s*.53+c*.23));
    `,
    )
    swap('#include <begin_vertex>', '#include <begin_vertex>\n      transformed=grassPoint;')
    swap('vec3 offset=position-zone.xyz;', 'vec3 offset=grassPoint-zone.xyz;')
    swap('dot(position.xz,vec2(.83,.41))', 'dot(grassPoint.xz,vec2(.83,.41))')
    swap('position.z*12.', 'grassPoint.z*12.')
  }
  return material
}

// glTF keeps the bend height and soil colour in two spare UV sets. Rebuild the mip chain too:
// plain averaging drops thin blades below the cutoff and darkens them with empty texels.
export function grassPlayer(foliageMips) {
  const uniforms = grassUniforms(),
    materials = new Map()
  function materialFor(source) {
    if (materials.has(source)) return materials.get(source)
    const material = source.clone()
    const { image } = source.map,
      n = image.width
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = n
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, n, n)
    const map = new T.DataTexture(new Uint8Array(data.buffer), n, n)
    map.colorSpace = T.SRGBColorSpace
    map.magFilter = T.LinearFilter
    map.minFilter = T.LinearMipmapLinearFilter
    map.anisotropy = 4
    map.mipmaps = [
      map.image,
      ...foliageMips(data, n).map((level, i) => ({
        data: level,
        width: n >> (i + 1),
        height: n >> (i + 1),
      })),
    ]
    map.needsUpdate = true
    material.map = map
    materials.set(source, shadeGrass(material, uniforms))
    return material
  }
  return {
    add(mesh) {
      const { uv1, uv2 } = mesh.geometry.attributes
      // Scenes exported before the spare UV sets keep their plain cutouts.
      if (!uv1 || !uv2) return
      const rise = new Float32Array(uv1.count * 2),
        soil = new Float32Array(uv1.count * 3)
      for (let i = 0; i < uv1.count; i++) {
        rise.set([uv1.getX(i) > 0 ? 1 : 0, uv1.getX(i)], i * 2)
        soil.set([uv1.getY(i), uv2.getX(i), uv2.getY(i)], i * 3)
      }
      mesh.geometry.setAttribute('rise', new T.BufferAttribute(rise, 2))
      mesh.geometry.setAttribute('soil', new T.BufferAttribute(soil, 3))
      mesh.material = materialFor(mesh.material)
    },
    update: (time, fields) => grassWind(uniforms, time, fields),
    dispose() {
      for (const material of materials.values()) {
        material.map.dispose()
        material.dispose()
      }
      materials.clear()
    },
  }
}
