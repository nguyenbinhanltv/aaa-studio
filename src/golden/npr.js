import * as T from "three";
// Golden Eclipse 07F face SDF, hair and fabric shading. Keep glTF UV orientation.
const loader = new T.TextureLoader();
async function image(id, color = false) {
  const t = await loader.loadAsync(new URL(`./${id}.png`, import.meta.url).href);
  t.flipY = false;
  t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  return { value: t };
}

export async function setupNPR(root, state, lod) {
  const common = await Promise.all([image("Day"), image("Dusk"), image("Fringe", true)]);
  const base = await image("Base" + lod, true);
  const [day, dusk, bangs] = common;
  const skin = root.getObjectByName("Rin_Skin"),
    sk = skin.skeleton;
  const head = sk.getBoneByName("J_Bip_C_Head"),
    ib = sk.boneInverses[sk.bones.indexOf(head)];
  const inv = new T.Matrix4(),
    headLight = { value: new T.Vector3() },
    headView = { value: new T.Vector3() },
    key = { value: new T.Vector3() };
  const uniforms = {
    performanceLight: state.acting,
    headLight,
    headView,
    key,
    day,
    dusk,
    bangs,
    baseFace: base,
    rMode: state.mode,
    splitX: state.split,
    rimGain: state.rim,
    coverage: state.veil,
  };
  function update(camera) {
    inv.multiplyMatrices(head.matrixWorld, ib).invert();
    const a = state.angle.value,
      e = state.elev.value;
    key.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    headLight.value.copy(key.value).transformDirection(inv);
    camera.getWorldDirection(headView.value).negate().transformDirection(inv);
  }
  root.traverse((o) => {
    if (!o.isMesh || o.name.startsWith("Eclipse_")) return;
    const mat = o.material,
      hair = o.name === "Rin_Hair",
      veil = o.name === "Rin_Veil",
      skin = o.name === "Rin_Skin",
      iris = o.name === "Rin_Iris",
      face = skin || iris;
    const body = ["Rin_Outfit", "Rin_Lining"].includes(o.name);
    if (!(face || body || hair || veil)) return;
    if (face || hair) o.geometry.setAttribute("rinUV", o.geometry.getAttribute(face ? "uv3" : "uv1"));
    const vary =
      "varying vec3 rn; " +
      (face
        ? "varying vec2 ec; varying float restZ;"
        : "varying vec4 rt, rr, rf; varying vec3 rx;" + (hair ? "varying vec2 groom;" : ""));
    mat.customProgramCacheKey = () => o.name + "07F";
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      const extra =
        (face || hair ? "attribute vec2 rinUV;" : "") +
        (face ? "" : "attribute vec4 _npr_tint, _npr_response, _npr_flags;") +
        (body ? "attribute vec3 _npr_trim;" : "");
      s.vertexShader =
        vary +
        extra +
        "\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
    rn=normalize(transformedNormal);
    ${face ? "ec=rinUV;restZ=position.z;" : "rt=_npr_tint;rr=_npr_response;rf=_npr_flags;rx=" + (body ? "_npr_trim;" : "vec3(0.);") + (hair ? "groom=rinUV;" : "")}
   `,
        );
      s.fragmentShader =
        vary +
        `
    uniform float rMode,splitX,rimGain,coverage;
    uniform vec3 performanceLight,key,headLight,headView;
    uniform sampler2D day,dusk,bangs,baseFace;
    float spot(vec2 p, vec2 radius){vec2 q=p/radius;return exp(-dot(q,q));}
   ` +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `
    if(rMode<.5 || (rMode>1.5 && gl_FragCoord.x<splitX)){
      #include <color_fragment>
    }else{
     vec3 N=normalize(rn);if(N.z<0.)N=-N;
     vec3 L=mat3(viewMatrix)*key;
     vec3 v=vec3(0.,0.,1.);
     float d=dot(N,L),h=clamp(dot(N,normalize(v+L+vec3(0.,0.,.0001))),0.,1.);
     float edge=clamp(1.-abs(N.z),0.,1.);
     ${
       skin
         ? porcelain
         : iris
           ? crystal
           : `
     float band=.32*smoothstep(-.34,-.25,d)+.51*smoothstep(.10,.18,d)+.17*smoothstep(.58,.65,d);
     vec3 c=diffuseColor.rgb;float skin=${body ? "rf.x" : "0."};
     ${body ? "band=mix(band,smoothstep(-.45,.66,d),rf.x*.32);c=mix(c,vec3(1.,.66,.60),rx.x);" : ""}
     c*=mix(vec3(1.),rt.rgb,(1.-band)*rr.x*1.08);
     c*=mix(vec3(1.),vec3(.02,.009,.032),rr.z*.89*smoothstep(.8,.96,edge));
     ${
       hair
         ? `
      vec2 g=groom*vec2(144.,6.);
      float w=clamp(1.-fwidth(g.x)*.83,0.,1.);
      float lane=sin(g.x*2.+sin(g.y*1.7))*.46+sin(g.x*5.+g.y)*.24+sin(g.x*.68+g.y*1.7)*.3;
      float f=lane*.028*w;
      c*=1.+.047*lane*w;
      c+=rf.x*(vec3(1.,.9,.64)*.82*(.30*smoothstep(.916,.953,h+f)+.34*smoothstep(.984,.998,h+f))+vec3(1.,.55,.17)*.123*pow(h,9.));
     `
         : `c+=mix(vec3(.86,.78,1.),vec3(1.,.74,.63),skin)*rr.a*pow(h,mix(19.,38.,rx.y));`
     }
     ${
       body
         ? `
       float gold=rf.y;float ruby=rf.z;c+=ruby*vec3(.55,.012,.048)*(performanceLight.x-.8);
       c+=vec3(1.,.52,.12)*gold*.13*smoothstep(.42,.51,h)*(1.-smoothstep(.53,.69,h));
       c+=vec3(.34,.008,.026)*ruby*pow(1.-h,2.);
       c+=skin*vec3(.042,.012,.017)*smoothstep(.24,.8,d);
       c+=(vec3(1.,.875,.64)*gold+vec3(1.,.62,.73)*ruby)*(.52*pow(h,25.)+.85*smoothstep(.93,.95,h));
       c+=(gold*vec3(1.,.82,.53)+ruby*vec3(1.,.04,.12))*.135*smoothstep(.65,.85,d);
     `
         : ""
     }
     vec3 nw=N*mat3(viewMatrix);
     c+=rimGain*rr.y*(vec3(1.82,.92,.5)*1.22*pow(edge,2.3)*smoothstep(.03,.91,dot(nw,vec3(.86,.37,-.36)))+vec3(.64,.73,1.6)*1.02*pow(edge,2.4)*smoothstep(.1,.85,dot(nw,vec3(-.86,.32,-.38))));
     ${body ? "c=mix(vec3(.04,.018,.035),c,smoothstep(.0025,.0036,rx.z));" : ""}
     ${veil ? "diffuseColor.a=mix(1.,mix(rf.x,.94,pow(edge,1.5)),coverage);" : ""}

     diffuseColor.rgb=c*.96;
     `
     }
    }
   `,
        );
    };
    mat.needsUpdate = true;
  });
  return update;
}
const porcelain = `
  vec3 b=texture2D(baseFace,vMapUv).rgb;
  vec3 k=headLight;
  vec2 u=vec2(mix(ec.x,1.-ec.x,smoothstep(-.04,.04,k.x)),ec.y);
  vec3 lo=texture2D(day,u).rgb,hi=texture2D(dusk,u).rgb;
  float a=degrees(abs(atan(k.x,k.z)))+k.y*9.-3.7;
  float f=mix(lo.x,lo.y,clamp(a/32.,0.,1.));
  f=mix(f,lo.z,clamp((a-32.)/25.,0.,1.));
  f=mix(f,hi.x,clamp((a-57.)/21.,0.,1.));
  f=mix(f,hi.y,clamp((a-78.)/20.,0.,1.));
  f=mix(f,hi.z,clamp((a-98.)/28.,0.,1.));
  f=mix(f,.97,clamp((a-126.)/22.,0.,1.));
  float gate=smoothstep(.01,.061,restZ);
  float feather=.014+.65*fwidth(f);
  float shadow=smoothstep(.5-feather,.5+feather,f)*gate;
  float fringe=texture2D(bangs,ec+vec2(.043*k.x,.033-.057*k.y)).r;
  vec3 c=b*mix(vec3(.76,.63,.80),vec3(1.,.975,.99),smoothstep(-.37,.57,d));
  c*=mix(vec3(1.),vec3(.62,.48,.66),shadow*.84);
  c*=mix(vec3(1.),vec3(.41,.2,.34),fringe*gate*.28);
  float x=u.x+(abs(k.x)*1.59-.92)*.105;
  float y=1.-ec.y+(k.y-.407)*.135;
  float wedge=smoothstep(-.026,.032,.398+.17*(x-.5)-y)*smoothstep(-.035,.04,y-.218+.43*(x-.5));
  wedge*=(1.-smoothstep(.447,.529,x))*smoothstep(.12,.47,abs(k.x))*smoothstep(-.25,.16,k.z);
  c*=mix(vec3(.67,.54,.60),vec3(1.),wedge*.72);
  float lip=spot(ec-vec2(.5,.816),vec2(.066,.016));
  c*=mix(vec3(1.),vec3(1.04,.57,.65),lip*gate);
  c+=gate*vec3(.08,.012,.012)*spot(ec-vec2(.49,.83),vec2(.032,.009));
  c+=gate*(vec3(.78,.5,.46)*spot(ec-vec2(.482,.834),vec2(.006,.0024))+vec3(.4,.28,.23)*spot(ec-vec2(.5,.835),vec2(.003,.0018)));
  vec2 q=vec2(abs(ec.x-.5),ec.y);
  c+=gate*vec3(.084,.017,.022)*spot(q-vec2(.175,.63),vec2(.107,.076))*(.65+.35*k.z);
  c+=gate*vec3(.155,.105,.082)*(spot(ec-vec2(.5+k.x*.012,.678),vec2(.006,.014)))*smoothstep(-.42,.43,k.z);
  c+=rimGain*vec3(.33,.16,.124)*pow(edge,4.)*smoothstep(-.32,.85,d);
  c+=vec3(.225,-.045,-.012)*gate*spot(q-vec2(.187,.646),vec2(.108,.072))*(performanceLight.z-.26);
  diffuseColor.rgb=max(c,vec3(0.));
`;
const crystal = `
  vec2 p=(ec-vec2(.5+sign(ec.x-.5)*.181,.523))/vec2(.071,.065);
  vec2 gl=vec2(.51*headLight.x-.18*headView.x,-.11-.26*headLight.y+.12*headView.y);
  vec3 c=texture2D(baseFace,vMapUv).rgb;
  float reflection=spot(p-gl,vec2(.19,.115))+.76*spot(p-gl-vec2(.19,-.082),vec2(.052,.055));
  float arc=spot(p-vec2(-gl.x,.34),vec2(.32,.12));
  c+=vec3(1.,.9,1.)*reflection*(.5+.85*smoothstep(-.45,.55,headLight.z));
  c+=vec3(.38,.14,.42)*arc+vec3(.055,.012,.036)*smoothstep(-.6,.75,headLight.z);
  c*=1.+.62*(performanceLight.y-.49);c+=vec3(.74,.02,.065)*(performanceLight.x-.8)*spot(p,vec2(.29,.43));diffuseColor.rgb=max(c,vec3(0.));
`;
