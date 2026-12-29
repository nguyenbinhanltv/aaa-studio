// World-space water, lit in the shader. Foam is advected with the mesh and masked by the local curvature.
export const optics = `
 vec3 baseN=faceN();
 vec3 E=viewD();
 vec3 scatter=vec3(.075,.38,.52);
 float x1=fb3(P*1.71-vec3(.32,time*.4,.14));
 float x2=fb3(P*2.94+vec3(time*.3,.63,.41));
 vec3 norm=normalize(baseN+vec3(x2-.5,x1-.5,.5-x2)*.57);
 float rim=edgeLight(norm);
 float lit=sat(.58+.52*dot(norm,normalize(vec3(.49,.62,.5))));
 vec3 re=reflect(-E,norm);
 float spec=pow(sat(dot(re,normalize(vec3(.52,.81,.51)))),33.);
 float side=pow(sat(dot(re,normalize(vec3(-.74,.52,-.52)))),13.);
 float sky=smoothstep(-.2,.81,re.y);
 vec3 env=mix(vec3(.033,.075,.11),vec3(.32,.47,.61),sky);
 float waves=fb(uv+warp(uv*1.4)*.13);
 float micro=fb(uv*3.+warp(uv*2.8)*.16);
 float beads=grain(uv*2.33);
 float caustic=band(.5-waves+.1*(micro-.5),.034);
 float streak=band(.37-micro,.031);
 vec3 c=vec3(.004,.026,.045)*(.28+.8*waves+.52*lit);
 c+=scatter*(.022+.21*rim+.105*caustic)*(.15+waves);
 c+=env*(.012+rim*.67+caustic*.045);
 c+=vec3(.8,.96,1.)*(spec*1.8+.33*side+streak*.073);
 float flake=smoothstep(.35,.88,micro*.56+.44*beads);
 float crest=smoothstep(.55,.965,.164*micro+.18*waves+.375*flake+foam);
 vec3 white=vec3(.67,.85,.95)*(.32+lit*.71)*(.53+.76*beads);
 rgb=mix(c,white,crest)+vec3(.43,.7,.97)*rim*(.08+caustic*.31);
 alpha=sat(.34+.32*rim+.19*caustic+.44*crest+.14*waves);
`
export const vortex = `
 vec3 funnel(float a,float u,float speed,float age,float reach,float width){
   float theta=a+u*3.35+speed;
   float peak=smoothstep(.58,1.,u);
   float swell=sin(theta*2.-speed*1.64+u*5.2);
   float cusp=pow(sat(swell*.5+.5),4.);
   float f=age;
   float x=cos(theta),z=sin(theta);
   vec3 dir=vec3(x,0.,z);
   vec3 off=vec3(.18*sin(5.7*u+speed*.71)*u,.0,.23*cos(speed*.41+u*4.)*u);
   float vortexR=1.13-.216*sin(u*3.62)+peak*(.48+cusp*.24);
   vortexR+=.14*sin(u*9.+theta*2.-speed*1.21)*(.23+u);
   float moundR=.06+1.34*pow(max(.0001,sin(u*2.+1.12)),.59);
   float r=mix(moundR,vortexR,f);
   vec3 sampleP=dir*(.19+u*.074)+vec3(.0,u*.51-age*.11,.0);
   float a1=fb3(sampleP+vec3(-.05,speed*.056,.03))-.5;
   float a2=fb3(sampleP*3.12-speed*.1)-.5;
   float roll=(.42*a1+.31*a2);
   r+=roll*(.91+.57*peak)+.1*sin(a*3.+u*12.-speed*1.4);
   r+=.22*(1.-smoothstep(0.,.28,u));
   vec3 result=dir*r*width+off;
   float h=reach*u;
   h+=u*(roll*.93+.22*sin(theta*3.-speed*1.16)+.163*cos(theta*5.+1.1*u));
   h+=peak*(cusp*.53-.26*sin(theta*2.-speed*1.64+u*5.2));
   result.y=h+.01;
   return result;
 }
`
