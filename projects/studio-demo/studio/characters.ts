import { say } from "../../../packages/project-api/words"
import type { Clip, SceneItem } from "../../../packages/project-api/scene"
import type { CharacterEntry, EquipmentModel as Weapon, LentRig, VrmCharacter } from "../../../packages/project-api/characters"
import type { FighterData, FighterEntry, PracticeFighter } from "../../../packages/project-api/practice"
import type { Object3D, Vector3 } from "three"
import { AVATAR } from "./avatar"
import { TA_HOI_YEN } from "../content/characters/ta-hoi-yen"
import { TACET } from "../content/practice/tacet.data"
import { xuyenVu } from "../content/weapons/xuyen-vu"

export const WEAPONS: Weapon[] = [{
  id: "xuyen-vu", name: "Xuyên Vũ", sub: TA_HOI_YEN.name + " · katana", owner: TA_HOI_YEN.id, // words: name
  model() {
    const { sword, saya } = xuyenVu()
    saya.position.x = .125
    const pair = new Group()
    pair.add(sword, saya)
    return pair
  }
}]
import { Group } from "three"

// Studio v2 G9b: the old fighter-only and fighter-free sets became the item sets of projects/studio-demo/content/items.ts, which say what a page loads.
const repo = (e: Omit<CharacterEntry, "origin" | "kind">, kind: CharacterEntry["kind"] = "character"): CharacterEntry => ({ ...e, origin: "repo", kind });

export const CHARACTERS: readonly CharacterEntry[] = [
  repo({
    id: AVATAR.id,
    name: AVATAR.name,
    item: AVATAR.id,
    files: ["public/assets/hiyuki/HIYUKI.glb", "public/assets/hiyuki/katana.glb", "public/assets/hiyuki/saya.glb"],
    rigRoot: "root",
    sockets: ["katana_hip.L", "katana_grip.R"],
    gaze: { head: "head", neck: "neck", eyes: ["eye.L", "eye.R"] },
    spine: { version: "4.1", notes: say("A VRM avatar exported as GLB: 138 bones, 26 expression blendshapes (EA_…) matching the deforms; the katana and saya are attachments of the two slots on katana_hip.L and katana_grip.R.", "Avatar VRM xuất thành GLB: 138 xương, 26 blendshape biểu cảm (EA_…) ứng với deform; katana và saya là attachment của hai slot gắn vào katana_hip.L và katana_grip.R.") },
    notes: say("A VRM avatar made with Charakuru (projects/studio-demo/studio/avatar.ts); not in git, rebuild it by docs/production/assets.md.", "Avatar VRM làm bằng Charakuru (projects/studio-demo/studio/avatar.ts); không có trong git, dựng lại theo docs/production/assets.md."),
  }),
  repo({
    id: TA_HOI_YEN.id,
    equipment: WEAPONS.filter((w) => w.owner === TA_HOI_YEN.id).map((w) => "w:" + w.id),
    name: TA_HOI_YEN.name,
    item: TA_HOI_YEN.id,
    files: [], // Private editor model, outside the public asset manifest.
    rigRoot: "root",
    gaze: { head: "head", neck: "neck", eyes: ["eye.L", "eye.R"] },
    notes: say(`Xie Huiyan v2 · VRM 1.0 from Charakuru. T-pose, 26 blendshapes. Import ${TA_HOI_YEN.file} in Project and keep it on this computer to see it.`, `Xie Huiyan v2 · VRM 1.0 từ Charakuru. Tư thế chữ T, 26 blendshape. Nhập ${TA_HOI_YEN.file} trong Dự án và lưu trên máy để xem.`),
  }),
  repo({
    id: TACET.id,
    name: TACET.name,
    item: TACET.id,
    files: ["public/assets/dummy.glb"],
    notes: say("No skeleton: projects/studio-demo/content/practice/actors.ts builds and moves it in code.", "Không có bộ xương: projects/studio-demo/content/practice/actors.ts dựng và điều khiển nó trong code."),
  }, "boss"),
];

/** The weapons, as equipment. A stand may have an owner without a combat move. */
export const EQUIPMENT: readonly CharacterEntry[] = WEAPONS.map((w) => ({
  id: "w:" + w.id,
  name: w.name,
  kind: "weapon",
  item: "w:" + w.id,
  files: [],
  origin: "repo",
  owner: w.owner,
  notes: w.id === "xuyen-vu"
    ? say("Tạ Hồi Yến's katana · Blade 100 cm, hilt and guard 32 cm. Separate scabbard, hilt wrapped in white silk, a swallow's wing inlaid on the guard.", "Katana của Tạ Hồi Yến · Lưỡi 100 cm, chuôi và hộ thủ 32 cm. Vỏ rời, chuôi quấn lụa trắng, khảm cánh én trên hộ thủ.")
    : say(`${w.sub}. No file of its own: built in apps/studio/weapons.ts.`, `${w.sub}. Không có file riêng: dựng trong apps/studio/weapons.ts.`),
}));
export const ALL: SceneItem[] = [
  // A VRM avatar on a spot of her own (projects/studio-demo/studio/avatar.ts): not in the squad, with her own animation and katana clips.
  { id: AVATAR.id, group: say("Characters", "Nhân vật"), name: AVATAR.name, sub: AVATAR.sub, box: [0, 1.62, 1.1] },
  // A pinned VRM character on a spot of her own (apps/studio/vrm-stand.ts).
  { id: TA_HOI_YEN.id, group: say("Characters", "Nhân vật"), name: TA_HOI_YEN.name, sub: TA_HOI_YEN.sub, box: [0, 1.67, 1.45] },
  { id: TACET.id, group: "Boss", name: TACET.name, sub: say("2 attacks", "2 đòn"), box: [0.2, 2.4, 2.2] },
];
for (const w of WEAPONS) ALL.push({ id: `w:${w.id}`, group: say("Weapons", "Vũ khí"), name: w.name, sub: w.sub, box: [0, 1, 0.5] });
export const BOSSES: string[] = [TACET.id];
// The construct's two strikes, as clips of its fight clock: the warning, the blow and the end are its data's.
const { warn, blow, end } = TACET.strike
export const STRIKES: Clip[] = ["Strike_Parry", "Strike_Dodge"].map((name) => ({ name, dur: end, hits: [blow], swings: [[warn, blow]] }));


export const opponents: readonly (readonly [string,string,string])[] = [
  ["dummy", say("Dummy", "Hình nộm"), say(`${TACET.name} stands in front, never hits back, never falls`, `${TACET.name} đứng trước mặt, không đánh trả, không gục`)],
  [TACET.id, say("Tacet hits back", "Tacet đánh trả"), say(`${TACET.name} hits back: a yellow warning means parry, a red one means dodge`, `${TACET.name} đánh trả: báo trước vàng thì đỡ, đỏ thì né`)],
];

import { fitXuyenVu } from "../content/characters/ta-hoi-yen-fit"

/** The VRM characters (the characters capability): Tạ Hồi Yến, from the model pinned in the project's editor. Her
 *  motion holds Xuyên Vũ in her right hand (the normalized bone) while a take plays (MotionPlayer.held); with
 *  ?equip=xuyen-vu her rest pose holds the fitting copy on the raw hand (Rig.fitted, off while a take plays). */
export function vrms(pinned: (pin:typeof TA_HOI_YEN)=>Promise<ArrayBuffer>): VrmCharacter[] {
  const fitting = new URLSearchParams(location.search).get("equip") === "xuyen-vu"
  return [{
    id:TA_HOI_YEN.id,name:TA_HOI_YEN.name,file:TA_HOI_YEN.file,
    source:()=>pinned(TA_HOI_YEN),rows:[],motion:f=>f,
    size:{tall:1.607,wide:fitting?1.82:1.45},
    rig:{
      group:"Xuyên Vũ",fps:60,idle:"idle",warm:["run","dash","combo"],fitted:["XuyenVu"], // words: name
      fit(model){ if(fitting)fitXuyenVu(model) },
      width:name=>name==="idle"?1.95:name==="run"?2.85:3.3,
      height:name=>name==="combo"||name==="atk3"?2.8:name.startsWith("atk")?2.45:1.72,
      async motion(){
        const m=await import("../content/characters/ta-hoi-yen-motion")
        return {takes:m.yenTakes,travel:m.yenTravel,create:(model)=>{
          const player=m.createYenMotion(model)
          return Object.assign(player,{held:[{prop:player.sword,at:{bone:"rightHand"}}]})
        }}
      }
    },
  }]
}

/** A fighter's module (content/practice/fighters/<id>/fighter.ts): it makes the fighter on the fighter's root `hero`
 *  (the lent body is already under it), facing `target`, from the character the Studio lends and its data file. */
interface FighterModule {
  fighter(o: { hero: Object3D; target: Vector3; rig: LentRig; data: FighterData }): PracticeFighter
}
/** A fighter before the stage exists: its builder also takes the fighter's root and the target, which the practice
 *  room's stage gives it (arena/fight/studio-host.ts), so the Studio never hands either over. */
export interface StageFighter extends Omit<FighterEntry, "build"> {
  build(): Promise<(hero: Object3D, target: Vector3, rig: LentRig) => PracticeFighter>
}
// Studio upgrade U4.6: each folder of content/practice/fighters/ is one fighter of the Phòng tập, its data file
// (data.ts, with the page: the Phòng tập lists it) and its module (fighter.ts, loaded the first time it fights). Nothing
// else names a fighter: a new one is a new folder (its character, the VRM it fights as, is the characters capability's).
const fighterData = import.meta.glob<FighterData>("../content/practice/fighters/*/data.ts", { eager: true, import: "data" })
const fighterModules = import.meta.glob<FighterModule>("../content/practice/fighters/*/fighter.ts")
/** Who fights in the Phòng tập (the practice capability), each on its VRM's stand, with its own motion. */
export function fighters(): StageFighter[] {
  return Object.entries(fighterData).flatMap(([file, data]) => {
    const load = fighterModules[file.replace(/data\.ts$/, "fighter.ts")]
    if (!data.pick || !load) {
      console.warn(`${file}: a fighter needs a pick (command, weapon, help) and a fighter.ts beside it`)
      return []
    }
    return [{
      id: data.id, name: data.name, ...data.pick,
      // The player the stand lends is its motion (vrms() above): the same object, with its weapon. Its body joins the
      // fighter's root; giving it back is the fighter's release.
      build: async () => {
        const { fighter } = await load()
        return (hero, target, rig) => {
          hero.add(rig.body)
          return fighter({ hero, target, rig, data })
        }
      },
    }]
  })
}
