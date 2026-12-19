import * as T from 'three'
import {bindWalk, distance} from './walk.mjs'

// A tracking camera and a floor at rest in world space. One stripe per quarter cycle.
export function walkStage({renderer,scene,cam,rig,clip,key,edge,fill,animations}) {
  const apply=bindWalk(rig,clip,animations.find(a=>a.name==='idle'))
  const {width,height}=renderer.domElement
  const uniforms={travel:{value:0},stride:{value:distance},feet:{value:[new T.Vector3(),new T.Vector3()]}}
  const runway=new T.Mesh(new T.PlaneGeometry(38,38),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:`
      varying vec3 p;
      uniform float travel, stride;
      uniform vec3 feet[2];
      float line(float t,float w){
        float edge=max(.00001,fwidth(t));
        return 1.-smoothstep(w-edge,w+edge,abs(t));
      }
      void main(){
        float across=abs(p.x);
        float z=p.z+travel;
        float border=line(across-.76,.003)+.34*line(across-.79,.001);
        float beat=abs(fract(z*4./stride+.5)-.5)*stride*.25;
        float tick=line(beat,.002)*(1.-smoothstep(.035,.04,abs(across-.72)));
        float seam=line(beat,.0015)*.055+line(abs(fract(p.x/.76+.5)-.5),.001)*.04;
        vec3 c=mix(vec3(.006,.011,.027),vec3(.018,.033,.067),exp(-.9*across));
        c+=vec3(.11,.22,.34)*(border*.43+tick*.57+seam);
        for(int i=0;i<2;i++){
          vec2 a=(p.xz-feet[i].xz)/vec2(.071,.146);
          c*=1.-.94*exp(-dot(a,a)-max(0.,feet[i].y-.05)*17.);
        }
        gl_FragColor=vec4(c,1.-smoothstep(1.6,6.,length(p.xz)));
        #include <colorspace_fragment>
      }`
  }))
  runway.rotation.x=-Math.PI/2
  runway.position.y=-.0008
  runway.renderOrder=-2
  scene.add(runway)
  const feet=['toesL','toesR'].map(n=>rig.getObjectByName(n))
  const head=rig.getObjectByName('head'),v=new T.Vector3()
  function camera(x,w,yaw,range,focus,y) {
    renderer.setViewport(x,0,w,height)
    renderer.setScissor(x,0,w,height)
    cam.aspect=w/height
    cam.updateProjectionMatrix()
    cam.position.set(focus[0]+range*Math.sin(yaw),y,focus[2]+range*Math.cos(yaw))
    cam.up.set(0,1,0)
    cam.lookAt(...focus)
    renderer.render(scene,cam)
  }
  return {
    prepare(time,view) {
      uniforms.travel.value=apply(time,view)
    },
    render(time,view){
      renderer.setScissorTest(true)
      key.position.set(-.54,.8,1)
      edge.position.set(.5,.62,-1)
      fill.position.set(.82,.12,.4)
      feet.forEach((toe,i)=>{
        toe.getWorldPosition(uniforms.feet.value[i])
        uniforms.feet.value[i].z-=.026
      })
      runway.visible=true
      if(view.includes('side')||view==='blend'){
        camera(0,width/2,.38,4.92,[-.02,.82,0],1.21)
        camera(width/2,width/2,Math.PI/2,5.02,[0,.82,-.23],1.04)
      }else{
        const split=Math.round(width*.55)
        head.getWorldPosition(v)
        runway.visible=false
        const y=1.467+.62*(v.y-1.434)
        camera(0,split,-.09,.96,[-.02,y,v.z*.68],y+.02)
        runway.visible=true
        camera(split,width-split,.31,4.85,[-.02,.819,0],1.17)
      }
      renderer.setScissorTest(false)
      renderer.setViewport(0,0,width,height)
      const movie=['movie','side','blend'].includes(view)
      return renderer.domElement.toDataURL(movie?'image/jpeg':'image/png',.975).split(',')[1]
    }
  }
}
