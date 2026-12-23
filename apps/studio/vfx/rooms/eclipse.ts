// The library's first room, Nhật thực (docs/roadmap.md loop V2): the skill's lab.mjs rebuilt as a room description.
// Two scenes (the duel and the original "Quỹ đạo lam" orbit), four particle families, outcomes hit, miss and cancel
// (cancel from 0.61 s), a 2.2 s loop. Drawing is lab.mjs's own, line for line, on the room's renderer; the shared
// modules are the ones moved byte for byte into packages/vfx/library/. The library's pages: .agents/skills/aaa-combat-vfx/references/eclipse.md.
import { t } from "../../lang";
import * as T from "three";
import { duel, type DuelLayers } from "../../../../packages/vfx/library/duel.mjs";
import { textures } from "../../../../packages/vfx/library/textures.mjs";
import { energy } from "../../../../packages/vfx/library/shaders.mjs";
import { ribbon } from "../../../../packages/vfx/library/slash.mjs";
import { particles } from "../../../../packages/vfx/library/particles.mjs";
import { impact } from "../../../../packages/vfx/library/impact.mjs";
import { cinematic } from "../../../../packages/vfx/library/cinematic.mjs";
import { stageSource } from "../../../../packages/project-api/stage-source";
import type { LabHost } from "../labhost";
import type { EffectSource, SeekState } from "../source";

type Scene = "duel" | "orbit";
const LAYERS: [keyof DuelLayers, string, string][] = [
  ["energy", t("Energy"), t("Seal rings")],
  ["slash", t("Blade trail"), t("Blade trail")],
  ["dust", t("Dust"), t("Dust")],
  ["hit", t("Impact"), t("Impact")],
  ["post", t("Space", "effect"), t("Space", "effect")],
];
// The lab's order: Xoáy first (its default), Tia lửa last.
const VARIANTS: [number, string][] = [
  [3, t("Vortex")],
  [2, t("Crystals")],
  [1, t("Embers")],
  [0, t("Sparks")],
];
const SECONDS = 2.2;
export interface EclipseState {
  scene: Scene;
  variant: number;
}

export function eclipseRoom(): LabHost {
  const look: EclipseState = { scene: "duel", variant: 3 };
  let source: EffectSource | null = null;
  let unmount = () => {};
  let redraw = () => {};
  const buttons: HTMLButtonElement[] = [];

  function mark() {
    for (const b of buttons) {
      const on = b.dataset.scene ? b.dataset.scene === look.scene : Number(b.dataset.variant) === look.variant;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
      if (b.dataset.variant) b.hidden = look.scene === "duel";
    }
  }
  const restore = (s: unknown) => {
    const v = s as Partial<EclipseState> | null;
    if (v?.scene === "duel" || v?.scene === "orbit") look.scene = v.scene;
    if (typeof v?.variant === "number" && VARIANTS.some(([n]) => n === v.variant)) look.variant = v.variant;
  };
  const room: LabHost = {
    id: "eclipse",
    title: t("Eclipse"),
    async mount(_el, ctx) {
      restore(ctx.initial);
      const view = ctx.view,
        renderer = view.gl,
        camera = view.camera;
      const target = new T.WebGLRenderTarget(1, 1, {
        type: renderer.extensions.has("EXT_color_buffer_float") ? T.HalfFloatType : T.UnsignedByteType,
      });
      const scene = new T.Scene();
      const tex = textures(),
        post = cinematic(),
        cut = ribbon(tex),
        hit = impact(tex),
        dust = particles({ mode: "vortex", count: 260, color: 0x36bdff }),
        core = new T.Mesh(new T.OctahedronGeometry(1, 0), energy(tex));
      core.scale.set(0.58, 1.18, 0.58);
      const showcase = duel(tex);
      const tilt = new T.Group();
      tilt.rotation.set(1.08, 0.1, 0.38);
      tilt.add(cut.mesh);
      scene.add(tilt, hit.mesh, dust.mesh, core);
      // The shared stage under the orbit, its floor below the rings, where the lab had its night and stars (Studio v3
      // N2). The duel is the sealed library's own scene (packages/vfx/library/duel.mjs, kept byte for byte): its eclipse sky and
      // ground are part of that showcase.
      const dressed = ctx.stage.dress(scene, { ground: -2.8 });
      const orbit = new T.Group();
      for (const r of [1.72, 1.78, 2.55]) orbit.add(new T.Mesh(new T.RingGeometry(r, r + 0.006, 192), new T.MeshBasicMaterial({ color: 0x375471, side: T.DoubleSide })));
      const marks = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 48);
      orbit.add(marks);
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 24,
          d = new T.Object3D();
        d.scale.setScalar(i % 6 ? 0.017 : 0.065);
        d.position.set(Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0);
        d.updateMatrix();
        marks.setMatrixAt(i, d.matrix);
        marks.setColorAt(i, new T.Color(i % 6 ? 0x69b6c8 : 0xffce82));
      }
      orbit.rotation.set(0.42, 0.23, 0.2);
      scene.add(orbit);

      const smooth = T.MathUtils.smoothstep,
        point = new T.Vector3(),
        origin = new T.Vector2();
      const angle = (s: number) => 0.1 + Math.min(0.3, s - 0.77) * 9.6 + 0.17;
      const on = Object.fromEntries(LAYERS.map(([k]) => [k, { checked: true }])) as DuelLayers;
      let clock = 0,
        mode = "hit";
      // lab.mjs draw(), with the page's controls as plain values.
      function draw() {
        const cancel = mode === "cancel" && clock >= 0.61,
          age = clock - 0.77,
          confirmed = mode === "hit" && on.hit.checked;
        const charge = smooth(clock, 0, 0.45) * (1 - smooth(clock, 1.25, 2.15)) * (mode === "cancel" ? 1 - smooth(clock, 0.61, 0.89) : 1);
        if (look.scene === "duel") {
          showcase.render(renderer, target, post, camera, clock, mode, on);
        } else {
          core.rotation.set(0.14, clock * 1.9, 0.12);
          core.visible = on.energy.checked;
          core.material.uniforms.cut.value = 0.84 - charge * 0.99;
          core.material.uniforms.age.value = clock;
          dust.mesh.material.uniforms.kind.value = look.variant;
          dust.seek(clock - 0.09);
          dust.mesh.visible &&= on.dust.checked && !cancel;
          cut.mesh.visible = on.slash.checked && !cancel && clock > 0.45 && clock < 1.4;
          if (cut.mesh.visible) {
            cut.arc(angle(clock), 0.1 + 4.35 * smooth(clock, 0.45, 0.81), 2.47, 0.79);
            cut.mesh.material.uniforms.age.value = clock;
            cut.mesh.material.uniforms.gain.value = 1 - smooth(clock, 1.04, 1.4);
          }
          hit.mesh.position.set(Math.cos(0.1) * 2.29, Math.sin(0.1) * 2.29, 0).applyEuler(tilt.rotation);
          hit.seek(age, confirmed);
          renderer.info.reset();
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          point.copy(hit.mesh.position).project(camera);
          origin.set(point.x * 0.5 + 0.5, point.y * 0.5 + 0.5);
          post.render(renderer, target, on.post.checked ? charge : 0, on.post.checked && confirmed ? age : -1, origin);
        }
      }
      view.set({
        draw,
        resize(w, h) {
          // lab.mjs resize(): the offscreen target follows the drawing buffer, the camera backs off on narrow views.
          target.setSize(w, h);
          camera.position.z = Math.max(8, 8.8 / camera.aspect);
          camera.updateProjectionMatrix();
        },
      });
      const stage = {
        id: "lib:eclipse",
        name: t("Eclipse"),
        fps: 60,
        seconds: SECONDS,
        loop: true,
        outcomes: ["hit", "miss", "cancel"] as SeekState["outcome"][],
        markers: [
          { at: 0.45, kind: "slash" },
          { at: 0.61, kind: "cancel" },
          { at: 0.77, kind: "impact" },
        ],
        layers: () => LAYERS.map(([id, orbitName, duelName]) => ({ id, name: look.scene === "duel" ? duelName : orbitName })),
        draw(at: number, state: SeekState, off: (id: string) => boolean) {
          clock = Math.min(Math.max(0, at), SECONDS);
          mode = state.outcome === "block" ? "hit" : state.outcome;
          for (const [k] of LAYERS) on[k].checked = !off(k);
          view.draw();
        },
        async warm() {
          // Both scenes, every outcome, every layer on, at the beats where each layer shows.
          const keep = { ...look },
            was = { t: clock, mode };
          for (const s of ["duel", "orbit"] as Scene[])
            for (const m of ["hit", "miss", "cancel"])
              for (const at of [0.3, 0.6, 0.817, 0.9, 1.1]) {
                look.scene = s;
                clock = at;
                mode = m;
                for (const [k] of LAYERS) on[k].checked = true;
                view.draw();
              }
          Object.assign(look, keep);
          clock = was.t;
          mode = was.mode;
          view.draw();
        },
        dispose() {},
      };
      source = stageSource(stage);
      // The duel has a sky and a ground of its own: "Sân" is offered with the orbit only.
      const offer = () => dressed.hold?.(look.scene === "duel" ? "dark" : null);
      redraw = () => {
        mark();
        offer();
        view.draw();
      };
      // The room's own controls: the scene, and the particle family of the orbit.
      for (const [s, label] of [
        ["duel", t("Eclipse")],
        ["orbit", t("Blue Orbit")],
      ] as [Scene, string][]) {
        const b = ctx.command("room.scene", label, () => {
          look.scene = s;
          redraw();
          ctx.refresh();
        });
        b.dataset.scene = s;
        buttons.push(b);
      }
      for (const [v, label] of VARIANTS) {
        const b = ctx.command("room.variant", label, () => {
          look.variant = v;
          redraw();
        }, t("The kind of particle in Blue Orbit"));
        b.dataset.variant = String(v);
        buttons.push(b);
      }
      mark();
      offer();
      unmount = () => {
        showcase.dispose();
        post.dispose();
        cut.dispose();
        hit.dispose();
        dust.dispose();
        tex.dispose();
        core.geometry.dispose();
        core.material.dispose();
        orbit.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            (o.material as T.Material).dispose();
          }
        });
        marks.dispose();
        target.dispose();
      };
    },
    unmount() {
      unmount();
      unmount = () => {};
      source = null;
      buttons.length = 0;
    },
    sources: () => (source ? [source] : []),
    state: (): EclipseState => ({ ...look }),
  };
  return room;
}
