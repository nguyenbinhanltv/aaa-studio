// One clock per Xiao. The two passes share geometry, instance buffers and uniforms.
import * as T from 'three'

export class BladeStyleConfig {
  readonly uProgress = { value: 0 }
  readonly ink = { value: new T.Color(0.012, 0.045, 0.105) }
  readonly qi = { value: new T.Color(0.28, 0.84, 1.28) }
  readonly erosion = { value: 0.035 }
  readonly offset = new T.Vector3()

  pair(mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>) {
    const base = mesh.material
    Object.assign(base.uniforms, { uProgress: this.uProgress, uInk: this.ink, uQi: this.qi, uErosion: this.erosion })
    const original = base.fragmentShader.replace('void main()', 'void paintSword()')
    const wrapper = `
      uniform vec3 uInk,uQi;
      uniform float uProgress,uErosion;
      varying vec2 vEtch;
      void main(){
        paintSword();
        vec4 src=gl_FragColor;
        float grain=fract(sin(dot(floor(vEtch*vec2(41.,171.)),vec2(17.13,53.41)))*713.84);
        float wave=fract(vEtch.y*.78-uProgress*2.+grain*.055);
        float sweep=smoothstep(.76,1.,wave);
        float loss=(1.-clamp(src.a*2.,0.,1.))*uErosion;
        if(src.a<.001 || grain<loss)discard;
        #ifdef QI_PASS
          float l=max(src.r,max(src.g,src.b));
          gl_FragColor=vec4(uQi*src.rgb*(.17+.28*sweep),src.a*smoothstep(.22,1.2,l));
        #else
          gl_FragColor=vec4(mix(uInk,src.rgb,.88),src.a);
        #endif
      }`
    base.vertexShader =
      'varying vec2 vEtch;\n' + base.vertexShader.replace('void main(){', 'void main(){vEtch=position.xy;')
    base.fragmentShader = original + wrapper
    base.blending = T.NormalBlending
    const light = base.clone()
    light.uniforms = base.uniforms
    light.defines = { ...base.defines, QI_PASS: 1 }
    light.blending = T.AdditiveBlending
    light.forceSinglePass = true
    const glow =
      mesh instanceof T.InstancedMesh ? new T.InstancedMesh(mesh.geometry, light, 0) : new T.Mesh(mesh.geometry, light)
    if (glow instanceof T.InstancedMesh && mesh instanceof T.InstancedMesh) {
      glow.instanceMatrix = mesh.instanceMatrix
      glow.onBeforeRender = () => {
        glow.count = mesh.count
      }
    }
    glow.name = 'Sword qi'
    glow.frustumCulled = false
    glow.renderOrder = mesh.renderOrder + 0.1
    mesh.add(glow)
  }
}
