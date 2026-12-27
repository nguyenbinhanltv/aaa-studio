// The 66 material samples of 00GameDevs (MIT) in a room of their own (docs/roadmap.md loop V9): the skill library's
// materials/lab.mjs rebuilt. 42 shader samples and 24 object samples, each file loaded with the browser's import()
// when picked, byte for byte (vendor/00gamedevs-materials, served in dev and preview only by tools/vite-vfx-vendor.ts),
// and drawn on the room's renderer with no tone mapping and no bloom, as the lab drew them. The two full-screen samples
// run as the room's own passes, never in the Studio's composer: Pixel Outline is its demo's pipeline, Oil Paint a pass
// of the object study's composer over the watercolour tree. Reference only: "Tham khảo, không phải hiệu ứng của
// dự án này", source "mat:<id>" with origin "vendor"; no "Đặt vào cảnh" (no sample is in tools/studio/vfx-scene-ok.json).
// The lab's controls, as commands: the filter and search over names, ids, families and categories without Vietnamese
// diacritics, the view (the shader alone, the scene before it, both split), the animation of a creature, the main
// colour, the distortion sample's backdrop, the camera back to its framing. A drag orbits.
import { int, t } from "../../lang";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { base, catalog } from "virtual:vfx-materials";
import { materialSource, objectStudy, shaderStudy, REFERENCE, type MaterialEntry, type SampleModule, type Study, type View } from "../adapters/material";
import { part } from "../../ui/chunks";
import { h } from "../../ui/dom";
import { finds, written } from "../../ui/find";
import type { LabHost } from "../labhost";

const entries = catalog as MaterialEntry[];
/** What to look at, by family (the lab's notes). */
const LESSONS: [string, string][] = [
  ["smear sweep spatialSweep trail", t("Sword · Compare the line of the blade with the tail when it changes direction. Read the trail's two ends after the weapon's pose is updated.")],
  ["spellIndicator ground sigil relicCracks arcaneCracks fireAftermath", t("Ground · Keep the warning's edge clear on light and dark ground. Keep the telegraph's timing apart from the cracks left after the impact.")],
  ["beam projectile lightning electricArrow arcaneArrow", t("Projectiles and beams · Keep the main axis clear at real speed. Keep the signal in flight apart from the event of the hit.")],
  ["impact burst particles arcaneContactSparks glow", t("Impact · Compare the bright core with the flying pieces. Play the hit layer only when the game confirms the impact.")],
  ["inkAura goldenChain darkchain goldenRipple", t("Chains and ink · Keep the rhythm of the links when the length changes. Keep the spreading ring apart from the line to the target.")],
  ["lensing distortion accretion vortex", t("Vortex and refraction · Check the centre, the curve and what is covered. Keep the distortion inside the effect so the area to dodge stays clear.")],
  ["aura shield healingWave healingSmoke", t("Healing and shields · Look from the side and from behind. Keep the character's face apart from the outline of the shield.")],
  ["fire groundSmoke cloud", t("Fire and smoke · Compare the colour at the foot of the flame with the part that fades. Check the edge where it cuts the ground, and the cost of the transparent layers.")],
  ["grass flowers painterly-vegetation", t("Grass and flowers · Pin the root and let the wind grow toward the tip. With many copies, measure the cost and look for a repeating rhythm.")],
  ["watercolor toon", t("Materials · Compare the light, the dark and the pattern while it turns. Check it under the game's light before using it on a prop.")],
  ["pixel-outline", t("Pixel outline · A sample for hard, opaque objects. The alpha channel holds the brightness. Keep it apart from characters with bones, expressions and see-through silk.")],
  ["oil-paint", t("Oil paint · Try it on an HDR scene before OutputPass. Compare how clear the edges and brush marks are while the camera turns. The HUD is drawn after the effect.")],
];
function lesson(a: MaterialEntry) {
  if (a.kind === "shader") return LESSONS.find(([ids]) => ids.split(" ").includes(a.id.replace(/^custom-/, "")))![1];
  if (a.animations?.length) return a.id.includes("dragon")
      ? t("Dragon · Change the motion to see where and when the attack comes out. The animation's events only suggest when to play the VFX.")
      : t("Monster · Change the motion to see where and when the attack comes out. The animation's events only suggest when to play the VFX.");
  if (a.id === "lightweight-sword") return t("Light sword · The origin is at the foot of the hilt. The +X axis goes to the tip. The trial trail uses the part from 0.65 to 3 m along this axis.");
  if (a.origin === "grip") return t("Weapons · The origin is at the grip. Check each sample's direction and length before you attach a trail or a shield.");
  if (a.category === "plants") return t("Plants · Check the foot of the plant, its motion in the wind and how much the leaves cover. Do not hide the boss's telegraph.");
  if (a.id === "scout-drone") return t("Practice targets · Check how clear the projectile's trail and the point of impact are while the target floats.");
  return t("Props · The origin is at the middle of the base. Check the contact with the ground, the size and the colours before you place it in an arena.");
}
const CATEGORIES: Record<string, string> = {
  creatures: t("Creatures"),
  plants: t("Plants"),
  nature: t("Nature"),
  building: t("Buildings"),
  weapons: t("Weapons"),
  pickups: t("Items", "to pick up"),
  "sci-fi": t("Machines"),
  turrets: t("Turrets"),
};
const FILTERS: { kind: "" | "shader" | "object"; label: string }[] = [
  { kind: "", label: t("All") },
  { kind: "shader", label: "Shader" },
  { kind: "object", label: "Object" },
];
/** The words a sample is found by: its name, id, family, the lab's lesson heading and category. */
function words(a: MaterialEntry) {
  const label = lesson(a).split(" · ")[0] + " " + (a.id === "sword" ? t("sword", "search word") : a.id === "custom-fire" ? t("fire", "search word") : a.id.includes("shield") ? t("shield", "search word") : "");
  return written([a.name, a.id, a.sourceEffect ?? "", label, CATEGORIES[a.category ?? ""] ?? ""].join(" "));
}
/** The lab's transmission backdrop for the distortion sample: an opaque pattern behind the cut. */
function backdrop(scene: T.Scene) {
  const pattern = document.createElement("canvas");
  pattern.width = pattern.height = 512;
  const g = pattern.getContext("2d")!;
  g.fillStyle = "#213449";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 32) {
    g.fillStyle = i % 128 ? "#41647c" : "#73b9bd";
    g.fillRect(i, 0, 2, 512);
    g.fillRect(0, i, 512, 2);
  }
  g.strokeStyle = "#e6b678";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(256, 256, 103, 0, Math.PI * 2);
  g.stroke();
  const map = new T.CanvasTexture(pattern);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(6, 4);
  const wall = new T.Mesh(new T.PlaneGeometry(48, 32), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
  wall.position.z = -4;
  scene.add(wall);
  return () => {
    wall.removeFromParent();
    wall.geometry.dispose();
    wall.material.dispose();
    map.dispose();
  };
}
/** A note's state: the sample shown, its view and animation, and its main colour once another was picked. */
export interface MaterialsState {
  id: string;
  view: View;
  animation: string | null;
  tint?: string;
}

export interface MaterialsRoom extends LabHost {
  /** Show one sample: loads its file, and Oil Paint's tree. */
  select(id: string): Promise<void>;
  /** For the tests: the files asked for so far, and the event last heard. */
  loaded(): string[];
}

export function materialsRoom(): MaterialsRoom {
  let source: ReturnType<typeof materialSource> | null = null;
  let select: (id: string) => Promise<void> = async () => {};
  let leave = () => {};
  let view: View = "after";
  /** The colour picked for the sample on show, in place of its own. */
  let picked: string | undefined;
  const loaded: string[] = [];
  return {
    id: "materials",
    title: t("Material Samples"),
    async mount(_el, ctx) {
      const gl = ctx.view.gl;
      let orbit: OrbitControls | null = null,
        unwall: (() => void) | null = null,
        epoch = 0,
        filter: "" | "shader" | "object" = "",
        wanted = finds("");
      const draw = () => ctx.view.draw();
      ctx.view.set({
        draw: () => {
          source?.study.render(view);
          const r = gl.info.render;
          status.value = t("{calls} draw calls · {triangles} triangles", { calls: r.calls, triangles: int(r.triangles) });
        },
        resize(w, hgt) {
          if (!source) return;
          source.study.resize(w, hgt);
          orbit?.target.copy(source.study.orbitTarget);
          orbit?.update();
          orbit?.saveState();
        },
      });
      // ---- The heading: what is shown, the reference label, the original page.
      const kind = h("small", { data: { hook: "room-note" }, class: "vx-note" }),
        title = h("strong", { data: { hook: "room-head" }, class: "vx-head" }),
        page = h("a", { class: "text-fg underline underline-offset-2 hover:no-underline", target: "_blank", rel: "noopener noreferrer" }, t("Original page ↗"));
      ctx.panel.append(kind, title, h("em", { data: { hook: "reference" }, class: "vx-note vx-reference" }, REFERENCE), page);
      const status = h("output", { data: { hook: "room-stats" }, class: "vx-note vx-stats" }, t("Loading…"));
      const event = h("output", { data: { hook: "room-event" }, class: "vx-note vx-event", "aria-live": "polite" });
      const tip = h("em", { data: { hook: "room-note" }, class: "vx-note" }),
        info = h("small", { data: { hook: "room-note" }, class: "vx-note" });
      ctx.panel.append(status, tip, info, event);

      // ---- The sample's own controls.
      ctx.command(
        "room.again",
        t("Play again"),
        () => {
          event.value = "";
          ctx.seek(0);
        },
        t("To the start: set the sample up again and run from 0"),
      );
      ctx.command("room.center", t("Reset the view", "sample"), () => orbit?.reset(), t("Turn the camera back to the sample's opening view"));
      const VIEWS = [
        { value: "after", label: t("Own shader") },
        { value: "before", label: t("Original scene") },
        { value: "split", label: t("Compare") },
      ];
      const views = ctx.choice(
        "room.view",
        t("Layers"),
        VIEWS,
        view,
        (v) => {
          // Oil Paint has no split view.
          view = v === "split" && source?.entry.id === "oil-paint" ? "after" : (v as View);
          views.set(view);
          draw();
        },
        t("Its own shader, the scene before the shader, or both side by side"),
      );
      const viewSelect = views.root.querySelector("select")!;
      // The animations of the creature shown: the list's options change with the sample.
      const animations: { value: string; label: string }[] = [];
      const anim = ctx.choice(
        "room.anim",
        t("Motion", "creature"),
        animations,
        "",
        (name) => {
          event.value = "";
          source?.study.obj?.setAnimation?.(name, { fade: false });
          ctx.refresh();
          ctx.seek(0);
        },
        t("The creature's motion; the animation's events show below"),
      );
      const animSelect = anim.root.querySelector("select")!;
      let colorKey: string | null = null;
      const tint = ctx.color(
        "room.tint",
        t("Main colour"),
        "#ffffff",
        (v) => {
          if (!colorKey || !source) return;
          picked = v;
          source.study.setOptions({ [colorKey]: v });
          draw();
        },
        t("The sample's main colour (when it has one)"),
      );
      const grid = ctx.toggle(
        "room.backdrop",
        t("Show the effect"),
        true,
        (on) => {
          for (const m of source?.study.selected ?? []) m.visible = on;
          draw();
        },
        t("Hide the refraction to compare with the background"),
      );

      // ---- The list: filter, search, one button per sample.
      const filters = FILTERS.map((f) => {
        const b = ctx.command("room.filter", f.label, () => pickFilter(f.kind), t("{label}: {n} samples", { label: f.label, n: entries.filter((a) => !f.kind || a.kind === f.kind).length }));
        b.append(h("span", { data: { hook: "count" }, class: "vx-count" }, " " + entries.filter((a) => !f.kind || a.kind === f.kind).length));
        return b;
      });
      ctx.text("room.find", t("Search"), "", (v) => ((wanted = finds(v)), list()), t("Name, id, sword, dragon, fire…"), () => buttons);
      const shelf = h("div", { class: "vx-samples" });
      ctx.panel.append(shelf);
      const buttons = entries.map((a, i) => {
        const b = ctx.command("room.sample", a.name, () => void select(a.id), lesson(a).split(" · ")[0] + " · " + a.id);
        b.dataset.id = a.id;
        b.prepend(h("span", { data: { hook: "count" }, class: "vx-count" }, String(i + 1).padStart(2, "0") + " "));
        return b;
      });
      const empty = h("em", { data: { hook: "room-note" }, class: "vx-note" }, t("No samples found."));
      shelf.append(...buttons, empty);
      const mark = (b: HTMLElement, on: boolean) => {
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      };
      function list() {
        let shown = 0;
        entries.forEach((a, i) => {
          const on = (!filter || filter === a.kind) && wanted(words(a));
          buttons[i].hidden = !on;
          mark(buttons[i], a.id === source?.entry.id);
          shown += +on;
        });
        empty.hidden = shown > 0;
      }
      function pickFilter(k: typeof filter) {
        filter = k;
        filters.forEach((b, i) => mark(b, FILTERS[i].kind === k));
        list();
      }
      pickFilter("");
      ctx.panel.append(h("small", { data: { hook: "room-note" }, class: "vx-note" }, "00GameDevs · MIT / Three.js r180"));

      /** The file of a sample, from where the plugin serves it. */
      const fetchModule = async (id: string) => {
        loaded.push(id);
        return part(() => import(/* @vite-ignore */ base + id + ".js") as Promise<SampleModule>)();
      };
      select = async (id) => {
        const a = entries.find((e) => e.id === id);
        if (!a) throw Error(t("There is no material sample {id}", { id }));
        const current = ++epoch;
        ctx.progress(t("Loading {name}…", { name: a.name }));
        let study: Study, mod: SampleModule;
        try {
          mod = await fetchModule(a.id);
          if (current !== epoch) return;
          const heard = (e: { name: string; time: number }) => (event.value = e.name + " · " + e.time.toFixed(2) + " s");
          study =
            a.kind === "object"
              ? objectStudy(mod, gl, ctx.stage, heard)
              : a.id === "oil-paint"
                ? objectStudy(await fetchModule("watercolor-tree-v4"), gl, ctx.stage, heard, mod)
                : await shaderStudy(mod, gl, ctx.stage);
        } catch (e) {
          ctx.progress(null);
          status.value = String(e).slice(0, 140);
          throw e;
        }
        if (current !== epoch) return study.dispose();
        const old = source;
        unwall?.();
        unwall = null;
        orbit?.dispose();
        event.value = "";
        source = materialSource(a, study, draw);
        if (a.id === "custom-distortion" && study.scene) unwall = backdrop(study.scene);
        grid.root.hidden = a.id !== "custom-distortion";
        grid.set(true);
        colorKey = ["color", "primary", "leafLightColor"].find((k) => typeof mod.defaultOptions?.[k] === "string") ?? null;
        tint.root.hidden = !colorKey;
        picked = undefined;
        if (colorKey) tint.set(String(mod.defaultOptions![colorKey]));
        orbit = new OrbitControls(study.camera, ctx.view.canvas);
        orbit.enablePan = false;
        orbit.addEventListener("change", draw);
        kind.textContent = a.kind === "shader" ? "SHADER / " + a.id : "OBJECT / " + (CATEGORIES[a.category ?? ""] ?? a.category) + " / " + a.origin;
        title.textContent = a.name;
        page.href = a.url;
        tip.textContent = lesson(a);
        animations.splice(0, animations.length, ...(a.animations ?? []).map((id) => ({ value: id, label: id.replaceAll("_", " ") })));
        animSelect.replaceChildren(...animations.map((o) => new Option(o.label, o.value)));
        anim.root.hidden = !animations.length;
        if (study.obj?.currentAnimation) anim.set(study.obj.currentAnimation);
        views.root.hidden = a.kind !== "shader";
        view = "after";
        views.set("after");
        viewSelect.options[0].textContent = a.id === "oil-paint" ? t("Oil paint") : t("Own shader");
        viewSelect.options[2].disabled = a.id === "oil-paint";
        const sockets = Object.keys(study.obj?.sockets ?? {});
        info.textContent = sockets.length ? t("Sockets · {sockets}", { sockets: sockets.join(", ") }) : a.sourceEffect ? t("Source sample · {sourceEffect} / {version}", { sourceEffect: a.sourceEffect, version: a.version ?? "" }) : t("Drag to turn · Scroll to zoom");
        list();
        // The demo takes the drawing buffer's size now; the viewport sends it again when the cell changes.
        study.resize(ctx.view.canvas.width, ctx.view.canvas.height);
        orbit.target.copy(study.orbitTarget);
        orbit.update();
        orbit.saveState();
        ctx.progress(null);
        // The old sample goes once the player has let go of it: until then a frame may still ask it to step.
        await ctx.swap(old, source);
        old?.dispose();
      };
      const first = (ctx.initial as Partial<MaterialsState> | undefined) ?? {};
      await select(entries.some((e) => e.id === first.id) ? first.id! : "pixel-outline");
      // A note's view, animation and colour, as the panel would set them.
      if (source && (first.view === "before" || (first.view === "split" && source.entry.id !== "oil-paint")) && source.entry.kind === "shader") {
        view = first.view;
        views.set(view);
      }
      if (source && first.animation && animations.some((o) => o.value === first.animation)) {
        source.study.obj?.setAnimation?.(first.animation, { fade: false });
        anim.set(first.animation);
        ctx.refresh();
      }
      if (source && colorKey && first.tint && /^#[0-9a-f]{6}$/i.test(first.tint)) {
        picked = first.tint;
        source.study.setOptions({ [colorKey]: picked });
        tint.set(picked);
      }
      draw();
      leave = () => {
        epoch++;
        unwall?.();
        orbit?.dispose();
        source?.dispose();
        source = null;
      };
    },
    unmount() {
      leave();
      leave = () => {};
    },
    sources: () => (source ? [source] : []),
    state: (): MaterialsState => ({ id: source?.entry.id ?? "", view, animation: source?.study.obj?.currentAnimation ?? null, ...(picked && { tint: picked }) }),
    select: (id) => select(id),
    loaded: () => [...loaded],
  };
}
