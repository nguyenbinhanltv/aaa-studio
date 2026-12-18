// Studio backdrop: a light seamless sweep, a soft floor disc with the
// subject's shadow, and a front fill light. "Arena" puts the game's own
// Torii stage back. The fill light is the game's (made before its warm-up)
// and only faded here: adding or hiding a light recompiles every lit material.
import * as T from "three";

export type Backdrop = "studio" | "arena";

function sweep() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d")!,
    grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#d9dde4");
  grad.addColorStop(0.55, "#eceef1");
  grad.addColorStop(1, "#c9ccd2");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function studioStage(scene: T.Scene, arena: T.Object3D[], fill: T.DirectionalLight) {
  const background = sweep(),
    group = new T.Group();
  group.name = "studio-stage";
  // A matte disc to stand on, fading to the sweep at its rim.
  const floor = new T.Mesh(
    new T.CircleGeometry(7, 96),
    new T.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.92 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const shade = new T.Mesh(
    new T.CircleGeometry(7, 96),
    new T.ShadowMaterial({ opacity: 0.22 }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.002;
  shade.receiveShadow = true;
  group.add(floor, shade);
  group.visible = false;
  scene.add(group);

  let mode: Backdrop = "arena";
  const shown = new Map<T.Object3D, boolean>();
  let saved: T.Scene["background"] = null;

  function set(next: Backdrop) {
    if (next === mode) return;
    mode = next;
    const on = next === "studio";
    for (const o of arena) {
      if (o instanceof T.Light) continue;
      if (on) {
        shown.set(o, o.visible);
        o.visible = false;
      } else if (shown.has(o)) o.visible = shown.get(o)!;
    }
    if (!on) shown.clear();
    if (on) {
      saved = scene.background;
      scene.background = background;
    } else scene.background = saved;
    group.visible = on;
    fill.intensity = on ? 0.9 : 0;
    document.documentElement.classList.toggle("studio-backdrop", on);
  }
  return {
    get mode() {
      return mode;
    },
    set,
    /** The turntable's floor; a weapon hangs away from it. */
    floor(on: boolean) {
      floor.visible = shade.visible = on;
    },
  };
}
