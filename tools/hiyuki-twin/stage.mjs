import * as T from 'three'
const v=(...a)=>new T.Vector3(...a)
export function stage(scene,jade) {

  scene.background = new T.Color(0x05080f)
  scene.fog = new T.FogExp2(0x080a10, 0.027)
  const sun = new T.DirectionalLight(0xffefe4, 1.42)
  sun.position.set(-3, 8, -2)
  sun.target.position.set(0, 0, 4)
  Object.assign(sun.shadow.camera, { near: 0.1, far: 26, left: -9, right: 9, top: 9, bottom: -9 })
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.009
  sun.shadow.bias = -0.00018
  const rim = new T.DirectionalLight(0xaccbff, 1.77)
  rim.position.set(5, 4, -5)
  const key = new T.PointLight(0xffddbf, 29, 10)
  scene.add(sun, sun.target, rim, key, new T.HemisphereLight(0xf8f7ff, 0x918596, 1.38))
  const mat = new T.MeshStandardMaterial({ color: 0x414044, roughness: 0.74, metalness: 0.24 })
  const center = { value: v() }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.hub = center
    shader.vertexShader =
      'varying vec3 pos;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n pos=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 pos; uniform vec3 hub;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    vec2 p=mat2(.955,.296,-.296,.955)*pos.xz*1.55;
    vec2 f=abs(fract(p)-.5);
    float k=1.-smoothstep(.479,.499,max(f.x,f.y));
    float l=fract(sin(dot(floor(p),vec2(45.12,27.63)))*21453.);
    float fine=fract(sin(dot(floor(pos.xz*362.),vec2(12.,42.)))*14521.);
    float tile=mod(floor(p.x)+floor(p.y),2.);
    diffuseColor.rgb*=${jade?'vec3(1.39,1.59,1.96)*(.96+.18*l+.19*fine+.094*sin(p.x*4.+sin(p.y*2.))+.087*sin(p.y*6.+p.x))':'vec3(.87,.84,.9)*(.42+.46*tile+.33*(1.-k))*(.95+.07*fine)'};

    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float spotlight=exp(-.017*dot(pos.xz-hub.xz,pos.xz-hub.xz));
    outgoingLight*=.049+.82*spotlight;
    #include <opaque_fragment>`,
        )
  }
  const floor = new T.Mesh(new T.PlaneGeometry(160, 160), mat)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  const shade = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: 'varying vec2 c;void main(){c=position.xy;gl_Position=vec4(c,0.,1.);}',
      fragmentShader:
        'varying vec2 c;void main(){gl_FragColor=vec4(.001,.004,.01,.6*smoothstep(.46,1.44,length(c)));}',
    }),
  )
  shade.frustumCulled = false
  shade.renderOrder = 99
  scene.add(shade)
  const contact = new T.Mesh(
    new T.PlaneGeometry(1.55, 1.13),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { k: { value: 1 } },
      vertexShader:
        'varying vec2 c;void main(){c=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 c;uniform float k;void main(){gl_FragColor=vec4(.0,.003,.012,k*exp(-dot(c,c)*19.));}',
    }),
  )
  contact.rotation.x = -Math.PI / 2
  scene.add(contact)
  return p=>{
    center.value.set(p.x,0,p.z)
    key.position.set(p.x-1.8,4.1,p.z+2.2)
    key.intensity=jade?29:13
    contact.position.set(p.x,.009,p.z)
    contact.material.uniforms.k.value=.71/Math.max(1,p.y**2)
  }
}
