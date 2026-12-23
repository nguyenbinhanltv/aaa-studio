// The fight's own keys that no fighter's help line names: they work whoever fights (FIGHT_KEYS in
// studio/arena/fight/flags.ts; the lock-on is input.ts there, free look packages/renderer/freelook.ts). The middle mouse
// button locks on too. The Studio lists them in its guide and on the fight's bar.
import { say } from "../../../../packages/project-api/words";

export const KEYS: readonly (readonly [key: string, what: string])[] = [
  ["Tab", say("Lock on or off", "Khóa hoặc thả mục tiêu")],
  ["Alt", say("Free look on or off", "Bật hoặc tắt nhìn tự do")],
];
