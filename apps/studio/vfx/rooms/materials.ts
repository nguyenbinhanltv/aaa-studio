// The 66 material samples of 00GameDevs (MIT) in a room of their own (docs/roadmap.md loop V9): the skill library's
// materials/lab.mjs rebuilt. 42 shader samples and 24 object samples, each file loaded with the browser's import()
// when picked, byte for byte (vendor/00gamedevs-materials, served in dev and preview only by tools/vite-vfx-vendor.ts),
// and drawn on the room's renderer with no tone mapping and no bloom, as the lab drew them. The two full-screen samples
// run as the room's own passes, never in the Studio's composer: Pixel Outline is its demo's pipeline, Oil Paint a pass
// of the object study's composer over the watercolour tree. Reference only: "Tham khảo, không phải hiệu ứng của
// Vesper", source "mat:<id>" with origin "vendor"; no "Đặt vào cảnh" (no sample is in tools/studio/vfx-scene-ok.json).
// The lab's controls, as commands: the filter and search over names, ids, families and categories without Vietnamese
// diacritics, the view (the shader alone, the scene before it, both split), the animation of a creature, the main
// colour, the distortion sample's backdrop, the camera back to its framing. A drag orbits.
import { num } from "../../lang";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { base, catalog } from "virtual:vfx-materials";
import { materialSource, objectStudy, shaderStudy, REFERENCE, type MaterialEntry, type SampleModule, type Study, type View } from "../adapters/material";
import { h } from "../../ui/dom";
import type { LabHost } from "../labhost";

const entries = catalog as MaterialEntry[];
/** What to look at, by family (the lab's notes). */
const LESSONS: [string, string][] = [
  ["smear sweep spatialSweep trail", "Kiếm · So đường lưỡi với phần đuôi khi đổi hướng. Lấy hai đầu vệt sau khi đã cập nhật tư thế vũ khí."],
  ["spellIndicator ground sigil relicCracks arcaneCracks fireAftermath", "Mặt sân · Giữ mép cảnh báo rõ trên nền sáng và tối. Tách thời gian báo đòn khỏi vết nứt lưu lại sau va chạm."],
  ["beam projectile lightning electricArrow arcaneArrow", "Đạn và tia · Giữ trục chính rõ ở tốc độ thật. Tách tín hiệu bay khỏi sự kiện trúng đích."],
  ["impact burst particles arcaneContactSparks glow", "Va chạm · So lõi sáng với mảnh văng. Chỉ phát lớp trúng đích khi game xác nhận va chạm."],
  ["inkAura goldenChain darkchain goldenRipple", "Xích và mực · Giữ nhịp mắt xích khi thay đổi chiều dài. Tách vòng lan khỏi đường dẫn tới mục tiêu."],
  ["lensing distortion accretion vortex", "Xoáy và khúc xạ · Kiểm tra tâm, độ cong và phần che khuất. Giới hạn biến dạng bên trong hiệu ứng để giữ rõ vùng né."],
  ["aura shield healingWave healingSmoke", "Hồi phục và khiên · Nhìn từ cạnh và phía sau. Giữ mặt nhân vật và đường bao khiên tách biệt."],
  ["fire groundSmoke cloud", "Lửa và khói · So màu chân lửa với phần tan. Kiểm tra ranh giới khi cắt qua mặt đất và chi phí lớp trong suốt."],
  ["grass flowers painterly-vegetation", "Cỏ hoa · Ghim gốc, tăng biên độ gió về ngọn. Khi nhân bản nhiều cụm cần đo chi phí và kiểm tra nhịp lặp."],
  ["watercolor toon", "Vật liệu · So mảng sáng tối và vân màu khi xoay. Kiểm tra dưới ánh sáng game trước khi áp dụng lên đạo cụ."],
  ["pixel-outline", "Viền pixel · Mẫu dành cho vật thể cứng, đục. Kênh alpha chứa độ sáng. Tách khỏi nhân vật có xương, biểu cảm và lụa trong suốt."],
  ["oil-paint", "Sơn dầu · Thử trên cảnh HDR trước OutputPass. So độ rõ của cạnh và vệt cọ khi xoay máy. HUD được vẽ sau hiệu ứng."],
];
function lesson(a: MaterialEntry) {
  if (a.kind === "shader") return LESSONS.find(([ids]) => ids.split(" ").includes(a.id.replace(/^custom-/, "")))![1];
  if (a.animations?.length) return (a.id.includes("dragon") ? "Rồng · " : "Quái · ") + "Đổi động tác để xem điểm phát và thời điểm ra đòn. Sự kiện hoạt ảnh chỉ gợi ý thời điểm phát VFX.";
  if (a.id === "lightweight-sword") return "Kiếm nhẹ · Gốc ở đáy chuôi. Trục +X đi về mũi. Mẫu thử vệt kiếm dùng đoạn từ 0,65 đến 3 m theo trục này.";
  if (a.origin === "grip") return "Vũ khí · Gốc tại tay cầm. Đối chiếu hướng và chiều dài từng mẫu trước khi gắn vệt hoặc khiên.";
  if (a.category === "plants") return "Cây cỏ · Kiểm tra chân cây, chuyển động gió và độ phủ lá. Tránh che đường báo đòn của boss.";
  if (a.id === "scout-drone") return "Mục tiêu tập · Kiểm tra độ rõ của vệt đạn và điểm va chạm khi mục tiêu lơ lửng.";
  return "Đạo cụ · Gốc ở giữa đáy. Kiểm tra tiếp xúc với nền, kích thước và bảng màu trước khi đặt trong đấu trường.";
}
const CATEGORIES: Record<string, string> = {
  creatures: "Sinh vật",
  plants: "Thực vật",
  nature: "Tự nhiên",
  building: "Kiến trúc",
  weapons: "Vũ khí",
  pickups: "Vật phẩm",
  "sci-fi": "Cơ giới",
  turrets: "Trụ",
};
const FILTERS: { kind: "" | "shader" | "object"; label: string }[] = [
  { kind: "", label: "Tất cả" },
  { kind: "shader", label: "Shader" },
  { kind: "object", label: "Object" },
];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
/** The words a sample is found by: its name, id, family, the lab's lesson heading and category. */
function words(a: MaterialEntry) {
  const label = lesson(a).split(" · ")[0] + (a.id === "sword" ? " kiếm" : a.id === "custom-fire" ? " lửa" : a.id.includes("shield") ? " khiên" : "");
  return norm([a.name, a.id, a.sourceEffect ?? "", label, CATEGORIES[a.category ?? ""] ?? ""].join(" "));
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
/** A note's state: the sample shown, its view and animation. */
export interface MaterialsState {
  id: string;
  view: View;
  animation: string | null;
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
  const loaded: string[] = [];
  return {
    id: "materials",
    title: "Mẫu vật liệu",
    async mount(_el, ctx) {
      const gl = ctx.view.gl;
      let orbit: OrbitControls | null = null,
        unwall: (() => void) | null = null,
        epoch = 0,
        filter: "" | "shader" | "object" = "",
        query = "";
      const draw = () => ctx.view.draw();
      ctx.view.set({
        draw: () => {
          source?.study.render(view);
          const r = gl.info.render;
          status.value = `${r.calls} lệnh vẽ · ${num(r.triangles)} tam giác`;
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
        page = h("a", { target: "_blank", rel: "noopener noreferrer" }, "Trang gốc ↗");
      ctx.panel.append(kind, title, h("em", { data: { hook: "reference" }, class: "vx-note vx-reference" }, REFERENCE), page);
      const status = h("output", { data: { hook: "room-stats" }, class: "vx-note vx-stats" }, "Đang tải…");
      const event = h("output", { data: { hook: "room-event" }, class: "vx-note vx-event", "aria-live": "polite" });
      const tip = h("em", { data: { hook: "room-note" }, class: "vx-note" }),
        info = h("small", { data: { hook: "room-note" }, class: "vx-note" });
      ctx.panel.append(status, tip, info, event);

      // ---- The sample's own controls.
      ctx.command(
        "room.again",
        "Xem lại",
        () => {
          event.value = "";
          ctx.seek(0);
        },
        "Về đầu: đặt lại mẫu rồi chạy lại từ 0",
      );
      ctx.command("room.center", "Đặt lại góc", () => orbit?.reset(), "Máy quay về góc mở của mẫu");
      const VIEWS = [
        { value: "after", label: "Shader riêng" },
        { value: "before", label: "Cảnh gốc" },
        { value: "split", label: "So sánh" },
      ];
      const views = ctx.choice(
        "room.view",
        "Lớp",
        VIEWS,
        view,
        (v) => {
          // Oil Paint has no split view.
          view = v === "split" && source?.entry.id === "oil-paint" ? "after" : (v as View);
          views.set(view);
          draw();
        },
        "Shader riêng, cảnh trước shader, hay cả hai chia đôi",
      );
      const viewSelect = views.root.querySelector("select")!;
      // The animations of the creature shown: the list's options change with the sample.
      const animations: { value: string; label: string }[] = [];
      const anim = ctx.choice(
        "room.anim",
        "Động tác",
        animations,
        "",
        (name) => {
          event.value = "";
          source?.study.obj?.setAnimation?.(name, { fade: false });
          ctx.refresh();
          ctx.seek(0);
        },
        "Động tác của sinh vật; sự kiện hoạt ảnh hiện bên dưới",
      );
      const animSelect = anim.root.querySelector("select")!;
      let colorKey: string | null = null;
      const tint = ctx.color(
        "room.tint",
        "Màu chính",
        "#ffffff",
        (v) => {
          if (!colorKey || !source) return;
          source.study.setOptions({ [colorKey]: v });
          draw();
        },
        "Màu chính của mẫu (khi mẫu có)",
      );
      const grid = ctx.toggle(
        "room.backdrop",
        "Hiện hiệu ứng",
        true,
        (on) => {
          for (const m of source?.study.selected ?? []) m.visible = on;
          draw();
        },
        "Ẩn hiệu ứng khúc xạ để so với nền phía sau",
      );

      // ---- The list: filter, search, one button per sample.
      const filters = FILTERS.map((f) => {
        const b = ctx.command("room.filter", f.label, () => pickFilter(f.kind), `${f.label}: ${entries.filter((a) => !f.kind || a.kind === f.kind).length} mẫu`);
        b.append(h("span", { data: { hook: "count" }, class: "vx-count" }, " " + entries.filter((a) => !f.kind || a.kind === f.kind).length));
        return b;
      });
      ctx.text("room.find", "Tìm", "", (v) => ((query = norm(v.trim())), list()), "Tên, mã, kiếm, rồng, lửa…");
      const shelf = h("div", { class: "vx-samples" });
      ctx.panel.append(shelf);
      const buttons = entries.map((a, i) => {
        const b = ctx.command("room.sample", a.name, () => void select(a.id), lesson(a).split(" · ")[0] + " · " + a.id);
        b.dataset.id = a.id;
        b.prepend(h("span", { data: { hook: "count" }, class: "vx-count" }, String(i + 1).padStart(2, "0") + " "));
        return b;
      });
      const empty = h("em", { data: { hook: "room-note" }, class: "vx-note" }, "Không tìm thấy mẫu.");
      shelf.append(...buttons, empty);
      const mark = (b: HTMLElement, on: boolean) => {
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
      };
      function list() {
        let shown = 0;
        entries.forEach((a, i) => {
          const on = (!filter || filter === a.kind) && words(a).includes(query);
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
        return (await import(/* @vite-ignore */ base + id + ".js")) as SampleModule;
      };
      select = async (id) => {
        const a = entries.find((e) => e.id === id);
        if (!a) throw Error("Không có mẫu vật liệu " + id);
        const current = ++epoch;
        ctx.progress("Đang tải " + a.name + "…");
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
        viewSelect.options[0].textContent = a.id === "oil-paint" ? "Sơn dầu" : "Shader riêng";
        viewSelect.options[2].disabled = a.id === "oil-paint";
        const sockets = Object.keys(study.obj?.sockets ?? {});
        info.textContent = sockets.length ? "Điểm gắn · " + sockets.join(", ") : a.sourceEffect ? "Mẫu nguồn · " + a.sourceEffect + " / " + a.version : "Kéo để xoay · Cuộn để thu phóng";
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
      // A note's view and animation, as the lists would set them.
      if (source && (first.view === "before" || (first.view === "split" && source.entry.id !== "oil-paint")) && source.entry.kind === "shader") {
        view = first.view;
        views.set(view);
      }
      if (source && first.animation && animations.some((o) => o.value === first.animation)) {
        source.study.obj?.setAnimation?.(first.animation, { fade: false });
        anim.set(first.animation);
        ctx.refresh();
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
    state: (): MaterialsState => ({ id: source?.entry.id ?? "", view, animation: source?.study.obj?.currentAnimation ?? null }),
    select: (id) => select(id),
    loaded: () => [...loaded],
  };
}
