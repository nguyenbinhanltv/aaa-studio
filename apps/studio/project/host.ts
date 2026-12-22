// What the shell (apps/studio/studio.ts) drives the stage through: the session's stage, plus its practice capability
// when the project has one, with quiet stand-ins when it has none (no fighter, no boss, no fight to load). The stand-ins
// keep the shell's code one path for every project; whether a workspace, a tab or a command shows at all is decided
// from the session's capabilities, not from these (apps/studio/project/capabilities.ts).
import * as T from "three";
import type { ProjectSession } from "./lifecycle";
import type { Clip, Stand } from "../../../packages/project-api";

export function shellHost(session: ProjectSession) {
  const stage = session.stage;
  if (!stage) throw Error("the shell mounts on a stage");
  const { practice, environment } = session.caps;
  const p = practice?.host,
    boss = practice?.boss;
  // The fighter and the boss when the project has neither: a point at the origin, out of the scene.
  const still = new T.Object3D(),
    origin = new T.Vector3();
  return {
    scene: stage.scene,
    canvas: stage.canvas,
    lights: stage.lights,
    view: stage.view.bind(stage),
    rate: stage.rate.bind(stage),
    /** The project's own environment objects (none on the neutral stage). */
    arena: environment?.objects ?? [],
    practice,
    boss,
    /** What the page has loaded: the fight, when the project has one (counted as there when it has none). */
    get items() {
      return { fight: practice ? practice.fight.loaded() : true };
    },
    load: (_id: "fight", progress?: (done: number, total: number) => void) => (practice ? practice.fight.load(progress) : Promise.resolve()),
    /** The item shows only once the fight is in. */
    needsFight: (item: string) => !!practice?.fight.needed(item),
    pos: p?.pos ?? origin,
    hero: p?.hero ?? still,
    head: () => p?.head() ?? still,
    settle: () => p?.settle(),
    preview: (kind: string) => p?.preview(kind),
    opponent: (kind: string | null) => p?.opponent(kind),
    fighter: (next: Parameters<NonNullable<typeof p>["fighter"]>[0]) => p?.fighter(next),
    tuning: p?.tuning ?? { stop: true, shake: 1 },
    tip: (): number[] => p?.tip() ?? [],
    hilt: p?.hilt ? () => p.hilt!() : undefined,
    lens: (): number[] => p?.lens() ?? [],
    solo: (on: boolean) => p?.solo(on),
    clip: (): { name: string; t?: number; dur?: number } => p?.clip() ?? { name: "" },
    clips: (): Clip[] => p?.clips() ?? [],
    playClip: (name: string) => p?.playClip(name),
    seek: (t: number) => p?.seek(t),
    inPlace: (on: boolean) => p?.inPlace(on),
    press: (a: string) => p?.press(a),
    dummy: (on: boolean) => p?.dummy(on),
    target: p?.target ?? origin,
    enemy: boss?.group ?? still,
    bosses: boss?.ids ?? [],
  };
}
export type ShellHost = ReturnType<typeof shellHost>;

/** The showcase's stand when the project has no showcase: never on stage, no clips. */
export function emptyStand(): Stand {
  const holder = new T.Group();
  holder.visible = false;
  return {
    at: new T.Vector3(),
    size: { tall: 1.7, wide: 1.2 },
    holder,
    error: "",
    ready: false,
    load: async () => false,
    show() {},
    lift() {},
    ground() {},
    clips: () => [],
    play() {},
    now: () => ({ name: "" }),
    seek() {},
    inPlace() {},
    tick() {},
    elevation: () => 0,
    closeUp: () => undefined,
    top: () => 1.7,
    head: () => 1.6,
  };
}
