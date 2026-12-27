// Xưởng nhân vật, Rig to Đã xong (HU8): what the checks of the agent's work found (project.json springVerification.warnings,
// written by pipelines/avatar/late/rig.mjs and expressions.mjs). They stop nothing, so they are said here, in the Studio's words:
// the checks write Japanese and English, meant for the agent. A sentence not in the table stands as it is, its language marked.
// tests/studio-avatar-ends.mjs reads the checks' own files, so a new sentence there asks for its words here.
import { t } from "../../lang";
import { h } from "../../ui/dom";
import { effect } from "../../ui/store";
import { faceWords, section, type LateContext, type LateState } from "./state";

/** What each check puts before its sentence, and what it looks at. */
const CHECKS = [
  ["揺れものの動き: ", t("Swaying parts")],
  ["表情の検査: ", t("Expressions")],
  ["視線の検査: ", t("Eye turn")],
] as const;
/** `name` is a part, a chain of swaying bones or an expression; `chain` the bones a part should hang on. */
type Words = (v: { name: string; face: string; chain: string }) => string;
const KNOWN: [RegExp, Words][] = [
  // packages/avatar/spring-physics.mjs: the plan of what sways
  [/^(.+): 揺らすか固定するかの確認がありません。$/, (v) => t("{name}: not decided whether it sways or stays still.", v)],
  [/^部位別の揺れもの計画を保存してください。$|^揺れもの計画の部位を確認してください。$/, () => t("The list of what sways and what stays still is missing or wrong.")],
  [/^(.+): チェーンを指定してください。$/, (v) => t("{name}: it should sway, but no swaying bones are named for it.", v)],
  [/^(.+): 固定する理由を記録してください。$/, (v) => t("{name}: it stays still, and nobody wrote down why.", v)],
  // … and how it moves in the preview VRM
  [/^(.+): 物理ON\/OFFで揺れ骨が動きません。$/, (v) => t("{name}: these swaying bones do not move.", v)],
  [/^(.+): 物理ON\/OFFで頂点が動きません。/, (v) => t("{name}: this part does not sway.", v)],
  [/^(.+): 揺れが発散しています。$/, (v) => t("{name}: the swaying gets out of control.", v)],
  [/^(.+): 書き出したVRMに対象部位がありません。$/, (v) => t("{name}: this part is not in the preview VRM.", v)],
  [/^(.+): 揺れ骨に追従する頂点・部品がありません。$/, (v) => t("{name}: nothing hangs on these swaying bones.", v)],
  [/^(.+): (.+)の揺れ骨ウェイトがありません。$/, (v) => t("{name}: this part does not hang on its swaying bones, {chain}.", v)],
  [/^VRMに必要なSpringBoneがありません。$/, () => t("Some parts should sway, but the preview VRM has no swaying bones.")],
  [/^揺れもの検査にはVRM 1\.0が必要です。$|^SpringBone 1\.0の設定を確認してください。$/, () => t("The swaying was not checked: the preview VRM is not a VRM 1.0 file.")],
  [/^揺れもののコライダー設定が不正です。$|^コライダーグループの参照が不正です。$/, () => t("The shapes that hold the swaying parts off the body are set up wrongly.")],
  [/^揺れ骨の(親子参照が不正です|親子関係が循環しています|参照先がありません)。$/, () => t("The swaying bones of the preview VRM are set up wrongly.")],
  [
    /^(.+): (チェーン名が重複しています|揺れ骨の末端ノードがありません|揺れ骨が複数のチェーンに重複しています|物理パラメーターが不正です|揺れ骨の順序と親子関係が一致しません|経路上の揺れ骨が重複しています|centerは根元またはその祖先を指定してください|コライダーグループがありません)。$/,
    (v) => t("{name}: these swaying bones are set up wrongly.", v),
  ],
  // pipelines/avatar/verify-vrm-expressions.mjs
  [/^VRM has no bound morph expressions$/, () => t("The preview VRM has no expression that moves the face.")],
  [/^Export lost an adopted Expression: (.+)$/, (v) => t("{face}: this expression is missing in the preview VRM.", v)],
  [/^Invalid morph binding: (.+)$/, (v) => t("{face}: this expression moves something that is not in the preview VRM.", v)],
  [/^(?:Expression has no runtime response|Expression targets contain no deformation): (.+)$/, (v) => t("{face}: this expression changes nothing.", v)],
  [/^Nonlinear intermediate response: (.+) \(error .+\)$/, (v) => t("{face}: at half strength it is not halfway there.", v)],
  [/^Nonfinite morph$/, () => t("An expression has numbers that cannot be read.")],
  [/^Procedural expression is not overridden: (.+)$/, (v) => t("{face}: the blink or the mouth shapes still mix into this expression.", v)],
  // pipelines/avatar/verify-gaze.mjs
  [/^VRM の視線が骨の型になっていません。$/, () => t("The preview VRM does not turn the eyes with bones.")],
  [/^VRM に目の骨がありません。$/, () => t("The preview VRM has no eye bones.")],
  [/^目の骨に付いた頂点（瞳）がありません。$/, () => t("The pupils do not hang on the eye bones.")],
  [/^視線を動かしても目の骨が回りません。$/, () => t("The eye bones do not turn.")],
];

function row(warning: string) {
  const check = CHECKS.find(([before]) => warning.startsWith(before));
  const said = check ? warning.slice(check[0].length) : warning;
  for (const [pattern, words] of KNOWN) {
    const m = pattern.exec(said);
    if (m) return h("li", null, words({ name: m[1] ?? "", face: faceWords(m[1] ?? ""), chain: m[2] ?? "" }));
  }
  const as = h("span", { lang: /[぀-ヿ㐀-鿿]/.test(said) ? "ja" : "en" }, said);
  return h("li", null, ...(check ? [check[1], ": "] : []), as);
}

export function checkWarnings(s: LateState, c: LateContext) {
  const list = h("ul", { class: "m-0 flex flex-col gap-1 pl-4 text-sm wrap-anywhere" });
  const root = section("checks", t("Warnings from the checks"), list, h("p", { class: "avl-hint" }, t("They stop nothing: look at these places on the character before you go on.")));
  let key = "";
  effect(() => {
    const d = s.detail(),
      all = d && d.id === c.chosen()?.id ? (d.warnings ?? []) : [];
    root.hidden = !all.length;
    const now = JSON.stringify(all);
    if (now === key) return;
    key = now;
    list.replaceChildren(...all.map(row));
  });
  return root;
}
