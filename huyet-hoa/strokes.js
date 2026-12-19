import * as T from 'three'
import {surface} from './surfaces.js'

// A stroke is either a swept ellipse or a straight wedge. Width is in scene units.
export function strokes(parent,clock){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,128,1))
  const fields=['base','axisA','axisB','style','turn'].map(name=>{
    const attr=new T.InstancedBufferAttribute(new Float32Array(4*64),4)
    attr.setUsage(T.DynamicDrawUsage)
    g.setAttribute(name,attr)
    return attr
  })
  const mesh=surface(parent,g,{clock},6,`
    attribute vec4 base,axisA,axisB,style,turn;
    varying vec4 tex;
    varying vec2 params;
    uniform float clock;
    vec3 point(float t){
      float a=turn.x+turn.y*t;
      if(turn.y==0.) return base.xyz+axisA.xyz*t+axisB.xyz*(t*(1.-t));
      return base.xyz+(axisA.xyz*cos(a)+axisB.xyz*sin(a))*mix(1.,turn.w,t)+vec3(0.,turn.z*t,0.);
    }
    void main(){
      float t=uv.x*axisA.w+axisB.w, side=uv.y*2.-1.;
      vec3 pos=point(t);
      vec3 dir=mat3(modelViewMatrix)*(point(t+.002)-point(t-.002));
      vec4 mv=modelViewMatrix*vec4(pos,1.);
      vec2 normal=normalize(vec2(-dir.y,dir.x)+vec2(.000001));
      float w=pow(max(.0,sin(uv.x*3.141592)),.55);
      if(style.y==1.) w=pow(uv.x,.83);
      if(style.y==2.) w=.8;
      float jitter=sin(t*29.+style.w)+.38*sin(t*83.)+.22*sin(t*137.);
      if(style.y==0.) w*=1.75*(.11+uv.x);
      float displace=style.y==3.?jitter*.62:style.y==2.?jitter*.21:0.;
      mv.xy+=normal*style.x*length(modelMatrix[0].xyz)*(side*w+displace);
      gl_Position=projectionMatrix*mv;
      tex=vec4(uv.x,side,style.y,base.w);
      params=style.zw;
    }`,`
    varying vec4 tex;
    varying vec2 params;
    void main(){
      float x=tex.x,y=tex.y;
      if(abs(y)>.82 && tex.z!=2.) discard;
      float n=noise2(vec2(18.*x-4.*clock+params.y,4.*y));
      float brush=noise2(vec2(9.*x-clock*3.,y*29.+params.y));
      float d=abs(y+.11*(n-.5));
      float alpha=tex.w;
      vec3 tone=mix(ruby,vec3(.48,.39,1.),params.x);
      vec3 color;
      if(tex.z>.5 && tex.z<1.5){
        float edge=d-.54-.23*(n-.5)+.082*(brush-.5);
        color=wine*.32+tone*(.08+brush*.21+exp(-abs(edge)*8.));
        color+=cream*(line(edge,.064)+.76*line(edge-.09,.012)*brush);
        alpha*=1.-smoothstep(.55,.98,d);
      }else if(tex.z>1.5 && tex.z<2.5){
        float thorn=pow(1.-abs(fract(x*13.+params.y)-.5)*2.,7.);
        float edge=d-.22-.66*thorn;
        color=wine*.4+tone*line(edge,.11)+cream*.6*line(edge,.04);
        alpha*=1.-smoothstep(.0,.12,edge);
      }else{
        float ridge=.071+.064*n;
        float filament=line(d-.38-.1*n,.014)*brush*brush;
        alpha*=smoothstep(.0,.34,x)*(.69+.51*n);
        float light=line(d,ridge)+.63*line(d-.21,.024)*brush+filament;
        color=tone*(1.23-.4*d)+cream*(light+.28*exp(-d*6.));
        alpha*=sat(exp(-d*4.55)*1.41+filament+.16*brush*line(d-.29,.14))*(1.-smoothstep(.65,1.,d));
      }
    `)
  return {
    clear(){g.instanceCount=0},
    add(o,a,b,width,alpha,type=0,cold=0,angle=0,span=0,rise=0,end=1,length=1,offset=0){
      const i=g.instanceCount
      if(i>=64) throw new Error('Stroke capacity exceeded')
      fields[0].setXYZW(i,...o,alpha)
      fields[1].setXYZW(i,...a,length)
      fields[2].setXYZW(i,...b,offset)
      fields[3].setXYZW(i,width,type,cold,i*13.17)
      fields[4].setXYZW(i,angle,span,rise,end)
      g.instanceCount++
    },
    flush(){
      mesh.visible=g.instanceCount>0
      if(mesh.visible) for(const attr of fields) attr.needsUpdate=true
    }
  }
}

// Stateless ballistic flecks, folded petals and embers. Their positions can be
// reconstructed at any time without stepping a simulation.
export function shower(parent,clock,rng,count){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2,3,3))
  const data=Float32Array.from({length:count*4},rng)
  g.setAttribute('randoms',new T.InstancedBufferAttribute(data,4))
  g.instanceCount=count
  const u={clock,age:{value:0},pull:{value:0},cold:{value:0},rock:{value:0}}
  const mesh=surface(parent,g,u,7,`
    attribute vec4 randoms;
    uniform float age,pull,rock;
    varying vec4 q;
    void main(){
      vec4 s=randoms;
      float t=clamp((age-s.x*.15)*1.19,0.,1.);
      float a=s.y*6.28318+t*(s.w-.3);
      float d=(1.-pow(1.-t,3.))*(.18+.88*s.z);
      if(pull>0.) d=(1.-t*t)*(.39+s.z);
      vec3 c=vec3(sin(a)*d,(s.w*1.24-.19)*d-.72*t*t,cos(a)*d);
      if(pull>0.) c.y=d*(s.w-.25);
      if(rock>0.) c.y=(s.w+.32)*2.4*t-2.96*t*t;
      vec4 mv=modelViewMatrix*vec4(c,1.);
      float petal=max(rock,step(.68,s.z));
      float rot=petal>.5?a+t*9.:atan(c.y,c.x);
      float size=length(modelMatrix[0].xyz)*(.003+s.w*.005+rock*s.w*.011);
      vec2 p=position.xy*vec2(mix(1.+9.*pow(1.-t,4.),4.,petal),mix(.38,2.*cos(t*7.+a),petal));
      mv.xy+=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*p*size;
      q=vec4(position.xy,petal,smoothstep(.0,.08,t)*(1.-smoothstep(.48,1.,t)));
      gl_Position=projectionMatrix*mv;
    }`,`
    varying vec4 q;
    uniform float cold,rock;
    void main(){
      float y=q.y-q.z*(q.x*q.x-.3)*.7;
      float d=length(vec2(q.x,y));
      float alpha=q.w*(1.-smoothstep(.64,1.,d));
      vec3 color=mix(cream+vec3(.2,0.,.1),mix(wine,ruby,.46+.54*y)+cream*.38*line(d-.76,.11),q.z);
      color=mix(color,color.bgr,cold*.8);
      if(rock>0.){color=wine*.36+ruby*.69*line(y-.4,.16);alpha*=1.-smoothstep(.31,.61,q.x+y*.6);}
    `)
  return {mesh,u}
}
