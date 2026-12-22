// Studio Demo's screen pass after bloom (packages/renderer/render.ts ScreenPass): shockwave refraction, the chromatic
// pulse, the fight's grade and vignette, the ultimate's tint, the stage screen layer and the impact frames. The shared
// renderer gives it the picture, the refraction field, the aspect and the two waves; what the game does with them is
// here (out of packages/renderer since 2026-12-22, unchanged).
import * as T from "three";
import type { ScreenPass } from "../../../../packages/renderer/render";
import { theme } from "./theme";

// kind: 0 = inverted monochrome flash, 1 = crimson flash, 2 and 2.5 = a black-and-white frame split along a diagonal
// and its inverse, 3 = a monochrome wash, 4 = a cyan ink wash with a slash, 5 to 9 = ink frames (vfx-r34), 10 = the
// black beat (vfx-r43).
export function fightScreen(): ScreenPass {
  let tintKey: unknown = null; // cleanup-r1: parse the theme colour only when it changes
  return {
    uniforms: {
      flash: { value: 0 },
      pulse: { value: 0 },
      ult: { value: 0 },
      kind: { value: 0 },
      tint: { value: new T.Color() },
      // Stage screen layer (fight/frame.ts stageScreen): dim, coloured flash, invert, radial blur. All four stay at rest
      // since 2026-12-21: the ultimate that dimmed it went with its fighter.
      sdim: { value: 1 },
      sflash: { value: new T.Vector3() },
      sinv: { value: 0 },
      sblur: { value: 0 },
      sblurAt: { value: new T.Vector2(0.5, 0.5) },
    },
    fragmentShader: `uniform sampler2D tDiffuse,field;uniform float refractOn;uniform vec3 tint;uniform float pulse,ult,flash,kind,aspect,sdim,sinv,sblur;uniform vec3 sflash;uniform vec2 sblurAt;uniform vec4 wave[2];varying vec2 v;
 void main(){vec2 uv=v;
 for(int i=0;i<2;i++){vec4 w=wave[i];if(w.w>.001){vec2 d=uv-w.xy;d.x*=aspect;float l=length(d);
  uv-=d/max(l,1e-4)*exp(-pow((l-w.z)*9.,2.))*w.w*.035*vec2(1./aspect,1.);}}
 if(refractOn>.5)uv=clamp(uv+clamp(texture2D(field,v).xy,vec2(-.035),vec2(.035))*vec2(1./aspect,1.),.001,.999);
 vec2 p=uv-.5;vec2 d=p*dot(p,p)*pulse*.071;vec3 c=texture2D(tDiffuse,uv).rgb;
 if(pulse>.002){c.r=texture2D(tDiffuse,uv+d).r;c.b=texture2D(tDiffuse,uv-d).b;}
 float y=dot(c,vec3(.2126,.7152,.0722));
 c*=mix(vec3(.85,.945,1.11),vec3(1.075,1.02,.935),smoothstep(.07,.93,y));
 c=max(vec3(0.),c-.004)*(1.-dot(p,p)*.79);
 c=mix(c,mix(vec3(y),c,.6)*(vec3(.44,.2,.3)+tint*vec3(.8,.5,.4)),ult);
 if(sblur>.001){vec2 bd=(uv-sblurAt)*sblur*.06;vec3 bs=c;for(int i=1;i<14;i++)bs+=texture2D(tDiffuse,uv-bd*float(i)).rgb;c=bs/14.;}
 c=c*sdim+sflash;if(sinv>.001)c=mix(c,1.-clamp(c,0.,1.),sinv);
 if(flash>.5){float m=1.5/(1.+y*11.);
  if(kind>4.5){vec2 q=vec2((v.x-.5)*aspect,v.y-.5);float sil=step(.36,y);
   // vfx-r34: graphic ink frames converging on her (no scene threshold): radial brush strokes (5, and 9
   // inverted), one white line (6), a brush mass with an X of thin streaks (7).
   vec2 d=q-vec2(-.1,-.14);float an=atan(d.y,d.x),r=length(d);
   if(kind<5.5||(kind>8.5&&kind<9.5)){float sp=kind>8.5?7.:9.55,o=kind>8.5?.5:0.,lane=floor(an*sp+o),h=fract(sin(lane*91.7)*437.6),h2=fract(sin(lane*17.3)*91.1);
    float r0=.04+.22*fract(h*7.3),r1=r0+.25+.75*h,u=clamp((r-r0)/(r1-r0),0.,1.),mid=abs(fract(an*sp+o)-.5)*2.;
    float w=(.15+.75*h2)*pow(sin(3.1416*u),.55)*(.9+.1*sin(an*240.+h*9.)),br=step(mid,w)*step(.3,h);
    c=vec3(kind>8.5?1.-br:br);}
   else if(kind<6.5)c=vec3(1.-smoothstep(.0015,.005,abs(q.x)));
   else if(kind<7.5){float m=step(abs(an-2.3+.16*sin(r*6.))+.05*sin(an*70.+r*30.)+.04*sin(an*190.),.3*smoothstep(.0,.35,r))*step(r,1.25);
    float x1=abs(dot(d,vec2(-.43,.9))),x2=abs(dot(d,vec2(.39,.92)));
    float xl=max(1.-smoothstep(.002+.012*r,.006+.03*r,x1),1.-smoothstep(.002+.008*r,.005+.02*r,x2));c=vec3(max(m,xl));}
   else c=kind>9.5?vec3(.012,.018,.05)+vec3(.05,.1,.25)*exp(-dot(q,q)*40.):vec3(1.);} // vfx-r43: 10 is the black beat
  else if(kind>3.5){float ink=smoothstep(.24,.68,y);float slash=1.-smoothstep(.004,.022,abs((v.x-.5)*aspect*.44-(v.y-.46)));
   vec3 wash=mix(vec3(.012,.048,.068),vec3(.95,.99,.98),ink);
   float rimEdge=abs(ink-smoothstep(.24,.68,dot(texture2D(tDiffuse,uv+vec2(.0035,0.)).rgb,vec3(.2126,.7152,.0722))));
   c=wash+vec3(.16,.96,.88)*(rimEdge*1.5+slash*1.35);}
  else if(kind>1.5){float s=(v.x-.5)*aspect*.62+(v.y-.5),q=step(.2,y);
   c=kind>2.75?vec3(smoothstep(.05,.48,y)*1.3):max(vec3(abs(abs(q-step(0.,s))-step(2.25,kind))),vec3(1.-smoothstep(.003,.014,abs(s))));}
  else c=kind<.5?vec3(m):vec3(m*1.7,m*.1,m*.2)+vec3(1.3)*smoothstep(.55,1.2,y);}
 gl_FragColor=vec4(c,1.);}`,
    frame(u, f) {
      u.sdim.value = f.stage?.dim ?? 1;
      (u.sflash.value as T.Vector3).set(...(f.stage?.flash ?? [0, 0, 0]));
      u.sinv.value = f.stage?.invert ?? 0;
      u.sblur.value = f.stage?.blur ?? 0;
      if (f.stage) (u.sblurAt.value as T.Vector2).set(...f.stage.at);
      u.flash.value = f.flash;
      u.kind.value = f.kind;
      u.pulse.value = f.pulse;
      u.ult.value = f.ult;
      if (tintKey !== theme.core) (u.tint.value as T.Color).set((tintKey = theme.core)); // cleanup-r1: tint parse
    },
  };
}
