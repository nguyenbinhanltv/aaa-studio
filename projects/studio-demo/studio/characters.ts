import type { Clip, SceneItem } from "../../../packages/project-api/scene"
import type { CharacterEntry, EquipmentModel as Weapon, LentRig, VrmCharacter } from "../../../packages/project-api/characters"
import type { FighterEntry, PracticeFighter } from "../../../packages/project-api/practice"
import type { Object3D, Vector3 } from "three"
import { AVATAR } from "./avatar"
import { TA_HOI_YEN } from "../content/characters/ta-hoi-yen"
import { xuyenVu } from "../content/weapons/xuyen-vu"

export const WEAPONS: Weapon[] = [{
  id: "xuyen-vu", name: "Xuyên Vũ", sub: TA_HOI_YEN.name + " · katana", owner: TA_HOI_YEN.id,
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
    spine: { version: "4.1", notes: "Avatar VRM xuất thành GLB: 138 xương, 26 blendshape biểu cảm (EA_…) ứng với deform; katana và saya là attachment của hai slot gắn vào katana_hip.L và katana_grip.R." },
    notes: "Avatar VRM làm bằng Charakuru (projects/studio-demo/studio/avatar.ts); không có trong git, dựng lại theo docs/production/assets.md.",
  }),
  repo({
    id: TA_HOI_YEN.id,
    equipment: WEAPONS.filter((w) => w.owner === TA_HOI_YEN.id).map((w) => "w:" + w.id),
    name: TA_HOI_YEN.name,
    item: TA_HOI_YEN.id,
    files: [], // Private editor model, outside the public asset manifest.
    rigRoot: "root",
    gaze: { head: "head", neck: "neck", eyes: ["eye.L", "eye.R"] },
    notes: `Xie Huiyan v2 · VRM 1.0 từ Charakuru. Tư thế chữ T, 26 blendshape. Nhập ${TA_HOI_YEN.file} trong Dự án và lưu trên máy để xem.`,
  }),
  repo({
    id: "tacet",
    name: "Tacet Construct",
    item: "tacet",
    files: ["public/assets/dummy.glb"],
    notes: "Không có bộ xương: projects/studio-demo/content/practice/actors.ts dựng và điều khiển nó trong code.",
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
    ? "Katana của Tạ Hồi Yến · Lưỡi 100 cm, chuôi và hộ thủ 32 cm. Vỏ rời, chuôi quấn lụa trắng, khảm cánh én trên hộ thủ."
    : `${w.sub}. Không có file riêng: dựng trong apps/studio/weapons.ts.`,
}));
export const ALL: SceneItem[] = [
  // A VRM avatar on a spot of her own (projects/studio-demo/studio/avatar.ts): not in the squad, with her own animation and katana clips.
  { id: AVATAR.id, group: "Nhân vật", name: AVATAR.name, sub: AVATAR.sub, box: [0, 1.62, 1.1] },
  // A pinned VRM character on a spot of her own (apps/studio/vrm-stand.ts).
  { id: TA_HOI_YEN.id, group: "Nhân vật", name: TA_HOI_YEN.name, sub: TA_HOI_YEN.sub, box: [0, 1.67, 1.45] },
  { id: "tacet", group: "Boss", name: "Tacet Construct", sub: "2 đòn", box: [0.2, 2.4, 2.2] },
];
for (const w of WEAPONS) ALL.push({ id: `w:${w.id}`, group: "Vũ khí", name: w.name, sub: w.sub, box: [0, 1, 0.5] });
export const BOSSES: string[] = ["tacet"];
// The construct's two strikes, as clips of its fight clock.
export const STRIKES: Clip[] = [
  // The warning from 0.25 s, the blow at 1.14 s.
  { name: "Strike_Parry", dur: 1.25, hits: [1.14], swings: [[0.25, 1.14]] },
  { name: "Strike_Dodge", dur: 1.25, hits: [1.14], swings: [[0.25, 1.14]] },
];


export const opponents: readonly (readonly [string,string,string])[] = [
  ["dummy", "Hình nộm", "Tacet Construct đứng trước mặt, không đánh trả, không gục"],
  ["tacet", "Tacet đánh trả", "Tacet Construct đánh trả: báo trước vàng thì đỡ, đỏ thì né"],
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
      group:"Xuyên Vũ",fps:60,idle:"idle",warm:["run","dash","combo"],fitted:["XuyenVu"],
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

type YenMotion = ReturnType<typeof import("../content/characters/ta-hoi-yen-motion").createYenMotion>
/** A fighter before the stage exists: its builder also takes the fighter's root and the target, which the practice
 *  room's stage gives it (arena/fight/studio-host.ts), so the Studio never hands either over. */
export interface StageFighter extends Omit<FighterEntry, "build"> {
  build(): Promise<(hero: Object3D, target: Vector3, rig: LentRig) => PracticeFighter>
}
/** Who fights in the Phòng tập (the practice capability): Tạ Hồi Yến, on her VRM's stand, with her own motion. */
export function fighters(): StageFighter[] {
  return [{
    id:TA_HOI_YEN.id,name:TA_HOI_YEN.name,
    command:"practice.hoiYen",weapon:"Kiếm Xuyên Vũ",
    help:"WASD để chạy, Shift để lướt. Bấm chuột trái từng nhát hoặc giữ để chém liên tiếp 3 nhát.",
    // The player the stand lends is her motion (vrms() above): the same object, with its sword. Her body joins the
    // fighter's root; giving it back is the fighter's release.
    build:async()=> {
      const {yenFighter}=await import("../content/practice/ta-hoi-yen")
      return (hero,target,rig)=>{
        hero.add(rig.body)
        return yenFighter(hero,target,rig.player as YenMotion,rig.give)
      }
    }
  }]
}
