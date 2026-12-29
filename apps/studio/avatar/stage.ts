// Xưởng nhân vật (round A3): the workshop's place on the shared stage, drawn by the Studio's one renderer (the old
// workshop, removed in round A9, had a WebGLRenderer of its own). A holder on a spot of its own, away from the fighters,
// with its floor disc; each step puts its content in it and the step before gives everything back (geometries,
// materials, textures disposed), so going through the steps does not grow the GPU memory (docs/planning/charakuru.md
// section 5). Until A4-A6 bring the steps' tools, each step's content is a placeholder in grey: the source picture's
// frame, the grid of 8 images, the two meshes, the meshes with the three frames, the figure with bones, the head, the
// figure walking and the finished figure on its plinth. A step with tools of its own puts a builder in `builders`
// (round A4: steps 1-3, apps/studio/avatar/steps/).
import { t } from "../lang";
import * as T from "three";
import { renderHooks } from "../renderhooks";
import { placeName, type Place } from "./steps";

const GREY = 0xb9bcc3,
  DARK = 0x6d7079,
  PAPER = 0xe6e7ea;

/** A plane with words on it, for a placeholder picture: its texture is the canvas. */
function card(text: string, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = Math.max(64, Math.round((256 * h) / w));
  const g = c.getContext("2d")!;
  g.fillStyle = "#e6e7ea"; // the PAPER grey, as CSS for the canvas
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "#6d7079";
  g.lineWidth = 6;
  g.strokeRect(3, 3, c.width - 6, c.height - 6);
  g.fillStyle = "#3a3c42";
  g.font = "600 28px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }));
}
/** The mesh, moved to (x, y, z) in its parent. */
const at = <M extends T.Object3D>(m: M, x: number, y: number, z: number) => (m.position.set(x, y, z), m);
const solid = (geo: T.BufferGeometry, color = GREY) => {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.85 }));
  m.castShadow = true;
  return m;
};
/** A grey figure 1.7 m tall: head and body as the two meshes of step 3. */
function figure(parts = { head: true, body: true }) {
  const g = new T.Group();
  if (parts.body) g.add(at(solid(new T.CapsuleGeometry(0.22, 0.9, 6, 16)), 0, 0.78, 0));
  if (parts.head) g.add(at(solid(new T.SphereGeometry(0.16, 24, 16)), 0, 1.5, 0));
  return g;
}
const bones = () => {
  const pts = [0, 0.3, 0, 0, 1.3, 0, 0, 1.3, 0, 0, 1.62, 0, -0.45, 1.25, 0, 0.45, 1.25, 0, -0.12, 0.3, 0, -0.12, 0, 0, 0.12, 0.3, 0, 0.12, 0, 0];
  const geo = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  return new T.LineSegments(geo, new T.LineBasicMaterial({ color: DARK, depthTest: false }));
};

/** What each step shows until its tools come (A4-A6). */
function placeholder(p: Place) {
  const g = new T.Group();
  const label = placeName(p);
  if (p === "source") {
    g.add(at(card(t("Source picture"), 0.9, 1.2), 0, 0.95, 0));
  } else if (p === "images") {
    const names = [t("Head, front"), t("Head, left"), t("Head, right"), t("Head, back"), t("Body, front"), t("Body, left"), t("Body, right"), t("Body, back")];
    names.forEach((n, i) => g.add(at(card(n, 0.42, 0.42), (i % 4) * 0.46 - 0.69, i < 4 ? 1.35 : 0.85, 0)));
  } else if (p === "candidates") {
    g.add(figure());
  } else if (p === "proportion") {
    // Round A5: the step builds its own parts in the holder (steps/proportion.ts).
  } else if (p === "rig") {
    g.add(figure(), bones());
  } else if (p === "expressions") {
    g.add(at(solid(new T.SphereGeometry(0.3, 32, 24)), 0, 1.4, 0));
    g.add(at(card(t("Expressions"), 0.6, 0.25), 0, 0.95, 0));
  } else if (p === "review") {
    const f = figure();
    f.rotation.y = 0.5;
    g.add(f);
  } else {
    g.add(at(solid(new T.CylinderGeometry(0.45, 0.5, 0.12, 48), DARK), 0, 0.06, 0));
    const f = figure();
    f.position.y = 0.12;
    g.add(f);
  }
  g.name = "avatar_step_" + p;
  g.userData.label = label;
  return g;
}

/** Give back everything an object holds on the GPU. */
function free(o: T.Object3D) {
  o.traverse((n) => {
    const m = n as T.Mesh;
    m.geometry?.dispose();
    for (const mat of [m.material].flat()) {
      if (!mat) continue;
      for (const v of Object.values(mat)) if (v instanceof T.Texture) v.dispose();
      mat.dispose();
    }
  });
  o.removeFromParent();
}

/** A step's own content in place of its placeholder (round A6: apps/studio/avatar/steps/vrm-view.ts): its root goes
 *  in the holder, tick() runs each frame while it shows, dispose() gives back what it made before the root is freed. */
export interface StepView {
  root: T.Group;
  tick?(dt: number): void;
  dispose(): void;
  /** Still fetching or parsing what it shows. */
  loading?(): boolean;
  /** Where the head of its figure is (world y), for the close shot; null while there is none. */
  head?(): number | null;
}

const FOOT_ROOM = 8; // px

export function avatarStage(
  scene: T.Scene,
  o: {
    /** U2.7: what the stage's light rig asks of a VRM drawn on the spot (apps/studio/characters/vrm.ts studioLook). */
    look: (root: T.Object3D) => void;
  },
) {
  const at = new T.Vector3(0, 0, -180);
  const holder = new T.Group();
  holder.name = "studio_avatar_workshop";
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  const floorMaterial = new T.MeshStandardMaterial({ color: PAPER, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(2.4, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  holder.add(floor);
  let content: T.Group | null = null;
  let shown: Place | null = null;
  const views: Partial<Record<Place, () => StepView>> = {};
  let view: StepView | null = null;
  let last = 0;
  /** Geometries and textures the step on view holds (counted when asked: a step may add what it loads later). */
  const live = () => {
    const n = { geometries: 0, textures: 0 };
    content?.traverse((o) => {
      const m = o as T.Mesh;
      if (m.geometry) n.geometries++;
      for (const mat of [m.material].flat()) if (mat) for (const v of Object.values(mat)) if (v instanceof T.Texture) n.textures++;
    });
    return n;
  };
  const size = { tall: 1.7, wide: 1.4 };
  /** The Studio's camera, as it drew the last picture of the spot. */
  let camera: T.PerspectiveCamera | null = null;
  let canvas: HTMLCanvasElement | null = null;
  /** What lies over the picture: the strip of steps at its top, the step's frame at its foot, and at its right the two
   *  small views of Tỉ lệ or the approved picture (several may stand on one side: the one that reaches in farthest
   *  counts). The camera frames the whole picture for the subject, so its picture is made to fit the part they leave:
   *  what a step shows is not under a panel at the first look, at any size of the window. */
  const over: Record<"top" | "foot" | "right", HTMLElement[]> = { top: [], foot: [], right: [] };
  let moved = true;
  const watch = new ResizeObserver(() => void (moved = true));
  function fit(c: T.PerspectiveCamera) {
    const all = canvas!.getBoundingClientRect(),
      boxes = (side: keyof typeof over) => over[side].filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect()),
      top = Math.max(all.top, ...boxes("top").map((b) => b.bottom)),
      width = Math.min(all.right, ...boxes("right").map((b) => b.left)) - all.left,
      // A walking foot comes a little lower than a standing one: room for it above the frame.
      height = Math.min(all.bottom, ...boxes("foot").map((b) => b.top - FOOT_ROOM)) - top,
      s = Math.min(width / all.width, height / all.height);
    // The frame of the picture steps takes the whole viewport: hardly anything is seen of the spot.
    if (!(s > 0.2)) return c.clearViewOffset();
    c.setViewOffset(all.width, all.height, all.width / 2 - width / 2 / s, all.height / 2 - (top - all.top + height / 2) / s, all.width / s, all.height / s);
  }
  /** What a step does before each picture (the gizmo of Tỉ lệ), with the camera it is drawn with. */
  const before: ((renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) => void)[] = [];
  // The scene owns both hook slots from startup. The step attaches its side views on first use.
  let drawProportionViews: ((renderer: T.WebGLRenderer) => void) | undefined;
  const hooks = renderHooks(scene);
  hooks.after("proportion.views", (renderer) => drawProportionViews?.(renderer));
  hooks.before("proportion.gizmo", (renderer, _scene, c) => {
    if (!holder.visible) return;
    camera = c as T.PerspectiveCamera;
    if (canvas !== renderer.domElement) watch.observe((canvas = renderer.domElement));
    if (moved) fit(camera);
    moved = false;
    for (const f of before) f(renderer, camera);
  });
  /** A step's own content in place of its placeholder (rounds A4-A6): a group, filled now or once its files load. */
  const builders: Partial<Record<Place, () => T.Group>> = {};
  return {
    scene,
    holder,
    at,
    size,
    builders,
    /** Fit a VRM's materials to this stage's light (steps 5-7 call it once the VRM is in). */
    look: o.look,
    /** Show a step's content (freeing the step before), or nothing (null: the holder hides). */
    show(p: Place | null) {
      if (p === shown) return;
      if (content) {
        view?.dispose();
        view = null;
        free(content);
        content = null;
      }
      shown = p;
      holder.visible = !!p;
      moved = true;
      if (!p) return void camera?.clearViewOffset();
      view = views[p]?.() ?? null;
      content = view ? view.root : (builders[p]?.() ?? placeholder(p));
      content.name ||= "avatar_step_" + p;
      if (view) content.userData.label = placeName(p);
      else content.userData.label ??= placeName(p);
      holder.add(content);
    },
    /** A step's own view, made each time the step shows (round A6). */
    use(p: Place, make: () => StepView) {
      views[p] = make;
    },
    has: (p: Place) => !!views[p],
    /** Each frame (apps/studio/studio.ts): the view's tick with the wall time since the last frame. */
    tick() {
      const now = performance.now();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (view && holder.visible) view.tick?.(dt);
    },
    lift(y: number) {
      at.y = y;
      holder.position.y = y;
    },
    ground(dark: boolean) {
      floorMaterial.color.set(dark ? 0x232427 : PAPER);
    },
    before: (f: (typeof before)[number]) => void before.push(f),
    drawViews(f: (renderer: T.WebGLRenderer) => void) { drawProportionViews = f; },
    /** Something that lies over the picture on one side: what the step shows is fitted beside it. */
    cover(side: keyof typeof over, el: HTMLElement) {
      over[side].push(el);
      watch.observe(el);
    },
    /** The turn (rad) that shows the front of what stands on the spot to the camera. */
    camera: () => camera,
    facing: () => (camera ? Math.atan2(camera.position.x - at.x, camera.position.z - at.z) : 0),
    head: () => view?.head?.() ?? at.y + 1.55,
    top: () => size.tall + 0.1,
    /** Where the meshes of the step lie on the page (px), vertex by vertex: for the tests, not for a frame. */
    figure() {
      const r = canvas?.getBoundingClientRect(),
        b = new T.Box2(),
        v = new T.Vector3();
      if (!content || !camera || !r) return null;
      content.traverse((o) => {
        const m = o as T.Mesh;
        if (!m.isMesh) return;
        for (let i = 0; i < m.geometry.attributes.position.count; i++) {
          m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).project(camera!);
          b.expandByPoint(new T.Vector2(r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height));
        }
      });
      return b.isEmpty() ? null : { left: b.min.x, right: b.max.x, top: b.min.y, bottom: b.max.y };
    },
    /** What is on the spot now, for __studio.avatar.stage(). */
    info: () => ({ place: shown, visible: holder.visible, label: (content?.userData.label as string | undefined) ?? null, loading: !!view?.loading?.(), ...live() }),
  };
}
