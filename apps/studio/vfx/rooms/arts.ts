// The library's Lục thức room (docs/roadmap.md loop V7): the skill's arts-lab.mjs rebuilt as a room description.
// Each of the 14 spells of the six families is a source of its own, lib:arts:<id>, with outcomes hit, miss and cancel
// and its own cancel moment (72 % of the contact, as the lab's button). The stage, the lens pass and the camera rule
// are arts-lab.mjs's own, line for line; the spell factories are the ones moved byte for byte into packages/vfx/library/.
// The library's pages: .agents/skills/aaa-combat-vfx/references/arts.md.
import { t } from "../../lang";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { textures } from "../../../../packages/vfx/library/textures.mjs";
import { cast, packs, type Cast } from "../../../../packages/vfx/library/arts.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import type { LabHost } from "../labhost";
import type { EffectSource } from "../source";
import { libName } from "./names";

const FPS = 60;
const GLOW = "glow";
/** The stage's floor under the spells: the lab drew none, and its spells reach down to about here (m). */
const GROUND = -1.6;
type Mode = "hit" | "miss" | "cancel";
/** A note's state: where the camera was left, if it was moved from the home view. */
export interface ArtsState {
  camera: number[] | null;
}

export function artsRoom(): LabHost {
  let sources: EffectSource[] = [];
  let unmount = () => {};
  let state = (): ArtsState => ({ camera: null });
  return {
    id: "arts",
    title: t("Six Arts"),
    async mount(_el, ctx) {
      const view = ctx.view,
        camera = view.camera;
      camera.fov = 40;
      camera.near = 0.05;
      camera.far = 100;
      const controls = new OrbitControls(camera, view.canvas);
      const tex = textures();
      const scene = new T.Scene();
      // The shared stage, where the lab had its night sky and points (Studio v3 N2).
      const stage = ctx.stage.dress(scene, { ground: GROUND, lab: "arts" });
      const bloom = { strength: 0.57, radius: 0.26, threshold: 0.68, on: true };
      const lens = new ShaderPass({
        uniforms: {
          tDiffuse: { value: null },
          center: { value: new T.Vector2() },
          aspect: { value: 1 },
          power: { value: 0 },
          cinema: { value: 0 },
          slit: { value: 0 },
        },
        vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 center;uniform float aspect,power,cinema,slit;varying vec2 v;
 void main(){
 vec2 q=(v-center)*vec2(aspect,1.);
 vec2 axis=vec2(.89,-.455);
 float r=mix(length(q),length(vec2(dot(q,axis)*2.4,dot(q,vec2(-axis.y,axis.x)))),slit);
 float falloff=exp(-abs(r-.18)*19.)*smoothstep(.05,.17,r);
 vec2 bent=(q*.21+vec2(-q.y,q.x)*.14)*power*falloff/vec2(aspect,1.);
 vec3 c=texture2D(tDiffuse,clamp(v-bent,.001,.999)).rgb;
 float shade=smoothstep(0.,.025,min(v.y,1.-v.y)-cinema*.043);
 gl_FragColor=vec4(c*mix(1.,shade,cinema),1.);
 }`,
      });
      const projected = new T.Vector3();
      // A spell is built the first time it is shown and kept until the room closes, so going back to it links nothing.
      const made = new Map<string, Cast>();
      let shown: Cast | null = null;
      let now: { id: string; color: number; t: number; mode: Mode; cancelAt: number; glow: boolean } | null = null;
      // arts-lab.mjs draw(), with the page's controls as plain values.
      function pose() {
        if (!now) return;
        const id = now.id;
        let instance = made.get(id);
        if (!instance) made.set(id, (instance = cast(id, tex)));
        if (shown !== instance) {
          shown?.group.removeFromParent();
          scene.add(instance.group);
          shown = instance;
        }
        const push = instance.seek(now.t, { confirmed: now.mode === "hit", cancelAt: now.mode === "cancel" ? now.cancelAt : Infinity });
        camera.fov = 40 - push * 5;
        camera.updateProjectionMatrix();
        stage.tint(now.color, 0.036 * push);
        camera.updateMatrixWorld();
        projected.set(0, 0.38, -1.1).project(camera);
        lens.uniforms.center.value.set(0.5 + 0.5 * projected.x, 0.5 + 0.5 * projected.y);
        lens.uniforms.aspect.value = camera.aspect;
        lens.uniforms.cinema.value = push;
        lens.uniforms.slit.value = id === "rift" ? 1 : 0;
        lens.uniforms.power.value = instance.group.visible && (id === "void" || id === "rift") ? instance.group.children[0].scale.x : 0;
        lens.enabled = push > 0 || lens.uniforms.power.value > 0;
        bloom.on = now.glow;
      }
      // The lab's home view; the room keeps a view the user orbited to until "Góc gốc".
      let orbited = false,
        homing = false;
      function home() {
        homing = true;
        orbited = false;
        camera.position.set(0, 1.48, 11.3 / Math.min(1, camera.aspect));
        controls.target.set(0, 0, 0);
        controls.update();
        homing = false;
      }
      const onOrbit = () => {
        if (homing) return;
        orbited = true;
        pose();
        view.draw();
      };
      controls.addEventListener("change", onOrbit);
      view.set({
        scene,
        pass: lens,
        bloom,
        resize() {
          if (!orbited) home();
          pose();
        },
      });
      const saved = (ctx.initial as Partial<ArtsState> | undefined)?.camera;
      if (Array.isArray(saved) && saved.length === 6 && saved.every(Number.isFinite)) {
        homing = true;
        camera.position.fromArray(saved);
        controls.target.fromArray(saved, 3);
        controls.update();
        homing = false;
        orbited = true;
      }
      state = () => ({ camera: orbited ? [...camera.position.toArray(), ...controls.target.toArray()] : null });

      sources = packs.flatMap(([family, items]) =>
        Object.entries(items).map(([id, [name, color, contact, duration, initial]]) =>
          stageSource({
            id: "lib:arts:" + id,
            name: `${libName(family)} · ${libName(name)}`,
            fps: FPS,
            seconds: duration,
            loop: true,
            outcomes: ["hit", "miss", "cancel"],
            cancelAt: contact * 0.72,
            markers: [
              { at: contact * 0.72, kind: "cancel" },
              { at: contact, kind: "impact" },
            ],
            layers: () => [{ id: GLOW, name: t("Glow"), hint: t("Turn it off to see the main shapes without bloom.") }],
            draw(at, s, off) {
              now = { id, color, t: Math.min(Math.max(0, at), duration), mode: s.outcome === "miss" || s.outcome === "cancel" ? s.outcome : "hit", cancelAt: s.cancelAt / FPS, glow: !off(GLOW) };
              pose();
              view.draw();
            },
            async warm() {
              // The designed pose, the impact and the way out, with the glow on: every material the spell shows.
              const keep = now;
              for (const t of [initial, contact + 0.04, contact + 0.3, duration * 0.5, duration - 0.5]) {
                now = { id, color, t, mode: "hit", cancelAt: Infinity, glow: true };
                pose();
                view.draw();
              }
              now = keep;
              pose();
            },
            dispose() {},
          }),
        ),
      );
      const contacts = new Map(packs.flatMap(([, items]) => Object.entries(items).map(([id, spell]) => [id, spell[2]] as const)));
      // The first frame at or after the contact: the impact starts there.
      ctx.command("room.contact", t("Hit point"), () => now && ctx.seek(Math.ceil((contacts.get(now.id) ?? 0) * FPS - 1e-9)), t("Go to the hit of the move on show"));
      ctx.command(
        "room.home",
        t("First view"),
        () => {
          home();
          pose();
          view.draw();
        },
        t("Turn the camera back to the view it opened with"),
      );
      const tip = document.createElement("em");
      tip.className = "vx-note";
      tip.dataset.hook = "room-note";
      tip.textContent = t("Drag in the picture to turn, scroll to zoom. Space and cinematic effects look best from the front.");
      ctx.panel.append(tip);
      unmount = () => {
        controls.removeEventListener("change", onOrbit);
        controls.dispose();
        for (const c of made.values()) c.dispose();
        made.clear();
        tex.dispose();
        lens.dispose();
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      state = () => ({ camera: null });
      sources = [];
    },
    sources: () => sources,
    state: () => state(),
  };
}
