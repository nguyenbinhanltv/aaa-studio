---
name: avatar-spring-setup
description: "Steps 3 and 4 of a rigging request: after the weight transfer, put the hair back, set up the swaying bones, weights and collisions of hair and clothes, and finish the review VRM. The user judges the look in the Studio. The instructions are in Japanese."
---

# 揺れもの

リギング依頼（[avatar-rigging](../avatar-rigging/SKILL.md)）で、`node pipelines/avatar/rig.mjs weights CHARACTER` の後に行います。作業用の Blend は `work/character.blend`（ウェイト転送の結果）です。全身の既存の骨・体のウェイト・材質・UV を保ちます。目の骨・視線（LookAt）・表情キーはここでは触りません（視線と表情は、次の表情の依頼で作ります）。

形と範囲の判断と編集は Computer Use（Blender の画面）、確定した骨列・ウェイトの繰り返し処理と保存はスクリプトで行います。**見た目が良いかどうかで止まりません。** めり込み・揺れの強さ・根元の見え方は、ユーザーがリギングと動作確認の画面で判断します。エージェントの目視の合格を完了の条件にせず、見た目の自動修正の繰り返しもしません。

## 流れ

1. **髪を戻す**：キャラクターの髪の部位（`project.json` の `hair`）を `pipelines/avatar/charakit-project/import_models.py` の `import_models(project.json, {'hair'})` で頭身の配置ごと読み込み、正面・横・背面で位置を確かめて、根元を頭へ固定します。
2. **揺らす範囲を決める**：長い髪・前髪・スカート・リボン・ストラップなど、必要な範囲だけを分けて揺らします。チェーンの根元・末端・親の骨・対象の頂点は、モデルを見て決めます。名前や近さで推測せず、ほかのモデルの骨名や座標を使い回しません。
3. **骨とウェイト**：根元は固定し、末端へなめらかにウェイトをつなぎます。左右で近い部品へ誤って移っていないかを確かめます。インストール済みの VRM Add-on で VRM 1.0 の骨対応・揺れ骨・必要なコライダー（頭・胸・腰・脚など）を設定します。知らない API を推測で実行しません。
4. **登録**：作った骨列と対象メッシュを `pipelines/avatar/spring-setup.py` の `setup` で登録します（下）。髪・袖・ベール・スカート・リボン・ストラップなど、すべての対象を「揺らす」か「固定する」のどちらかで記録します。固定には確かめた理由を書きます。
5. **スカート**があるときは、[スカート用コライダー](references/collider-application.md)（配置は [skirt-placement](references/skirt-placement.md)）で太もものカプセルとチェーンごとの球の壁を設定します。どのチェーンにどちらの脚が効くかは見て決めて明示します。球の中心を固定したまま半径だけを大きくしません。親にスケール・鏡映があるモデルは断り、通すために変換を無条件で適用しません。**衝突の検証（衝突あり／なしの比較、脚上げの診断）は行いません。**
6. **MToon と保存**：全メッシュへ `pipelines/avatar/mtoon-export.py` の `apply_mtoon(meshes)` を実行してから `work/character.blend` を保存します。透明度や回転した UV を黙って捨てません。
7. **仕上げ**：`node pipelines/avatar/rig.mjs finish CHARACTER`。保存した Blend を登録し、1回の Blender で確認用 VRM を書き出して揺れものの計画を検査します（確認用 FBX も同時に作ります）。`warnings` は止まらずに報告します。

FBX は VRM の設定の保管先ではありません。いつも保存した Blend から続けます。表示中の VRM にだけ設定を上書きして、保存したものと違う揺れにしません。

## 揺れ骨の登録（spring-setup.py）

```sh
blender --background work/character.blend --disable-autoexec --python-exit-code 1 --python pipelines/avatar/spring-setup.py -- setup work/spring-config.json work/character.blend work/spring-plan.json
```

```json
{
  "armature": "Rig",
  "chains": [
    {"name": "left_sleeve", "bones": ["Sleeve_L_1", "Sleeve_L_2"], "stiffness": 1, "gravityPower": 0.15, "dragForce": 0.4, "hitRadius": 0.01, "colliderGroups": []}
  ],
  "targets": [
    {"mesh": "Sleeve_Left", "source": "Spring_04_sleeve_left", "mode": "spring", "chains": ["left_sleeve"]},
    {"mesh": "ShortHair", "source": "hair", "mode": "fixed", "reason": "目視確認した短髪で、今回のデザインでは揺らさない"}
  ]
}
```

名前と数値は例です。実際のモデルに合わせます。

- `bones` は根元から先端の**変形骨**です。VRM 1.0 では最後の関節は位置にだけ使われるので、スクリプトが変形しない末端の骨を足して関節列にも入れます。末端を含めて渡すときだけ `includesTerminal: true`。再実行で骨やチェーンを重複させません。
- `source` は `weightTransferPlan.springObjects[].name` の元の部位名、髪は `hair` です。分けた部品は、複数の targets に同じ source を付けます。
- コライダーは先に設定し、必要なものだけ `colliderGroups` に入れます。既存のコライダー・ほかのチェーンを消しません。`gravityDir` は Blender 座標（標準は `[0,0,-1]`）。
- **`center` は既定で指定しません。** 頭を髪の center、腰をスカートの center にすると、その骨に付いて動きが打ち消され、揺れが弱くなります。移動を打ち消したい明示的な用途だけで使います。

既存の Blend の center だけを直すとき（自由依頼など）は `update-centers` を使い、`null` で解除します。その後 `node pipelines/avatar/rig.mjs finish CHARACTER` で登録し直します。

```sh
blender --background work/character.blend --disable-autoexec --python-exit-code 1 --python pipelines/avatar/spring-setup.py -- update-centers work/center-changes.json work/character.blend work/center-result.json
```

```json
{"armature":"Rig","centers":{"left_hair":null,"skirt":null}}
```

## 仕上げのあと

確認用 VRM（MToon・テクスチャ・揺れ骨入り）が「リギング」の画面に出ます。モデル名・作者・利用条件は、ユーザーが動作確認の画面で入れ、書き出しのときに VRM へ入ります。エージェントが決めたり、仮の作者名を正式な出力に使ったりしません。
