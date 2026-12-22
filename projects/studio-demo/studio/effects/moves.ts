import { say } from "../../../../packages/project-api/words"
import type {Fx} from "../../../../packages/project-api/effects"
// The fighter's entries went with the old fighter on 2026-12-21: the stand-in
// (projects/studio-demo/content/practice/stand-in.ts) has no moves. The construct's two strikes are what is left.
export const FX: Record<"tacet", Fx[]> = {
  tacet: [
    { id: "parry", name: say("Attack to parry", "Đòn đỡ được"), how: say("Yellow warning", "Báo trước vàng"), steps: [[0, (h) => h.play("Strike_Parry")]] },
    { id: "dodge", name: say("Attack to dodge", "Đòn phải né"), how: say("Red warning", "Báo trước đỏ"), steps: [[0, (h) => h.play("Strike_Dodge")]] },
  ],
};
