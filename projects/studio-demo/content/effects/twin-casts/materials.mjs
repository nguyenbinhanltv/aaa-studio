// Three.js shader materials. All noise is procedural, in effect or scene coordinates.
export const noise=`
float h(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
}
float fb(vec2 p){
 float v=0.,a=.54;
 for(int i=0;i<5;i++){v+=a*n(p);p=mat2(1.64,1.22,-1.22,1.64)*p+13.;a*=.48;}
 return v;
}
float band(float x,float w){return w/(w+abs(x));}
#define S smoothstep
#define sat(x) clamp(x,0.,1.)
`
export const vert=`
varying vec2 v;
varying vec3 world;
void main(){v=uv;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`
export const surface=noise+`
uniform float frame,kind,pulse,zoom;
varying vec2 v;
varying vec3 world;
void main(){
 vec2 p=(v-.5)*64.;
 float g=fb(p*5.),a=fb(p*1.8+g),rough=fb(p*14.);
 if(kind<.5){
   vec2 grid=mat2(.93,.36,-.36,.93)*p*1.49+.014*rough;
   vec2 tile=abs(fract(grid)-.5);
   float b=.5-max(tile.x,tile.y);
   float stone=(.46+.53*g+.44*a+.14*h(floor(grid)))*(.62+.38*S(.0,.034,b)+.19*band(b-.032,.008));
   vec3 col=stone*vec3(.117,.13,.174);
   float r=length(p-vec2(0.,1.));
   col+=vec3(.24,.085,.23)*pulse*exp(-r*.31)*(.35+rough);
   col+=vec3(.26,.102,.37)*pulse*band(r-2.42-a*.38,.05)*a;
   gl_FragColor=vec4(col,1.);
 }else{
   float y=v.y,x=v.x;
   float detail=fb(vec2(x*74.,y*22.)+a*2.);
   float stria=fb(vec2(x*280.,y*58.)+detail*4.);
   float ridge=abs(sin(x*34.+y*3.+a*5.+g*2.));
   float vein=S(.71,.88,detail*.47+stria*.42+a*.38);
   vec3 rock=mix(vec3(.052,.012,.028),vec3(.41,.22,.17),pow(detail,1.34)*ridge);
   rock+=vec3(.83,.014,.012)*vein*(.44+stria);
   rock+=vec3(1.,.32,.087)*pow(max(0.,1.-y),4.)*(.34+stria);
   float lava=band(x-.42+.094*sin(y*5.+g*.24)+.12*y,.004);
   rock+=vec3(1.7,.45,.055)*lava*(.42+.54*detail);
   rock+=vec3(.72,.145,.031)*pow(abs(x-.5)*2.,5.)*(.47+stria);
   gl_FragColor=vec4(rock*(.85+zoom*.46)*(1.-pulse*.71),1.);
 }
}`
export const ribbon=noise+`
varying vec2 v;
uniform float frame,kind,intensity,seed,style;
void main(){
 float s=v.x,w=v.y,time=frame/24.;
 float edge=1.-S(.94,1.,abs(w*2.-1.));
 float tip=S(0.,.048,s)*S(0.,.072,1.-s);
 vec3 c;
 if(kind<.5){
   vec2 P=vec2(s*34.+seed*91.,w*2.6+s*3.);
   vec2 id=floor(P);vec2 uv=fract(P);
   float arb=step(uv.x,uv.y);
   float q=h(id+arb*19.);
   float spark=pow(.5+.5*cos(q*18.+time*8.+s*5.),9.);
   float k=fract(s*.86+seed*.77);
   vec3 color=mix(vec3(.94,.006,.16),vec3(.47,.046,.86),S(.15,.55,k));
   color=mix(color,vec3(.02,.64,1.),S(.5,.91,k));
   if(style>1.5)color=mix(vec3(.165,.05,.59),vec3(1.,.10,.46),.5+.5*sin(s*14.+seed*9.+time));
   float line=band(w-.945,.021);
   c=color*(.018+q*q*.5+spark*.41)*(.51+.49*w);
   c+=vec3(.7,.78,1.)*(.19*spark+line*2.26)*(.22+q);
   c+=color*line*.91;
   if(style>.5&&style<1.5){
    vec3 col=mix(vec3(1.,.03,.74),vec3(.02,.69,1.),S(.28,.68,.5+.5*cos(6.*s+seed*5.)));
    c=col*(.5+fb(vec2(s*7.,w*11.+time))*1.1)+vec3(.94,.72,1.)*band(w-.82,.066)*1.52;
   }
   if(style>2.5)c=(frame<100.?mix(vec3(.04,.84,1.55),vec3(1.2,.35,1.32),fract(seed*.37)):vec3(1.68,.8,1.46))*(.88+band(w-.5,.19));
 }else{
   float sweep=s*8.-time*2.2+seed*32.;
   float fog=fb(vec2(sweep,w*4.7)+.68*fb(vec2(sweep,w*6.)));
   float f=w+.12*(fog-.5)+.026*sin(14.*sweep+w*2.);
   float streak=fb(vec2(sweep*.7,f*23.));
   float fan=S(.02,.32,f)*(1.-S(.53,.99,f));
   c=vec3(1.,.073,.007)*(.017+fan*.46)*fog;
   c+=vec3(1.,.22,.048)*fan*pow(streak,2.)*2.1;
   c+=vec3(1.5,.81,.4)*band(f-.52,.022)*(.1+streak)*S(.32,.66,fog)*1.47;
   c+=vec3(1.,.134,.037)*band(f-.26,.016)*.7;
   if(style>2.5)c=vec3(1.6,.46,.07)*band(w-.54,.13);
   edge*=S(0.,.26,w)*(1.-S(.62,1.,w));
 }
 gl_FragColor=vec4(c*intensity*edge*tip,1.);
}`
export const sky=noise+`
varying vec2 v;
uniform float frame,kind,pulse,zoom;
uniform vec2 star;
void main(){
 vec2 d=(v-star)*vec2(1.77778,1.);
 float r=length(d);
 float a=atan(d.y,d.x);
 float t=frame/24.;
 vec2 p=vec2(cos(a+r*.96),sin(a+r*.96))*vec2(1.,1.45);
 float clouds=fb(d*3.+t*.17);
 float streak=fb(vec2(p.x*7.+r+t*.65,p.y*8.-r*.83));
 float ray=fb(p*47.+streak*1.7+r*.35);
 float shape=pow(sat(streak*.9+ray*.27),3.);
 vec3 dark=mix(vec3(.06,.052,.12),vec3(.035,.268,.32),clouds);
 vec3 c=mix(dark,vec3(.5,.043,.056),sat(streak*2.6-1.13));
 c+=vec3(1.,.243,.04)*shape*(.36+zoom*.44);
 c+=vec3(.32,.14,.095)*exp(-r*2.4)*(.48+clouds);
 c+=vec3(.44,.15,.11)*pow(clouds,4.);
 c=mix(c,vec3(.071,.04,.065)+vec3(.48,.225,.108)*pow(clouds,2.),pulse);
 gl_FragColor=vec4(c,1.);
}`
export const quad='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
export const composite=noise+`
uniform sampler2D picture;
uniform vec2 star;
uniform float frame,kind,pulse,zoom,glow,lens;
varying vec2 v;
vec3 light(float level){
 vec3 a=textureLod(picture,v,level).rgb;
 return max(a-.28,vec3(0.));
}
void main(){
 vec3 c=texture2D(picture,v).rgb;
 vec3 halo=light(2.)*.46+light(3.6)*.44+light(5.2)*.43+light(6.6)*.44;
 c+=halo*glow;
 vec2 d=(v-star)*vec2(1.7777778,1.);
 float r=length(d),t=frame/24.;
 if(kind>.5&&lens>.0){
   float rad=.146+.50*S(91.,123.,frame);
   float l=band(d.y,.0031)+band(d.x,.0018);
   float point=.006+.009*zoom+.031*pulse;
   c+=lens*vec3(1.24,.76,.26)*point/(r+.0001)*1.3;
   c+=lens*vec3(1.,.91,.57)*l*(.27+3.98*pulse)*exp(-r*.84);
   c+=lens*vec3(1.11,.86,.47)*pulse*1.41*exp(-r*r*75.);
   float az=atan(d.y,d.x);
   float sparks=pow(n(vec2(az*52.,t*3.)),4.);
   float spread=exp(-abs(frame-96.)*.14);
   c+=lens*vec3(1.,.75,.44)*pulse*(.62+spread*2.2)*sparks*exp(-r*4.2);
   c+=lens*vec3(1.,.73,.47)*spread*1.32*exp(-r*r*15.);
   float rainbow=exp(-pow(abs(r-rad)*19.,2.));
   c+=lens*rainbow*pulse*.62*S(92.,100.,frame)*(.6+.58*n(d*19.+t))*(.55+.45*cos(vec3(0.,2.09,4.18)+(r-rad)*63.));
   c+=lens*vec3(1.,.54,.19)*exp(-r*6.)*.43;
 }
 vec2 pos=(v-.5)*2.;
 float shade=dot(pos,pos);
 c*=1.-smoothstep(.18,2.1,shade)*(kind<.5?.78:.39);
 c+=.016*(h(gl_FragCoord.xy+floor(frame))-.5);
 vec3 high=max(c-.71,vec3(0.));
 c=min(c,vec3(.71))+.29*(1.-exp(-high*3.45));
 gl_FragColor=vec4(c,1.);
}
`
