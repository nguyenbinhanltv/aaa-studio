// The 98 reference effects of 00GameDevs (MIT) in a room of their own (STUDIO_PLAN_V2.md loop V3): each file is loaded
// with the browser's import() when picked, byte for byte, and drawn in the room's viewport the way the library's
// gallery drew it, with no tone mapping and no bloom. Reference only: "Tham khảo, không phải hiệu ứng của Vesper".
// Files are served in dev and preview only (tools/vite-vfx-vendor.ts); the searchable list waits for the shell (L4).
import * as T from "three";
import { base, catalog } from "virtual:vfx-vendor";
import { vendorSource, type VendorEntry } from "./adapters/vendor";
import { GROUPS, shotOf } from "./shots";
import type { LabHost } from "./labhost";

export const REFERENCE = "Tham khảo, không phải hiệu ứng của Vesper";
const entries = catalog as VendorEntry[];

/** The catalogue, for window.__studio.vfx.catalog(). */
export const list = () =>
  entries.map((e) => ({ ...e, origin: "vendor" as const, label: shotOf(e)[0], group: GROUPS[e.category] ?? e.category, note: REFERENCE, shot: shotOf(e)[3] }));

export interface VendorRoom extends LabHost {
  select(id: string): Promise<void>;
  /** For the tests: the effect's group is an Object3D of the app's own three (one three for app and effect). */
  own(): { group: boolean };
  /** Draw the room without the effect (on) or with it again (off), to compare with the empty stage. */
  blank(on: boolean): void;
}

export function vendorRoom(): VendorRoom {
  let source: ReturnType<typeof vendorSource> | null = null;
  let select: (id: string) => Promise<void> = async () => {};
  let leave = () => {};
  let view: { draw(): void } | null = null;
  return {
    id: "vendor",
    title: "00GameDevs",
    async mount(_el, ctx) {
      const { gl, camera } = ctx.view;
      // gallery.mjs's stage: a dark floor grid, sky and sun, a long lens range for the giant effects.
      camera.fov = 42;
      camera.near = 0.07;
      camera.far = 1700;
      camera.updateProjectionMatrix();
      const scene = new T.Scene(),
        grid = new T.GridHelper(48, 48, 0x334154, 0x182433),
        sky = new T.HemisphereLight(0xfff4e5, 0x547cbb, 1.3),
        sun = new T.DirectionalLight(0xfff6e6, 2);
      const background = new T.Color(0x070b14);
      scene.background = background;
      sun.position.set(4, 7, 3);
      grid.position.y = -0.04;
      scene.add(grid, sky, sun);
      const look = new T.Vector3();
      function home() {
        if (!source) return;
        const [, h, r, , yaw = 0.44, pitch = 0.28] = shotOf(source.entry);
        look.set(0, h, 0);
        camera.position.setFromSphericalCoords(r / Math.min(1, camera.aspect), Math.PI / 2 - pitch, yaw).add(look);
        camera.lookAt(look);
      }
      view = ctx.view;
      ctx.view.set({ draw: () => source?.render(), resize: home });
      const name = document.createElement("strong"),
        note = document.createElement("em"),
        page = document.createElement("a");
      note.textContent = REFERENCE;
      note.className = "vx-note";
      page.textContent = "Trang gốc ↗";
      page.target = "_blank";
      page.rel = "noopener noreferrer";
      ctx.panel.append(name, note, page);
      const step = (by: number) => {
        const at = entries.findIndex((e) => e.id === source?.entry.id);
        void select(entries[(at + by + entries.length) % entries.length].id);
      };
      ctx.command("room.prev", "◀", () => step(-1), "Hiệu ứng trước");
      ctx.command("room.next", "▶", () => step(1), "Hiệu ứng sau");
      select = async (id) => {
        const entry = entries.find((e) => e.id === id);
        if (!entry) throw Error("Không có hiệu ứng tham khảo " + id);
        ctx.progress("Đang tải " + entry.name + "…");
        const mod = (await import(/* @vite-ignore */ base + id + ".js")) as { default: (o: object) => unknown };
        const old = source;
        old?.dispose();
        background.setHex(id === "comic-ink-arcs" ? 0xf8f2df : 0x070b14);
        source = vendorSource(entry, mod.default, scene, gl, camera, () => ctx.view.draw());
        home();
        name.textContent = `${shotOf(entry)[0]} · ${entry.name}`;
        page.href = entry.page;
        ctx.progress(null);
        await ctx.swap(old, source);
      };
      await select((ctx.initial as { id?: string } | undefined)?.id ?? entries[0].id);
      leave = () => {
        source?.dispose();
        source = null;
        grid.geometry.dispose();
        (grid.material as T.Material).dispose();
      };
    },
    unmount() {
      leave();
    },
    sources: () => (source ? [source] : []),
    state: () => ({ id: source?.entry.id ?? null }),
    select: (id) => select(id),
    own: () => ({ group: source?.own() ?? false }),
    blank(on) {
      source?.blank(on);
      view?.draw();
    },
  };
}
