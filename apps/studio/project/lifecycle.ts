// The project session: the one object through which the Studio holds the project a page opened (one project per page;
// opening another navigates). apps/studio/boot.ts makes it and passes it on; the shell (apps/studio/studio.ts) and the
// modules it builds read the project's contributions from it, never from a global. docs/architecture/overview.md#project-api.
//
// Lifecycle, in order (`phase`):
//   registered   the registry's metadata and the integration's module are in; nothing runs yet
//   active       the integration's start() runs: it builds its picture and may mount a stage
//   mounted      the Studio's shell is in the page on the project's stage, or on the neutral one
//   suspended    the page went to the back-forward cache: the stage's suspend() stopped its loop and sound
//   disposed     the page is going: every cleanup `own()` took runs (last first), then the stage's dispose()
// A contribution whose capability project.json does not declare is dropped at mount, with a warning: "practice" and
// "audio" need their manifest names; characters, effects and environment need none.
import type { Capability, Contributions, Project, ProjectStage } from "../../../packages/project-api";

export type Phase = "registered" | "active" | "mounted" | "suspended" | "disposed";
const DECLARED: Partial<Record<keyof Contributions, Capability>> = { practice: "practice", audio: "audio" };

export interface ProjectSession {
  readonly project: Project;
  readonly phase: Phase;
  /** The stage the Studio is mounted on (the project's or the neutral one); undefined before mount. */
  readonly stage: ProjectStage | undefined;
  /** What the project contributes, as accepted at mount. */
  readonly caps: Readonly<Contributions>;
  /** project.json declares this capability. */
  declares(capability: Capability): boolean;
  activate(): void;
  mount(stage: ProjectStage): ProjectStage;
  /** Run `cleanup` when the session is disposed (listeners, workers, timers, render hooks, commands, audio, GPU). */
  own(cleanup: (() => void) | undefined): void;
  /** addEventListener that the session takes off again on dispose. */
  listen<K extends keyof WindowEventMap>(target: Window, type: K, fn: (e: WindowEventMap[K]) => void, options?: AddEventListenerOptions): void;
  listen(target: EventTarget, type: string, fn: (e: Event) => void, options?: AddEventListenerOptions): void;
  suspend(): void;
  resume(): void;
  dispose(): void;
}

export function projectSession(project: Project): ProjectSession {
  let phase: Phase = "registered";
  let stage: ProjectStage | undefined;
  const caps: Contributions = {};
  const cleanups: (() => void)[] = [];
  const declared = new Set(project.capabilities ?? []);
  const session: ProjectSession = {
    project,
    get phase() {
      return phase;
    },
    get stage() {
      return stage;
    },
    caps,
    declares: (c) => declared.has(c),
    activate() {
      if (phase !== "registered") throw new Error("project session: activate() in phase " + phase);
      phase = "active";
    },
    mount(given) {
      if (phase !== "active") throw new Error("project session: mount() in phase " + phase);
      stage = given;
      for (const key of ["characters", "practice", "effects", "audio", "environment", "controls"] as const) {
        const part = given[key];
        if (!part) continue;
        const need = DECLARED[key];
        if (need && !declared.has(need)) {
          console.warn(`project ${project.id}: "${key}" is not declared in project.json "capabilities"; the Studio leaves it out`);
          continue;
        }
        (caps as Record<string, unknown>)[key] = part;
      }
      phase = "mounted";
      return given;
    },
    own(cleanup) {
      if (!cleanup) return;
      if (phase === "disposed") cleanup();
      else cleanups.push(cleanup);
    },
    listen(target: EventTarget, type: string, fn: (e: Event) => void, options?: AddEventListenerOptions) {
      target.addEventListener(type, fn, options);
      session.own(() => target.removeEventListener(type, fn, options));
    },
    suspend() {
      if (phase !== "mounted") return;
      phase = "suspended";
      stage?.suspend?.();
    },
    resume() {
      if (phase !== "suspended") return;
      phase = "mounted";
      stage?.resume?.();
    },
    dispose() {
      if (phase === "disposed") return;
      phase = "disposed";
      for (const fn of cleanups.splice(0).reverse())
        try {
          fn();
        } catch (e) {
          console.warn("project session: a cleanup failed", e);
        }
      stage?.dispose?.();
    },
  };
  return session;
}
