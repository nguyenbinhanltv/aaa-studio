import * as T from "three";
import { darkSurroundings } from "../../../../../packages/project-api/environment";

// A removable pool of light on the stand. No changes to Studio's lighting rig or background.
export function stage() {
  const root = new T.Group();
  root.userData.floor = true;
  const floor = new T.Mesh(new T.PlaneGeometry(110, 110), new T.ShaderMaterial({
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      void main() {
        vec2 tile = mat2(.955,.296,-.296,.955)*p*1.55;
        float grain = fract(sin(dot(floor(tile*136.),vec2(45.12,27.63)))*21453.);
        float stone = .038*sin(tile.x*4.+sin(tile.y*2.))+.034*sin(tile.y*6.+tile.x);
        float pool = exp(-.043*dot(p,p)) * (.94 + stone + .095*grain);
        vec3 base = vec3(.003,.005,.012);
        gl_FragColor = vec4(base + vec3(.036,.055,.095)*pool,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  floor.rotation.x = -Math.PI/2;
  const sky = darkSurroundings(new T.Mesh(new T.SphereGeometry(48,32,16),
    new T.MeshBasicMaterial({color:0x0a101e,side:T.BackSide,fog:false})));
  root.add(floor, sky);
  function shade(width: number, depth: number) {
    const spot = new T.Mesh(new T.PlaneGeometry(width,depth), new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { strength: { value: .8 } },
      vertexShader: "varying vec2 p; void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 p; uniform float strength; void main(){gl_FragColor=vec4(.001,.002,.009,strength*exp(-dot(p,p)*18.));}",
    }));
    spot.rotation.x = -Math.PI/2;
    root.add(spot);
    return spot;
  }
  const shadow = shade(1.8,1.3), post = shade(1.7,1.7);
  const pos = new T.Vector3();
  function update(hips: T.Object3D, target?: T.Vector3) {
    root.worldToLocal(hips.getWorldPosition(pos));
    shadow.position.set(pos.x,.006,pos.z);
    shadow.material.uniforms.strength.value = .8 / Math.max(1,pos.y ** 3);
    post.visible = !!target;
    if (target) post.position.set(target.x,.006,target.z);
  }
  return { root, update };
}
