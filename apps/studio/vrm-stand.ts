import * as T from "three";
import type {VrmCharacter, VrmRow, RigMotion, MotionPlayer, LentRig} from "../../packages/project-api/characters"
export type {VrmCharacter, VrmRow} from "../../packages/project-api/characters"
import type { VRM } from "@pixiv/three-vrm";
import type { Frame } from "../../packages/animation/body";
import type { Notes } from "../../packages/animation/file";
import type { Moveset } from "../../packages/animation/moveset";
import type { Player } from "../../packages/animation/playset";
import { layFloor } from "../../packages/animation/springs";
import type { Way } from "../../packages/animation/text";
import type { InHand } from "../../packages/animation/weapon";
import { errorWords } from "./avatar/api";
import { madeAt } from "./characters/mixer";
import { eyePose, releaseEyes } from "./characters/eyelids";
import { freeVrm, modelVersion, springNode, loadVrm, loadVrma, readVrma, studioLook, vrmLoader, vrmaClip, type VRMAnimation } from "./characters/vrm";
import { hold, letGo, putBack, takeOff, type TakenOff } from "./characters/attach";
import { addLevels, type LevelFile, type Levels } from "./characters/lods";
import { whyNotOpened } from "./project/unread";
import { SaidError, t } from "./lang";
import { SETS, SHELVES, type Row as Listed } from "./motions/given";
import { isHeld } from "./motions/held";
import type { Judged } from "./motions/judged";
import type { Revision } from "./motions/revision";
import type { Laid, Motions, Solved } from "./motions/onbody";
import type { Clip } from "./timeline";
import { STAND_FLOOR } from "./stagekit/palette";
import { part } from "./ui/chunks";

/** One clip of a VRM character: the motion files it plays, in a chain when there are several. */
type Row = VrmRow;
const BLEND = 0.1;
/** Loops travelled with "Tại chỗ" off jump back after this many cycles, at a seam of the loop. The row says how many; the
 *  rows of projects made before it could go by these names. */
const CYCLES: Record<string, number> = { walk: 3, run: 2 };
/** So much wider is the picture of somebody with a sword in the hand, metres: most of a blade on either side. */
const SWORDS = 1.4;
/** The solver of the Motion library, for a stand that has motions of it. */
const motionsChunk = part(() => import("./motions/onbody"));

interface Part {
  action: T.AnimationAction;
  dur: number;
}
/** One file's turn in an entry: it plays for len seconds. */
interface Seg {
  part: Part;
  len: number;
  /** Hips at the turn's first and last frame, horizontal, in the body's space. */
  start: T.Vector3;
  end: T.Vector3;
}
interface Entry extends Row {
  parts: Seg[];
  dur: number;
  speed: number;
  /** Metres a second to its left, - to its right. */
  aside?: number;
  cycles: number;
  /** Worked out for this body (./motions/onbody.ts). */
  written?: boolean;
  /** The clip itself stays over one spot, whatever its hips do. */
  stays?: boolean;
  /** Its hips go somewhere, so far at the most, and the camera goes with them. */
  goes?: Solved["goes"];
  /** How far all of it goes inside the clip, metres to its left and ahead, at even distances from the first frame to the last. */
  way?: Solved["way"];
  /** What it sits on and leans against, and the sword in its hand. */
  on?: Solved["on"];
  sword?: Solved["sword"];
  edited?: Solved["edited"];
}
/** A file of the project as it came. */
interface Read {
  bytes: ArrayBuffer;
  anim: VRMAnimation;
}
/** Why a row cannot play: the file of its motion did not come. */
interface Lost {
  lost: string;
}
const isLost = (e: object): e is Lost => "lost" in e;
/** The motion of a file that says how a whole person moves: worked out for this body when it is played. */
const isLaid = (e: object): e is Laid => "recorded" in e;

/** The motions that a character has beside its own rows, asked anew each time: those of the library, and files of the project
 *  (apps/studio/motions/). */
export interface Motley {
  /** Its list, in order. */
  list(): readonly Listed[];
  /** One that it tries, which is not in the list. */
  tried(): Listed | null;
  /** The ids of those it opens in, the first that plays. */
  opens(): readonly string[];
  /** How far its arms hang from the body, cm; undefined: as far as the clothes need. */
  arms(): number | undefined;
  /** The bytes of a file; it throws words. */
  bytes(id: string): Promise<ArrayBuffer>;
  /** The character itself, where it is made here and has no file. */
  model?(): Promise<VRM>;
  /** The rows changed, or one of them says something new. */
  heard(): void;
}

/** What moves the body in place of its clips, while somebody has a set in his hands (./motions/take/drive.ts). */
export interface Driver {
  /** So many seconds have gone: the body as it stands now. */
  step(seconds: number): Frame;
  /** What was played so far as a clip that goes on (Clip.open), and the second of it. */
  clip(): Clip;
  t(): number;
  /** The body goes away, or another clip is to play: whoever drives it leaves, and has left when this is done. */
  ended(): void;
}

/** How far a motion has gone, `share` of its length in. */
function gone(way: NonNullable<Solved["way"]>, share: number): Way {
  const at = share * (way.length - 1),
    i = Math.min(way.length - 2, Math.floor(at)),
    [a, b] = [way[i], way[i + 1]];
  return [a[0] + (b[0] - a[0]) * (at - i), a[1] + (b[1] - a[1]) * (at - i)];
}
/** Whether a take can go round: it ends about as it begins, but for the way it goes. */
function goesRound(clip: T.AnimationClip) {
  const from = new T.Quaternion(),
    to = new T.Quaternion();
  return clip.tracks.every(({ values, times }) => values.length !== times.length * 4 || times.length < 2 || from.fromArray(values).angleTo(to.fromArray(values, values.length - 4)) < 0.1);
}

/** `more`: what it has beside its own rows, before them those of the library. */
export function vrmStand(scene: T.Scene, key: T.Light, character: VrmCharacter, more?: Motley) {
  const rig = character.rig
  const rows = character.rows;
  const at = new T.Vector3(0, 0, -70);
  const holder = new T.Group();
  holder.name = "studio_" + character.id;
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  const floorMaterial = new T.MeshStandardMaterial({ color: STAND_FLOOR.light, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(2.4, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.floor = true;
  holder.add(floor);
  const body = new T.Group();
  holder.add(body);


  const size = { ...character.size };
  let vrm: VRM | null = null;
  let mixer: T.AnimationMixer | null = null;
  /** Its own rows. */
  const entries = new Map<string, Entry | Lost>();
  /** The files of the project that it was given or tries, on this body; those still coming in are in `coming`. */
  const filed = new Map<string, Entry | Laid | Lost>(),
    coming = new Map<string, Promise<void>>();
  let motions: Motions | null = null;
  /** What somebody played last with this character, made into a clip. */
  let last: Listed["ran"];
  /** The texts that were worked out here, by their ids: an agent may write one anew under the same id. */
  const revisions = new Map<string, Revision>();
  let preparing: Revision | undefined;
  function cancelEdit() {
    if (preparing) motions?.forget(preparing);
    preparing = undefined;
  }
  let posing: { name: string; frame: Frame } | undefined;
  const texts = new Map<string, NonNullable<Listed["entry"]>>();
  /** What plays: `playing` is its name, "" at rest. */
  let current: Entry | undefined;
  /** Takes away the floor under the hair and the cloth. */
  let liftFloor = () => {};
  let program: RigMotion | undefined;
  let player: MotionPlayer | undefined;
  /** While the body is lent to a project's fighter: what it plays, read from the fighter. */
  let lentNow: (() => { name: string; t?: number; dur?: number }) | null = null;
  /** While somebody plays it. What it played before waits: `playing`, `current` and `clock` are as they were. */
  let driver: Driver | null = null;
  /** The props fit() hung on the model at rest (Rig.fitted), off while a take plays. */
  let fitted: TakenOff[] = [];
  let standPose: ReturnType<VRM["humanoid"]["getNormalizedPose"]> | undefined;
  let gripPose: typeof standPose;
  let playing = "";
  let clock = 0;
  // A close-up samples a whole frame without seeking the clock that triggers sounds and effects.
  let picture: { entry: Entry; from: number; at: number } | undefined;
  let inPlace = true;
  let secondary: ReturnType<Motions["springClock"]>;
  let guards: ReturnType<Motions["bodyGuards"]>;
  let clearance = false;
  function releaseSprings() {
    if (vrm) releaseEyes(vrm);
    guards?.remove();
    guards = secondary = undefined;
  }
  function startSprings() {
    const manager = vrm?.springBoneManager;
    if (!manager || !current?.edited || program || !motions || current.dur > 600 ||
        new URLSearchParams(globalThis.location?.search).get("motionSprings") === "0") return;
    if (clearance) guards = motions.bodyGuards();
    secondary = motions.springClock(manager, (time, delta) => poseAt(delta, time));
    if (!secondary) releaseSprings();
  }
  function timeOf(e: Entry, at = clock) {
    const span = e.dur * (!inPlace && (e.speed || e.aside) ? e.cycles : 1);
    return e.loop && span > 0 ? at % span : Math.min(at, e.dur);
  }
  function clearBody(value: boolean) {
    if (value === clearance) return;
    clearance = value;
    releaseSprings();
    if (current?.edited && !driver && !lentNow) {
      startSprings();
      pose(0);
    }
  }
  let loading: Promise<boolean> | null = null;
  let error = "";
  /** Where the file comes from now (swap() changes it); a load started for another one is dropped. */
  let source = character.source;
  let token = 0;
  /** The lower levels of the file (levels()), and those on the model now. */
  let lower: readonly LevelFile[] = [];
  let lods: Levels | null = null;
  const v = new T.Vector3();

  function hipsAt(out: T.Vector3) {
    const hips = vrm?.humanoid.getNormalizedBoneNode("hips");
    if (!hips) return out.set(0, 0, 0);
    hips.getWorldPosition(out);
    body.updateWorldMatrix(true, false);
    body.worldToLocal(out);
    return out.setY(0);
  }

  /** Where the hips are at `t` seconds of a take, as hipsAt() says it, with nothing played. */
  function hipsIn(take: T.AnimationClip, t: number) {
    const hips = vrm!.humanoid.getNormalizedBoneNode("hips")!,
      track = take.tracks.find((k) => k.name === `${hips.name}.position`),
      out = track ? new T.Vector3().fromArray(new T.LinearInterpolant(track.times, track.values, 3).evaluate(t)) : hips.position.clone();
    hips.parent!.updateWorldMatrix(true, false);
    body.updateWorldMatrix(true, false);
    return body.worldToLocal(hips.parent!.localToWorld(out)).setY(0);
  }
  /** One file's motion on this body. */
  function partOf(clip: T.AnimationClip): Part {
    return { action: mixer!.clipAction(clip).setLoop(T.LoopRepeat, Infinity), dur: clip.duration };
  }
  function entryOf(r: Row, parts: readonly Part[]): Entry {
    const segs = parts.map((part, i): Seg => {
      const len = Math.min(r.cuts?.[i] ?? part.dur, part.dur);
      return { part, len, start: hipsIn(part.action.getClip(), 0), end: hipsIn(part.action.getClip(), len - 1e-4) };
    });
    return { ...r, parts: segs, dur: segs.reduce((s, p) => s + p.len, 0), speed: r.speed ?? 0, cycles: r.cycles ?? CYCLES[r.name] ?? 1 };
  }
  /** The motion of a file of the project, or why there is none. */
  const animOf = (id: string): Promise<Read | Lost> =>
    more!
      .bytes(id)
      .then(async (bytes) => ({ bytes, anim: await readVrma(bytes) }))
      .catch((e) => ({ lost: errorWords(e) }));
  function file(id: string, read: Read | Lost) {
    try {
      if ("lost" in read) return void filed.set(id, read);
      const clip = vrmaClip(read.anim, vrm!),
        fps = madeAt(clip);
      if (!clip.tracks.length || !(clip.duration > 0)) throw new SaidError(t("it has no motion for these bones"));
      const laid = motions?.open(id, read.bytes, clip, fps);
      filed.set(id, laid ?? entryOf({ name: id, label: id, loop: goesRound(clip), files: [], fps }, [partOf(clip)]));
      if (laid) motions!.prepare(laid);
    } catch (e) {
      filed.set(id, { lost: errorWords(e) });
    }
  }
  /** Bring in a file of the project, once: its row shows when it plays, or says why it does not. `again`: also one that did not
   *  come before. */
  function bring(id: string, again = false) {
    const my = token,
      had = filed.get(id);
    let on = coming.get(id);
    if (!on && (!had || (again && isLost(had))))
      coming.set(
        id,
        (on = animOf(id).then((anim) => {
          if (my !== token) return;
          coming.delete(id);
          file(id, anim);
          more!.heard();
        })),
      );
    return on ?? Promise.resolve();
  }

  /** Those of the library and of the project, in the order of the list. */
  const listed = () => more?.list() ?? [];
  /** What the library itself has of it: a text, a set of moves, or what somebody played with one. */
  const ofLibrary = (r: Listed) => r.entry ?? r.moveset ?? r.ran;
  /** The one of this name, in the list or tried. */
  const find = (name: string) => listed().find((r) => r.id === name) ?? ((r) => (r?.id === name ? r : undefined))(more?.tried());
  /** Resolve only independent motions. An edit cannot refer to itself, a chain or the last run. */
  function input(name: string) {
    const r = find(name);
    if (!r || r.edit || r.moveset || r.ran) return;
    const of = r.entry ?? filed.get(name);
    return of && ("is" in of || isLaid(of)) ? of : undefined;
  }
  function version(row: Listed) {
    if (!row.edit || !motions) return;
    const previous = revisions.get(row.id);
    if (previous?.edit === row.edit) return previous;
    const bound = motions.changes.binding(row.edit, input);
    if (bound) revisions.set(row.id, bound);
    return bound;
  }
  /** What that is worked out from: its text, or the motion of its file. */
  function basis(name: string) {
    const row = find(name);
    if (row?.edit) return version(row);
    if (row?.entry) texts.set(name, row.entry);
    return row && (ofLibrary(row) ?? filed.get(name));
  }
  /** What plays under a name; undefined where nothing does. */
  function playable(name: string): Entry | undefined {
    const of = find(name) ? basis(name) : entries.get(name);
    if (!of || isLost(of)) return;
    if ("parts" in of) return of;
    const made = motions?.ready(of);
    return made ? rowOf(name, made) : undefined;
  }
  /** Its row in the clip list; none while its file comes in, or while a last run is made into a clip. */
  function clipOf(r: Listed): Clip | undefined {
    const say = { name: r.id, label: r.name, group: SHELVES[r.shelf] };
    if (r.ran) return ((made) => made && { ...say, ...made })(motions?.ran(r.ran));
    if (r.edit) {
      const of = version(r);
      return of && motions ? { ...say, ...motions.row(of) } : { ...say, ...lostRow({ lost: t("The source clip changed or is missing. Bind a copy to another clip.") }) };
    }
    const of = r.entry ?? r.moveset ?? filed.get(r.id);
    if (!of) return;
    if (isLost(of)) return { ...say, ...lostRow(of) };
    if ("parts" in of) return { ...say, fps: of.fps, dur: of.dur };
    return motions ? { ...say, ...motions.row(of) } : undefined;
  }
  const lostRow = ({ lost }: Lost) => ({ dur: 0, written: { dead: true, wrong: [], unread: [], lost } });

  /** The list changed while the character stands: files come in, the arms hang anew, a text that was written anew goes on from
   *  the same time, and what it plays and has no more gives way to the motion it opens in. */
  function follow() {
    if (!mixer || !more) return;
    const wanted = [...listed(), more.tried()].flatMap((r) => (r && !r.edit && !ofLibrary(r) ? [r.id] : []));
    for (const id of wanted) void bring(id);
    const hung = motions?.hang(more.arms()),
      old = hung ?? [];
    if (hung) driver?.ended();
    for (const [id, was] of revisions) {
      if (!hung && find(id)?.edit === was.edit && motions?.changes.sameInputs(was, input)) continue;
      revisions.delete(id);
      const clip = motions?.forget(was);
      if (clip) old.push(clip);
    }
    for (const [id, was] of texts) {
      const now = find(id)?.entry;
      if (!now || now === was) continue;
      texts.delete(id);
      const clip = motions?.forget(was);
      if (clip) old.push(clip);
    }
    // Another run is the last one now.
    const { ran } = listed().find((r) => r.ran) ?? {};
    if (last && last !== ran) ((clip) => clip && old.push(clip))(motions?.forget(last));
    last = ran;
    // Those take longer than a picture may: they are there before somebody plays them.
    for (const of of [ran, ...listed().map((r) => r.moveset)]) if (of) motions?.prepare(of);
    for (const [id, e] of filed) {
      if (wanted.includes(id)) {
        if (hung && isLaid(e)) motions!.prepare(e);
        continue;
      }
      // One that did not come is asked for once more when it is given again, and one that nobody kept is gone.
      if (isLost(e) || isHeld(id)) filed.delete(id);
      if (!isLaid(e) || !isHeld(id)) continue;
      const clip = motions!.forget(e);
      if (clip) mixer.uncacheClip(clip);
    }
    if (playing && !lentNow && !driver) {
      const at = clock,
        still = playable(playing);
      if (!still) {
        const to = opens();
        if (to) play(to);
        else rest();
      } else if (still.written && still.parts[0].part.action !== current?.parts[0].part.action) {
        play(playing);
        clock = at;
        pose(0);
      }
    }
    for (const clip of old) mixer.uncacheClip(clip);
    more.heard();
  }
  /** The clip it opens in: its way to stand, where its body takes one. */
  const opens = () => more?.opens().find((id) => find(id) && playable(id));

  function load() {
    if (loading) return loading;
    const loader = vrmLoader();
    const my = ++token;
    const files = [...new Set(rows.flatMap((r) => r.files))];
    // The rig's takes (Rig.motion) load with the character, never before.
    const moves = rig?.motion();
    const library = more && motionsChunk();
    // The clip it comes with cannot be missing. A character goes on without another one, whose row says so.
    const needed = rows.find((r) => r.name === character.first)?.files ?? [];
    // A file it opens in comes with it.
    const first = more?.opens()[0],
      stance = first && more.list().some((r) => r.id === first && !ofLibrary(r)) ? animOf(first).then((anim) => [first, anim] as const) : null;
    loading = Promise.all([
      more?.model?.() ??
        Promise.resolve(source()).then((from) =>
          loadVrm(from, { loader, trim: true, stage: true }).catch(async (e) => {
            // HU19: a file that is here is told in the words of Assets.
            throw typeof from === "string" ? e : new SaidError(await whyNotOpened(e, from));
          }),
        ),
      Promise.all(
        files.map((file) =>
          loadVrma(character.motion(file), loader).then(
            (a) => [file, a] as const,
            (e): readonly [string, Lost] => {
              if (needed.includes(file)) throw e;
              console.warn(`${character.name}: ${file} did not load:`, e);
              return [file, { lost: errorWords(e) }];
            },
          ),
        ),
      ),
      moves,
      library,
      stance,
    ])
      .then(([model, anims, motion, solver, stance]) => {
        // Swapped for another file while this one loaded: give it back.
        if (my !== token) {
          freeVrm(model);
          return false;
        }
        vrm = model;
        // U2.7: the Studio's one VRM look (./characters/vrm.ts), as Xưởng nhân vật shows it.
        studioLook(model.scene);
        if (model.lookAt) model.lookAt.autoUpdate = false;
        body.add(model.scene);
        if (solver) {
          holder.updateMatrixWorld(true);
          try {
            // Read at rest, before a clip moves it or anything is hung on it.
            motions = solver.motionsOn(model, more!.arms(), more!.heard);
          } catch (e) {
            // Its skeleton lacks a bone that every motion needs: it has its own rows alone.
            console.info(character.name + " has no base motions:", (e as Error).message);
          }
          if (model.springBoneManager) liftFloor = layFloor(model.springBoneManager, holder, motions?.loose ?? []);
        }
        mixer = new T.AnimationMixer(model.scene);
        const parts = new Map(anims.map(([file, a]) => [file, "lost" in a ? a : partOf(vrmaClip(a, model))]));
        for (const r of rows) {
          const all = r.files.map((f) => parts.get(f)!),
            lost = all.find((p) => "lost" in p);
          entries.set(r.name, lost ?? entryOf(r, all as Part[]));
        }
        if (stance) file(...stance);
        if (!character.first || !play(character.first)) {
          // Static handoff: keep the approved bind pose and initialize springs on this stand. A fitting link only
          // affects this instance.
          holder.updateMatrixWorld(true);
          rig?.fit(model);
          model.springBoneManager?.reset();
          model.update(0);
          program = motion;
          for (const { name, label, loop, dur, cycles = CYCLES[name] ?? 1, ...marks } of motion?.takes ?? []) {
            entries.set(name, { name, label, loop, dur, parts: [], files: [], group: rig!.group, fps: rig!.fps, speed: 0, cycles, marks });
          }
        }
        void hang();
        follow();
        return true;
      })
      .catch((e) => {
        if (my !== token) return false;
        error = String(e?.message ?? e);
        console.warn(character.name + " did not load:", error);
        loading = null;
        return false;
      });
    return loading;
  }

  /** Put the lower levels on the model. Without them (or when one fails) it draws in full at every distance. */
  async function hang() {
    const model = vrm;
    if (!model || !lower.length || lods) return;
    const my = token,
      files = lower;
    try {
      const made = await addLevels(model, files);
      if (my !== token || files !== lower || lods) made.drop();
      else (lods = made).show();
    } catch (e) {
      console.warn(character.name + ": its lower levels did not load:", e);
    }
  }

  /** Give back the VRM on the spot and forget its clips (the next load starts over). */
  function unload() {
    driver?.ended();
    releaseSprings();
    clearance = false;
    token++;
    lods?.drop();
    lods = null;
    loading = null;
    error = "";
    mixer?.stopAllAction();
    mixer = null;
    entries.clear();
    filed.clear();
    coming.clear();
    texts.clear();
    cancelEdit();
    revisions.clear();
    posing = undefined;
    motions?.drop();
    motions = null;
    liftFloor();
    liftFloor = () => {};
    playing = "";
    current = undefined;
    clock = 0;
    // The rig's player, poses and props belong to the VRM given back.
    program = player = standPose = gripPose = undefined;
    fitted = [];
    if (vrm) freeVrm(vrm);
    vrm = null;
    body.position.set(0, 0, 0);
  }

  /** Spring tails live in world space: carry them along when the body jumps, so the hair does not swing. */
  function carrySprings(dx: number, dz: number) {
    if (!dx && !dz) return;
    for (const joint of springs()) for (const tail of [joint._currentTail, joint._prevTail]) tail?.add(v.set(dx, 0, dz));
  }
  /** Each joint the hair and the cloth swing on, with its tail now and a step before. */
  const springs = () => [...(vrm?.springBoneManager?.joints ?? [])] as unknown as { bone: T.Object3D; _currentTail?: T.Vector3; _prevTail?: T.Vector3 }[];

  /** Which round of a walk it is in, and how its hair and cloth hang: what this gives back puts that there again. */
  function keep() {
    const fixed = secondary, restore = fixed?.hold();
    const on = playing,
      was = clock,
      hung = springs().map((j) => ({ j, turn: j.bone.quaternion.clone(), tail: j._currentTail?.clone(), before: j._prevTail?.clone() }));
    return () => {
      if (playing !== on) return;
      if (fixed && fixed === secondary && restore && current) {
        clock = was;
        restore();
        poseAt(0, timeOf(current));
        return;
      }
      if (on && (clock !== was || secondary)) (clock = was), pose(0);
      if (secondary) return;
      for (const { j, turn, tail, before } of hung) {
        j.bone.quaternion.copy(turn);
        if (tail) j._currentTail?.copy(tail);
        if (before) j._prevTail?.copy(before);
      }
    };
  }

  /** A motion that was worked out for this body as a row that plays. */
  const rowOf = (name: string, { clip, speed, aside, way, cycles, loop, on, goes, held, sword, edited }: Solved): Entry => ({
    ...entryOf({ name, label: name, loop, files: [], speed, cycles }, [partOf(clip)]),
    written: true,
    stays: !goes || !held,
    goes,
    aside,
    way,
    on,
    sword,
    edited,
  });

  /** Pose the playing entry at the clock and place the body. */
  function pose(dt: number) {
    const at = picture && picture.entry === current && picture.from === clock && !posing ? picture.at : clock;
    if (secondary && current && !posing) {
      const time = timeOf(current, at);
      secondary.at(Math.min(time, 600));
      return;
    }
    poseAt(dt, at);
  }
  function poseAt(dt: number, clock: number) {
    const e = current;
    if (!e || !mixer || !vrm) return;
    if (program && player) {
      const t = e.loop ? clock % e.dur : Math.min(clock, e.dur);
      const elapsed = e.loop ? clock % (e.dur * e.cycles) : t;
      body.position.z = inPlace ? 0 : program.travel(e.name, elapsed);
      at.z = holder.position.z + body.position.z;
      player.pose(playing, t);
      return;
    }
    const travels = !inPlace && !!(e.speed || e.aside);
    const span = travels ? e.dur * e.cycles : e.dur;
    let t = e.loop ? clock % span : Math.min(clock, e.dur);
    // Which part of a chain, and how far the parts before it carried her.
    let i = 0;
    const carried = new T.Vector3();
    while (i < e.parts.length - 1 && t >= e.parts[i].len) {
      carried.add(e.parts[i].end).sub(e.parts[i].start);
      t -= e.parts[i].len;
      i++;
    }
    const seg = e.parts[i];
    // A cut chain eases out of the move before, which keeps playing past its cut while it fades, so no limb stops dead.
    const prev = i > 0 && e.cuts && t < BLEND ? e.parts[i - 1] : null;
    const w = prev ? T.MathUtils.smoothstep(t, 0, BLEND) : 1;
    for (const p of e.parts) if (p.part !== seg.part && p.part !== prev?.part) p.part.action.stop();
    for (const p of prev ? [prev, seg] : [seg]) if (!p.part.action.isRunning()) p.part.action.reset().play();
    seg.part.action.setEffectiveWeight(w);
    seg.part.action.time = e.loop ? t % seg.part.dur : Math.min(t, seg.len - 1e-4);
    if (prev) {
      prev.part.action.setEffectiveWeight(1 - w);
      prev.part.action.time = Math.min(prev.len + t, prev.part.dur - 1e-4);
    }
    releaseEyes(vrm);
    mixer.update(0);
    if (!prev) eyePose(vrm, seg.part.action.getClip(), seg.part.action.time);
    if (posing?.name === playing) motions?.put(posing.frame);
    if (e.edited?.prop) motions?.sword.hold(e.edited.prop(seg.part.action.time));
    const stays = e.speed || e.aside || e.stays,
      seconds = e.loop ? clock % span : clock;
    /** How far the clip itself has taken it. */
    let [left, ahead]: Way = e.way ? gone(e.way, seg.part.action.time / e.dur) : [0, 0];
    body.position.set(0, 0, 0);
    if (travels) body.position.set((e.aside ?? 0) * seconds, 0, e.speed * seconds);
    else if (e.way && inPlace) body.position.set(-left, 0, -ahead);
    else if (!stays && inPlace) {
      // "Tại chỗ": keep the weight shifts, take out the travel of the hips since the first frame.
      holder.updateMatrixWorld(true);
      hipsAt(v).sub(e.parts[0].start);
      body.position.set(-v.x, 0, -v.z);
    } else if (!stays) {
      const from = prev ? v.copy(prev.end).lerp(seg.start, w) : seg.start;
      body.position.copy(carried).sub(from).add(e.parts[0].start);
    }
    holder.updateMatrixWorld(true);
    // One that nothing holds may begin beside its spot: a second cut begins where the first one may be left.
    if (e.goes) ({ x: left, z: ahead } = e.stays ? hipsAt(v) : hipsAt(v).sub(e.parts[0].start));
    const { x, z } = at;
    at.x = holder.position.x + body.position.x + left;
    at.z = holder.position.z + body.position.z + ahead;
    motions?.sword.at(seg.part.action.time);
    // A jump of more than a stride (a travelled loop going back, a new clip) carries the springs with it.
    if ((!secondary || dt > 0) && Math.hypot(at.x - x, at.z - z) > 0.5) carrySprings(at.x - x, at.z - z);
    vrm.update(dt);
  }

  /** Somebody drives the body from now on: it leaves its place on the stand, and the disc under it is put away. The floor of the stage
   *  goes with it. `ground` lies in the axes in which it is driven, and goes when `give` puts back what was there: the clip, the
   *  moment of it, how the hair hung. */
  function drive(by: Driver, sword: InHand | undefined): { ground: T.Group; give(): void } {
    if (!mixer || !vrm || !motions || lentNow || driver) throw Error(character.name + " cannot be driven now");
    const back = keep(),
      stood = playing ? undefined : vrm.humanoid.getNormalizedPose();
    releaseSprings();
    mixer.stopAllAction();
    vrm.expressionManager?.resetValues();
    body.position.set(0, body.position.y, 0);
    motions.furnish({}, holder);
    motions.sword.hold(sword);
    const ground = motions.axesOn(holder);
    floor.visible = false;
    size.wide = character.size.wide + (sword ? SWORDS : 0);
    driver = by;
    driven(0);
    vrm.springBoneManager?.reset();
    return {
      ground,
      give() {
        if (driver !== by) return;
        driver = null;
        ground.removeFromParent();
        floor.visible = true;
        const to = playing && !playable(playing) ? opens() : playing;
        if (to) play(to);
        else {
          if (stood) vrm!.humanoid.setNormalizedPose(stood);
          still();
        }
        back();
      },
    };
  }
  /** The body so many seconds later, by whoever drives it. */
  function driven(dt: number) {
    motions!.put(driver!.step(dt));
    motions!.sword.at(0);
    const { x, z } = hipsAt(v);
    at.x = holder.position.x + x;
    at.z = holder.position.z + z;
    vrm!.update(dt);
  }

  function rest() {
    driver?.ended();
    if (!vrm || !playing) return;
    if (!player || !standPose) {
      // A model without a rig that came without a clip stands as it came.
      if (character.first) return;
      playing = "";
      current = undefined;
      mixer?.stopAllAction();
      vrm.humanoid.resetNormalizedPose();
      still();
      return;
    }
    playing = "";
    current = undefined;
    // What the player holds comes off; what fit() hung on at rest goes back where it hung (none, one or several props,
    // on any bone or node the project named).
    letGo(player.held);
    putBack(fitted);
    fitted = [];
    vrm.humanoid.setNormalizedPose(standPose);
    still();
  }
  /** A long floor under the whole way, to the side, forward or back. */
  function floorUnder([left, ahead]: Way) {
    floor.scale.set((Math.abs(left) + 2.4) / 2.4, (Math.abs(ahead) + 2.4) / 2.4, 1);
    floor.position.x = left / 2;
    floor.position.z = ahead / 2;
  }
  /** At its place on the stand, with the face and the hair at rest. */
  function still() {
    releaseSprings();
    motions?.furnish({}, holder);
    motions?.sword.hold();
    vrm!.expressionManager?.resetValues();
    body.position.set(0, body.position.y, 0);
    floorUnder([0, 0]);
    at.x = holder.position.x;
    at.z = holder.position.z;
    size.wide = character.size.wide;
    vrm!.update(0);
    vrm!.springBoneManager?.reset();
  }

  function play(name: string) {
    driver?.ended();
    if (!mixer) return false;
    // Solved here and now the first time, so that it stands in its first frame when this is done.
    const e = playable(name);
    if (!e) return false;
    releaseSprings();
    mixer.stopAllAction();
    if (program && vrm && !playing) {
      standPose = vrm.humanoid.getNormalizedPose();
      fitted = takeOff(vrm, rig?.fitted);
      if (player && gripPose) {
        // Back on the points the project declared for them (MotionPlayer.held).
        hold(vrm, player.held);
        vrm.humanoid.setNormalizedPose(gripPose);
      } else {
        vrm.humanoid.resetNormalizedPose();
        player = program.create(vrm);
        gripPose = vrm.humanoid.getNormalizedPose();
      }
    }
    playing = name;
    posing = undefined;
    current = e;
    clock = 0;
    motions?.sword.hold(e.sword);
    const duration = e.dur * e.cycles;
    floorUnder(e.goes && (e.stays || !inPlace) ? e.goes : inPlace ? [0, 0] : program ? [0, program.travel(name, duration)] : (e.way?.at(-1) ?? [(e.aside ?? 0) * duration, e.speed * duration]));
    size.wide = e.sword ? character.size.wide + SWORDS : e.speed || e.aside || e.way ? 1.6 : character.size.wide;
    if (program) size.wide = rig!.width(name);
    pose(0);
    // In its first frame it stands where its seat has to be.
    motions?.furnish(e.on ?? {}, holder);
    if (!program) vrm?.springBoneManager?.reset();
    startSprings();
    return true;
  }

  return {
    at,
    size,
    holder,
    get error() {
      return error;
    },
    get ready() {
      return !!mixer;
    },
    /** The VRM on the spot, once loaded. */
    lookVersion: () => vrm && modelVersion.get(vrm),
    get vrm() {
      return vrm;
    },
    load,
    /** Show another file from now on (another version of the character): the one on the spot is given back, and the
     *  new one loads now if the spot shows, else the next time it does. False when it is the same file. */
    swap(next: () => string | Promise<ArrayBuffer>) {
      if (next === source) return false;
      source = next;
      unload();
      if (holder.visible) void load();
      return true;
    },
    /** The lower levels of the file it shows, nearest first (none: one level at every distance). */
    levels(next: readonly LevelFile[]) {
      if (next.map((l) => l.url).join() === lower.map((l) => l.url).join()) return;
      lods?.drop();
      lods = null;
      lower = next;
      void hang();
    },
    unload,
    rest,
    /** Lend the exact preview rig to a project's fighter (practice capability): posed in the rig's idle, its warm takes
     *  posed once, the body at the origin for the project to parent under its own root. The turntable and its
     *  coordinate system stay behind; only the borrower advances the pose, and `now` says what it plays. give() puts
     *  the body back on the stand at rest. */
    lend(now: () => { name: string; t?: number; dur?: number }): LentRig {
      if (!rig || !program) throw Error(character.name + " has no rig to lend");
      play(rig.idle);
      const motion = player!;
      for (const name of rig.warm) motion.pose(name, 0);
      body.position.setScalar(0);
      holder.visible = false;
      lentNow = now;
      return {
        body,
        player: motion,
        give() {
          holder.add(body);
          holder.visible = true;
          lentNow = null;
          rest();
        },
      };
    },
    show(on: boolean) {
      holder.visible = on;
      key.intensity = on ? 2.2 : key.intensity;
      if (on) void load();
      else rest();
    },
    lift(y: number) {
      at.y = y;
      holder.position.y = y;
    },
    ground(dark: boolean) {
      floorMaterial.color.set(STAND_FLOOR[dark ? "dark" : "light"]);
    },
    clips(): Clip[] {
      const all = mixer ? listed() : [],
        of = (shelf: Listed["shelf"]) => all.flatMap((r) => (r.shelf === shelf ? (clipOf(r) ?? []) : [])),
        own = [...entries].map(([name, e]) => {
          const row = isLost(e) ? rows.find((r) => r.name === name)! : e,
            say = { name, label: row.label, group: row.group ?? character.name };
          return isLost(e) ? { ...say, ...lostRow(e) } : { ...say, fps: e.fps ?? 30, dur: e.dur, ...e.marks };
        });
      return [...of("last"), ...of("base"), ...own, ...of("poses"), ...of("sword"), ...of("project")];
    },
    /** What the row of a motion would say here that is neither in the list nor tried. */
    saysOf: (r: Listed) => (mixer ? clipOf(r) : undefined),
    /** One that it tries, which the list leaves out. */
    hidden(name: string): Clip | undefined {
      const r = more?.tried(),
        open = driver?.clip();
      if (open?.name === name) return open;
      return r?.id === name ? clipOf(r) : undefined;
    },
    opens,
    follow,
    /** A set in somebody's hands, on this body, once all it needs is worked out; and the body in his hands. */
    *handing(set: Moveset): Generator<undefined, Player> {
      const on = motions;
      if (!on) throw Error(character.name + " takes no motions");
      const player = yield* on.handing(set);
      if (motions !== on) throw Error(character.name + " is another file now");
      return player;
    },
    drive,
    /** The clip that grows while somebody plays (Clip.open). */
    open: () => driver?.clip() ?? null,
    /** Once the motion of this name can be played, or is known not to come: its file may still be on its way. */
    settled: async (name: string) => {
      await coming.get(name);
      const row = find(name),
        is = row?.edit ? version(row) : row?.moveset ?? row?.ran ?? filed.get(name);
      if (is && ("moves" in is || "played" in is || "edit" in is || isLaid(is))) await motions?.soon(is);
    },
    /** Its file: the address, or the bytes; "" for one that has none. */
    source: () => source(),
    /** It has motions beside its own rows. */
    takes: !!more,
    /** One it has not is made ready to be tried: its file comes in, where it is not of the library, and a set is put together. */
    async bring(id: string, library: boolean) {
      const set = SETS.find((r) => r.id === id)?.moveset;
      if (set) return motions?.soon(set);
      if (library) return;
      await bring(id, true);
      await this.settled(id);
    },
    /** One of the library or of the project as a file, with what the shelf says of it. */
    fileOf(id: string, said?: Notes["rights"]) {
      const of = basis(id);
      return of && motions && !isLost(of) && !("parts" in of) ? motions.file(of, said) : undefined;
    },
    /** What the library's rules say of one of the library or of the project on this body, once they have read it: nothing where
     *  it breaks none, or where the rules read no such clip. */
    async judged(id: string): Promise<readonly Judged[]> {
      await this.settled(id);
      const of = basis(id);
      return of && motions && !isLost(of) && !("parts" in of || "played" in of) ? motions.judged(of) : [];
    },
    /** A transient pose replaces only the mixer output, at the same clock. The next release bakes the whole revision. */
    poseEdit(frame?: Frame) {
      if (driver || lentNow || !current || !motions || !vrm) return;
      posing = frame ? { name: playing, frame } : undefined;
      pose(0);
    },
    editAxes: () => motions?.axesOn(body),
    cancelEdit,
    /** Build between frames. Until the new action is ready the last good one keeps playing. */
    async prepareEdit(row: Listed, publish: () => boolean) {
      cancelEdit();
      const engine = motions, renderer = mixer;
      if (!engine || !row.edit || !renderer || !vrm) return false;
      const next = engine.changes.binding(row.edit, input);
      if (!next) return false;
      preparing = next;
      await engine.soon(next);
      if (preparing !== next || motions !== engine) return false;
      if (!engine.changes.sameInputs(next, input) || !engine.ready(next)) {
        cancelEdit();
        return false;
      }
      const was = revisions.get(next.id);
      revisions.set(next.id, next);
      preparing = undefined;
      if (!publish()) {
        if (was) revisions.set(next.id, was);
        else revisions.delete(next.id);
        const clip = engine.forget(next);
        if (clip) renderer.uncacheClip(clip);
        return false;
      }
      if (was) {
        const clip = engine.forget(was);
        if (clip) renderer.uncacheClip(clip);
      }
      return true;
    },
    editCurrent(edit: NonNullable<Listed["edit"]>) {
      const was = revisions.get(edit.id);
      return !!was && was.edit === edit && !!motions?.changes.sameInputs(was, input);
    },
    editInput(id: string) {
      const base = input(id);
      return base && motions?.changes.input(base);
    },
    editResult: () => current?.edited,
    clearBody,
    secondary() {
      if (!secondary || driver || lentNow) return;
      return {
        joints: secondary.bones.length, available: secondary.bones.every((b) => springNode.has(b)),
        guarded: !!guards, capsules: guards?.count ?? 0, contacts: guards?.contacts() ?? [],
      };
    },
    async scanSprings(count: number, valid: () => boolean,
      inspect?: (frame: number, actor: T.Object3D, point: T.Vector3) => void) {
      const fixed = secondary, entry = current, guard = guards, motion = motions;
      if (!fixed || !entry?.edited || !guard || !motion) return;
      const same = () => fixed === secondary && entry === current && guard === guards && motion === motions &&
        !posing && !lentNow && !driver && valid();
      const hits: (ReturnType<typeof guard.contacts>[number] & { frame: number })[] = [];
      const done = await fixed.walk(count, keep, same, (frame) => {
        const touched = guard.contacts();
        const room = motion.roomHit();
        if (room) touched.push(room);
        // One deepest point per frame bounds memory even for a ten-minute take.
        if (touched.length) {
          const deepest = touched.reduce((a, b) => a.mm >= b.mm ? a : b);
          if (inspect && vrm) inspect(frame, vrm.scene, deepest.point);
          hits.push({ frame, ...deepest });
        }
      });
      if (done && same()) return hits;
    },
    async bakeSprings(count: number, valid: () => boolean) {
      const fixed = secondary, entry = current;
      if (!fixed || !entry?.edited || fixed.bones.some((b) => !springNode.has(b))) return;
      const same = () => fixed === secondary && entry === current && !posing && !lentNow && !driver && valid();
      const values = await fixed.sample(count, keep, same);
      if (!values || !same()) return;
      return new Map(fixed.bones.map((b, i) => [springNode.get(b)!, values[i]]));
    },
    arms: () => motions?.arms(),
    /** The sword in its hand while a motion with one plays: the grey one, or the character's own weapon. */
    sword: () => motions?.sword.now() ?? null,
    play,
    now(): { name: string; t?: number; dur?: number } {
      if (lentNow) return lentNow();
      if (driver) return { name: driver.clip().name, t: driver.t(), dur: driver.clip().dur };
      const e = current;
      if (!e) return { name: "" };
      // A one-shot clip that has run out reads as ended, so the timeline's loop starts it again.
      if (!e.loop && clock >= e.dur) return { name: "" };
      return { name: playing, t: e.loop ? clock % e.dur : clock, dur: e.dur };
    },
    /** During a camera loan, sample a nearby frame in the same lap. Keep the user's fractional clock and springs. */
    pictureAt(name: string, t: number) {
      const e = current;
      if (!e || playing !== name || driver || lentNow || posing || (!e.loop && clock >= e.dur)) return;
      const restore = keep(),
        sample = { entry: e, from: clock, at: (e.loop ? clock - (clock % e.dur) : 0) + t };
      const back = () => {
        if (picture !== sample) return;
        picture = undefined;
        if (current !== e || sample.from !== clock || driver || lentNow || posing) return;
        try {
          pose(0);
        } finally {
          restore();
        }
      };
      picture = sample;
      try {
        pose(0);
        return back;
      } catch (error) {
        back();
        throw error;
      }
    },
    seek(t: number) {
      const e = current;
      if (!e || driver) return;
      clock = Math.max(0, Math.min(t, e.dur));
      pose(0);
    },
    /** How far a start, a stop or a hop has gone, where "In place" takes that out. */
    taken: (): Way | undefined => (inPlace && current?.way && !driver ? [-body.position.x, -body.position.z] : undefined),
    /** Which round of a walk it is in, and how its hair and cloth hang (apps/studio/subject.ts, keep). */
    keep,
    inPlace(on: boolean) {
      if (inPlace === on) return;
      inPlace = on;
      if (playing && !driver) {
        const time = clock;
        play(playing);
        if (program) {
          clock = time;
          pose(0);
        }
      }
    },
    tick(raw: number, rate: number) {
      if (!holder.visible || !mixer) return;
      // The first frame after loading can carry the whole loading stall.
      const dt = Math.min(raw * rate, 0.1);
      if (!driver) clock += dt;
      if (driver) driven(dt);
      else if (playing) pose(dt);
      else vrm?.update(dt);
      lods?.sync();
    },
    elevation: () => 0,
    closeUp: (): { point: T.Vector3; angle: number } | undefined => undefined,
    top(): number {
      if (program && playing) return rig!.height(playing);
      return size.tall + 0.06;
    },
    head(): number {
      const head = vrm?.humanoid.getNormalizedBoneNode("head");
      if (head) return head.getWorldPosition(v).y;
      return at.y + size.tall * 0.92;
    },
  };
}
