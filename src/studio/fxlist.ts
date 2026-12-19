
// Studio VFX list (step 5): each entry plays the move that makes the effect,
// through the same inputs the player uses, so what shows is the game's own VFX.
export interface FxHost {
  /** A game input ("attack", "Shift", "E", "Q", "F", "R"), cooldown and charge refilled; "counter" attacks as after a perfect dodge,
   *  "R2" is Rin's R cast again in a fight (the short take). */
  press(a: string): void;
  /** A string of `n` basic attacks, each pressed as the one before it lets go. */
  string(n: number): void;
  /** Fill a gauge as the old panel's buttons did (Studio v2 G5): "forte" Qin Heart + Cadence, "fly" sword flight, "energy" the R. */
  fill(what: "forte" | "fly" | "energy"): void;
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
  /** Seconds it takes, when it outlasts her clip. */
  lasts?: number;
  /** Needs the target out: it plays round it, or only counts when it lands. */
  target?: boolean;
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

export const FX: Record<"rin" | "qing" | "suhsin" | "colossus" | "tacet", Fx[]> = {
  rin: [
    { id:"chain", name:"Xích Kiếm · Liên kích", how:"Chuột trái ×3", steps:[[0,h=>h.preview("chain")]] },
    { id:"E", name:"Vòng nhật thực", how:"E", steps:[tap("E")] },
    { id:"Q", name:"Echo Slam", how:"Q", steps:[tap("Q")] },
    // The Studio fills Thực before it presses F, so the row is Khai Thực (Eclipse_Open), not Hồi Thực.
    { id:"F", name:"Khai Thực", how:"F khi Thực đầy", steps:[tap("F")] },
    { id:"R", name:"Huyết nhật", how:"R", steps:[tap("R")] },
    { id:"R2", name:"Huyết nhật · bản ngắn", how:"R lần sau trong trận", steps:[tap("R2")] },
    { id:"dodge", name:"Né", how:"Shift", steps:[tap("Shift")] },
    { id:"counter", name:"Phản đòn", how:"Sau khi né", steps:[tap("counter")] },
    { id:"jump", name:"Nhảy", how:"Space", steps:[tap("Space")] },
    concerto,
  ],
  qing: [
    { id: "chain", name: "Stringblade 1→4", how: "Chuột trái ×4", steps: string(4) },
    { id: "E", name: "Severing Note (E)", how: "E", steps: [tap("E")] },
    { id: "Q", name: "Echo (Q)", how: "Q", steps: [tap("Q")] },
    {
      id: "heavy",
      name: "Heavy Stringblade",
      how: "F khi Qin Heart + Cadence đầy",
      steps: [[0, (h) => h.fill("forte")], tap("F", 0.05)],
    },
    {
      id: "trans",
      name: "Chuỗi Ephemeral 1→4",
      how: "Chuột trái ×4 sau Heavy Stringblade",
      steps: [[0, (h) => h.fill("forte")], tap("F", 0.05), [0.3, (h) => h.string(4)]],
      target: true,
    },
    concerto,
    { id: "dodge", name: "Né + phản đòn", how: "Né đúng nhịp rồi chuột trái", steps: [tap("Shift"), tap("counter", 0.32)] },
    { id: "fly", name: "Bay trên kiếm", how: "E trong nhịp 2–3", steps: [[0, (h) => h.fill("fly")]] },
    // Plan B2: the rest of her kit. In flight her attacks are the air string, its third the plunging cut.
    { id: "air", name: "Đánh trên không 1→3", how: "Chuột trái ×3 khi đang bay", steps: [[0, (h) => h.fill("fly")], [0.8, (h) => h.string(3)]] },
    { id: "plunge", name: "Plunge", how: "Space khi đang bay", steps: [[0, (h) => h.fill("fly")], tap("Space", 0.8)] },
    {
      id: "reckoning",
      name: "Heaven's Reckoning",
      how: "Đòn thứ 5 sau chuỗi Ephemeral",
      steps: [[0, (h) => h.fill("forte")], tap("F", 0.05), [0.3, (h) => h.string(5)]],
      target: true,
    },
    {
      id: "R",
      name: "Thiên Sương Vạn Kiếm (R)",
      how: "R khi đầy năng lượng",
      steps: [[0, (h) => h.fill("energy")], tap("R", 0.05)],
    },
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
