import { say } from "../../../../../packages/project-api/words";
import * as T from "three";
import { darkSurroundings } from "../../../../../packages/project-api/environment";
import { stages, type Id, type SetPiece } from "../../effects/hiyuki-student10/stages.mjs";
import { combatAudio } from "../../../runtime/audio/combatAudioEngine";
import { sceneLens } from "../../../../../packages/core/sceneLens";
import type { Clip } from "../../../../../packages/project-api/scene";
import { motion } from "./motion";
import { petals } from "../../effects/hiyuki-combat/petals.mjs";
import { battleVoice } from "../hiyuki-combat/voice";
import { bindFlashes, reducedFlash } from "../hiyuki-katana/flash";

const catalog: Record<Id, { label: string; audio: URL; beats: [number, string][] }> = {
  "loi-giang": {
    label: say("Lôi Giáng (Falling Thunder)", "Lôi Giáng"), audio: new URL("./loi-giang.ogg", import.meta.url),
    beats: [[0, say("Charge", "Tụ điện")], [91, say("Cut", "Chém")], [154, say("Sweep", "Quét")], [191, say("Leap", "Bật cao")], [231, say("Downward cut", "Bổ")], [284, say("Sheathe", "Thu kiếm")]],
  },
  "anh-liet": {
    label: say("Ảnh Liệt (Shadow Rend)", "Ảnh Liệt"), audio: new URL("./anh-liet.ogg", import.meta.url),
    beats: [[0, say("Guard", "Thủ")], [76, say("Load", "Nạp")], [135, say("Launch", "Phóng")], [195, say("Chain of cuts", "Liên trảm")], [248, say("Upward cut", "Hất")], [288, say("Downward cut", "Bổ")], [353, say("Step back", "Lùi")]],
  },
  "hoa-luan": {
    label: say("Hỏa Luân (Fire Wheel)", "Hỏa Luân"), audio: new URL("./hoa-luan.ogg", import.meta.url),
    beats: [[0, say("Leap back", "Bật lùi")], [32, say("Spin", "Xoay")], [68, say("Planted", "Chạm đất")], [114, say("Raise the sword", "Nhấc kiếm")], [165, say("Guard", "Thủ")]],
  },
};

function soundtrack() {
  const element = new Audio();
  element.preservesPitch = true;
  let level: ((sound: string) => void) | undefined, failed = false;
  const pause = () => element.pause();
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  return {
    duck(on: boolean) { element.volume = on ? .74 : 1; },
    pause,
    /** `sound`: the track's key in the sound registry, for the project's level. */
    select(url: URL, sound: string) {
      pause();
      combatAudio.unlock();
      (level ??= combatAudio.attachStudioAudio(element))(sound);
      if (element.src !== url.href) element.src = url.href;
      failed = false;
    },
    sync(t: number, rate: number) {
      if (!rate || failed || document.hidden || combatAudio.isMuted) return pause();
      if (element.playbackRate !== rate) element.playbackRate = rate;
      if (element.paused || (!element.seeking && Math.abs(element.currentTime - t) > .045)) element.currentTime = t;
      if (element.paused) void element.play().catch(error => {
        if (error.name !== "AbortError") {
          failed = true;
          console.warn("HIYUKI R1 audio", error);
        }
      });
    },
  };
}

/** The R1 controls. The project's Studio integration builds them (studio/hiyuki/hiyuki-r1.ts); a test can pass plain values. */
export type R1Controls = {
  tools: NonNullable<Clip["tools"]>;
  view: { value: string };
  fx: { checked: boolean };
  mix: { value: string };
  /** Offer the second mix: only Hỏa Luân has one. */
  showMix(on: boolean): void;
  /** Called after the person changes a control. */
  onChange(listener: (control: "view" | "fx" | "mix") => void): void;
};

export async function r1Skills(scene: T.Scene, model: T.Object3D, body: T.Group, at: T.Vector3, ui: R1Controls) {
  const data = await motion();
  const sound = soundtrack();
  const voice = battleVoice(model);
  const lines = {
    "loi-giang": ["thunder", 192],
    "anh-liet": ["shadow", 101],
    "hoa-luan": ["fire", 37],
  } as const;
  const { view, fx, mix, tools } = ui;
  const footL = model.getObjectByName("footL")!, footR = model.getObjectByName("footR")!;
  const hips = model.getObjectByName("hips")!;
  const camera = new T.PerspectiveCamera();
  const target = new T.Vector3(), focus = new T.Vector3(), delta = new T.Vector3();
  const origin = new T.Vector3(), hip = new T.Vector3();
  const holder = body.parent!;
  const entries = data.map(({ id, clip, trace, hits }) => {
    const { label, beats } = catalog[id];
    const info: Clip = {
      name: clip.name, group: say("Tuyết Mai · Sword · R1", "Tuyết Mai · Kiếm · R1"), label, fps: 60, dur: clip.duration, tools,
      hits: hits.map(f => f / 60), phases: beats.map(([f, text]) => [f / 60, text]),
    };
    const root = new T.Group();
    root.name = clip.name + "_fx";
    let stage: SetPiece | undefined;
    function mount() {
      if (!stage) {
        stage = stages[id].stage(root, trace);
        bindFlashes(root);
        root.add(darkSurroundings(new T.Mesh(new T.SphereGeometry(46, 32, 16),
          new T.MeshBasicMaterial({ side: T.BackSide, color: 0x0c111e, fog: false }))));
      }
      body.add(root);
      return stage;
    }
    const finish = id === "anh-liet" ? 240 : id === "loi-giang" ? 231 : 68;
    const release = petals(root);
    const tangent = trace[finish + 1].tip.clone().sub(trace[finish - 1].tip);
    return { id, clip, trace, info, root, mount, finish, release, tangent };
  });
  const moves = new Map(entries.map(entry => [entry.info.name, entry]));
  let active: typeof entries[number] | undefined;
  let set: SetPiece | undefined;
  let time = 0, last = -1, still = true;
  let reduced = reducedFlash();
  let angle = 0, tilt = 0, distance32 = 0;
  function stop() {
    if (!active) return;
    voice.stop();
    sound.duck(false);
    sound.pause();
    if (set?.lens && sceneLens.get(scene) === set.lens) sceneLens.delete(scene);
    active.root.removeFromParent();
    body.position.setScalar(0);
    at.copy(holder.position);
    active = set = undefined;
    last = -1;
  }
  function selectSound() {
    if (!active) return;
    const a = active.id === "hoa-luan" && mix.value === "A";
    sound.select(a ? new URL("./hoa-luan-a.ogg", import.meta.url) : catalog[active.id].audio, a ? "hiyuki-r1-hoa-luan-a" : "hiyuki-r1-" + active.id);
  }
  function play(name: string) {
    active = moves.get(name);
    if (!active) return;
    voice.prepare(lines[active.id][0]);
    set = active.mount();
    ui.showMix(active.id === "hoa-luan");
    selectSound();
  }
  function refresh() {
    if (!active || !set) return;
    // Rebase the whole set with the hips, so a planted effect never slides relative to the feet.
    body.position.setScalar(0);
    holder.getWorldPosition(origin);
    hips.getWorldPosition(hip).sub(origin);
    if (still) body.position.set(-hip.x, 0, -hip.z);
    at.copy(origin).add(body.position);
    at.x += hip.x;
    at.z += hip.z;
    const { id, trace } = active;
    const frame = Math.min(trace.length - 1, time * 60);
    const f = Math.round(frame);
    const [x,y,z,aim,center] = stages[id].shot(frame, view.value);
    target.set(0,aim,center);
    focus.copy(target).add(origin).add(body.position);
    camera.position.set(x,y,z);
    camera.lookAt(target);
    delta.subVectors(camera.position, target);
    distance32 = delta.length();
    tilt = Math.asin(delta.y / distance32) - .06;
    angle = Math.atan2(delta.x, delta.z);
    if (last !== f) {
      const u = set.uniforms;
      footL.getWorldPosition((u.footL ?? u.feetA)!.value).sub(origin).sub(body.position);
      footR.getWorldPosition((u.footR ?? u.feetB)!.value).sub(origin).sub(body.position);
      (u.center ?? u.hip)?.value.copy(hip);
      set.draw(f, fx.checked, camera, view.value);
      active.release(trace[active.finish].tip, active.tangent, fx.checked ? f-active.finish : -1, 2.3);
      if (set.lens) {
        set.lens.uniforms.frame.value = f;
        if (fx.checked && !reduced) sceneLens.set(scene, set.lens);
        else sceneLens.delete(scene);
      }
      last = f;
    }
  }
  ui.onChange(control => {
    if (control === "mix") return selectSound();
    last = -1;
    refresh();
  });
  return {
    moves, play, stop, refresh,
    get active() { return !!active; },
    inPlace(on: boolean) { still = on; refresh(); },
    update(t: number, rate: number, seek = false) {
      if (!active) return;
      if (reduced !== reducedFlash()) {
        reduced = reducedFlash();
        last = -1;
      }
      const [line, cue] = lines[active.id];
      if (seek || t < time) {
        voice.stop();
        sound.duck(false);
      } else if (!rate) voice.pause();
      else {
        if (time*60 < cue && t*60 >= cue) voice.speak(line, (t-cue/60)/rate);
        sound.duck(voice.tick());
      }
      if (time !== t || last < 0) {
        time = t;
        refresh();
      }
      sound.sync(t, rate);
    },
    shot: () => ({ point: focus, angle, tilt, distance32 }),
  };
}
