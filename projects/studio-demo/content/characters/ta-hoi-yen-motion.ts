import { say } from "../../../../packages/project-api/words";
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import type { VRM, VRMHumanBoneName } from "@pixiv/three-vrm";
import { xuyenVuSword } from "../weapons/xuyen-vu";

const rad = Math.PI / 180;
const { sin, cos, PI } = Math;
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const rotation = (x: number, y: number, z: number) =>
  new Quaternion().setFromEuler(new Euler(x * rad, y * rad, z * rad, "YXZ"));

interface Take {
  name: string;
  label: string;
  dur: number;
  loop: boolean;
  hits: number[];
  swings: [number, number][];
  cancel?: number;
  phases: [number, string][];
}
const cuts = [
  { label: say("Diagonal cut", "Chém chéo"), start: 0, hit: 17, end: 30 },
  { label: say("Reverse cut", "Chém ngược"), start: 30, hit: 43, end: 58 },
  { label: say("Downward cut", "Bổ kiếm"), start: 58, hit: 82, end: 120 },
];
function take(name: string, label: string, frames: number, loop = false, strokes: typeof cuts = []): Take {
  const offset = strokes[0]?.start ?? 0;
  return {
    name, label, dur: frames / 60, loop,
    hits: strokes.map(c => (c.hit - offset) / 60),
    swings: strokes.map(c => [(c.hit - offset - 5) / 60, (c.hit - offset + 5) / 60] as [number,number]),
    phases: strokes.map(c => [(c.start - offset) / 60, c.label] as [number,string]),
    cancel: strokes.length ? (strokes[strokes.length-1].hit - offset + 10) / 60 : undefined,
  };
}
export const yenTakes = [
  take("idle", say("Idle", "Thế chờ"), 240, true),
  take("run", say("Play", "Chạy"), 36, true),
  take("dash", say("Dash forward", "Lướt tới"), 42),
  ...cuts.map((c,i) => take("atk" + (i+1), (i+1) + " · " + c.label, c.end-c.start, false, [c])),
  take("combo", say("Chain of 3 cuts", "Liên trảm · 3 nhát"), 120, false, cuts),
];

// In metres relative to the actor. Arm goals are offsets from the moving shoulders.
// Sword angles are unwrapped heading, elevation and roll, in degrees.
type Key = [
  frame: number, hipX: number, height: number, hipZ: number, turn: number, lean: number, bank: number,
  rx: number, ry: number, rz: number, heading: number, elevation: number, roll: number,
  lx: number, ly: number, lz: number, step: number, lift: number,
];
const guard: Key = [0, .018,.934,-.018, 19, 4, -3, -.155,-.33,.176, 44,-23,4, .14,-.35,-.07,0,0];
const combo: Key[] = [
  guard,
  [5, .05,.894,-.065, -4,9,4, -.254,-.228,.124, -5,-8,0, .09,-.2,.23,.008,.025],
  [10,.047,.882,-.047,-48,6,9, -.282,.045,.116, -98,36,-28, -.024,-.12,.275,.116,.083],
  [13,-.012,.861,.03,-27,9,5, -.25,.095,.286, -69,43,10, .056,-.147,.196,.20,.041],
  [16,-.071,.836,.094,24,15,-7, -.035,-.055,.418, 0,3,41, .194,-.235,-.131,.228,0],
  [19,-.09,.818,.119,62,18,-12, .26,-.192,.263, 72,-27,28, .223,-.174,-.269,.228,0],
  [24,-.08,.831,.114,74,14,-8, .31,-.215,.085, 110,-23,6, .202,-.225,-.23,.228,0],
  [30,-.035,.864,.064,60,10,-3, .233,-.275,.141, 95,-25,-12, .213,-.252,-.129,.228,0],
  [36,.001,.84,.018,51,14,4, .175,-.28,.18, 85,-32,-34, .239,-.196,-.133,.228,0],
  [40,-.028,.846,.061,42,13,5, .144,-.215,.325, 60,-21,-51, .24,-.114,-.26,.228,0],
  [43,-.057,.867,.1,8,7,6, .019,-.096,.414, -1,7,-58, .263,-.162,-.126,.228,0],
  [47,-.042,.888,.099,-39,-2,9, -.304,.062,.246, -88,27,-39, .052,-.21,.196,.228,0],
  [51,-.011,.881,.064,-56,-4,7, -.37,.091,.016, -122,25,-18, -.072,-.159,.253,.228,0],
  [58,.037,.847,-.001,-49,6,3, -.313,.024,-.109, -139,20,-12, -.057,-.18,.231,.228,0],
  [65,.056,.851,-.014,-38,5,7, -.3,.113,-.063, -133,53,-18, .03,-.117,.275,.19,.065],
  [71,.026,.907,.025,-19,-7,4, -.153,.287,.042, -94,92,-8, .071,.041,.235,.15,.122],
  [76,-.025,.874,.09,-9,-10,1, -.083,.34,.116, -45,110,0, .15,-.038,.132,.24,.077],
  [79,-.052,.808,.152,8,8,-4, -.043,.204,.34, -16,58,7, .26,-.18,-.123,.302,.024],
  [81,-.07,.761,.184,24,22,-8, .005,.043,.418, 3,9,11, .224,-.158,-.297,.32,0],
  [84,-.097,.743,.193,43,29,-11, .107,-.299,.275, 21,-46,15, .2,-.065,-.333,.32,0],
  [90,-.093,.745,.18,49,26,-10, .164,-.33,.161, 41,-45,10, .198,-.111,-.335,.32,0],
  [97,-.067,.789,.139,43,19,-8, .141,-.321,.178, 58,-34,2, .202,-.195,-.25,.32,0],
  [108,.022,.887,-.018,25,7,-4, -.091,-.318,.184, 52,-12,5, .156,-.313,-.084,.116,.066],
  [115,.023,.922,-.023,18,5,-3, -.16,-.32,.181, 42,-20,3, .135,-.35,-.053,0,0],
  [120,...guard.slice(1)] as Key,
];
const dash: Key[] = [
  guard,
  [5,.046,.769,-.052,-18,29,7, -.263,-.188,.081,-28,-6,-4, -.035,-.1,.252,0,0],
  [9,.022,.717,.006,-43,44,9, -.241,-.073,-.253,-109,-14,-28, -.055,-.03,.325,.136,.15],
  [14,-.018,.828,.071,-51,53,11, -.177,.031,-.358,-145,-10,-43, -.085,-.064,.37,.21,.138],
  [19,-.03,.817,.09,-48,49,8, -.2,.016,-.332,-152,-11,-42, -.054,-.097,.322,.273,.079],
  [24,-.056,.701,.113,-28,37,8, -.222,-.032,-.314,-139,-17,-33, .084,-.185,.225,.292,0],
  [29,-.042,.768,.083,1,23,4, -.273,-.163,-.16,-83,-21,-12, .223,-.257,.034,.167,0],
  [35,.007,.884,-.007,23,8,-3, -.216,-.293,.118, 11,-18,0, .16,-.329,-.112,0,0],
  [42,...guard.slice(1)] as Key,
];

// Shape-preserving cubic tangents: no extra excursion at a hold or reversal.
function sample(keys: Key[], frame: number) {
  const i = Math.max(1, keys.findIndex(k => k[0] >= frame));
  const a = keys[i-1], b = keys[i], span = b[0]-a[0];
  const t = MathUtils.clamp((frame-a[0])/span,0,1);
  const slope = (j: number, k: number) => (keys[j+1][k]-keys[j][k])/(keys[j+1][0]-keys[j][0]);
  function tangent(j: number, k: number) {
    if (!j || j === keys.length-1) return 0;
    const x = slope(j-1,k), y = slope(j,k);
    return x*y <= 0 ? 0 : 2*x*y/(x+y);
  }
  return a.map((x,k) => x+(b[k]-x)*t*t*(3-2*t)
    +span*t*(1-t)*((1-t)*tangent(i-1,k)-t*tangent(i,k))) as Key;
}
function armPath(name: string, f: number): Key {
  if (name === "dash") return sample(dash, Math.min(f,42));
  if (name === "run") {
    const p = f*PI/18, s = sin(p+.6), bounce = cos(2*p-1.5);
    return [f,-.025*s,.876-.041*bounce,.018, -17-13*s,22+2*bounce,4*s,
      -.186,-.29+.034*s,-.199-.078*s, -133-11*s,-21+6*bounce,-20-7*s,
      .122,-.21+.064*s,.098+.226*s,0,0];
  }
  if (name === "idle") {
    const p = f*PI/120, b = sin(p), sway = sin(p-.47)-sin(-.47);
    const k: Key = [...guard];
    k[1]+=.007*sway; k[2]+=.005*b; k[4]+=1.8*sway; k[5]-=1.2*b;
    k[8]+=.008*sway; k[10]+=3*b; k[11]+=2.3*sway; k[15]+=.013*sway;
    return k;
  }
  return sample(combo,Math.min(120,f));
}

export function yenTravel(name: string, t: number) {
  return name === "run" ? 3.2*t : name === "dash" ? 2.35*MathUtils.smootherstep(t*60,5,31) : 0;
}

// Position the knee or elbow in the pole plane, with fixed measured link lengths.
function hinge(start: Vector3, target: Vector3, pole: Vector3, a: number, b: number) {
  const along = target.clone().sub(start);
  const d = MathUtils.clamp(along.length(), Math.abs(a-b)+.0001, a+b-.0001);
  along.normalize();
  pole.addScaledVector(along,-pole.dot(along)).normalize();
  const x = (a*a-b*b+d*d)/(2*d);
  return start.clone().addScaledVector(along,x).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-x*x)));
}

type Side = "right" | "left";
export function createYenMotion(vrm: VRM) {
  const bone = (s: VRMHumanBoneName) => vrm.humanoid.getNormalizedBoneNode(s)!;
  const hip = bone("hips");
  const origin = hip.parent!;
  const point = (b: Object3D) => origin.worldToLocal(b.getWorldPosition(V()));
  const sword = xuyenVuSword();
  const hand = bone("rightHand");
  // The stationary mount lives in normalized wrist space. X points to the cutting edge.
  sword.quaternion.setFromAxisAngle(V(1,0,0),PI/2);
  sword.rotateY(PI); sword.quaternion.premultiply(rotation(0,-19,0));
  sword.position.copy(V(-.0736,-.02825,0)).sub(sword.getObjectByName("Socket_Hand_R")!.position.clone().applyQuaternion(sword.quaternion));
  hand.add(sword);
  const right = ["Index","Middle","Ring","Little"] as const;
  for (const [i,finger] of right.entries()) {
    for (const [j,part] of (["Proximal","Intermediate","Distal"] as const).entries()) {
      bone(`right${finger}${part}`).rotation.z = [.96,1.09,.69][j] + i*.017 + (i===1 || i===2 ? .055 : 0);
      bone(`left${finger}${part}`).rotation.z = -[.23,.3,.14][j] - i*.049;
    }
  }
  bone("rightThumbMetacarpal").rotation.set(.45,-.22,.99);
  bone("rightThumbProximal").rotation.set(.22,-.68,.18);
  bone("rightThumbDistal").rotation.set(-.12,-.54,-.22);
  bone("leftThumbMetacarpal").rotation.set(.12,.2,-.16);

  function leg(side: Side, target: Vector3, foot: Quaternion) {
    const s = side === "right" ? -1 : 1;
    const a = bone(`${side}UpperLeg`), b = bone(`${side}LowerLeg`), c = bone(`${side}Foot`);
    const p = point(a), knee = hinge(p,target,V(s*.27,0,1),b.position.length(),c.position.length());
    const qa = new Quaternion().setFromUnitVectors(b.position.clone().normalize(),knee.clone().sub(p).normalize());
    const qb = new Quaternion().setFromUnitVectors(c.position.clone().normalize(),target.clone().sub(knee).normalize());
    a.quaternion.copy(hip.quaternion).invert().multiply(qa);
    b.quaternion.copy(qa).invert().multiply(qb);
    c.quaternion.copy(qb).invert().multiply(foot);
  }
  function arm(side: Side, goal: Vector3, chest: Quaternion, wrist?: Quaternion) {
    const s = side === "right" ? -1 : 1;
    const a = bone(`${side}UpperArm`), b = bone(`${side}LowerArm`), c = bone(`${side}Hand`);
    const e = hinge(V(),goal,V(s*.8,-.36-goal.z*2.1,-1.3),b.position.length(),c.position.length());
    const forearm = goal.clone().sub(e).normalize();
    const up = e.normalize();
    const normal = up.clone().cross(forearm).normalize().multiplyScalar(-s);
    function frame(direction: Vector3) {
      const x = direction.clone().multiplyScalar(s);
      return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,normal,x.clone().cross(normal)));
    }
    const qa = frame(up), qb = frame(forearm);
    a.quaternion.copy(chest).invert().multiply(qa);
    b.quaternion.copy(qa).invert().multiply(qb);
    if (wrist) {
      // Keep pronation on the forearm. Limit the remaining swing instead of
      // folding the wrist back when the follow-through reaches full extension.
      const relative = qb.clone().invert().multiply(wrist);
      const twist = 2*Math.atan2(relative.x*Math.sign(relative.w),Math.abs(relative.w));
      const x = V(1,0,0);
      const swing = relative.multiply(new Quaternion().setFromAxisAngle(x,-twist));
      const angle = swing.angleTo(new Quaternion());
      const cap = (51+8*MathUtils.smoothstep(goal.length(),.37,.42))*rad;
      const fore = twist*.72;
      b.quaternion.multiply(new Quaternion().setFromAxisAngle(x,fore));
      c.quaternion.setFromAxisAngle(x,-fore)
        .multiply(new Quaternion().slerp(swing, Math.min(1,cap/Math.max(.001,angle))))
        .multiply(new Quaternion().setFromAxisAngle(x,twist));
    }
    else c.rotation.set(.16,-.14,-.09);
  }
  function body(name: string, t: number) {
    const f=t*60, k=armPath(name,f);
    const [,x,y,z,turn,lean,bank,rx,ry,rz,yaw,pitch,roll,lx,ly,lz,step,lift]=k;
    const run=name==="run", slide=name==="dash";
    const bodyTurn=run ? -turn*.34 : turn*.43;
    hip.position.set(x,y,z);
    hip.quaternion.copy(rotation(0,bodyTurn,0));
    const spine=rotation(lean*.36,(turn-bodyTurn)*.36,bank*.34);
    const chest=rotation(lean,turn,bank);
    bone("spine").quaternion.copy(spine);
    bone("chest").quaternion.copy(hip.quaternion).multiply(spine).invert().multiply(chest);
    const neck = rotation(-lean*.36,-turn*.43,-bank*.35);
    bone("neck").quaternion.copy(neck);
    bone("head").quaternion.copy(chest).multiply(neck).invert().multiply(rotation(4+lean*.15,turn*.13,-bank*.15));
    const d = name === "idle" ? Math.abs(f-132) : 100;
    vrm.expressionManager?.setValue("blink",1-MathUtils.smoothstep(d,0,5));
    vrm.expressionManager?.setValue("angry_eye",MathUtils.smoothstep(Math.abs(turn-19)+lean,8,55)*.43);
    for (const side of ["right","left"] as const) {
      const lead=side==="right", sign=lead?-1:1;
      let footX=sign*.155, footY=lead?lift:0, footZ=lead?.14+step:-.16;
      let angle=lead?-9:27, tilt=0;
      if (run) {
        const phase=(f/36+(lead?0:.5))%1;
        const support=.35, a=(phase-support)/(1-support);
        footX=sign*.076;
        footZ=.336-1.92*phase+1.92*MathUtils.smoothstep(a,0,1);
        footY=a>0 ? sin(PI*a)**2*(.198+.116*cos(PI*a)) : 0;
        tilt=a>0 ? 51*sin(PI*a)**2*(1+cos(PI*a)) : 0;
        angle=sign*4;
      } else if (slide && lead && f>=24) {
        footZ=.14+2.35-yenTravel(name,t);
      } else if (slide && !lead) {
        const fly=MathUtils.smoothstep(f,5,13)*(1-MathUtils.smoothstep(f,20,32));
        footZ-=fly*.408; footY=fly*.118; tilt=fly*48;
      }
      leg(side,V(footX,.15214+footY,footZ),rotation(tilt,angle,0));
    }
    const raise = MathUtils.smoothstep(ry,0,.34);
    bone("rightShoulder").rotation.z = -raise*.36;
    const shoulder = chest.clone().multiply(bone("rightShoulder").quaternion);
    arm("right",V(rx,ry,rz),shoulder,rotation(-pitch,yaw,90+roll).multiply(rotation(0,19,0)));
    arm("left",V(lx,ly,lz),chest);
    vrm.humanoid.update();
  }

  // Sample the five VRM spring chains on a fixed clock. Seeking and changing
  // playback speed then read the same poses, with no previous clip momentum.
  const manager = vrm.springBoneManager!;
  manager.reset();
  const springs = Array.from(manager.joints, j => j.bone);
  const rest = springs.map(b => b.quaternion.clone());
  const cache = new Map<string, Quaternion[][]>();
  function secondary(name: string) {
    const previous = cache.get(name);
    if (previous) return previous;
    const take = yenTakes.find(c=>c.name===name)!;
    const end = Math.round(take.dur*60);
    const frames: Quaternion[][] = [];
    body(name,0);
    vrm.scene.updateMatrixWorld(true);
    manager.reset();
    for (let i = take.loop ? -end : -18; i<=end; ++i) {
      const f = i<0 ? (take.loop ? end+i : 0) : i;
      body(name,f/60);
      manager.update(1/60);
      if (i<0) continue;
      const settle = name==="run" ? 1 : MathUtils.smoothstep(Math.min(i,end-i),0,12);
      const wind = name==="run" ? 1 : name==="dash" ? MathUtils.smoothstep(i,2,12)*(1-MathUtils.smoothstep(i,25,42)) : 0;
      const drop = Math.max(0,.934-hip.position.y);
      frames.push(springs.map((b,j)=>{
        const panel = b.name.startsWith("Drape");
        const q = rest[j].clone().slerp(b.quaternion,(panel ? .32 : .7)*settle);
        if (panel && b.name.endsWith("01")) {
          const side = b.name.includes("R") ? -1 : 1;
          // The long panels flare outward on compression and stream aft at speed.
          const base = b.parent!.getWorldQuaternion(new Quaternion());
          const flare = rotation(5+drop*128+wind*27,0,side*(7+drop*79+wind*5));
          q.premultiply(base.clone().invert().multiply(flare).multiply(base));
        }
        return q;
      }));
    }
    if (take.loop) {
      for (let i=end-7;i<=end;i++) frames[i].forEach((q,j)=>q.slerp(frames[0][j],MathUtils.smoothstep(i,end-7,end)));
    }
    cache.set(name,frames);
    return frames;
  }
  // Capture the visible pose, including an unfinished blend. The timeline and
  // exporter always sample with weight 1 and never depend on playback history.
  const joints = Object.values(vrm.humanoid.normalizedHumanBones).map(b => b.node);
  const outgoing = [...joints, ...springs].map(node => ({ node, q: new Quaternion() }));
  const hipsFrom = V();
  const ankles = (["right", "left"] as const).map(side => ({
    side, node: bone(`${side}Foot`), from: V(), to: V(), start: new Quaternion(), end: new Quaternion(),
  }));
  function readFeet(start: boolean) {
    const inverse = origin.getWorldQuaternion(new Quaternion()).invert();
    for (const foot of ankles) {
      (start ? foot.from : foot.to).copy(point(foot.node));
      foot.node.getWorldQuaternion(start ? foot.start : foot.end).premultiply(inverse);
    }
  }
  function capture() {
    hipsFrom.copy(hip.position);
    readFeet(true);
    for (const { node, q } of outgoing) q.copy(node.quaternion);
  }
  function pose(name: string, t: number, weight = 1) {
    const stroke = cuts.find((_,i)=>name==="atk"+(i+1));
    const clip = stroke ? "combo" : name;
    const frames = secondary(clip);
    const frame = MathUtils.clamp(t*60+(stroke?.start ?? 0),0,frames.length-1);
    body(clip,frame/60);
    if (weight < 1) {
      // Joint-space blends alone swing the shoe through the floor. Interpolate
      // ankle goals in actor space, then solve both chains for the blended hip.
      readFeet(false);
      hip.position.lerp(hipsFrom, 1 - weight);
      for (let i = 0; i < joints.length; i++) joints[i].quaternion.slerp(outgoing[i].q, 1 - weight);
      for (const foot of ankles) {
        leg(foot.side, foot.to.lerp(foot.from, 1 - weight), foot.end.slerp(foot.start, 1 - weight));
      }
    }
    vrm.update(0);
    const a = Math.floor(frame), b = Math.ceil(frame);
    springs.forEach((node,j)=>{
      node.quaternion.slerpQuaternions(frames[a][j],frames[b][j],frame-a);
      if (weight < 1) node.quaternion.slerp(outgoing[joints.length+j].q, 1 - weight);
      node.updateMatrix();
    });
  }
  return { pose, sword, capture, head: bone("head") };
}
