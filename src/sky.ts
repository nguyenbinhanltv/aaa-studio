import * as T from "three";
export const noise = `
float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float noise2(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return noise2(p)*.5+noise2(p*2.1)*.26+noise2(p*4.3)*.14+noise2(p*9.)*.1;}`;

export const billows={value:0}
/** vfx-r31: Rin's Skyrend storm, 0..1 (night indigo cloud, cold-lit rims, lightning). */
export const rinStorm = { value: 0 }; // vfx-r31
export const eclipse = { value: 0 };
// Boss phase two: 0..1 shift into the eclipse atmosphere, and the extra distance
// the embers have drifted because of it (so their speed can change smoothly).
export const phase2 = { value: 0 },
  drift = { value: 0 };
export const air = `
uniform float ecl,ph2;
const vec3 sunset=vec3(-.19,.204,-.96);
vec3 atmosphere(vec3 surface,vec3 point,float density){
 vec3 toPoint=point-cameraPosition;
 float d=length(toPoint),height=exp(-max(point.y,0.)*.056);
 float mu=max(0.,dot(normalize(toPoint),sunset));
 float g=.69;
 float mie=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
 float fog=1.-exp(-pow(max(d-7.,0.)*.022*density,1.59)*(.51+.62*height));
 float valley=1.-smoothstep(-13.,.29,point.y);
 float vapor=fb(point.xz*.085+vec2(time*.025,time*.011));
 vec3 air=mix(vec3(.107,.155,.284),vec3(.32,.416,.557),height);
 air+=vec3(1.,.52,.17)*(.064*mie+.2*mu*mu*mu);
 air=mix(air,vec3(.42,.55,.71)+vec3(.56,.234,.045)*mu, valley*.47);
 air=mix(air,air*vec3(1.02,.4,.34)+vec3(.2,.034,.012)*(.35+mu),ph2*.85);
 air=mix(air,vec3(.049,.004,.015)+vec3(.035,.002,.007)*mie,ecl);
 return mix(surface,air,max(fog,smoothstep(.0,.86,valley*(vapor+.52))));
}
`;
export function atmosphere(
  scene: T.Scene,
  time: { value: number },
  spires: T.Vector3[],
) {
  const sphere = new T.Mesh(
    new T.SphereGeometry(147, 52, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time, ecl: eclipse, ph2: phase2,billows,tempest: rinStorm },
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
      fragmentShader:
        noise +
        `uniform float time,ecl,ph2,billows,tempest;varying vec3 ray;
 void main(){
 vec3 d=normalize(ray),sun=normalize(vec3(-.185,.232,-1.));float h=d.y;
 float mu=dot(sun,d),g=.815;
 float mie=(1.-g*g)/pow(max(.001,1.+g*g-2.*g*mu),1.5);
 float rayleigh=.74*(1.+mu*mu);
 vec3 sky=mix(vec3(.79,.546,.396),vec3(.046,.158,.333),smoothstep(.0,.58,h))*rayleigh;
 sky+=vec3(1.,.465,.119)*(.037*mie+.067);
 vec2 q=d.xz/(.16+max(h,0.))*vec2(1.94,3.84)+time*vec2(.009,.004);
 float cloud=fb(q+fb(q*1.95-time*.013)*.85);
 float sunlit=smoothstep(.6,.99,mu);
 vec3 clouds=mix(vec3(.224,.235,.331),vec3(1.3,.75,.436),sunlit);
 clouds+=vec3(.74,.64,.39)*(1.-smoothstep(.02,.155,abs(cloud-.492)))*(.38+sunlit);
 sky=mix(sky,clouds,smoothstep(.4,.71,cloud)*smoothstep(.035,.31,h)*.91);
 float r=distance(d,sun);
 sky=min(sky,vec3(2.,1.38,.92))+vec3(5.,3.05,1.33)*(1.-smoothstep(.041,.043,r));
 float x=atan(d.z,d.x);
 // Ink wash ridgelines overlap for a continuous horizon at every bearing.
 for(int i=0;i<4;i++){
 float k=float(i);vec2 uv=d.xz*(4.+k*1.4)+k*9.;
 float ridge=fb(uv)*.38+abs(noise2(uv*3.7)-.5)*.11+noise2(uv*34.)*.016-.054*k;
 float cut=smoothstep(-.004,.002,ridge-h);
 vec3 tint=mix(vec3(.436,.488,.611),vec3(.095,.153,.274),k/3.);
 tint+=vec3(.76,.36,.09)*sunlit*(1.09-.21*k);
 tint+=.087*fb(vec2(uv.x*12.+h*14.,uv.y*12.));
 sky=mix(sky,tint,cut*(.56+.12*k));
 }
 // Inverted light rain beyond the sanctuary.
 float strip=x*119.,s=hash(vec2(floor(strip),4.));
 float fil=pow(max(0.,1.-abs(fract(strip)-.5)*2.),9.);
 sky+=vec3(.47,.7,1.)*fil*step(.81,s)*smoothstep(.01,.119,h)*(1.-smoothstep(.12,.55,h))*pow(fract(s-time*.053+h*.78),3.);
 sky=mix(sky,vec3(.37,.485,.641)+sunlit*vec3(.26,.121,.042),1.-smoothstep(-.31,.012,h));
 // Phase two: a crimson-amber horizon under a sun eaten down to a burning ring.
 vec3 blood=sky*mix(vec3(1.5,.5,.22),vec3(.3,.05,.11),smoothstep(-.04,.42,h));
 blood+=vec3(1.5,.36,.05)*exp(-max(h,0.)*8.)*(.22+.6*sunlit);
 blood+=vec3(.5,.05,.03)*smoothstep(.45,.75,cloud)*smoothstep(.05,.4,h)*.5;
 blood*=.04+.96*smoothstep(.036,.047,r);
 blood+=vec3(5.,1.25,.22)*(.0045/(abs(r-.049)+.0035)+.02/(r+.09));
 sky=mix(sky,blood,ph2);
 // Preserve the Liberation timeline's eclipse and corona.
 vec3 night=mix(vec3(.15,.008,.035),vec3(.008,.0,.022),smoothstep(.0,.5,h))+vec3(.3,.02,.06)*smoothstep(.42,.8,cloud)*.4;
 night+=vec3(2.2,.16,.3)*(.011/(abs(r-.062)+.005)+.018/(r+.1));
 night*=smoothstep(.05,.058,r);
 // Qingxiao Resonance Liberation: Celadon-Ink Xianxia Cloudscape with imperial-gold cloud rims.
 vec2 bq=q*.54+vec2(time*.095,-time*.042);
 float bw1=fb(bq+fb(bq*1.85-time*.065)*.92);
 float bw2=fb(bq*2.4+vec2(bw1*1.4,time*.08));
 float hBand=exp(-pow((h-.06)*3.6,2.));
 vec3 inkSky=mix(vec3(.018,.11,.15),vec3(.006,.024,.042),smoothstep(-.05,.52,h));
 inkSky+=vec3(.12,.86,.78)*hBand*.48;
 vec3 billowCloud=mix(vec3(.012,.048,.068),vec3(.18,.88,.80),smoothstep(.34,.74,bw1));
 float ridgeRim=(1.-smoothstep(.02,.13,abs(bw1-.56)))*smoothstep(.02,.38,h);
 billowCloud+=vec3(.92,1.,.98)*smoothstep(.66,.92,bw2)*.42;
 billowCloud+=vec3(1.,.83,.47)*ridgeRim*(.55+.45*sunlit);
 inkSky=mix(inkSky,billowCloud,smoothstep(.28,.72,bw1)*smoothstep(-.02,.28,h)*.88);
 // Ink-wash mountain silhouette band along the Liberation horizon
 float mtn=fb(d.xz*5.2+3.4)*.24-.015;
 float mtnMask=smoothstep(-.005,.006,mtn-h)*smoothstep(-.18,.02,h);
 inkSky=mix(inkSky,vec3(.010,.038,.055)+vec3(.16,.84,.78)*smoothstep(.02,.16,mtn-h)*.18,mtnMask*.78);
 // Delicate descending jade-gold celestial mist streaks
 inkSky+=vec3(.32,1.,.94)*fil*step(.76,s)*smoothstep(.02,.14,h)*(1.-smoothstep(.18,.62,h))*.85;
 vec3 col=mix(mix(sky,night,ecl),inkSky,billows);
 // vfx-r31: Rin's Skyrend storm: night indigo cloud, cold-lit rims, a lightning flicker.
 if(tempest>.001){
 vec2 tq=q*.6+vec2(time*.05,-time*.02);
 float t1=fb(tq+fb(tq*1.7-time*.04)*1.1),t2=fb(tq*2.6+t1*1.3);
 vec3 tSky=mix(vec3(.012,.03,.09),vec3(.002,.006,.025),smoothstep(-.05,.6,h));
 vec3 tCloud=mix(vec3(.006,.012,.04),vec3(.05,.12,.32),smoothstep(.35,.75,t1));
 tCloud+=vec3(.35,.75,1.2)*(1.-smoothstep(.015,.09,abs(t1-.58)))*smoothstep(.02,.3,h)*.55;
 float bolt=step(.9,fract(sin(floor(time*7.)*12.9898)*43758.545));
 tCloud+=vec3(.4,.7,1.3)*bolt*smoothstep(.55,.8,t2)*.6;
 tSky=mix(tSky,tCloud,smoothstep(.25,.7,t1)*smoothstep(-.02,.25,h));
 tSky=mix(tSky,vec3(.02,.04,.1),1.-smoothstep(-.3,.01,h));
 col=mix(col,tSky,tempest);}
 gl_FragColor=vec4(col,1.);
 }`,
    }),
  );
  scene.add(sphere);
  // Two feathered sheets use view-angle attenuation and animated bands of sunlight.
  const shafts = new T.ShaderMaterial({
    uniforms: { time, ecl: eclipse },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `varying vec2 v;varying float f;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(p.xyz),normalMatrix*normal));gl_Position=projectionMatrix*p;}`,
    fragmentShader:
      noise +
      `uniform float time;varying vec2 v;varying float f;
 void main(){
 float x=v.x-.287*v.y;
 float n=noise2(vec2(x*39.,time*.04))+.29*noise2(vec2(x*136.,time*.055));
 float a=pow(n,4.)*smoothstep(0.,.53,v.y)*(1.-smoothstep(.61,1.,v.y))*smoothstep(.0,.36,v.x)*(1.-smoothstep(.72,1.,v.x));
 gl_FragColor=vec4(1.,.615,.278,.137*a*f*f*smoothstep(3.,9.,1./gl_FragCoord.w));}`,
  });
  for (const z of [-13, -7]) {
    const m = new T.Mesh(new T.PlaneGeometry(33, 19), shafts);
    m.position.set(z * 0.39, 7, z);
    m.rotation.y = 0.34;
    scene.add(m);
  }
  const mist = new T.Mesh(
    new T.RingGeometry(14, 105, 120, 16),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time, ecl: eclipse, billows, tempest: rinStorm },
      vertexShader:
        "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        noise +
        `uniform float time,billows,tempest;varying vec3 p;void main(){
 float n=fb(p.xy*.12+time*.014+fb(p.xy*.17-time*.022)*2.);
 float a=smoothstep(.22,.78,n)*smoothstep(14.,26.,length(p.xy))*(1.-smoothstep(62.,104.,length(p.xy)));
 vec3 col=mix(vec3(.49,.59,.734),mix(vec3(.03,.16,.20),vec3(.20,.92,.84),smoothstep(.35,.78,n)),billows);
 col=mix(col,vec3(.015,.035,.09),tempest);
 gl_FragColor=vec4(col,a*.87);}`,
    }),
  );
  mist.rotation.x = -Math.PI / 2;
  mist.position.y = -3.8;
  scene.add(mist);
  const data = new T.BufferGeometry(),
    coords = new Float32Array(900 * 3);
  let seed = 731;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    const p = spires[i % spires.length];
    if (i < 550)
      coords.set([random() * 30 - 15, random() * 9, random() * 34 - 17], i * 3);
    else
      coords.set(
        [p.x + random() * 4 - 2, random() * 12, p.z + random() * 4 - 2],
        i * 3,
      );
  }
  data.setAttribute("position", new T.BufferAttribute(coords, 3));
  scene.add(
    new T.Points(
      data,
      new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        uniforms: { time, ecl: eclipse, ph2: phase2, drift, billows },
        vertexShader: `uniform float time,ph2,drift,billows;varying vec3 col;void main(){
 float id=float(gl_VertexID),k=step(550.,id);
 vec3 p=position;p.y=mod(p.y+time*(.12+k*.92)+drift*(.75+k*.5+.5*fract(id*.37)),10.);p.x+=sin(id+time*.56+drift*.4)*.77;
 col=mix(vec3(.95,.597,.24),vec3(3.,.64,.16),k)*(.48+.4*sin(time*2.+id));
 col=mix(col,vec3(3.6,.5,.12)*(.6+.4*sin(time*5.+id)),ph2);
 vec3 jadeMote=mix(vec3(.24,1.95,1.82),vec3(2.2,1.82,.85),step(.72,fract(id*.37)))*(.55+.45*sin(time*3.2+id));
 col=mix(col,jadeMote,billows);
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((19.+58.*k)*(1.+.7*ph2+.35*billows)/-mv.z,1.,6.+3.*ph2+2.*billows);
 }`,
        fragmentShader:
          "varying vec3 col;void main(){gl_FragColor=vec4(col,1.-smoothstep(.09,.5,distance(gl_PointCoord,vec2(.5))));}",
      }),
    ),
  );
}
