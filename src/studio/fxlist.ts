import type { Kit } from "./clips";

// Studio VFX list (step 5): each entry plays the move that makes the effect,
// through the same inputs the player uses, so what shows is the game's own VFX.
export interface FxHost {
  /** A game input ("attack", "Shift", "E", "Q", "F", "R"), cooldown and charge refilled; "counter" attacks as after a perfect dodge. */
  press(a: string): void;
  /** A string of `n` basic attacks, each pressed as the one before it lets go. */
  string(n: number): void;
  /** Click one of the game's debug buttons by id (kit fills, flight, blades); they stay in the hidden #panel. */
  click(id: string): void;
  /** The old inspector demos ("chain", "counter", "parry", ...). */
  preview(kind: string): void;
  /** Suhsin's next attack, started on the fight clock with its own VFX. */
  foxAttack(name: string, parry: boolean): void;
  /** One of the construct's strikes: parried (gold) or dodged (red). */
  strike(parry: boolean): void;
  /** The fighter comes in on a full Concerto. */
  entrance(): void;
}
type Step = [at: number, run: (h: FxHost) => void];
export interface Fx {
  id: string;
  name: string;
  /** What the player does to get it. */
  how: string;
  steps: Step[];
  /** Only in this kit of Rin's; without it, in both. */
  kit?: Kit;
  /** Seconds it takes, when it outlasts her clip. */
  lasts?: number;
  /** Needs the target out: it plays round it, or only counts when it lands. */
  target?: boolean;
  /** Puts Rin into the Sovereign form (the studio follows). */
  toSovereign?: boolean;
}

const tap = (a: string, at = 0): Step => [at, (h) => h.press(a)];
const string = (n: number): Step[] => [[0, (h) => h.string(n)]];

const concerto: Fx = {
  id: "concerto",
  name: "Ra sân (Concerto đầy)",
  how: "Đổi sang khi Concerto của người trước đầy",
  steps: [[0, (h) => h.entrance()]],
};

const foxAttack = (name: string, parry: boolean): Step[] => [[0, (h) => h.foxAttack(name, parry)]];

export const FX: Record<"rin" | "sov" | "qing" | "kaede" | "suhsin" | "colossus" | "tacet", Fx[]> = {
  rin: [
    { id: "chain", name: "Chuỗi đánh thường 1→4", how: "Chuột trái ×4", steps: [[0, (h) => h.preview("chain")]] },
    { id: "E", name: "Rift Dash (Resonance)", how: "E", steps: [tap("E")] },
    { id: "Q", name: "Echo Slam", how: "Q", steps: [tap("Q")] },
    { id: "skill", name: "Katana Skill", how: "E khi đứng sát mục tiêu", steps: [tap("E")], target: true, kit: "dual" },
    { id: "F", name: "Đòn nặng Katana", how: "F", steps: [tap("F")], kit: "dual" },
    { id: "forte", name: "Forte (thanh nạp đầy)", how: "F", steps: [tap("F")], kit: "classic" },
    { id: "dodge", name: "Né + phản đòn", how: "Shift rồi chuột trái", steps: [[0, (h) => h.preview("counter")]] },
    { id: "parry", name: "Đỡ đòn", how: "Chuột trái đúng nhịp", steps: [[0, (h) => h.preview("parry")]] },
    { id: "blades", name: "3 Sigil Blade", how: "Kit", steps: [[0, (h) => h.click("kitBlades")]], target: true, kit: "dual" },
    concerto,
    {
      id: "transform",
      name: "Biến hình Sovereign (cảnh)",
      how: "R khi đầy năng lượng",
      steps: [[0, (h) => h.click("kitEnergy")], tap("R", 0.05)],
      toSovereign: true,
      kit: "dual",
    },
    { id: "R", name: "Resonance Liberation (cảnh)", how: "R", steps: [tap("R")], kit: "classic", lasts: 3.2 },
  ],
  sov: [
    { id: "chain", name: "Chuỗi Sovereign", how: "Chuột trái ×4", steps: string(4) },
    { id: "E", name: "Skill Sovereign", how: "E", steps: [tap("E")] },
    { id: "Q", name: "Echo (Sovereign)", how: "Q", steps: [tap("Q")] },
    { id: "F", name: "Đòn nặng Sovereign", how: "F", steps: [tap("F")] },
    { id: "dodge", name: "Né (Sovereign)", how: "Shift", steps: [tap("Shift")] },
    {
      id: "skyrend",
      name: "Skyrend (tuyệt kỹ, cảnh)",
      how: "R khi đủ 120 Zeal",
      steps: [[0, (h) => h.click("kitZeal")], tap("R", 0.05)],
      lasts: 5,
    },
  ],
  qing: [
    { id: "chain", name: "Stringblade 1→4", how: "Chuột trái ×4", steps: string(4) },
    { id: "E", name: "Severing Note (E)", how: "E", steps: [tap("E")] },
    { id: "Q", name: "Echo (Q)", how: "Q", steps: [tap("Q")] },
    {
      id: "heavy",
      name: "Heavy Stringblade",
      how: "F khi Qin Heart + Cadence đầy",
      steps: [[0, (h) => h.click("fillForte")], tap("F", 0.05)],
    },
    {
      id: "trans",
      name: "Chuỗi Ephemeral 1→4",
      how: "Chuột trái ×4 sau Heavy Stringblade",
      steps: [[0, (h) => h.click("fillForte")], tap("F", 0.05), [0.3, (h) => h.string(4)]],
      target: true,
    },
    concerto,
    { id: "dodge", name: "Né + phản đòn", how: "Né đúng nhịp rồi chuột trái", steps: [tap("Shift"), tap("counter", 0.32)] },
    { id: "fly", name: "Bay trên kiếm", how: "E trong nhịp 2–3", steps: [[0, (h) => h.click("fly")]] },
    {
      id: "R",
      name: "Billows Beneath Heaven (Liberation)",
      how: "R khi đầy năng lượng",
      steps: [[0, (h) => h.click("fillEnergy")], tap("R", 0.05)],
    },
  ],
  kaede: [
    { id: "chain", name: "Chuỗi lưỡi hái 1→4", how: "Chuột trái ×4", steps: string(4) },
    { id: "E", name: "Đòn nặng", how: "E", steps: [tap("E")] },
    { id: "Q", name: "Echo (Q)", how: "Q", steps: [tap("Q")] },
    { id: "R", name: "Crimson Harvest (tuyệt kỹ)", how: "R khi thanh Resonance đầy", steps: [tap("R")] },
    { id: "dodge", name: "Né (để lại dư ảnh)", how: "Shift", steps: [tap("Shift")] },
    { id: "jump", name: "Nhảy và tiếp đất", how: "Space", steps: [tap("Space")] },
    concerto,
  ],
  suhsin: [
    { id: "claw", name: "Claw Arc (đỡ được)", how: "Đòn vàng", steps: foxAttack("Fox_Claw_Arc", true) },
    { id: "dash", name: "Acrobatic Dash", how: "Đòn đỏ, phải né", steps: foxAttack("Fox_Acrobatic_Dash", false) },
    { id: "summon", name: "Summon Burst", how: "Đòn đỏ", steps: foxAttack("Fox_Summon_Burst", false) },
    { id: "spirit", name: "Spirit Unleash", how: "Đòn đỏ (khi khóa chặt)", steps: foxAttack("Fox_Spirit_Unleash", false) },
  ],
  colossus: [],
  tacet: [
    { id: "parry", name: "Đòn đỡ được", how: "Báo trước vàng", steps: [[0, (h) => h.strike(true)]] },
    { id: "dodge", name: "Đòn phải né", how: "Báo trước đỏ", steps: [[0, (h) => h.strike(false)]] },
  ],
};
