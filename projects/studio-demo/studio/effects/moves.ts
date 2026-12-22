import type {Fx} from "../../../../packages/project-api/effects"
// The fighter's entries went with the old fighter on 2026-12-21: the stand-in
// (projects/studio-demo/content/practice/stand-in.ts) has no moves. The construct's two strikes are what is left.
export const FX: Record<"tacet", Fx[]> = {
  tacet: [
    { id: "parry", name: "Đòn đỡ được", how: "Báo trước vàng", steps: [[0, (h) => h.play("Strike_Parry")]] },
    { id: "dodge", name: "Đòn phải né", how: "Báo trước đỏ", steps: [[0, (h) => h.play("Strike_Dodge")]] },
  ],
};
