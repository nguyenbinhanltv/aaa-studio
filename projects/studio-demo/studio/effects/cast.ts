import { say } from "../../../../packages/project-api/words";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { combatAudio, context } from "../../runtime/audio/sound";
import type { CastRoom } from "../../../../packages/project-api/effects";
import type { EffectSource } from "../../../../packages/project-api/effects";
import type { casts } from "./casts";
import * as eclipse from "../../content/effects/eclipse-three/effect.mjs";
import fragmentShader from "../../content/effects/eclipse-three/volume.glsl?raw";
import * as solar from "../../content/effects/eclipse-three/audio.mjs";
import * as twin from "../../content/effects/twin-casts/casts.mjs";
import * as stereo from "../../content/effects/twin-casts/sound.mjs";

// Follow Studio's continuous time. Restart only after a seek, speed change, loop or clock drift.
function soundtrack(index: number) {
  const ac = context(), gain = ac.createGain();
  combatAudio.connectSoundtrack(gain);
  gain.gain.value = index < 0 ? .56 : .6;
  const channels = index < 0 ? solar.synth() : stereo.synth(index);
  const buffer = ac.createBuffer(2, channels[0].length, index < 0 ? solar.rate : stereo.rate);
  channels.forEach((data, i) => buffer.getChannelData(i).set(data));
  let voice: AudioBufferSourceNode | undefined, start = 0;
  function stop() {
    voice?.stop();
    voice?.disconnect();
    voice = undefined;
  }
  document.addEventListener("visibilitychange", stop);
  return {
    sync(t: number, speed: number) {
      if (!speed || document.hidden || t >= buffer.duration) return stop();
      if (voice && speed === voice.playbackRate.value && Math.abs((ac.currentTime - start) * speed - t) < .065) return;
      stop();
      voice = ac.createBufferSource();
      voice.buffer = buffer;
      voice.playbackRate.value = speed;
      voice.connect(gain);
      start = ac.currentTime - t / speed;
      voice.start(0, t);
    },
    stop,
    dispose() {
      document.removeEventListener("visibilitychange", stop);
      stop();
      gain.disconnect();
    },
  };
}

export function castRoom({ id, title, duration }: typeof casts[number]): CastRoom {
  let source: EffectSource;
  let cleanup = () => {};
  let state: () => unknown = () => null;
  return {
    id, title, sources: () => [source], state: () => state(), unmount: () => cleanup(),
    async mount(_, ctx) {
      const { view } = ctx;
      const index = twin.tracks.findIndex(t => t.id === id);
      const sun = id === "eclipse-13";
      const fps = sun ? 60 : 24;
      const beats = sun ? eclipse.beats : twin.tracks[index].at;
      const names = sun ? [say("Eclipse", "Nhật thực"), say("Pillar of fire", "Trụ lửa"), say("Lightning", "Lôi quang"), say("Overload", "Quá tải"), say("Burst", "Bùng nổ"), say("Embers", "Tàn lửa")] 
        // The names of the tracks (content/effects/twin-casts/casts.mjs), for the page.
        : index ? [say("Ascent", "Bay lên"), say("Vortex", "Xoáy"), say("Leap", "Nhảy vọt"), say("Ignition", "Bùng cháy"), say("Starburst", "Nổ sao"), say("Afterglow", "Dư quang")]
        : [say("Ignition", "Bùng sáng"), say("Prism arc", "Cung lăng kính"), say("Twirl", "Xoay kiếm"), say("Dash", "Lướt"), say("Orbit cuts", "Chém vòng quanh"), say("Shatter", "Vỡ vụn")];
      const fx = sun ? eclipse.create(T, { fragmentShader }) : null;
      const pair = sun ? null : twin.create(view.gl);
      const camera = pair?.camera ?? new T.PerspectiveCamera(45, 16 / 9, .025, 260);
      const scene = pair?.scene ?? new T.Scene();
      if (fx) scene.add(fx.root);
      const audio = soundtrack(index);
      let frame = 0, free = false, audible = true;
      const orbit = new OrbitControls(camera, view.canvas);
      orbit.minDistance = sun ? 6.1 : 405;
      orbit.maxDistance = sun ? 45 : 3400;
      if (sun) orbit.maxPolarAngle = Math.PI * .492;
      orbit.enabled = !sun;
      const reset = () => {
        free = false;
        orbit.enabled = !sun;
        orbit.target.set(0, 0, 0);
        pair?.original();
        if (sun) eclipse.cameraShot(camera, frame);
        view.draw();
      };
      const unlock = () => {
        if (free) return;
        free = true;
        orbit.enabled = true;
        if (sun) {
          orbit.target.y = frame < 170 ? 7 : 3;
          camera.position.y = Math.max(camera.position.y, orbit.target.y + .5);
          orbit.update();
        }
      };
      view.canvas.addEventListener("pointerdown", unlock, true);
      view.canvas.addEventListener("wheel", unlock, {capture: true, passive: true});
      orbit.addEventListener("change", view.draw);
      state = () => ({ camera: free ? [...camera.position.toArray(), ...orbit.target.toArray()] : null, audible });
      const initial = ctx.initial as {camera?: number[]; audible?: boolean} | undefined;
      if (initial?.camera?.length === 6 && initial.camera.every(Number.isFinite)) {
        free = orbit.enabled = true;
        camera.position.fromArray(initial.camera);
        orbit.target.fromArray(initial.camera, 3);
        orbit.update();
      }
      audible = initial?.audible ?? true;
      ctx.toggle("room.cast.sfx", "SFX", audible, on => { audible = on; if (!on) audio.stop(); });
      ctx.command("room.cast.reset", say("First view", "Góc gốc"), reset);
      ctx.panel.append(Object.assign(document.createElement("div"), {className: "vx-note", textContent:
        say(`${duration} seconds · ${fps} fps · Drag to turn 360° · Scroll to zoom`, `${duration} giây · ${fps} fps · Kéo xoay 360° · Cuộn để thu phóng`)}));
      beats.forEach((f, i) => ctx.command("room.cast.beat", names[i], () => ctx.seek(f)));
      view.set({
        draw(gl) {
          const {x, y} = gl.getSize(new T.Vector2());
          const w = Math.min(x, y * 16 / 9), h = w * 9 / 16;
          gl.setViewport((x - w) / 2, (y - h) / 2, w, h);
          if (pair) pair.render(index, frame);
          else {
            if (!free) eclipse.cameraShot(camera, frame);
            fx!.seek(frame);
            gl.render(scene, camera);
          }
        },
      });
      source = {
        id: "lib:" + id, name: title, origin: "library", stage: "room", scrub: "pure",
        fps, frames: fps * duration, loop: true, root: scene, outcomes: ["hit"],
        markers: beats.map((frame, i) => ({frame, kind: i === (sun ? 4 : index ? 3 : 4) ? "impact" : names[i]})),
        layers: () => [], setLayer() {},
        async warm() { for (frame of beats) view.draw(); },
        seek(f) { frame = Math.floor(f); view.draw(); },
        transport(t, rate) { audio.sync(t, audible ? rate : 0); },
        dispose() { audio.dispose(); orbit.dispose(); fx?.dispose(); pair?.dispose(); },
      };
      cleanup = () => {
        view.canvas.removeEventListener("pointerdown", unlock, true);
        view.canvas.removeEventListener("wheel", unlock, true);
        source.dispose();
      };
    },
  };
}
