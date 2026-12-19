import * as T from 'three'

// All colors authored in display space. Encode once for the active render target.
const common = `
uniform float clock;
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise2(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float cloud(vec2 p){
  return noise2(p)*.57+noise2(p*2.28+17.)*.29+noise2(p*5.1)*.14;
}
float sat(float x){return clamp(x,0.,1.);}
float line(float d,float w){return 1.-smoothstep(0.,w+fwidth(d),abs(d));}
const vec3 ruby=vec3(1.,.072,.22), cream=vec3(1.,.93,.84), wine=vec3(.16,.008,.058);
`
const end = `
  if(alpha<.002) discard;
  gl_FragColor=vec4(pow(max(color,vec3(0.)),vec3(2.2)),sat(alpha));
  #include <colorspace_fragment>
}`

export function surface(parent, geometry, uniforms, order, vertexShader, frag, additive=false){
  const m=new T.ShaderMaterial({
    uniforms, vertexShader, fragmentShader:common+frag+end,
    transparent:true, side:T.DoubleSide, depthWrite:false, toneMapped:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending
  })
  m.forceSinglePass=true
  const mesh=new T.Mesh(geometry,m)
  mesh.frustumCulled=false
  mesh.renderOrder=order
  parent.add(mesh)
  return mesh
}

// A rose made from three whorls of independently curling, scalloped petals.
export function rose(parent,clock,seed){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,20,20))
  const data=[]
  for(const [ring,n] of [13,8,5].entries()){
    for(let j=0;j<n;j++) data.push(ring,6.283185*j/n+ring*1.41,seed(),seed())
  }
  g.setAttribute('bud',new T.InstancedBufferAttribute(new Float32Array(data),4))
  g.instanceCount=26
  const u={clock,open:{value:0},erosion:{value:0},fan:{value:0},heat:{value:0}}
  const mesh=surface(parent,g,u,4,`
    attribute vec4 bud;
    uniform float open, fan, clock;
    varying vec4 tex;
    void main(){
      float tier=bud.x*.5;
      float p=clamp(open*1.45-(1.-tier)*.35-bud.z*.085,0.,1.);
      p=1.-pow(1.-p,3.);
      float v=uv.y,x=uv.x*2.-1.;
      float a=bud.y+.55*(1.-p)+.19*v+.05*sin(clock*3.+bud.y);
      float size=(1.-.69*tier)*(.88+.19*bud.z);
      float scallop=sin(x*10.+bud.w*8.)*.036+sin(x*19.)*.012;
      float r=v*(1.-.32*x*x+scallop*smoothstep(.6,1.,v));
      float tilt=mix(1.52,.03+.91*tier+bud.w*.17,p)-v*v*.53*p+x*x*.32;
      float radius=(.055+r*cos(tilt))*size;
      float width=(.36+.55*tier)*(.08+pow(sin(v*2.16),.72))*x*size;
      float h=(r*sin(tilt)+.4*v*v+.085*sin(x*5.+bud.w*4.)*v)*size+.12*tier;
      vec2 plane=mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(radius,width);
      vec3 pos=vec3(plane.x,h,plane.y);
      pos*=mix(vec3(1.),vec3(1.32,.48,.71),fan);
      pos.y+=fan*(.31*abs(pos.x)-.12*abs(pos.z));
      pos.x+=fan*.16*sign(cos(a))*r;
      tex=vec4(uv,bud.z,tier);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,`
    varying vec4 tex;
    uniform float erosion, heat;
    void main(){
      float x=tex.x*2.-1., v=tex.y;
      vec2 uv=vec2(x*4.+tex.z*7.,v*2.-clock*.36);
      float n=cloud(uv+cloud(uv*2.1));
      float vein=abs(fract((x+.12*n)*9.)-.5);
      float d=min(1.-abs(x),1.-v);
      d=min(d,1.-v+.44*(n-.5)+.23-erosion*1.55);
      float alpha=smoothstep(-.015,.012,d)*smoothstep(.0,.08,v);
      float lit=pow(sat(n*.95+.36*v+.14*tex.w-.23),1.6);
      vec3 color=mix(wine*.48,ruby,lit)+vec3(.22,.035,.06)*line(vein,.12)*v;
      color+=ruby*(.28+heat)*exp(-d*9.)+heat*vec3(.72,.49,.4)*v;
      color+=cream*(.28+tex.w*.68+heat)*line(d,.023)*(.6+n);
      color+=vec3(.9,.39,.26)*line(d-.06,.008)*smoothstep(.42,.68,n);
    `)
  return {mesh,u}
}

// Stamps follow the local centre in world space. Pressure rings use the ground plane.
export function stamps(parent,clock,kind,order,add=false){
  const g=new T.PlaneGeometry(2,2)
  const u={clock,kind:{value:kind},cold:{value:0},life:{value:0},gain:{value:0}}
  const mesh=surface(parent,g,u,order,`
    uniform float kind;
    varying vec2 xy;
    void main(){
      xy=position.xy;
      vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
      vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
      c.xy+=xy*s;
      if(kind==1.) c=modelViewMatrix*vec4(xy.x,0.,xy.y,1.);
      gl_Position=projectionMatrix*c;
    }`,`
    varying vec2 xy;
    uniform float life,gain,kind,cold;
    void main(){
      vec2 p=xy;
      float r=length(p);
      if(r>=1.) discard;
      float alpha=gain*(1.-smoothstep(.78,1.,r));
      vec3 color=ruby;
      if(kind==0.){
        float core=exp(-35.*r);
        color=mix(ruby,vec3(.46,.27,1.),cold)*exp(-5.5*r)+cream*(core*3.+line(p.y,.009)*exp(-6.*r)+line(p.x,.008)*exp(-9.*r));
      }else if(kind==1.){
        float n=cloud(p*7.+clock*.6);
        float d=r-.71+.24*(n-.5);
        float spokes=noise2(normalize(p+.0001)*24.);
        alpha*=sat(1.1-abs(d)*3.);
        color=ruby*(.21+.53*n+line(d,.056)+.39*spokes)
          +cream*(line(d,.009)*n+line(d+.08,.005)*spokes);
        alpha*=sat(.12+line(d,.036)*n+spokes*spokes*1.32);
      }else if(kind==2.){
        float n=cloud(p*3.+cloud(p*5.+clock*.14)*2.);
        float d=r-.61;
        color=mix(wine*.42,ruby,n*n*1.4)+ruby*exp(-abs(d)*10.)+cream*line(d,.009);
        color*=.7+.3*sin(p.y*26.+n*8.);
        alpha*=1.-smoothstep(0.,.22,d);
      }else if(kind==3.){
        float a=atan(p.y,p.x);
        float ray=noise2(normalize(p+.00001)*48.);
        float cut=abs(sin(a*3.+.5+life*.24+.2*sin(2.*a)))*r;
        float ink=line(cut,.012+.13*r*r)+smoothstep(.46,.87,ray)*r*1.8;
        color=mix(vec3(1.,.95,.91),vec3(.04,.0,.02),sat(ink));
        color.r+=.27*line(ink-.85,.14);
        alpha*=1.-.82*line(life-.55,.25);
      }else{
        vec2 drift=p*4.-vec2(0.,clock*.54);
        float n=cloud(p*3.8+(noise2(drift)*.66+noise2(drift*2.28)*.34)*3.);
        float d=r-.59+(n-.5)*.76;
        color=mix(wine*.52,ruby,n*n*1.48)+vec3(1.,.35,.15)*line(d,.04)*n;
        alpha*=sat(.84-d*3.)*smoothstep(.08,.42,r)*(n+.56);
      }
    `,add)
  return {mesh,u}
}
