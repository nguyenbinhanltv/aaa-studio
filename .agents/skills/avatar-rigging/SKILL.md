---
name: avatar-rigging
description: "Read it for a rigging request (rig) from the Character workshop: put VRM bones in the matched head and body through the Tripo Studio MCP (paid, ask first), take only the bone placement, transfer the body's weights from the bundled base, set up swaying parts and build the review VRM. The instructions are in Japanese."
---

# リギング（rig の依頼）

頭身の工程で合わせた頭と体に骨を入れ、ユーザーが「リギング」の画面で骨と揺れものを動かして確かめられるところまで進めます。**途中で見た目の確認のために止まりません。** 指・肩・胸の変形や揺れの好みは、ユーザーが画面（リギング・動作確認）で判断します。止まるのは、次の手順が壊れるとき（コマンドの失敗、骨が足りない、Blender が無い）だけです。

`CHARACTER` は依頼の ID（`c_…`）です。コマンドはキットのフォルダで実行します。手順の報告（`agent-session.mjs progress … --step i/4`）は、画面の「作業の流れ」の4行に対応します。

| 手順 | 画面の1行 | やること |
| --- | --- | --- |
| 1/4 | 骨の位置を合わせています | Tripo で骨を入れ、骨の配置を取り込む（下の1〜3） |
| 2/4 | ウェイトを移しています | `node pipelines/avatar/rig.mjs weights CHARACTER`（[avatar-weight-transfer](../avatar-weight-transfer/SKILL.md)） |
| 3/4 | 揺れものを設定しています | 髪を戻し、揺れものと衝突を設定する（[avatar-spring-setup](../avatar-spring-setup/SKILL.md)） |
| 4/4 | 動きを確かめています | `node pipelines/avatar/rig.mjs finish CHARACTER` → `complete` |

## 1. Tripo へ送るモデル

```text
node pipelines/avatar/rig.mjs export CHARACTER
```

- 頭（髪は除く）と体を、頭身の工程の配置（`project.json` の `placements` の head・body・hair）を焼き込んだ1つの FBX にします（`work/rig/head-body.fbx`）。衣装と、組み立てで分けた揺れものは含めます。
- 前のリギングの結果（骨・ウェイト・確認用 VRM）は外れ、頭身の状態から始め直します（1つ前の世代に残ります）。

## 2. Tripo Studio MCP で骨を入れる

- idempotency key は `charakuru-<ID の c_ を除いた8文字>-import-rig`／`-rig`／`-export-rig`。同じ意図には同じ key（呼び直しても二重に作られません）。引数を変えたやり直しは末尾に `-r2`、`-r3`…。
- 取り込み・リグ・書き出しは5〜40秒。`tripo_get_model_task` を10秒ごとに見て、`success` を確かめてから ID を読みます（Claude Code の Bash では `node -e "setTimeout(()=>{},10000)"` で待ちます）。
- 15分を超えて進まない、または `failed` で終わったら、`task_id` と状態を添えて `fail` します。待ちきれないことを理由に新しい key で作り直しません。応答が途切れて結果が分からないときだけ `tripo_get_model_task_by_idempotency_key` で探します。
- URL の期限切れは、同じ `export_id` を照会し直します。クレジットは節約しません。

1. `node pipelines/avatar/tripo-upload.mjs --plan work/rig/head-body.fbx` の許可を `tripo_create_model_upload_grant` で取り、`node pipelines/avatar/tripo-upload.mjs FILE` へ許可の結果を標準入力で渡して送ります。
2. `tripo_import_model` に `object_key` と、向きの `transform_matrix` `[0,0,-1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1]` を渡します。
3. `tripo_rig_model`（`topology: biped`、`spec: vrm`）。**VRM のボーン**で骨を入れます。VRM 以外の骨で作った結果は取り込みません。
4. `tripo_export_model`（`fbx`、`fbx_preset: blender`、`texture_packaging: embedded`）→ `tripo_get_model_export` で URL を受け取ります。
5. 受け取り：`node pipelines/avatar/tripo-receive.mjs - CHARACTER` に `[{"role":"rig","url":"…","taskId":"…","modelId":"…","exportId":"…","idempotencyKey":"…"}]` を標準入力で渡します（URL をファイルに書きません）。

## 3. 骨の配置を取り込む

```text
node pipelines/avatar/rig.mjs bones CHARACTER
```

- 戻った FBX から**骨の配置だけ**を、元の頭と体の大きさに合わせて保存します。Tripo のメッシュとウェイトで、テクスチャを付けた部位を置き換えません。
- 出力の `requiredBones` が全部そろっていないとき（`missingBones` がある）は、次のウェイト転送が壊れるので、`fail` で理由を返します。
- MCP が止まっているときの予備：Tripo Studio の画面でリグして保存した FBX は `--fbx FILE --orientation 0,0,0`（画面から保存したものは向きの補正が要りません）。

## 4. 仕上げ

`node pipelines/avatar/rig.mjs finish CHARACTER` は、保存した `work/character.blend` を1回の Blender で確認用 VRM に書き出し、揺れものの計画を検査して登録します。揺らすか固定するかの記録が足りない部位や、物理で動かない部位は `warnings` に出ます（止まりません）。`warnings` があれば、`complete` の前に `progress --line` でユーザーへ一言伝えます。
