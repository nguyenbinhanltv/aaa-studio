// Rig QA: plays Rin through scripted input at fixed frame rates and measures
// what a slow-motion review would look for, frame by frame:
//   pops        a joint that jumps in one frame and not in its neighbours
//   freeze      joints that keep turning while time is stopped (hitstop)
//   blend       mixer weights that do not sum to one, or two clips left fighting
//   feet        how far a foot slides while it is on the ground
//   root        Rin's position jumping or snapping back
//   blade       distance between the blade tip the effects read and the bone
//   cloth       how deep the coat tails, hair and ribbons sink into her body
//   wrists      the largest wrist bend
//
//   npm run build && node tools/rig-qa.mjs [scenario,scenario] [fps,fps]
// The game is stepped through its ?qa hook, so a run is deterministic and does
// not depend on how fast this machine draws.
import { chromium } from "playwright-core";
import { preview } from "vite";

const only =
    process.argv[2] && process.argv[2] !== "all"
      ? process.argv[2].split(",")
      : null,
  rates = (process.argv[3] || "60,120,240").split(",").map(Number),
  verbose = process.argv.includes("--verbose");

const key = (t, code, down = true) => ({ t, type: down ? "down" : "up", code });
const tap = (t, code, hold = 0.05) => [
  key(t, code),
  key(t + hold, code, false),
];
const click = (t, hold = 0.04) => [
  { t, type: "mouse", down: true },
  { t: t + hold, type: "mouse", down: false },
];
const show = (t, kind) => ({ t, type: "preview", kind });
const mash = (from, to, hz) =>
  Array.from({ length: Math.floor((to - from) * hz) }, (_, i) =>
    click(from + i / hz, 0.03),
  ).flat();

const scenarios = {
  // Idle, run, a dead reversal, run on, stop.
  loco: {
    total: 5,
    script: [
      key(0.5, "KeyW"),
      key(2, "KeyW", false),
      key(2, "KeyS"),
      key(3.4, "KeyS", false),
    ],
  },
  // Dodge into a sprint, weave, brake from full speed.
  sprint: {
    total: 5.5,
    script: [
      key(0.3, "KeyW"),
      key(0.9, "ShiftLeft"),
      key(2.2, "KeyD"),
      key(2.9, "KeyD", false),
      key(2.9, "KeyA"),
      key(3.6, "KeyA", false),
      key(4.2, "ShiftLeft", false),
      key(4.2, "KeyW", false),
    ],
  },
  // Stop and go faster than any clip can finish, then reverse mid-stop.
  stutter: {
    total: 6,
    script: [
      ...[0.3, 0.52, 0.7, 0.86, 1.0, 1.2, 1.5].flatMap((t, i) =>
        tap(t, i % 2 ? "KeyS" : "KeyW", 0.11),
      ),
      key(2.2, "KeyW"),
      key(3.0, "KeyW", false),
      key(3.08, "KeyS"),
      key(3.5, "KeyS", false),
      key(3.56, "KeyW"),
      key(3.62, "KeyW", false),
      key(3.7, "KeyA"),
      key(4.4, "KeyA", false),
      key(4.4, "KeyD"),
      key(5.0, "KeyD", false),
    ],
  },
  // The whole combo chain off a mashed button, hitstop included.
  mash: { total: 7, script: mash(0.3, 5.2, 12) },
  // Cancels: attack into dodge, skill into dodge, dodge into counter.
  cancel: {
    total: 9,
    script: [
      ...click(0.3),
      ...tap(0.44, "ShiftLeft"),
      ...click(1.3),
      ...click(1.75),
      ...tap(1.86, "ShiftLeft"),
      ...click(1.95),
      ...tap(3.0, "KeyE"),
      ...tap(3.16, "ShiftLeft"),
      key(4.0, "KeyA"),
      ...click(4.1),
      ...tap(4.22, "ShiftLeft"),
      ...click(4.3),
      key(4.8, "KeyA", false),
      ...mash(5.4, 6.4, 14),
      ...tap(5.9, "ShiftLeft"),
      ...tap(6.5, "ShiftLeft"),
      key(6.55, "KeyW"),
      key(7.4, "KeyW", false),
    ],
  },
  // Every skill from the inspector, one after another.
  skills: {
    total: 15.5,
    script: [
      show(0.3, "resonance"),
      show(1.7, "echo"),
      show(2.9, "forte"),
      show(5.2, "parry"),
      show(6.2, "counter"),
      show(7.4, "combo2"),
      show(8.6, "combo4"),
      show(10.4, "liberation"),
    ],
  },
  // A stalled tab: one very long frame mid-run and one mid-combo.
  stall: {
    total: 5,
    script: [key(0.3, "KeyW"), key(1.6, "KeyW", false), ...mash(2.2, 3.6, 12)],
    hitches: [1.0, 2.9],
  },
};

// Runs inside the page.
async function play({ script, total, fps, hitches = [] }) {
  const qa = window.__qa,
    { hero, scene } = qa;
  const V = hero.position.constructor,
    Q = hero.quaternion.constructor;
  const canvas = document.querySelector("canvas");
  canvas.setPointerCapture = () => {};
  const sides = ["Left", "Right"];
  const names = [
    "Hips",
    "Spine",
    "Spine1",
    "Spine2",
    "Neck",
    "Head",
    ...sides.flatMap((s) =>
      [
        "Shoulder",
        "Arm",
        "ForeArm",
        "Hand",
        "HandMiddle1",
        "UpLeg",
        "Leg",
        "Foot",
        "ToeBase",
      ].map((n) => s + n),
    ),
    "blade_tip",
    "blade_hilt",
  ];
  const bones = names.map((n) => hero.getObjectByName(n));
  const at = (n) => names.indexOf(n);
  const ribbons = scene.children.filter(
    (o) => o.isMesh && o.geometry?.attributes.position?.count === 39,
  );
  const kinds = ["coat", "hair", "ribbon", "coat", "hair", "ribbon"];
  if (ribbons.length !== 6)
    throw new Error("expected 6 spring ribbons, found " + ribbons.length);

  const codes = {
    KeyW: "w",
    KeyA: "a",
    KeyS: "s",
    KeyD: "d",
    KeyE: "e",
    KeyQ: "q",
    KeyF: "f",
    KeyR: "r",
  };
  function act(a) {
    if (a.type === "preview") qa.preview(a.kind);
    else if (a.type === "mouse")
      canvas.dispatchEvent(
        new PointerEvent(a.down ? "pointerdown" : "pointerup", {
          button: 0,
          pointerId: 1,
          bubbles: true,
        }),
      );
    else
      window.dispatchEvent(
        new KeyboardEvent(a.type === "down" ? "keydown" : "keyup", {
          code: a.code,
          key: a.code.startsWith("Shift") ? "Shift" : codes[a.code],
          bubbles: true,
        }),
      );
  }

  const frames = [],
    rootQ = new Q(),
    q = new Q(),
    v = new V();
  const queue = [...script].sort((a, b) => a.t - b.t),
    dt = 1 / fps;
  const pending = [...hitches];
  for (let t = 0, n = 0; t < total; t = ++n * dt) {
    while (queue.length && queue[0].t <= t) act(queue.shift());
    // A hitch: the browser hands over one frame several seconds long.
    const hitch =
      pending.length && pending[0] <= t ? (pending.shift(), true) : false;
    qa.tick(hitch ? 4 : dt);
    hero.updateMatrixWorld(true);
    const f = qa.frame();
    hero.getWorldQuaternion(rootQ).invert();
    const rot = new Float32Array(bones.length * 4),
      pos = new Float32Array(bones.length * 3);
    bones.forEach((b, i) => {
      b.getWorldQuaternion(q).premultiply(rootQ);
      rot.set([q.x, q.y, q.z, q.w], i * 4);
      b.getWorldPosition(v);
      pos.set([v.x, v.y, v.z], i * 3);
    });
    const cloth = ribbons.map((r) =>
      Float32Array.from(r.geometry.attributes.position.array),
    );
    frames.push({
      t,
      hitch,
      state: f.state,
      p: f.p,
      serial: f.serial,
      dt: f.dt,
      stop: f.stop,
      speed: f.speed,
      tip: [f.tip.x, f.tip.y, f.tip.z],
      root: [hero.position.x, hero.position.y, hero.position.z],
      yaw: hero.rotation.y,
      rot,
      pos,
      own: window.__bones
        ? Object.fromEntries(
            window.__bones.map((n) => [
              n,
              hero
                .getObjectByName(n)
                .quaternion.toArray()
                .map((x) => x.toFixed(5))
                .join(" "),
            ]),
          )
        : null,
      cloth,
      blend: qa.blend(),
    });
  }

  // ---- Analysis -----------------------------------------------------------
  const deg = 180 / Math.PI;
  // Angle between two rotations, from the sine of the half angle: the cosine
  // loses all its precision near zero, which is where a frozen pose lives.
  const turn = (a, b, i) => {
    const [ax, ay, az, aw, bx, by, bz, bw] = [
      a[i],
      a[i + 1],
      a[i + 2],
      a[i + 3],
      b[i],
      b[i + 1],
      b[i + 2],
      b[i + 3],
    ];
    const x = aw * bx - bw * ax - (ay * bz - az * by),
      y = aw * by - bw * ay - (az * bx - ax * bz),
      z = aw * bz - bw * az - (ax * by - ay * bx),
      w = aw * bw + ax * bx + ay * by + az * bz;
    return 2 * Math.atan2(Math.hypot(x, y, z), Math.abs(w)) * deg;
  };
  const P = (f, n) => f.pos.subarray(at(n) * 3, at(n) * 3 + 3);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const top = (list, n, by) => list.sort((a, b) => b[by] - a[by]).slice(0, n);
  const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
  // Seconds since the state or the move last changed, and what it changed from.
  let since = 0,
    was = "";
  frames.forEach((f, i) => {
    const g = frames[i - 1];
    if (g && (g.state !== f.state || g.serial !== f.serial)) {
      since = 0;
      was = g.state;
    } else since += f.dt;
    f.since = since;
    f.was = was;
  });

  // Pops: a single frame whose turn stands out from the frames either side.
  const pops = [];
  for (let i = 2; i < frames.length - 1; i++) {
    const [a, b, c, d] = [
      frames[i - 2],
      frames[i - 1],
      frames[i],
      frames[i + 1],
    ];
    if (!(b.dt > 0 && c.dt > 0 && d.dt > 0) || c.hitch || b.hitch || d.hitch)
      continue;
    for (let k = 0; k < names.length - 2; k++) {
      const now = turn(b.rot, c.rot, k * 4) / c.dt,
        before = turn(a.rot, b.rot, k * 4) / b.dt,
        after = turn(c.rot, d.rot, k * 4) / d.dt,
        spike = (now - Math.max(before, after)) * c.dt;
      if (spike > 4)
        pops.push({
          t: round(c.t, 3),
          bone: names[k],
          state: c.state,
          from: c.was,
          since: round(c.since, 3),
          p: round(c.p, 3),
          step: round(now * c.dt),
          spike: round(spike),
        });
    }
  }

  // The same for where her hips, hands and feet are, in her own frame.
  const local = (f, n) => {
    const p = P(f, n),
      c = Math.cos(f.yaw),
      s = Math.sin(f.yaw),
      x = p[0] - f.root[0],
      z = p[2] - f.root[2];
    return [x * c - z * s, p[1] - f.root[1], x * s + z * c];
  };
  for (let i = 2; i < frames.length - 1; i++) {
    const [a, b, c, d] = [
      frames[i - 2],
      frames[i - 1],
      frames[i],
      frames[i + 1],
    ];
    if (!(b.dt > 0 && c.dt > 0 && d.dt > 0) || c.hitch || b.hitch || d.hitch)
      continue;
    for (const n of [
      "Hips",
      "LeftFoot",
      "RightFoot",
      "LeftHand",
      "RightHand",
    ]) {
      const now = dist(local(b, n), local(c, n)) / c.dt,
        own =
          (now -
            Math.max(
              dist(local(a, n), local(b, n)) / b.dt,
              dist(local(c, n), local(d, n)) / d.dt,
            )) *
          c.dt,
        // A planted foot is still in the world while she turns over it, and
        // rides along with her in a dash: a pop shows up either way.
        world =
          (dist(P(b, n), P(c, n)) / c.dt -
            Math.max(
              dist(P(a, n), P(b, n)) / b.dt,
              dist(P(c, n), P(d, n)) / d.dt,
            )) *
          c.dt,
        spike = n.endsWith("Foot") ? Math.min(own, world) : own;
      if (spike > 0.04)
        pops.push({
          t: round(c.t, 3),
          bone: n + " (cm)",
          state: c.state,
          from: c.was,
          since: round(c.since, 3),
          p: round(c.p, 3),
          step: round(now * c.dt * 100),
          spike: round(spike * 100),
        });
    }
  }

  // Freeze: with the clock stopped nothing on her should turn.
  const freeze = [];
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].dt !== 0 || frames[i - 1].dt === 0) continue;
    let j = i,
      worst = 0,
      bone = "";
    for (; j < frames.length && frames[j].dt === 0; j++)
      for (let k = 0; k < names.length - 2; k++) {
        const d = turn(frames[i - 1].rot, frames[j].rot, k * 4);
        if (d > worst) [worst, bone] = [d, names[k]];
      }
    freeze.push({
      t: round(frames[i].t, 3),
      frames: j - i,
      state: frames[i].state,
      bone,
      drift: round(worst, 2),
    });
  }

  // Blend: weights, and clips held at a part weight.
  let sumError = 0,
    most = 0,
    fight = 0,
    longest = 0;
  for (const f of frames) {
    const w = f.blend.map((l) => l[1]);
    sumError = Math.max(sumError, Math.abs(w.reduce((a, b) => a + b, 0) - 1));
    most = Math.max(most, w.length);
    fight =
      w.filter((x) => x > 0.15 && x < 0.85).length >= 2 ? fight + f.dt : 0;
    longest = Math.max(longest, fight);
  }

  // Feet: slide of the part of the foot that is on the ground.
  const feet = {},
    floor = { Left: [0.056, 0.129], Right: [0.063, 0.136] };
  for (let i = 1; i < frames.length; i++) {
    const [a, b] = [frames[i - 1], frames[i]];
    if (!(b.dt > 0) || a.hitch || b.hitch) continue;
    const gait =
      b.state === "Run_Loop"
        ? b.speed > 6.5
          ? "Sprint"
          : b.speed > 4.9
            ? "Run>Sprint"
            : "Run_Loop"
        : b.state;
    if (!/^(Run|Sprint|Turn)/.test(gait) || a.state !== b.state) continue;
    const e = (feet[gait] ??= {
      time: 0,
      slid: 0,
      ground: 0,
      worst: 0,
      contact: 0,
    });
    e.time += b.dt;
    for (const s of sides) {
      const contact = (f) => {
        const toe = P(f, s + "ToeBase"),
          heel = P(f, s + "Foot");
        // Within 12 mm of where the ball of the foot, or the heel, rests on the floor.
        return toe[1] - f.root[1] < floor[s][0] + 0.012
          ? toe
          : heel[1] - f.root[1] < floor[s][1] + 0.012
            ? heel
            : null;
      };
      const [x, y] = [contact(a), contact(b)];
      if (
        !x ||
        !y ||
        (x === P(a, s + "ToeBase")) !== (y === P(b, s + "ToeBase"))
      )
        continue;
      const slide = flat(x, y);
      e.contact += b.dt;
      e.slid += slide;
      e.ground += flat(a.root, b.root);
      e.worst = Math.max(e.worst, slide / b.dt);
    }
  }
  for (const k in feet) {
    const e = feet[k];
    feet[k] = {
      seconds: round(e.time, 2),
      "contact s": round(e.contact, 2),
      "slide m/s": round(e.slid / Math.max(1e-6, e.contact), 2),
      "of ground speed %": round((100 * e.slid) / Math.max(1e-6, e.ground)),
      "worst m/s": round(e.worst, 2),
    };
  }

  // Root: a step that stands out from its neighbours, or goes backwards as a move ends.
  const root = [];
  for (let i = 2; i < frames.length - 1; i++) {
    const [a, b, c, d] = [
      frames[i - 2],
      frames[i - 1],
      frames[i],
      frames[i + 1],
    ];
    if (!(b.dt > 0 && c.dt > 0 && d.dt > 0) || c.hitch || b.hitch || d.hitch)
      continue;
    const now = dist(b.root, c.root) / c.dt,
      spike =
        (now -
          Math.max(dist(a.root, b.root) / b.dt, dist(c.root, d.root) / d.dt)) *
        c.dt;
    if (spike > 0.06)
      root.push({
        t: round(c.t, 3),
        state: c.state,
        from: c.was,
        since: round(c.since, 3),
        jump: round(spike, 3),
      });
  }

  // Blade: the tip the effects read this frame against the bone itself.
  let tipError = 0;
  for (const f of frames)
    tipError = Math.max(tipError, dist(f.tip, P(f, "blade_tip")));

  // Cloth: depth of each ribbon vertex inside her limbs, torso and head.
  const parts = [
    ["thigh", "LeftUpLeg", "LeftLeg", 0.076],
    ["thigh", "RightUpLeg", "RightLeg", 0.076],
    ["shin", "LeftLeg", "LeftFoot", 0.044],
    ["shin", "RightLeg", "RightFoot", 0.044],
    ["torso", "Hips", "Spine2", 0.098],
    ["chest", "Spine2", "Neck", 0.105],
    ["arm", "LeftArm", "LeftForeArm", 0.048],
    ["arm", "RightArm", "RightForeArm", 0.048],
    ["forearm", "LeftForeArm", "LeftHand", 0.043],
    ["forearm", "RightForeArm", "RightHand", 0.043],
    ["head", "Head", "Head", 0.1],
  ];
  const cloth = {},
    flutter = {};
  frames.forEach((f, n) => {
    const up = [
        P(f, "Head")[0] - P(f, "Neck")[0],
        P(f, "Head")[1] - P(f, "Neck")[1],
        P(f, "Head")[2] - P(f, "Neck")[2],
      ],
      ul = Math.hypot(...up) || 1;
    f.cloth.forEach((c, r) => {
      for (const [part, a, b, radius] of parts) {
        let A = P(f, a),
          B = P(f, b);
        if (part === "head")
          A = B = [
            A[0] + (up[0] / ul) * 0.085,
            A[1] + (up[1] / ul) * 0.085,
            A[2] + (up[2] / ul) * 0.085,
          ];
        const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
          L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        let deepest = 0;
        // Skip the three rows nearest the root: a ribbon starts on her body.
        for (let j = 9; j < 39; j++) {
          const x = [c[j * 3] - A[0], c[j * 3 + 1] - A[1], c[j * 3 + 2] - A[2]],
            s =
              L > 1e-9
                ? Math.min(
                    1,
                    Math.max(0, (x[0] * d[0] + x[1] * d[1] + x[2] * d[2]) / L),
                  )
                : 0;
          deepest = Math.max(
            deepest,
            radius -
              Math.hypot(x[0] - d[0] * s, x[1] - d[1] * s, x[2] - d[2] * s),
          );
        }
        const e = (cloth[kinds[r] + " in " + part] ??= {
          worst: 0,
          frames: 0,
          state: "",
          t: 0,
        });
        if (deepest > 0.01) e.frames++;
        if (deepest > e.worst)
          [e.worst, e.state, e.t] = [deepest, f.state, f.t];
      }
      // Flutter: the tip reversing direction at speed, frame after frame.
      if (
        n > 1 &&
        f.dt > 0 &&
        frames[n - 1].dt > 0 &&
        !f.hitch &&
        !frames[n - 1].hitch
      ) {
        const tipAt = (g) => g.cloth[r].subarray(37 * 3, 37 * 3 + 3),
          [x0, x1, x2] = [tipAt(frames[n - 2]), tipAt(frames[n - 1]), tipAt(f)],
          v0 = [0, 1, 2].map((k) => (x1[k] - x0[k]) / frames[n - 1].dt),
          v1 = [0, 1, 2].map((k) => (x2[k] - x1[k]) / f.dt),
          s0 = Math.hypot(...v0),
          s1 = Math.hypot(...v1);
        const e = (flutter[kinds[r]] ??= { flips: 0, seconds: 0, fastest: 0 });
        e.seconds += f.dt / 2;
        e.fastest = Math.max(e.fastest, s1);
        if (
          s0 > 0.8 &&
          s1 > 0.8 &&
          (v0[0] * v1[0] + v0[1] * v1[1] + v0[2] * v1[2]) / (s0 * s1) < -0.5
        )
          e.flips++;
      }
    });
  });
  for (const k in cloth) {
    const e = cloth[k];
    if (e.worst < 0.005) delete cloth[k];
    else
      cloth[k] = {
        "deepest cm": round(e.worst * 100),
        "frames >1cm %": round((100 * e.frames) / (2 * frames.length)),
        during: e.state,
        t: round(e.t, 2),
      };
  }
  for (const k in flutter)
    flutter[k] = {
      "reversals /s": round(flutter[k].flips / flutter[k].seconds, 2),
      "fastest m/s": round(flutter[k].fastest),
    };

  // Wrists: bend between the forearm and the hand.
  const wrists = {};
  for (const f of frames)
    for (const s of sides) {
      const a = P(f, s + "ForeArm"),
        b = P(f, s + "Hand"),
        c = P(f, s + "HandMiddle1");
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        w = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
      const bend =
        Math.acos(
          Math.min(
            1,
            (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) /
              (Math.hypot(...u) * Math.hypot(...w)),
          ),
        ) * deg;
      const e = (wrists[s] ??= { bend: 0, state: "" });
      if (bend > e.bend) [e.bend, e.state] = [round(bend), f.state];
    }

  // --trace: both feet, frame by frame, over a stretch of the run.
  const trace = [];
  if (window.__trace)
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = [frames[i - 1], frames[i]];
      if (b.t < window.__trace[0] || b.t > window.__trace[1]) continue;
      const row = {
        t: round(b.t, 3),
        state: b.state,
        p: round(b.p, 4),
        "dt ms": round(b.dt * 1000, 2),
        blend: b.blend
          .map((l) => l[0].slice(0, 7) + ":" + round(l[1], 2))
          .join(" "),
      };
      for (const n of window.__bones || [])
        row[n + " deg"] = round(turn(a.rot, b.rot, at(n) * 4), 2);
      if (window.__local)
        for (const n of window.__bones || []) row[n + " local"] = b.own[n];
      if (!window.__bones)
        for (const s of window.__bones ? [] : sides) {
          const toe = P(b, s + "ToeBase"),
            heel = P(b, s + "Foot");
          row[s[0] + " toe y"] = round(toe[1] - b.root[1], 3);
          row[s[0] + " heel y"] = round(heel[1] - b.root[1], 3);
          row[s[0] + " toe m/s"] = round(
            flat(P(a, s + "ToeBase"), toe) / b.dt,
            2,
          );
          row[s[0] + " heel m/s"] = round(
            flat(P(a, s + "Foot"), heel) / b.dt,
            2,
          );
        }
      trace.push(row);
    }
  const states = [];
  for (const f of frames)
    if (states[states.length - 1] !== f.state) states.push(f.state);
  return {
    frames: frames.length,
    trace,
    states: states.join(" > "),
    pops: top(pops, 14, "spike"),
    popCount: pops.length,
    freeze: top(freeze, 4, "drift"),
    freezes: freeze.length,
    blend: {
      "weight sum error": round(sumError, 4),
      "most clips at once": most,
      "longest part-weight hold s": round(longest, 3),
    },
    feet,
    root: top(root, 6, "jump"),
    blade: { "tip error cm": round(tipError * 100, 2) },
    cloth,
    flutter,
    wrists,
  };
}

const server = await preview({ preview: { host: "127.0.0.1", port: 4187 } });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
let errors = 0;
try {
  for (const [name, scenario] of Object.entries(scenarios)) {
    if (only && !only.includes(name)) continue;
    for (const fps of rates) {
      // A fresh page each time, so every run starts from the same fight.
      const page = await browser.newPage({
        viewport: { width: 960, height: 540 },
      });
      page.on(
        "pageerror",
        (e) => (errors++, console.log("pageerror", e.message)),
      );
      page.on(
        "console",
        (m) => m.type() === "error" && (errors++, console.log(m.text())),
      );
      await page.goto(
        server.resolvedUrls.local[0] +
          "?story=0&qa" +
          (process.env.QA_QUERY || ""),
      );
      await page.waitForSelector("canvas[data-ready]");
      const trace = process.argv.find((a) => a.startsWith("--trace="));
      if (trace)
        await page.evaluate(
          (w) => (window.__trace = w),
          trace.slice(8).split("-").map(Number),
        );
      const watch = process.argv.find((a) => a.startsWith("--bones="));
      if (watch)
        await page.evaluate(
          (w) => (window.__bones = w),
          watch.slice(8).split(","),
        );
      if (process.argv.includes("--local"))
        await page.evaluate(() => (window.__local = true));
      const r = await page.evaluate(play, { ...scenario, fps });
      if (r.trace.length) console.table(r.trace);
      await page.close();
      console.log(`\n=== ${name} @ ${fps} fps  (${r.frames} frames)`);
      if (verbose) console.log("  " + r.states);
      console.log(
        `  pops ${r.popCount}` +
          `   freeze drift ${r.freeze[0]?.drift ?? 0}° (${r.freezes} freezes${r.freeze[0] ? ", worst on " + r.freeze[0].bone + " in " + r.freeze[0].state : ""})` +
          `   blend ${JSON.stringify(r.blend)}`,
      );
      if (verbose && r.freeze.length) console.table(r.freeze);
      if (r.pops.length) console.table(r.pops);
      if (Object.keys(r.feet).length) console.table(r.feet);
      if (r.root.length) console.table(r.root);
      console.log(`  blade tip error ${r.blade["tip error cm"]} cm`);
      if (Object.keys(r.cloth).length) console.table(r.cloth);
      console.table(r.flutter);
      console.log("  wrists " + JSON.stringify(r.wrists));
    }
  }
} finally {
  await browser.close();
  await server.close?.();
  server.httpServer?.close();
}
console.log("\nbrowser errors " + errors);
process.exit(0);
