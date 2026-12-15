# D2: Rin's move effects and her two staged sequences. The effects themselves live
# in src/dualform.ts and src/rincinematics.ts; this wires the shared files:
#   src/render.ts  three screen accents in the existing final image pass, all off
#                  by default (a colour fringe, a line-drawing look, a white fade),
#                  and four more impact-frame kinds (5 shard field, 6 one vertical
#                  line, 7 diagonal speed lines, 8 plain white). No new pass.
#   src/main.ts    the kit's host gets the accents and a way to play a sequence
#                  through the game's cutscene director.
# Nothing here changes a frame while the kit leaves the accents at zero, so the
# showcase (kit off) renders as before.
# Run from the project root:
#   python tools/patches/wire-rin-D2.py
# Each anchor must be found exactly once; a file that already has the change is
# left alone. To undo: copy the files back from work/kit/backup-rin-D2/ (see its
# MANIFEST.md); main.ts only if no other session has edited it since, else delete
# the lines marked "rin D2" by hand.
import io, sys


def patch(p, mark, swaps):
    s = io.open(p, newline="", encoding="utf-8").read()
    if mark in s:
        print("already wired:", p)
        return
    nl = "\r\n" if "\r\n" in s else "\n"
    s = s.replace("\r\n", "\n")
    for a, b in swaps:
        if s.count(a) != 1:
            sys.exit("%s: anchor found %d times: %r" % (p, s.count(a), a[:80]))
        s = s.replace(a, b)
    io.open(p, "w", newline="", encoding="utf-8").write(s.replace("\n", nl))
    print("wired:", p)


patch("src/render.ts", "rin D2", [
("""      tint: { value: new T.Color() },
    },""", """      tint: { value: new T.Color() },
      // rin D2: screen accents, set by the kit per beat; 0 leaves the image alone.
      fringe: { value: 0 },
      sketch: { value: 0 },
      white: { value: 0 },
    },"""),
("""    fragmentShader: `uniform sampler2D tDiffuse,field;uniform float refractOn;uniform vec3 tint;uniform float pulse,ult,flash,kind,aspect;uniform vec4 wave[2];varying vec2 v;""",
 """    fragmentShader: `uniform sampler2D tDiffuse,field;uniform float refractOn;uniform vec3 tint;uniform float pulse,ult,flash,kind,aspect,fringe,sketch,white;uniform vec4 wave[2];varying vec2 v;"""),
(""" if(pulse>.002){c.r=texture2D(tDiffuse,uv+d).r;c.b=texture2D(tDiffuse,uv-d).b;}
 float y=dot(c,vec3(.2126,.7152,.0722));""",
 """ if(pulse>.002){c.r=texture2D(tDiffuse,uv+d).r;c.b=texture2D(tDiffuse,uv-d).b;}
 if(fringe>.001){vec2 o=vec2(fringe*.004,0.);c.r=texture2D(tDiffuse,uv+o).r;c.b=texture2D(tDiffuse,uv-o).b;}
 float y=dot(c,vec3(.2126,.7152,.0722));"""),
(""" c=mix(c,mix(vec3(y),c,.6)*(vec3(.44,.2,.3)+tint*vec3(.8,.5,.4)),ult);
 if(flash>.5){float m=1.5/(1.+y*11.);
  if(kind>3.5){""",
 """ c=mix(c,mix(vec3(y),c,.6)*(vec3(.44,.2,.3)+tint*vec3(.8,.5,.4)),ult);
 if(sketch>.001){vec3 L=vec3(.2126,.7152,.0722);float y0=dot(texture2D(tDiffuse,uv).rgb,L);
  float e=abs(dot(texture2D(tDiffuse,uv+vec2(.0024/aspect,0.)).rgb,L)-y0)+abs(dot(texture2D(tDiffuse,uv+vec2(0.,.0024)).rgb,L)-y0);
  vec3 paper=vec3(.6,.62,.66)+min(y0,1.)*.12;c=mix(c,mix(paper,vec3(1.3),smoothstep(.035,.13,e)),sketch);}
 if(flash>.5){float m=1.5/(1.+y*11.);
  if(kind>4.5){vec2 q=vec2((v.x-.5)*aspect,v.y-.5);float sil=step(.36,y);
   if(kind<5.5){float an=atan(q.y,q.x),r=length(q),cell=floor(an*5.1+r*2.3);
    float shard=step(.5,fract(sin(cell*91.7)*437.6))*smoothstep(.04,.22,r)*step(.55,fract(r*3.1+sin(cell)*.4));c=vec3(abs(sil-shard));}
   else if(kind<6.5)c=vec3(1.-smoothstep(.0015,.005,abs(q.x)));
   else if(kind<7.5){float k=(q.x-q.y)*42.,lane=floor(k);
    float line=step(.86,fract(sin(lane*12.99)*437.58))*step(.35,fract((q.x+q.y)*1.7+fract(sin(lane*7.1)*91.3)));c=vec3((1.-sil)*(1.-line));}
   else c=vec3(1.);}
  else if(kind>3.5){"""),
(""" gl_FragColor=vec4(c,1.);}`,""", """ if(white>.001)c=mix(c,vec3(1.),white);
 gl_FragColor=vec4(c,1.);}`,"""),
("""    waves,
    device: r,
  };""", """    waves,
    device: r,
    // rin D2: the kit's screen accents (0 = off).
    accent: {
      fringe: post.uniforms.fringe as { value: number },
      sketch: post.uniforms.sketch as { value: number },
      white: post.uniforms.white as { value: number },
    },
  };"""),
])

patch("src/main.ts", "rin D2", [
("""    waves,
    device,
  } = renderer();""", """    waves,
    device,
    accent, // rin D2
  } = renderer();"""),
("""    // formvfx2: glass refraction
    distortion,
""", """    // formvfx2: glass refraction
    distortion,
    // rin D2: screen accents, and her sequences through the cutscene director.
    accent,
    play: (sequence, on, end) =>
      director.play(sequence, pos, target, gameView, {
        mirror: facing.x * pos.z - facing.z * pos.x > 0,
        lift: height,
        on,
        end,
      }),
"""),
])
