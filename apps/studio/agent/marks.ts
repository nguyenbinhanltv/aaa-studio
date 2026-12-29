// What an agent may do with each command of the Studio in a window the user opened to it (docs/planning/agent-access.md,
// AX6), and what the command takes. A command without a mark here is refused, and `node tests/studio-agent.mjs` fails on
// one, and on a mark whose command went.
//   look   changes only what the window shows: the place, the camera, what plays, panels, measuring
//   edit   changes the user's work in the window, which they undo with Ctrl+Z and save themselves; the project has to be
//          open to agents too ("Agents may edit this project")
//   never  not for an agent, with the reason
// Written for a model to read, so in English only.
export type Use = "look" | "edit" | "never";
export interface Mark {
  use: Use;
  /** What run() takes; none for a command that takes nothing. */
  takes?: string;
  /** It does nothing of use without it. */
  needs?: boolean;
  /** Why not, and what to do instead. */
  why?: string;
}

const ON = "true or false; without it, the other one";
const NUMBER = "a number";
/** A command of an effect room: its choices are the words on the room's buttons, which window_state lists. */
const ROOM = "the words on one of the room's buttons, or the number or true/false of its field; without it, its only button";

/** Command: what it takes. Words that say what happens "without it" are of one that can be left out. */
const LOOK: Record<string, string> = {
  // Where the window is
  "item.choose": "the id of an item",
  "ws.show": "character, animation, motions, vfx, sfx, library, arena or charakuru",
  "ws.character": "", "ws.charakuru": "", "ws.animation": "", "ws.motions": "", "ws.vfx": "", "ws.sfx": "", "ws.library": "", "ws.arena": "",
  "ui.show": "the id of a panel or a tab; or one setting, row:shader:<material>|<uniform> or row:rig:<mesh>|<blend shape>", "ui.toggle": "the id of a panel or a tab",
  "panel.toggle": "browser, inspector or dock", "panels.toggle": "",
  "perf.hud": ON,
  "char.assets": "",
  "notes.filter": "a state of the notes", "notes.go": "the id of a note",
  // The camera and the stage
  "camera.shot": "the id of a camera angle", "camera.spin": "",
  "camera.from.front": "", "camera.from.right": "", "camera.from.left": "", "camera.from.behind": "", "camera.from.above": "", "camera.all": "", "camera.flat": "",
  "camera.left": "", "camera.right": "", "camera.up": "", "camera.down": "", "camera.closer": "", "camera.away": "",
  "camera.move.left": "", "camera.move.right": "", "camera.move.up": "", "camera.move.down": "", "camera.closeTo": "left_arm, right_arm, left_hand, right_hand or feet",
  "arena.neutral": "", "arena.ink": "", "arena.legacy": "", "arena.ground": "light or dark; without it, the other one", "scene.backdrop": "studio or arena",
  "scene.bloom": ON, "scene.quality": "the word of a sharpness; without it, the next one",
  "arena.hitstop": ON, "arena.shake": "a number from 0 to 1; without it, on or off",
  "fx.dummy": "",
  // What plays
  "play.toggle": "", "play.replay": "", "play.speed": "1, 0.5 or 0.25", "play.loop": "", "play.still": "",
  "clip.play": "the name of a clip", "clip.prev": "", "clip.next": "",
  "time.back": "", "time.forward": "", "time.back10": "", "time.forward10": "", "time.start": "", "time.end": "", "time.markNext": "", "time.markPrev": "",
  "time.goto": "the number of a frame", "time.mark": "which mark of the clip, from 0", "time.effect": "", "time.effectOpen": "the id of a placed effect", "time.sound": "", "time.soundOpen": "the id of a placed sound",
  "fx.play": "the id of a move", "fx.slow": '{"id": "<move>", "rate": 0.5}', "fx.loop": "the id of a move", "fx.again": "",
  "vfx.goto": "the number of a frame", "vfx.resume": "", "vfx.outcome": "hit, miss or cancel", "vfx.layer": '{"id": "<layer>", "on": true}', "vfx.pick": "the id of an effect source", "vfx.parts": "the id of a move",
  "vfx.room.open": "the id of a room", "vfx.cast.eclipse-13": "", "vfx.cast.crystal-prism-slash": "", "vfx.cast.crimson-starburst-leap": "", "vfx.cast.close": "", "vfx.vendor": "", "skill.show": "",
  // The effect library
  "lib.grid": "", "lib.search": "words", "lib.group": "the id of a group", "lib.filter": '{"kind": "<filter>", "value": "<value>"}', "lib.filter.clear": "",
  "lib.pick": "the id of an effect", "lib.room": "the id of an effect; without it, the chosen one", "lib.placed": "the id of a placed effect",
  // The motion library: its cards. A motion is tried by the user
  "motions.grid": "", "motions.search": "words", "motions.group": "the id of a group: base, poses, project, or one within a shelf such as poses:standing",
  // Sounds, looked at only
  "version.show": "the id of a kept version", "version.view": "over, beside or off", "version.effects": ON, "version.go": "the row of what is different, from 0", "version.note": "the id of a note",
  "sfx.pick": "the id of a sound", "sfx.placed": "the id of a placed sound", "sfx.measure": "",
  // A part of the Studio that did not open, once more
  "lib.load": "", "motions.load": "", "sfx.load": "", "dossier.load": "",
  // Looking closer
  "rig.skeleton": "", "rig.sockets": "", "rig.gaze": "", "rig.mode": "the id of a mode", "rig.weights": "", "rig.reread": "", "rig.wire": "", "rig.clay": "", "rig.face": "",
  "parts.toggle": "the id of a part", "parts.only": "the id of a part; once more brings all of them back", "parts.all": "",
  "measure.ruler": "", "measure.live": "", "measure.dark": "", "measure.run": "",
  "motion.record": "", "motion.scanAll": "", "motion.trail": "", "shader.scan": "",
  "shader.find": "words of a setting's name", "shader.heldOnly": ON, "shader.all": "", "rig.find": "words of a blend shape's name", "rig.heldOnly": ON, "rig.all": "",
  "motion.review": "",
  "motion.faults": "", "motion.fault": "the number of a row of the last check, from 0, the worst first", "motion.showMeant": ON,
  "anim.markers.bones": ON, "anim.markers.feet": ON, "anim.markers.add": "the name of a bone", "anim.markers.remove": "the name of a bone", "anim.markers.bake": "",
  "anim.attach": "the id of a clip in the list of the Clip tab", "anim.detach": "",
  "perf.measureAll": "", "compare.against": "", "compare.twice": "", "compare.step": "which step, from 0", "compare.diff": "", "compare.zoom": "",
  "ref.mode": "side, over or off", "ref.diff": "", "ref.follow": "", "ref.step": "1 or -1",
  // The Character workshop, looked at only
  "avatar.pick": "the id of a character", "avatar.step": "the id of a step", "avatar.stepPrev": "", "avatar.stepNext": "",
  "avatar.sourceZoom": "fit, + or -", "avatar.image": "the key of an image", "avatar.imageBack": "", "avatar.imagePrev": "", "avatar.imageNext": "", "avatar.compare": "", "avatar.over": "", "avatar.overMix": "a number from 0 (the picture) to 1 (the model)",
  "avatar.before": "other (before the last job, or after it once it was taken back) or now",
  "avatar.meshPart": "head or body", "avatar.meshSpin": "", "avatar.meshFront": "", "avatar.meshWire": "", "avatar.part": "head or body", "avatar.guides": "", "avatar.guideView": "front or side",
  "avatar.rigBones": "", "avatar.rigSprings": "", "avatar.rigJoint": "the id of a joint", "avatar.rigStance": "the id of a pose: down, up, forward, elbows, squat, leg, turned, or fist (only with finger bones in the VRM)", "avatar.rigReset": "", "avatar.rigShake": "",
  "avatar.face": "the name of an expression", "avatar.faceStrength": "a number from 0 to 1", "avatar.faceSay": "", "avatar.faceBlink": ON, "avatar.gaze": "the id of a direction", "avatar.gazeRange": NUMBER,
  "avatar.motion": "the id of a motion", "avatar.motionPlay": "",
  // An open effect room
  "room.rose.peak": ROOM, "room.rose.reset": ROOM, "room.stage": ROOM, "room.scene": ROOM, "room.variant": ROOM, "room.contact": ROOM, "room.hero": ROOM, "room.home": ROOM, "room.brush": ROOM, "room.tile": ROOM, "room.sheet": ROOM,
  "room.motion": ROOM, "room.moment": ROOM, "room.key": ROOM, "room.quality": ROOM, "room.onion": ROOM, "room.gray": ROOM, "room.mask": ROOM, "room.review": ROOM, "room.bench": ROOM, "room.find": ROOM, "room.sockets": ROOM,
  "room.again": ROOM, "room.center": ROOM, "room.view": ROOM, "room.anim": ROOM, "room.backdrop": ROOM, "room.filter": ROOM, "room.sample": ROOM, "room.cast.reset": ROOM, "room.cast.beat": ROOM,
  // A dossier of an effect
  "dossier.refresh": "", "dossier.open": "<character>/<effect>", "dossier.part": "the id of a part", "dossier.seek": "the number of a frame", "dossier.gray": "",
};

const EDIT: Record<string, string> = {
  "motion.propose": '{"project":"<id>","item":"figure","clip":"stand-1","revision":"<motion.review>","request":"unique-id","changes":[{"op":"pin","bone":"leftFoot","frame":2,"to":15,"floor":true}]}. Up to 8 changes, 60 Hz, to exclusive. Also offset (metres XYZ), layer (clip, mask, weight), retime (rate) or fit (views, OpenPose JSON, no to). Review only. The user accepts and keeps it.',
  "lib.place": '{"again": true} for a second one of the same effect; without it, the chosen effect',
  "sfx.place": "", "sfx.variant": "which take, from 0; the chosen sound on the clip has it from then on", "sfx.start": "the number of a frame", "sfx.loud": "a number of per cent, from 0 to 200", "sfx.unplace": "the id of a placed sound; without it, the chosen one",
  "lib.start": '{"clip": "<clip>", "frame": 20}; the clip null for every clip',
  "ref.match": "", "ref.nudge": "1 or -1", "ref.fill": "",
  "clip.useAs": "the name of a motion of the character, which then stands in it, or no longer when it did; without it, the one on the bar", "clip.up": "the name of a motion of the character; without it, the one on the bar", "clip.down": "the name of a motion of the character; without it, the one on the bar",
  "clip.takeOut": "the name of a motion the project gave the character; without it, the one on the bar", "clip.arms": "centimetres from 0 to 20; without it, as measured on the clothes",
  "lib.unplace": "the id of a placed effect; without it, the chosen one",
  "lib.anchor": '{"kind": "pos | socket | tip | hilt | clip", "bone": "<bone>", "offset": [0, 0, 0], "scale": 1}',
  "lib.tweak": '{"key": "<setting>", "value": 1, "at": 0}', "lib.tweak.reset": "",
  "skill.layer": '{"id": "<layer>", "on": true}', "skill.gain": NUMBER, "skill.hold": "a number from 0 to 1; null gives it back", "skill.seed": "a whole number",
  "skill.ramp": "the points of the speed curve", "skill.rampReset": "", "skill.preset": "the name of a skill preset",
  "shader.preset": "the name of a shader preset", "shader.release": '{"key": "<material>", "name": "<uniform>"}', "shader.releaseAll": "", "shader.before": "true, then false",
  "rig.release": '{"mesh": "<mesh>", "name": "<blend shape>"}',
  "room.element": ROOM, "room.cut": ROOM, "room.fov": ROOM, "room.source": ROOM, "room.blend": ROOM, "room.second": ROOM, "room.curve": ROOM, "room.hue": ROOM, "room.power": ROOM, "room.preset": ROOM,
  "room.tint": ROOM, "room.accent": ROOM, "room.strike": ROOM, "room.spread": ROOM, "room.edge": ROOM, "room.history": ROOM, "room.flow": ROOM, "room.force": ROOM, "room.variantReset": ROOM,
  "room.theme": ROOM, "room.tone": ROOM, "room.emission": ROOM, "room.speed": ROOM, "room.count": ROOM, "room.limit": ROOM, "room.shape": ROOM, "room.roll": ROOM,
};

/** The reason, and the commands it holds for; `practice.*` is every other one with such a name, as a project brings one for
 *  each of its fighters. */
const NEVER: [why: string, commands: string][] = [
  ["The user controls the local draft, import and deletion.", "clip.edit clip.dropEdit edit.change edit.inspect"],
  ["The Studio stays silent while an agent uses it.", "audio.mute audio.mixMute sfx.play sfx.stop sfx.perform sfx.toggle sfx.auto room.cast.sfx"],
  ["It is a setting of the user's own.", "lang.next lang.set theme.next theme.set keys.single rail.labels scene.reduceFlash arena.follow tree.view"],
  [
    "It is for the hand at the keyboard and the mouse.",
    "guide.close guide.here guide.all guide.toggle docs.open palette.open find.open list.next list.prev region.next region.prev ui.escape tree.fold tree.clearFind clip.clearFind clip.addClear vfx.clearFind sfx.clearFind table.sort " +
      "measure.line measure.setTall ref.fit pad.erase pad.undo pad.reset pad.size pad.shade pad.channel",
  ],
  ["It would take back what the user did. undo_changes takes back what your own tools changed.", "history.undo history.redo"],
  ["The user tries a motion on the character, and says whether it stays.", "motions.try clip.add clip.keep clip.back clip.tryNext clip.tryPrev clip.give"],
  ["Which videos stay with the project, and whether an agent may see them, is the user's to say.", "ref.keep ref.agents"],
  ["It ends work or clears results of the user's.", "task.cancel motion.clear perf.clear char.drop ref.close room.drop"],
  ["Playing a character with the keys and the mouse, and what was played last, are the user's.", "control.take control.leave control.last"],
  ["The fight in the Training room is the user's to play.", "practice.* practice.enter practice.leave practice.swap practice.opponent practice.hud practice.standIn fight.reset"],
  ["Only the user opens this window to an agent, and the agent leaves it alone.", "agent.window agent.stop"],
  ["With it the user asks an agent for something; you are asked already.", "agent.ask agent.connect"],
  ["Saving is the user's. Your own tools save what they change: see read_settings.", "project.edit project.save project.saves"],
  ["It closes the window to you, and what the user has not saved may go with it. Ask the user to reload.", "page.reload"],
  ["Use the tools add_note and answer_note.", "notes.open notes.save notes.unmark notes.close"],
  ["The user decides on an answered note.", "notes.accept notes.reopen notes.dismiss"],
  ["Which place of the motion check is meant is the user's to say.", "motion.meant"],
  ["It opens a menu on the user's picture. ui.show goes to a material's settings or a blend shape itself.", "pick.menu"],
  ["Use the tool save_preset, kind skill.", "skill.savePreset skill.removePreset"],
  ["A profile is tried and kept by a person on this local VRM.", "shader.profile"],
  ["Use the tool save_preset, kind shader.", "shader.savePreset shader.removePreset"],
  ["Use the tool take_picture.", "qa.shot qa.sequence room.capture"],
  ["The tool take_video makes a film, in a browser of its own.", "video.open video.record video.save"],
  ["Which version of a character the project uses is the user's to choose.", "char.version"],
  ["It overwrites the pictures the user compares with.", "compare.save compare.addFrame"],
  ["Which versions of a clip are kept to compare with is the user's to say.", "version.keep version.drop"],
  ["It takes the user's clipboard. The answers of these tools have the link and the values.", "link.copy notes.link lib.copy lib.tweak.copy"],
  [
    "It reads or writes a file of the user's.",
    "char.open clip.open ref.open version.file clip.saveFile clip.sides model.download shader.download skill.download skill.open perf.save notes.export qa.export qa.import pad.export pad.import room.vat room.track room.graphSave room.graphLoad room.presetSave room.presetLoad room.report " +
      "room.variantSave room.variantLoad room.field room.name room.save room.export room.import",
  ],
  ["A dossier is written by the scripts of the skill $aaa-combat-vfx.", "dossier.job dossier.perf dossier.core dossier.create dossier.saveBrief dossier.saveSpec dossier.layerAdd dossier.layerDel dossier.measure dossier.stills"],
  [
    "In the Character workshop the user changes a character, or hands a step to an agent (workshop_status).",
    "wizard.* avatar.stop avatar.recopy avatar.closeRequest avatar.freeSkill avatar.freeAttach avatar.redoAttach avatar.create avatar.duplicate avatar.rename avatar.delete avatar.import avatar.ask avatar.remake avatar.review avatar.finish avatar.takeBack avatar.exportVrm " +
      "avatar.exportKit avatar.sourcePick avatar.meshSource avatar.meshFile avatar.meshTurn avatar.tryPart avatar.toMeshes avatar.markTool avatar.markColor avatar.whole avatar.markDelete avatar.marksClear avatar.propSet avatar.propReset " +
      "avatar.rigInspect avatar.corrective avatar.measure avatar.guideSet avatar.guideReset avatar.motionAdd",
  ],
];

const marks = new Map<string, Mark>();
for (const [use, list] of [["look", LOOK], ["edit", EDIT]] as const) for (const [id, takes] of Object.entries(list)) marks.set(id, { use, ...(takes && { takes, needs: !takes.includes("without it") }) });
for (const [why, ids] of NEVER) for (const id of ids.split(" ")) marks.set(id, { use: "never", why });

export const markOf = (id: string) => marks.get(id) ?? marks.get(id.split(".")[0] + ".*");
